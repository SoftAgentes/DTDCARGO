/**
 * SDD-0674 · EXC-0674 — la server action de «Facturar».
 *
 * Antes de llamar a la RPC exige el rol (accounting o admin), «Confirmado» y montos
 * válidos (total con IVA, > 0, 2 decimales). Manda los centavos exactos y traduce los errores de
 * la base. Después avisa por correo cada factura emitida. Datos inventados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({
  rol: "accounting" as string | null,
  tenantId: "t1" as string | null,
  llamadas: [] as { fn: string; args: Record<string, unknown> }[],
  respuesta: { data: null as unknown, error: null as null | { message: string } },
  correos: [] as unknown[],
  denegado: null as string | null,
  /** SDD-0718 · write_version de cada factura, para la comprobación previa a emitir. */
  versiones: {} as Record<string, number>,
  /** SDD-0731 · Shipping Mark de cada factura, para la guarda del comodín. */
  markboxes: {} as Record<string, string>,
  /** SDD-0731 · desvío del embarque de una factura; por defecto `env-<últimos 2 del id>`. */
  invoiceShipments: {} as Record<string, string | null>,
  /** SDD-0731 · markbox por id de embarque; si no está, el de la factura o DTD-T001. */
  shipmentMarkboxes: {} as Record<string, string | null>,
  /** SDD-0731 · si viene definido, reemplaza a los embarques generados (vacío = ninguno). */
  shipments: undefined as Record<string, Record<string, unknown>> | undefined,
  clients: [] as Record<string, unknown>[],
  aliados: [] as Record<string, unknown>[],
}));

type Filtro = { col: string; op: string; value: unknown };
function filtra(rows: Record<string, unknown>[], filters: Filtro[]): Record<string, unknown>[] {
  return rows.filter((row) =>
    filters.every((f) => {
      const val = row[f.col];
      if (f.op === "eq") return val === f.value;
      if (f.op === "is") return (val ?? null) === f.value;
      if (f.op === "neq") return val !== f.value;
      if (f.op === "in") return Array.isArray(f.value) && f.value.includes(val);
      if (f.op === "ilike") {
        const pat = String(f.value).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
        return typeof val === "string" && new RegExp(`^${pat}$`, "i").test(val);
      }
      return true;
    }),
  );
}

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      estado.llamadas.push({ fn, args });
      return estado.respuesta;
    },
    from: (tabla: string) => {
      const filters: Filtro[] = [];
      const reply = () => {
        const idsDe = (col: string) => {
          const f = filters.find((x) => x.col === col && x.op === "in");
          return f && Array.isArray(f.value) ? (f.value as string[]) : [];
        };
        if (tabla === "invoices") {
          const ids = idsDe("id");
          estado.llamadas.push({ fn: "select:invoices", args: { ids } });
          return {
            data: ids.map((id) => ({
              id,
              write_version: estado.versiones[id],
              client_markbox: estado.markboxes[id] ?? "DTD-T001",
              shipment_id:
                id in estado.invoiceShipments ? estado.invoiceShipments[id] : `env-${id.slice(-2)}`,
            })),
            error: null,
          };
        }
        if (tabla === "shipments") {
          const ids = idsDe("id");
          estado.llamadas.push({ fn: "select:shipments", args: { ids } });
          const rows = estado.shipments
            ? ids.map((id) => estado.shipments![id]).filter(Boolean)
            : ids.map((id) => ({
                id,
                tenant_id: estado.tenantId,
                client_markbox: estado.shipmentMarkboxes[id] ?? "DTD-T001",
                deleted_at: null,
              }));
          return { data: filtra(rows, filters), error: null };
        }
        if (tabla === "clients") {
          estado.llamadas.push({ fn: "select:clients", args: {} });
          return { data: filtra(estado.clients, filters), error: null };
        }
        if (tabla === "aliados") {
          estado.llamadas.push({ fn: "select:aliados", args: {} });
          return { data: filtra(estado.aliados, filters), error: null };
        }
        throw new Error("tabla inesperada " + tabla);
      };
      const q = {
        select: () => q,
        eq: (col: string, value: unknown) => {
          filters.push({ col, op: "eq", value });
          return q;
        },
        is: (col: string, value: unknown) => {
          filters.push({ col, op: "is", value });
          return q;
        },
        neq: (col: string, value: unknown) => {
          filters.push({ col, op: "neq", value });
          return q;
        },
        in: (col: string, value: unknown[]) => {
          filters.push({ col, op: "in", value });
          return q;
        },
        ilike: (col: string, value: unknown) => {
          filters.push({ col, op: "ilike", value });
          return q;
        },
        maybeSingle: async () => {
          const r = reply();
          return { data: Array.isArray(r.data) ? r.data[0] ?? null : r.data, error: r.error };
        },
        then: (fn: (v: ReturnType<typeof reply>) => unknown) => Promise.resolve(reply()).then(fn),
      };
      return q;
    },
  }),
}));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  getStudioAccess: async () => ({ role: estado.rol, tenantId: estado.tenantId }),
  moduleEditDenial: async (_s: unknown, mod: string) => (mod === "invoices" ? estado.denegado : "módulo equivocado"),
}));
vi.mock("@/lib/studio/mail/mail-rule-engine", () => ({
  fireMailEvent: async (_a: unknown, _t: unknown, input: unknown) => {
    estado.correos.push(input);
  },
}));

