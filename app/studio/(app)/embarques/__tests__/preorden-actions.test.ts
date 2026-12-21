/**
 * SDD-0718 — Las acciones de la pre-orden desde Embarques: leer, guardar y crear. Ninguna emite.
 *
 *  · Exigen el candado de Facturación y el rol de la 0674.
 *  · Leer devuelve los montos guardados (los que emite la RPC 0569), la versión y si las líneas cuadran
 *    con `calcInvoiceTotals`.
 *  · Guardar pasa por `updateInvoice` con todo lo demás de la factura intacto, la tasa preservada y la
 *    `write_version` que vio la persona; el conflicto de `updateInvoice` llega tal cual.
 *  · Crear (§4) exige que el embarque sea del cliente y esté vigente en el contenedor, y que el cliente
 *    no tenga ya una pre-orden viva ahí.
 * Datos inventados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const C64 = "00000000-0000-4000-8000-00000000c064";
const INV = "00000000-0000-4000-8000-0000000000a1";
const ENV = "00000000-0000-4000-8000-0000000000e1";

type Fila = Record<string, unknown>;

const estado = vi.hoisted(() => ({
  rol: "accounting" as string | null,
  denegado: null as string | null,
  tablas: {} as Record<string, Record<string, unknown>[]>,
  update: vi.fn(),
  create: vi.fn(),
  iva: vi.fn(async (..._a: unknown[]) => ({ ivaOn: true, ivaRate: 16, ivaMode: null as string | null })),
}));

/** Un doble de PostgREST que SÍ filtra por eq/in/is, para que las guardas se ejerzan de verdad. */
function cliente() {
  return {
    from(tabla: string) {
      const filtros: ((f: Fila) => boolean)[] = [];
      let limite = Infinity;
      const filas = () => (estado.tablas[tabla] ?? []).filter((f) => filtros.every((p) => p(f))).slice(0, limite);
      const chain = {
        select: () => chain,
        eq(col: string, v: unknown) {
          filtros.push((f) => f[col] === v);
          return chain;
        },
        in(col: string, vs: unknown[]) {
          filtros.push((f) => vs.includes(f[col]));
          return chain;
        },
        is(col: string, v: unknown) {
          filtros.push((f) => (f[col] ?? null) === v);
          return chain;
        },
        order: () => chain,
        limit(n: number) {
          limite = n;
          return chain;
        },
        maybeSingle: async () => ({ data: filas()[0] ?? null, error: null }),
        then(res: (v: { data: Fila[]; error: null }) => unknown) {
          return Promise.resolve({ data: filas(), error: null }).then(res);
        },
      };
      return chain;
    },
  };
}

vi.mock("@/lib/db/server", () => ({ createClient: async () => cliente() }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  getStudioAccess: async () => ({ role: estado.rol, tenantId: "t1" }),
  moduleEditDenial: async (_s: unknown, mod: string) => (mod === "invoices" ? estado.denegado : "módulo equivocado"),
}));
vi.mock("@/lib/studio/invoice-iva-tenant", () => ({
  resolverIvaDelTenant: (...a: unknown[]) => estado.iva(...a),
}));
vi.mock("../../facturacion/actions", () => ({
  updateInvoice: (...a: unknown[]) => estado.update(...a),
  createInvoice: (...a: unknown[]) => estado.create(...a),
}));

const { leerPreordenesExc0674Action, guardarPreordenExc0674Action, crearPreordenExc0674Action } = await import(
  "../preorden-actions"
);

function factura(over: Fila = {}): Fila {
  return {
    id: INV,
    tenant_id: "t1",
    invoice_code: "F-PO-1",
    status: "borrador",
    client_markbox: "DTD-1001",
    client_name: "Cliente Uno",
    shipment_id: ENV,
    shipment_code: "S-1",
    currency: "USD",
    fx_rate: null,
    due_date: "2026-12-31",
    notes: "Nota del Excel",
    iva_mode: null,
    iva_rate: 16,
    // 129,53 + 16 % = 150,25
    base_amount: 129.53,
    iva_amount: 20.72,
    total_amount: 150.25,
    lines: [{ desc: "Flete DDP", qty: 1, unitPrice: 129.53, shipmentCode: "S-1" }],
    write_version: 3,
    deleted_at: null,
    ...over,
  };
}

