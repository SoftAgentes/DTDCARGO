import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { consultarPresupuestoCaptura, consultarPresupuestoVsReal } from "../queries";
import type { FiltrosPresupuesto } from "../presupuesto";

type Row = Record<string, unknown>;

type StubOptions = {
  failSelect?: (table: string, cols: string) => { code?: string | null; message: string } | null;
  endlessTable?: string;
};

function stub(tables: Record<string, Row[]>, options: StubOptions = {}): SupabaseClient {
  return {
    from(table: string) {
      const original = tables[table] ?? [];
      let rows = [...original];
      let cols = "";
      const chain: Record<string, unknown> = {
        select(seleccion: string) {
          cols = seleccion;
          return chain;
        },
        is(col: string, val: unknown) {
          if (val === null) rows = rows.filter((r) => (r[col] ?? null) === null);
          else rows = rows.filter((r) => r[col] === val);
          return chain;
        },
        eq(col: string, val: unknown) {
          rows = rows.filter((r) => r[col] === val);
          return chain;
        },
        in(col: string, vals: unknown[]) {
          const set = new Set(vals);
          rows = rows.filter((r) => set.has(r[col]));
          return chain;
        },
        gte(col: string, val: string) {
          rows = rows.filter((r) => String(r[col] ?? "") >= val);
          return chain;
        },
        lte(col: string, val: string) {
          rows = rows.filter((r) => String(r[col] ?? "") <= val);
          return chain;
        },
        not(col: string, op: string, val: unknown) {
          if (op === "is" && val === null) rows = rows.filter((r) => r[col] != null);
          return chain;
        },
        order() {
          return chain;
        },
        range(desde: number, hasta: number) {
          const error = options.failSelect?.(table, cols) ?? null;
          if (error) return Promise.resolve({ data: null, error });
          if (options.endlessTable === table) {
            const page = Array.from({ length: hasta - desde + 1 }, (_, i) => ({
              id: `e-${desde + i}`,
              entry_date: "2026-01-10",
            }));
            return Promise.resolve({ data: page, error: null });
          }
          const pedidas = cols.split(",").map((c) => c.trim()).filter(Boolean);
          const page = rows.slice(desde, hasta + 1).map((r) => {
            if (pedidas.length === 0) return { ...r };
            const out: Row = {};
            for (const c of pedidas) out[c] = r[c] ?? null;
            return out;
          });
          return Promise.resolve({ data: page, error: null });
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

const TS = "tenant-sintetico";
const CUENTAS: Row[] = [
  ["i4", "4", "Ingresos", "I", false],
  ["i41", "4.1", "Ingresos flete", "I", true],
  ["c5", "5", "Costo de ventas", "CGS", false],
  ["c51", "5.1", "Fletes", "CGS", true],
  ["g6", "6", "Gastos", "G", false],
  ["g61", "6.1", "Sueldos", "G", true],
  ["g62", "6.2", "Renta", "G", true],
  ["a1", "1.1", "Caja", "A", true],
].map(([id, code, name, type, postable]) => ({
  id,
  tenant_id: TS,
  code,
  name,
  type,
  parent_id: null,
  qbo_type: null,
  subtype: null,
  is_postable: postable,
  notes: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
}));

function entrada(id: string, fecha: string, over: Row = {}): Row {
  return {
    id,
    tenant_id: TS,
    entry_code: `AS-${id}`,
    entry_date: fecha,
    memo: null,
    source: "manual",
    status: "asentado",
    deleted_at: null,
    ...over,
  };
}

function linea(id: string, entryId: string, accountId: string, debit: number, credit: number): Row {
  return { id, entry_id: entryId, account_id: accountId, debit, credit };
}

function baseTables(): Record<string, Row[]> {
  return {
    accounts: CUENTAS,
    budgets: [
      {
        id: "b1",
        tenant_id: TS,
        account_id: "i41",
        period_month: "2026-01-01",
        amount: 1200,
        currency: "USD",
        fx_rate: null,
        responsible: "Ana",
        version: "2026-v1",
        updated_at: "2026-01-02T10:00:00Z",
        created_at: "2026-01-02T10:00:00Z",
      },
      {
        id: "b2",
        tenant_id: TS,
        account_id: "g61",
        period_month: "2026-01-01",
        amount: 250,
        currency: "USD",
        fx_rate: null,
        responsible: "Ana",
        version: "2026-v1",
        updated_at: "2026-01-02T10:00:00Z",
        created_at: "2026-01-02T10:00:00Z",
      },
      {
        id: "b3",
        tenant_id: TS,
        account_id: "g61",
        period_month: "2026-02-01",
        amount: 200,
        currency: "VES",
        fx_rate: 36.5,
        responsible: "Ana",
        version: "2026-v1",
        updated_at: "2026-01-02T10:00:00Z",
        created_at: "2026-01-02T10:00:00Z",
      },
    ],
    journal_entries: [
      entrada("e1", "2026-01-10"),
      entrada("e2", "2026-01-12"),
      entrada("e3", "2026-01-13"),
      entrada("e0", "2025-12-10"),
      entrada("draft", "2026-01-14", { status: "borrador" }),
      entrada("deleted", "2026-01-15", { deleted_at: "2026-01-16T00:00:00Z" }),
      entrada("fuera", "2026-02-10"),
    ],
    journal_lines: [
      linea("l1", "e1", "i41", 0, 1000),
      linea("l2", "e1", "a1", 1000, 0),
      linea("l3", "e2", "g61", 200, 0),
      linea("l4", "e2", "a1", 0, 200),
      linea("l5", "e3", "g62", 50, 0),
      linea("l6", "e3", "a1", 0, 50),
      linea("l0", "e0", "i41", 0, 800),
      linea("l7", "e0", "a1", 800, 0),
      linea("ld", "draft", "g61", 999, 0),
      linea("lx", "deleted", "g61", 999, 0),
      linea("lf", "fuera", "i41", 0, 500),
    ],
  };
}

const FILTROS: FiltrosPresupuesto = {
  desde: "2026-01-01",
  hasta: "2026-01-31",
  cuenta: null,
  version: null,
  moneda: "USD",
  tasa: null,
};

describe("SDD-0753 · lector de presupuesto vs real", () => {
  it("lee presupuesto, cuentas y asientos del período y anterior con sesión/RLS", async () => {
    const r = await consultarPresupuestoVsReal(stub(baseTables()), FILTROS);
    expect(r.sinPresupuesto).toBe(false);
    expect(r.migracionPendiente).toBe(false);
    expect(r.versionSeleccionada).toBe("2026-v1");
    expect(r.totales.presupuestoUsd).toBe(1450);
    expect(r.totales.realUsd).toBe(1250);
    const i41 = r.filas.find((f) => f.accountId === "i41")!;
    expect(i41.presupuestoUsd).toBe(1200);
    expect(i41.realUsd).toBe(1000);
    expect(i41.realAnteriorUsd).toBe(800);
    expect(i41.variacion.delta).toBe(-200);
    const g61 = r.filas.find((f) => f.accountId === "g61")!;
    expect(g61.presupuestoUsd).toBe(250);
    expect(g61.realUsd).toBe(200);
    const g62 = r.filas.find((f) => f.accountId === "g62")!;
    expect(g62.sinPresupuesto).toBe(true);
    expect(g62.realUsd).toBe(50);
    // El asiento borrador y el borrado no suman; el de febrero queda fuera del rango.
    expect(r.cuentasConRealSinPresupuesto).toBe(1);
  });

  it("degrada de forma honesta solo si la tabla budgets no existe (migración pendiente)", async () => {
    const r = await consultarPresupuestoVsReal(
      stub(baseTables(), {
        failSelect: (table) =>
          table === "budgets"
            ? { code: "42P01", message: 'relation "public.budgets" does not exist' }
            : null,
      }),
      FILTROS,
    );
    expect(r.sinPresupuesto).toBe(true);
    expect(r.migracionPendiente).toBe(true);
    expect(r.filas).toEqual([]);
    expect(r.advertencias.join(" ")).toMatch(/migración 0605 pendiente/);
    expect(r.advertencias.join(" ")).toMatch(/No hay presupuesto cargado/);
  });

  it("no oculta errores desconocidos de lectura de presupuesto", async () => {
    await expect(
      consultarPresupuestoVsReal(
        stub(baseTables(), {
          failSelect: (table) =>
            table === "budgets"
              ? { code: "08006", message: "fallo de conexión leyendo budgets" }
              : null,
        }),
        FILTROS,
      ),
    ).rejects.toThrow(/Presupuesto vs real · presupuesto \(budgets\)/);
  });

  it("propaga errores de lectura de asientos y falla en voz alta al superar el tope", async () => {
    await expect(
      consultarPresupuestoVsReal(
        stub(baseTables(), {
          failSelect: (table) =>
            table === "journal_entries"
              ? { code: "42501", message: "permission denied for table journal_entries" }
              : null,
        }),
        FILTROS,
      ),
    ).rejects.toThrow(/permission denied/);

    await expect(
      consultarPresupuestoVsReal(
        stub(baseTables(), { endlessTable: "journal_entries" }),
        FILTROS,
      ),
    ).rejects.toThrow(/supera el tope/);
  });

  it("la lectura de captura filtra cuentas postables de resultado y ordena versiones", async () => {
    const datos = baseTables();
    datos.budgets = [
      ...datos.budgets,
      {
        id: "b4",
        tenant_id: TS,
        account_id: "a1",
        period_month: "2026-01-01",
        amount: 999,
        currency: "USD",
        fx_rate: null,
        responsible: "Ana",
        version: "2026-v1",
        updated_at: "2026-01-02T10:00:00Z",
        created_at: "2026-01-02T10:00:00Z",
      },
      {
        id: "b5",
        tenant_id: TS,
        account_id: "i41",
        period_month: "2026-03-01",
        amount: 1300,
        currency: "USD",
        fx_rate: null,
        responsible: "Luis",
        version: "2026-v2",
        updated_at: "2026-03-01T10:00:00Z",
        created_at: "2026-03-01T10:00:00Z",
      },
    ];
    const r = await consultarPresupuestoCaptura(stub(datos));
    expect(r.migracionPendiente).toBe(false);
    expect(r.cuentas.map((c) => c.code)).toEqual(["4.1", "5.1", "6.1", "6.2"]);
    expect(r.lineas.some((l) => l.accountId === "a1")).toBe(false);
    expect(r.lineas).toHaveLength(4);
    expect(r.versiones.map((v) => v.version)).toEqual(["2026-v2", "2026-v1"]);
  });

  it("la captura degrada honestamente si falta la tabla budgets", async () => {
    const r = await consultarPresupuestoCaptura(
      stub(baseTables(), {
        failSelect: (table) =>
          table === "budgets"
            ? { code: "42P01", message: 'relation "public.budgets" does not exist' }
            : null,
      }),
    );
    expect(r.migracionPendiente).toBe(true);
    expect(r.lineas).toEqual([]);
    expect(r.versiones).toEqual([]);
    expect(r.cuentas.map((c) => c.code)).toEqual(["4.1", "5.1", "6.1", "6.2"]);
  });
});