import { emitirPreordenesExc0674Action, facturarExc0674Action } from "../facturar-actions";

const C64 = "00000000-0000-4000-8000-00000000c064";

beforeEach(() => {
  estado.rol = "accounting";
  estado.tenantId = "t1";
  estado.llamadas = [];
  estado.correos = [];
  estado.denegado = null;
  estado.versiones = {};
  estado.markboxes = {};
  estado.invoiceShipments = {};
  estado.shipmentMarkboxes = {};
  estado.shipments = undefined;
  estado.clients = [];
  estado.aliados = [];
  estado.respuesta = {
    data: {
      version: 1,
      facturas: [
        {
          client_markbox: "DTD-T001", invoice_id: "i1", invoice_code: "F-TEST-1", billed_markbox: "DTD-T001",
          billed_name: "Cliente Uno", shipment_code: "DTD-T001-01", issued_at: "2026-11-18", due_date: "2026-12-18",
          total_usd: 1234.56,
        },
      ],
    },
    error: null,
  };
});

describe("facturarExc0674Action", () => {
  it.each(["operations", "commercial", "warehouse", "support", "marketing", null])("%s: no llama a la RPC", async (rol) => {
    estado.rol = rol;
    const r = await facturarExc0674Action(C64, [{ clientMarkbox: "DTD-T001", total: "116" }], "Confirmado");
    expect(r.ok).toBe(false);
    expect(estado.llamadas).toEqual([]);
  });

  it("accounting sin edición de Facturación (override) no llama a la RPC", async () => {
    estado.denegado = "No tienes permiso para editar esto.";
    const r = await facturarExc0674Action(C64, [{ clientMarkbox: "DTD-T001", total: "116" }], "Confirmado");
    expect(r).toEqual({ ok: false, error: "No tienes permiso para editar esto." });
    expect(estado.llamadas).toEqual([]);
  });

  it("sin «Confirmado» exacto no llama a la RPC", async () => {
    const r = await facturarExc0674Action(C64, [{ clientMarkbox: "DTD-T001", total: "116" }], "confirmado");
    expect(r.ok).toBe(false);
    expect(estado.llamadas).toEqual([]);
  });

  it("un monto inválido no llama a la RPC y nombra al cliente", async () => {
    const r = await facturarExc0674Action(
      C64,
      [{ clientMarkbox: "DTD-T001", total: "116" }, { clientMarkbox: "DTD-T002", total: "0" }],
      "Confirmado",
    );
    expect(r).toEqual({ ok: false, error: expect.stringContaining("DTD-T002") });
    expect(estado.llamadas).toEqual([]);
  });

  it("un cliente repetido o un contenedor que no es un id no llaman a la RPC", async () => {
    expect(
      (await facturarExc0674Action(C64, [{ clientMarkbox: "dtd-t001", total: "1" }, { clientMarkbox: "DTD-T001", total: "1" }], "Confirmado")).ok,
    ).toBe(false);
    expect((await facturarExc0674Action("c64", [{ clientMarkbox: "DTD-T001", total: "1" }], "Confirmado")).ok).toBe(false);
    expect(estado.llamadas).toEqual([]);
  });

  it.each(["accounting", "admin"])("%s: manda los centavos exactos y la confirmación", async (rol) => {
    estado.rol = rol;
    const r = await facturarExc0674Action(
      C64,
      [{ clientMarkbox: " dtd-t001", total: "1.234,56" }, { clientMarkbox: "AR-S-0001", total: "0,10" }],
      "Confirmado",
    );
    expect(estado.llamadas).toEqual([
      {
        fn: "exc0674_facturar",
        args: {
          p_consolidation_id: C64,
          p_montos: [
            { client_markbox: "DTD-T001", total_usd: 1234.56 },
            { client_markbox: "AR-S-0001", total_usd: 0.1 },
          ],
          p_confirmacion: "Confirmado",
        },
      },
    ]);
    expect(r).toEqual({ ok: true, facturas: [{ clientMarkbox: "DTD-T001", invoiceCode: "F-TEST-1", totalUsd: 1234.56 }] });
  });

  it("avisa por correo cada factura emitida, como emitInvoice", async () => {
    await facturarExc0674Action(C64, [{ clientMarkbox: "DTD-T001", total: "1234.56" }], "Confirmado");
    expect(estado.correos).toEqual([
      expect.objectContaining({
        event: "invoice_emitted",
        clientMarkbox: "DTD-T001",
        sourceRef: { kind: "invoice", id: "i1" },
        vars: expect.objectContaining({ invoice_code: "F-TEST-1", due_date: "2026-12-18" }),
      }),
    ]);
  });

  it("con aliado raíz, el correo va al aliado facturado, con los datos del retorno de la RPC (N8)", async () => {
    estado.respuesta = {
      data: {
        version: 1,
        facturas: [
          {
            client_markbox: "AR-S-0001", invoice_id: "i2", invoice_code: "F-TEST-2", billed_markbox: "AR",
            billed_name: "Aliado Raíz", shipment_code: "AR-S-0001-01", issued_at: "2026-11-18", due_date: "2026-12-18",
            total_usd: 10,
          },
        ],
      },
      error: null,
    };
    await facturarExc0674Action(C64, [{ clientMarkbox: "AR-S-0001", total: "10" }], "Confirmado");
    expect(estado.correos).toEqual([
      expect.objectContaining({
        clientMarkbox: "AR",
        clientName: "Aliado Raíz",
        sourceRef: { kind: "invoice", id: "i2" },
        vars: expect.objectContaining({ invoice_code: "F-TEST-2" }),
      }),
    ]);
    // Solo una llamada a la base: la RPC. La action no vuelve a leer `invoices`.
    expect(estado.llamadas).toHaveLength(1);
  });

  it("traduce el error de la base y no avisa por correo", async () => {
    estado.respuesta = { data: null, error: { message: "exc0674:ya_facturado:DTD-T001" } };
    const r = await facturarExc0674Action(C64, [{ clientMarkbox: "DTD-T001", total: "116" }], "Confirmado");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("ya está facturado") });
    expect(estado.correos).toEqual([]);
  });

  it("SDD-0731: el comodín DTD-0000 no se factura con monto y no llama a la RPC", async () => {
    for (const mb of ["DTD-0000", " dtd-0000 "]) {
      const r = await facturarExc0674Action(C64, [{ clientMarkbox: mb, total: "116" }], "Confirmado");
      expect(r).toEqual({ ok: false, error: expect.stringContaining("DTD-0000") });
    }
    expect(estado.llamadas).toEqual([]);
  });

  it("SDD-0731: si la lista mezcla DTD-0000 con un cliente real, no llama a la RPC", async () => {
    const r = await facturarExc0674Action(
      C64,
      [{ clientMarkbox: "DTD-T001", total: "116" }, { clientMarkbox: "DTD-0000", total: "50" }],
      "Confirmado",
    );
    expect(r.ok).toBe(false);
    expect(estado.llamadas).toEqual([]);
  });
});

