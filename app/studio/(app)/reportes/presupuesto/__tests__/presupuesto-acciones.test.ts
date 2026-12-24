// @vitest-environment node
/**
 * SDD-0753 · Acciones de captura e importación del presupuesto:
 *  - exigen el gate de edición de Contabilidad (accounting/admin);
 *  - validan la línea y el CSV antes de escribir;
 *  - el tenant sale del gate, nunca del cliente;
 *  - upsert por la clave única y borrado acotado al tenant.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  gate: { ok: true, tenantId: "tenant-1", userId: "user-1", role: "accounting" } as
    | { ok: true; tenantId: string; userId: string; role: string }
    | { ok: false; denied: string },
  accounts: [] as Record<string, unknown>[],
  upserts: [] as unknown[],
  deletes: [] as unknown[],
  deleteReturn: [{ id: "b1" }] as unknown[],
  deleteError: null as { message: string } | null,
  upsertError: null as { message: string } | null,
  revalidated: [] as string[],
}));

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => {
    state.revalidated.push(path);
  },
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => fakeSupabase() }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditGate: async () => state.gate,
}));
vi.mock("@/lib/studio/account-queries", () => ({
  listAccountsComplete: async () => state.accounts,
}));

function fakeSupabase() {
  return {
    from(table: string) {
      if (table !== "budgets") throw new Error(`tabla inesperada: ${table}`);
      const chain: Record<string, unknown> = {
        upsert(payload: unknown) {
          state.upserts.push(payload);
          return Promise.resolve({ error: state.upsertError });
        },
        delete() {
          const filtros: Record<string, unknown> = {};
          const dchain: Record<string, unknown> = {
            eq(col: string, val: unknown) {
              filtros[col] = val;
              return dchain;
            },
            select() {
              state.deletes.push(filtros);
              return Promise.resolve({
                data: state.deleteError ? null : state.deleteReturn,
                error: state.deleteError,
              });
            },
          };
          return dchain;
        },
      };
      return chain;
    },
  };
}

function formData(campos: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
}

const {
  guardarPresupuestoLineaAction,
  importarPresupuestoCsvAction,
  eliminarPresupuestoLineaAction,
} = await import("../actions");

beforeEach(() => {
  state.gate = { ok: true, tenantId: "tenant-1", userId: "user-1", role: "accounting" };
  state.accounts = [
    { id: "g61", code: "6.1", name: "Sueldos", type: "G", is_postable: true },
    { id: "i41", code: "4.1", name: "Ingresos flete", type: "I", is_postable: true },
    { id: "a1", code: "1.1", name: "Caja", type: "A", is_postable: true },
    { id: "g6", code: "6", name: "Gastos", type: "G", is_postable: false },
  ];
  state.upserts = [];
  state.deletes = [];
  state.deleteReturn = [{ id: "b1" }];
  state.deleteError = null;
  state.upsertError = null;
  state.revalidated = [];
});

describe("SDD-0753 · guardar línea de presupuesto", () => {
  it("deniega sin gate de edición y no escribe", async () => {
    state.gate = { ok: false, denied: "No tienes permiso para realizar esta acción." };
    const r = await guardarPresupuestoLineaAction(
      {},
      formData({
        cuenta: "g61",
        mes: "2026-03",
        monto: "100",
        moneda: "USD",
        tasa: "",
        responsable: "Ana",
        version: "2026-v1",
      }),
    );
    expect(r).toEqual({ error: "No tienes permiso para realizar esta acción." });
    expect(state.upserts).toEqual([]);
  });

  it("valida la línea y no escribe si es inválida", async () => {
    const r = await guardarPresupuestoLineaAction(
      {},
      formData({
        cuenta: "a1",
        mes: "2026-03",
        monto: "100",
        moneda: "USD",
        tasa: "",
        responsable: "Ana",
        version: "2026-v1",
      }),
    );
    expect(r.error).toMatch(/no existe o no es una cuenta postable de resultado/);
    expect(state.upserts).toEqual([]);
  });

  it("guarda con el tenant del gate y la clave única", async () => {
    const r = await guardarPresupuestoLineaAction(
      {},
      formData({
        cuenta: "6.1",
        mes: "2026-03",
        monto: "1250,50",
        moneda: "VES",
        tasa: "36,5",
        responsable: " Ana ",
        version: " 2026-v1 ",
      }),
    );
    expect(r.ok).toBe(true);
    expect(state.upserts).toEqual([
      {
        tenant_id: "tenant-1",
        account_id: "g61",
        period_month: "2026-03-01",
        amount: 1250.5,
        currency: "VES",
        fx_rate: 36.5,
        responsible: "Ana",
        version: "2026-v1",
      },
    ]);
    expect(state.revalidated).toContain("/studio/reportes/presupuesto");
    expect(state.revalidated).toContain("/studio/reportes/presupuesto-vs-real");
  });

  it("informa el error de escritura sin fingir éxito", async () => {
    state.upsertError = { message: "new row violates row-level security policy" };
    const r = await guardarPresupuestoLineaAction(
      {},
      formData({
        cuenta: "g61",
        mes: "2026-03",
        monto: "100",
        moneda: "USD",
        tasa: "",
        responsable: "Ana",
        version: "2026-v1",
      }),
    );
    expect(r.error).toMatch(/No se pudo guardar el presupuesto/);
    expect(r.ok).toBeUndefined();
  });
});

describe("SDD-0753 · importar CSV de presupuesto", () => {
  const csvValido = [
    "cuenta,mes,monto,moneda,tasa,responsable,version",
    "6.1,2026-01,1200,USD,,Ana,2026-v1",
    "4.1,2026-01,3650,VES,36.5,Ana,2026-v1",
  ].join("\n");

  it("deniega sin gate de edición", async () => {
    state.gate = { ok: false, denied: "No tienes permiso para realizar esta acción." };
    const r = await importarPresupuestoCsvAction({}, formData({ csv: csvValido }));
    expect(r.error).toBe("No tienes permiso para realizar esta acción.");
    expect(state.upserts).toEqual([]);
  });

  it("si el CSV tiene errores no guarda nada y devuelve las líneas", async () => {
    const r = await importarPresupuestoCsvAction(
      {},
      formData({
        csv: "cuenta,mes,monto,moneda,tasa,responsable,version\n6.1,2026-13,100,USD,,Ana,v1",
      }),
    );
    expect(r.error).toMatch(/no se guardó ninguna línea/);
    expect(r.erroresCsv).toHaveLength(1);
    expect(r.erroresCsv![0].linea).toBe(2);
    expect(state.upserts).toEqual([]);
  });

  it("importa el lote con el tenant del gate", async () => {
    const r = await importarPresupuestoCsvAction({}, formData({ csv: csvValido }));
    expect(r.ok).toBe(true);
    expect(r.mensaje).toContain("2 línea(s)");
    expect(state.upserts).toHaveLength(1);
    expect(state.upserts[0]).toEqual([
      {
        tenant_id: "tenant-1",
        account_id: "g61",
        period_month: "2026-01-01",
        amount: 1200,
        currency: "USD",
        fx_rate: null,
        responsible: "Ana",
        version: "2026-v1",
      },
      {
        tenant_id: "tenant-1",
        account_id: "i41",
        period_month: "2026-01-01",
        amount: 3650,
        currency: "VES",
        fx_rate: 36.5,
        responsible: "Ana",
        version: "2026-v1",
      },
    ]);
  });

  it("exige contenido CSV", async () => {
    const r = await importarPresupuestoCsvAction({}, formData({ csv: "   " }));
    expect(r.error).toMatch(/Pega el contenido CSV/);
    expect(state.upserts).toEqual([]);
  });
});

describe("SDD-0753 · borrar línea de presupuesto", () => {
  it("deniega sin gate de edición", async () => {
    state.gate = { ok: false, denied: "No tienes permiso para realizar esta acción." };
    const r = await eliminarPresupuestoLineaAction({
      version: "2026-v1",
      accountId: "g61",
      periodMonth: "2026-03-01",
    });
    expect(r.error).toBe("No tienes permiso para realizar esta acción.");
    expect(state.deletes).toEqual([]);
  });

  it("valida mes y versión", async () => {
    const r = await eliminarPresupuestoLineaAction({
      version: " ",
      accountId: "g61",
      periodMonth: "2026-03",
    });
    expect(r.error).toMatch(/versión válida/);
    const r2 = await eliminarPresupuestoLineaAction({
      version: "2026-v1",
      accountId: "g61",
      periodMonth: "2026-03-15",
    });
    expect(r2.error).toMatch(/mes válido/);
    expect(state.deletes).toEqual([]);
  });

  it("borra acotado al tenant del gate e informa si no encontró la línea", async () => {
    const ok = await eliminarPresupuestoLineaAction({
      version: "2026-v1",
      accountId: "g61",
      periodMonth: "2026-03-15",
    });
    expect(ok.error).toBeDefined();
    const ok2 = await eliminarPresupuestoLineaAction({
      version: "2026-v1",
      accountId: "g61",
      periodMonth: "2026-03-01",
    });
    expect(ok2.ok).toBe(true);
    expect(state.deletes).toEqual([
      {
        tenant_id: "tenant-1",
        version: "2026-v1",
        account_id: "g61",
        period_month: "2026-03-01",
      },
    ]);
    state.deleteReturn = [];
    const vacio = await eliminarPresupuestoLineaAction({
      version: "2026-v1",
      accountId: "g61",
      periodMonth: "2026-03-01",
    });
    expect(vacio.error).toMatch(/No se encontró la línea/);
  });
});