beforeEach(() => {
  estado.rol = "accounting";
  estado.denegado = null;
  estado.update.mockReset();
  estado.create.mockReset();
  estado.iva.mockClear();
  estado.tablas = {
    invoices: [factura()],
    shipments: [{ id: ENV, code: "S-1", client_markbox: "dtd-1001 ", client_name: "Cliente Uno", deleted_at: null }],
    consolidation_items: [{ id: "ci1", shipment_id: ENV, consolidation_id: C64, created_at: "2026-10-01" }],
  };
});

describe("leerPreordenesExc0674Action", () => {
  it("devuelve los montos guardados, la versión y que cuadran", async () => {
    const r = await leerPreordenesExc0674Action(C64, [INV]);
    expect(r).toMatchObject({ ok: true, ivaNueva: { ivaOn: true, ivaRate: 16 } });
    if (!r.ok) return;
    expect(r.preordenes[0]).toMatchObject({
      invoiceId: INV,
      invoiceCode: "F-PO-1",
      writeVersion: "3",
      base: 129.53,
      iva: 20.72,
      total: 150.25,
      cuadra: true,
    });
  });

  it("resuelve el IVA una vez por modo, no una vez por pre-orden", async () => {
    const otra = "00000000-0000-4000-8000-0000000000a2";
    estado.tablas.invoices = [factura(), factura({ id: otra, invoice_code: "F-PO-2" })];
    const r = await leerPreordenesExc0674Action(C64, [INV, otra]);
    expect(r.ok && r.preordenes).toHaveLength(2);
    // Las dos sin iva_mode: el mismo modo que una pre-orden nueva, una sola resolución.
    expect(estado.iva).toHaveBeenCalledTimes(1);
  });

  it("marca la que no cuadra con sus líneas", async () => {
    estado.tablas.invoices = [factura({ total_amount: 151 })];
    const r = await leerPreordenesExc0674Action(C64, [INV]);
    expect(r.ok && r.preordenes[0].cuadra).toBe(false);
  });

  it("una factura ya emitida no se previsualiza", async () => {
    estado.tablas.invoices = [factura({ status: "emitida" })];
    expect(await leerPreordenesExc0674Action(C64, [INV])).toEqual({
      ok: false,
      error: "La pre-orden F-PO-1 ya no está pendiente. Recarga la página.",
    });
  });

  it("sin el rol de la 0674 o sin el módulo de Facturación, nada", async () => {
    estado.rol = "operations";
    expect(await leerPreordenesExc0674Action(C64, [INV])).toEqual({ ok: false, error: "Tu rol no puede facturar desde Embarques." });
    estado.rol = "accounting";
    estado.denegado = "Sin acceso a Facturación.";
    expect(await leerPreordenesExc0674Action(C64, [INV])).toEqual({ ok: false, error: "Sin acceso a Facturación." });
  });
});

describe("guardarPreordenExc0674Action", () => {
  it("pasa por updateInvoice con lo demás intacto, la tasa preservada y la versión vista", async () => {
    estado.update.mockResolvedValue({ ok: true });
    const lineas = [{ desc: "Flete DDP", qty: 1, unitPrice: 140, shipmentCode: "S-1" }];
    const r = await guardarPreordenExc0674Action(C64, INV, "3", lineas);
    expect(r.ok).toBe(true);
    expect(estado.update).toHaveBeenCalledTimes(1);
    const [id, , fd] = estado.update.mock.calls[0] as [string, unknown, FormData];
    expect(id).toBe(INV);
    expect(Object.fromEntries(fd.entries())).toEqual({
      client_markbox: "DTD-1001",
      client_name: "Cliente Uno",
      shipment_id: ENV,
      shipment_code: "S-1",
      currency: "USD",
      fx_rate_intent: "preserve",
      due_date: "2026-12-31",
      notes: "Nota del Excel",
      lines: JSON.stringify(lineas),
      write_version_esperada: "3",
    });
  });

  it("el conflicto de updateInvoice llega tal cual y no se relee nada", async () => {
    estado.update.mockResolvedValue({ error: "La factura cambió mientras trabajabas. Recarga y revisa los datos antes de volver a intentar." });
    expect(await guardarPreordenExc0674Action(C64, INV, "2", [{ desc: "Flete DDP", qty: 1, unitPrice: 1, shipmentCode: "S-1" }])).toEqual({
      ok: false,
      error: "La factura cambió mientras trabajabas. Recarga y revisa los datos antes de volver a intentar.",
    });
  });

  it("sin versión no guarda", async () => {
    expect((await guardarPreordenExc0674Action(C64, INV, "", [])).ok).toBe(false);
    expect(estado.update).not.toHaveBeenCalled();
  });

  it("SDD-0731: no edita una pre-orden del comodín DTD-0000", async () => {
    estado.tablas.invoices = [factura({ client_markbox: "DTD-0000" })];
    estado.update.mockResolvedValue({ ok: true });
    const r = await guardarPreordenExc0674Action(C64, INV, "3", [{ desc: "Flete DDP", qty: 1, unitPrice: 140, shipmentCode: "S-1" }]);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("DTD-0000") });
    expect(estado.update).not.toHaveBeenCalled();
  });
});