describe("emitirPreordenesExc0674Action (SDD-0690)", () => {
  const P1 = "00000000-0000-4000-8000-0000000000a1";
  const P2 = "00000000-0000-4000-8000-0000000000a2";

  it.each(["operations", "commercial", "warehouse", "support", "marketing", null])("%s: no llama a la RPC", async (rol) => {
    estado.rol = rol;
    const r = await emitirPreordenesExc0674Action(C64, [P1], "Confirmado");
    expect(r.ok).toBe(false);
    expect(estado.llamadas).toEqual([]);
  });

  it("sin edición de Facturación, sin «Confirmado» o con ids inválidos no llama a la RPC", async () => {
    estado.denegado = "No tienes permiso para editar esto.";
    expect((await emitirPreordenesExc0674Action(C64, [P1], "Confirmado")).ok).toBe(false);
    estado.denegado = null;
    expect((await emitirPreordenesExc0674Action(C64, [P1], "confirmado")).ok).toBe(false);
    expect((await emitirPreordenesExc0674Action(C64, [], "Confirmado")).ok).toBe(false);
    expect((await emitirPreordenesExc0674Action(C64, ["no-es-uuid"], "Confirmado")).ok).toBe(false);
    expect((await emitirPreordenesExc0674Action(C64, [P1, P1], "Confirmado")).ok).toBe(false);
    expect((await emitirPreordenesExc0674Action("c64", [P1], "Confirmado")).ok).toBe(false);
    expect(estado.llamadas).toEqual([]);
  });

  it("emite por id, sin montos, y avisa por correo cada factura", async () => {
    const r = await emitirPreordenesExc0674Action(C64, [P1, P2], "Confirmado");
    expect(estado.llamadas).toEqual([
      { fn: "select:invoices", args: { ids: [P1, P2] } },
      { fn: "select:shipments", args: { ids: ["env-a1", "env-a2"] } },
      {
        fn: "exc0674_emitir_borradores",
        args: { p_consolidation_id: C64, p_invoice_ids: [P1, P2], p_confirmacion: "Confirmado" },
      },
    ]);
    expect(r).toEqual({ ok: true, facturas: [{ clientMarkbox: "DTD-T001", invoiceCode: "F-TEST-1", totalUsd: 1234.56 }] });
    expect(estado.correos).toHaveLength(1);
  });

  it("SDD-0731: si el embarque de la pre-orden está en DTD-0000, no se emite", async () => {
    estado.shipmentMarkboxes = { "env-a1": "DTD-0000" };
    const r = await emitirPreordenesExc0674Action(C64, [P1], "Confirmado");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("DTD-0000") });
    expect(estado.llamadas.some((l) => l.fn === "exc0674_emitir_borradores")).toBe(false);
    expect(estado.correos).toEqual([]);
  });

  it("SDD-0731: si el markbox de la pre-orden difiere del embarque y no es su aliado raíz, no se emite", async () => {
    estado.shipmentMarkboxes = { "env-a1": "DTD-T002" };
    const r = await emitirPreordenesExc0674Action(C64, [P1], "Confirmado");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Shipping Mark distinto") });
    expect(estado.llamadas.some((l) => l.fn === "exc0674_emitir_borradores")).toBe(false);
    expect(estado.correos).toEqual([]);
  });

  it("SDD-0731: si la pre-orden es del aliado raíz del cliente del embarque, sí se emite", async () => {
    estado.markboxes = { [P1]: "AR" };
    estado.shipmentMarkboxes = { "env-a1": "AR-S-0001" };
    estado.clients = [
      { id: "c-cli", tenant_id: "t1", markbox: "AR-S-0001", aliado_id: "a-sub", deleted_at: null },
      { id: "c-root", tenant_id: "t1", markbox: "AR", aliado_id: null, deleted_at: null },
    ];
    estado.aliados = [
      { id: "a-root", tenant_id: "t1", parent_aliado_id: null, client_id: "c-root" },
      { id: "a-sub", tenant_id: "t1", parent_aliado_id: "a-root", client_id: "c-root" },
    ];
    const r = await emitirPreordenesExc0674Action(C64, [P1], "Confirmado");
    expect(r.ok).toBe(true);
    expect(estado.llamadas.some((l) => l.fn === "exc0674_emitir_borradores")).toBe(true);
  });

  it("SDD-0731: si no se encuentra el embarque de la pre-orden, no se emite", async () => {
    estado.invoiceShipments = { [P1]: "s-inexistente" };
    estado.shipments = {};
    const r = await emitirPreordenesExc0674Action(C64, [P1], "Confirmado");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("No se pudo comprobar el Shipping Mark del embarque") });
    expect(estado.llamadas.some((l) => l.fn === "exc0674_emitir_borradores")).toBe(false);
  });

  it("SDD-0731: una pre-orden del comodín DTD-0000 no se emite (ni sola ni en lote)", async () => {
    estado.markboxes = { [P1]: "DTD-0000", [P2]: "DTD-T001" };
    for (const ids of [[P1], [P1, P2]]) {
      const r = await emitirPreordenesExc0674Action(C64, ids, "Confirmado");
      expect(r).toEqual({ ok: false, error: expect.stringContaining("DTD-0000") });
      expect(estado.correos).toEqual([]);
    }
    expect(estado.llamadas.some((l) => l.fn === "exc0674_emitir_borradores")).toBe(false);
  });

  it("si la base rechaza, no hay correo y el error es legible", async () => {
    estado.respuesta = { data: null, error: { message: "exc0674:contenedor_fuera_de_lista" } };
    const r = await emitirPreordenesExc0674Action(C64, [P1], "Confirmado");
    expect(r).toEqual({ ok: false, error: "Este contenedor no está en la lista de la regla transitoria." });
    expect(estado.correos).toEqual([]);
  });

  it("SDD-0718: con la versión vista igual a la actual, emite", async () => {
    estado.versiones = { [P1]: 4 };
    const r = await emitirPreordenesExc0674Action(C64, [P1], "Confirmado", { [P1]: "4" });
    expect(r.ok).toBe(true);
    expect(estado.llamadas.map((l) => l.fn)).toEqual(["select:invoices", "select:shipments", "exc0674_emitir_borradores"]);
  });

  it("SDD-0718: si una pre-orden cambió desde la previsualización, no se emite ninguna", async () => {
    estado.versiones = { [P1]: 4, [P2]: 7 };
    const r = await emitirPreordenesExc0674Action(C64, [P1, P2], "Confirmado", { [P1]: "4", [P2]: "6" });
    expect(r).toEqual({
      ok: false,
      error: "Una pre-orden cambió mientras la revisabas. No se emitió ninguna factura: vuelve a abrir la previsualización.",
    });
    expect(estado.llamadas.some((l) => l.fn === "exc0674_emitir_borradores")).toBe(false);
    expect(estado.correos).toEqual([]);
  });

  it("SDD-0718: versiones que no cubren exactamente los ids, o sin número, se rechazan sin llamar a la RPC", async () => {
    expect((await emitirPreordenesExc0674Action(C64, [P1], "Confirmado", { [P2]: "1" })).ok).toBe(false);
    expect((await emitirPreordenesExc0674Action(C64, [P1], "Confirmado", { [P1]: "x" })).ok).toBe(false);
    expect((await emitirPreordenesExc0674Action(C64, [P1], "Confirmado", {})).ok).toBe(false);
    // Un id que se emite sin su versión tampoco pasa.
    expect((await emitirPreordenesExc0674Action(C64, [P1, P2], "Confirmado", { [P1]: "4" })).ok).toBe(false);
    expect(estado.llamadas).toEqual([]);
  });
});