describe("crearPreordenExc0674Action (§4)", () => {
  beforeEach(() => {
    // El cliente no tiene pre-orden.
    estado.tablas.invoices = [];
  });

  it("rechaza un concepto nuevo que no proviene del catálogo", async () => {
    const r = await crearPreordenExc0674Action(C64, "DTD-1001", ENV, [{ desc: "Libre", qty: 1, unitPrice: 1 }]);
    expect(r).toEqual({ ok: false, error: "Selecciona los conceptos en el catálogo." });
    expect(estado.create).not.toHaveBeenCalled();
  });

  it("SDD-0731: no crea una pre-orden para el comodín DTD-0000", async () => {
    estado.tablas.shipments = [{ id: ENV, code: "S-1", client_markbox: "DTD-0000", client_name: "Sin identificar", deleted_at: null }];
    estado.create.mockImplementation(async () => {
      estado.tablas.invoices = [factura({ id: "00000000-0000-4000-8000-0000000000b2", invoice_code: "F-NEW-1", client_markbox: "DTD-0000" })];
      return { ok: true, createdCode: "F-NEW-1" };
    });
    const r = await crearPreordenExc0674Action(C64, "DTD-0000", ENV, [
      { desc: "Flete", qty: 1, unitPrice: 100, itemId: "00000000-0000-4000-8000-000000000001", unit: "m³" },
    ]);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("DTD-0000") });
    expect(estado.create).not.toHaveBeenCalled();
  });

  it("crea en USD, en borrador (sin emit_on_create), ligada al embarque del cliente", async () => {
    estado.create.mockImplementation(async () => {
      estado.tablas.invoices = [factura({ id: "00000000-0000-4000-8000-0000000000b2", invoice_code: "F-NEW-1" })];
      return { ok: true, createdCode: "F-NEW-1" };
    });
    const r = await crearPreordenExc0674Action(C64, "DTD-1001", ENV, [{ desc: "Flete", qty: 1, unitPrice: 100, itemId: "00000000-0000-4000-8000-000000000001", unit: "m³" }]);
    expect(r.ok && r.preorden.invoiceCode).toBe("F-NEW-1");
    const [, fd] = estado.create.mock.calls[0] as [unknown, FormData];
    expect(Object.fromEntries(fd.entries())).toEqual({
      client_markbox: "dtd-1001",
      client_name: "Cliente Uno",
      shipment_id: ENV,
      shipment_code: "S-1",
      currency: "USD",
      lines: JSON.stringify([{ desc: "Flete", qty: 1, unitPrice: 100, itemId: "00000000-0000-4000-8000-000000000001", unit: "m³" }]),
    });
    expect(fd.get("emit_on_create")).toBeNull();
  });

  it("no crea si el embarque es de otro cliente o ya no está en el contenedor", async () => {
    expect(await crearPreordenExc0674Action(C64, "DTD-9999", ENV, [{ desc: "F", qty: 1, unitPrice: 1 }])).toEqual({
      ok: false,
      error: "Ese embarque no es del cliente.",
    });
    estado.tablas.consolidation_items = [{ id: "ci1", shipment_id: ENV, consolidation_id: "otro", created_at: "2026-10-01" }];
    expect(await crearPreordenExc0674Action(C64, "DTD-1001", ENV, [{ desc: "F", qty: 1, unitPrice: 1 }])).toEqual({
      ok: false,
      error: "Ese embarque ya no está en este contenedor. Recarga la página.",
    });
    expect(estado.create).not.toHaveBeenCalled();
  });

  it("no crea una segunda pre-orden si el cliente ya tiene una viva en el contenedor", async () => {
    estado.tablas.invoices = [factura()];
    expect(await crearPreordenExc0674Action(C64, "DTD-1001", ENV, [{ desc: "F", qty: 1, unitPrice: 1 }])).toEqual({
      ok: false,
      error: "Este cliente ya tiene una pre-orden en el contenedor. Recarga la página.",
    });
    expect(estado.create).not.toHaveBeenCalled();
  });
});
