// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const io = vi.hoisted(() => ({ client: vi.fn(), admin: vi.fn(), denial: vi.fn(), post: vi.fn(), mail: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: io.client }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: io.admin }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: io.denial, capabilityDenial: vi.fn() }));
vi.mock("@/lib/studio/accounting/invoice-posting", () => ({ postInvoiceJournalEntry: io.post }));
vi.mock("@/lib/studio/mail/mail-rule-engine", () => ({ fireMailEvent: io.mail }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/studio/expense-alerts-queries", () => ({
  findOrCreateConsolidationShipment: vi.fn(async () => ({ shipmentId: "container", code: "CONT-C1" })),
  ensureActiveAlert: vi.fn(async () => ({ created: false })), revertAlertIfShipmentEmpty: vi.fn(),
}));
const tarifaAuto = vi.hoisted(() => ({ fn: vi.fn(async (): Promise<{ estado: string; error?: string }> => ({ estado: "congelada" })) }));
vi.mock("@/lib/studio/rate-snapshots/automatica", () => ({
  congelarTarifaAutomaticaRecepcion: tarifaAuto.fn,
  SERVICIO_RECEPCION: "puerta_a_puerta_DDP",
  SERVICIO_CONSOLIDADO: "consolidado_lcl",
}));
import { changeReceiptStatusAction } from "../actions";

type Row = Record<string, unknown>;
const TENANT = "11111111-1111-4111-8111-111111111111";
const INVOICE = "22222222-2222-4222-8222-222222222222";
const emitted = { outcome: "invoiced", invoice_id: INVOICE, invoice_code: "F-C1", base_amount: 10.25, iva_amount: 0, total_amount: 10.25 };
type Filtro = { col: string; op: string; value: unknown };
function filtra(rows: Row[], filters: Filtro[]): Row[] {
  return rows.filter((row) => filters.every((f) => {
    const val = row[f.col];
    if (f.op === "eq") return val === f.value;
    if (f.op === "is") return (val ?? null) === f.value;
    if (f.op === "neq") return val !== f.value;
    if (f.op === "in") return Array.isArray(f.value) && f.value.includes(val);
    if (f.op === "ilike") return typeof val === "string" && String(f.value).replace(/%/g, "").toLowerCase() === val.toLowerCase();
    return true;
  }));
}
function setup(payload: Row, options: {
  readError?: boolean;
  rpcError?: boolean;
  tenant?: string | null;
  receiptOverrides?: Row;
  prealerta?: Row | null;
  shipments?: Row[];
  consolidationItems?: Row[];
  invoicesGuard?: Row[];
} = {}) {
  const tenant = options.tenant === undefined ? TENANT : options.tenant;
  const events: Row[] = [], writes: Row[] = [], reads: Row[] = [];
  const receipt: Row = { id: "receipt", tenant_id: TENANT, status: "pendiente_consolidacion", receipt_code: "WR-C1", destination_city: null,
    shipment_id: null, is_orphan: false, boxes: 1, total_cbm: 1, total_weight_kg: 10, prealerta_id: "box", invoice_verified_at: "2026-10-20T12:00:00Z", deleted_at: null, ...options.receiptOverrides };
  const prealerta = options.prealerta === undefined
    ? { id: "box", tenant_id: TENANT, client_markbox: null, shipment_id: null, sales_order_id: null, deleted_at: null }
    : options.prealerta;
  const rpc = vi.fn(async (name: string, args: Row) => {
    expect(name).toBe("sales_order_claim_and_invoice"); expect(args).toEqual({ p_tenant_id: TENANT, p_receipt_id: "receipt" });
    return options.rpcError ? { data: null, error: { message: "rechazo sintético" } } : { data: structuredClone(payload), error: null };
  });
  const db = { rpc, from(table: string) {
    let columns = "*", op = "select", values: Row = {}, limit = Infinity, desde = 0, hasta = Infinity;
    const filters: Filtro[] = [];
    function result(single = false) {
      if (op === "insert" && table === "warehouse_receipt_events") { events.push({ ...values }); return { data: null, error: null }; }
      if (op === "update" && table === "warehouse_receipts_cn") {
        if (!filtra([receipt], filters).length) return { data: null, error: { message: "receipt mismatch" } };
        writes.push({ ...values }); Object.assign(receipt, values); return { data: null, error: null };
      }
      const rows = table === "user_tenants" ? (tenant ? [{ tenant_id: tenant }] : [])
        : table === "warehouse_receipts_cn" ? [receipt]
        : table === "prealerta_documents" ? [{ prealerta_id: "box", tenant_id: TENANT, deleted_at: null, doc_type: "packing" }]
        : table === "prealertas" ? (prealerta ? [prealerta] : [])
        : table === "consolidation_items" ? (options.consolidationItems ?? [])
        : table === "shipments" ? (options.shipments ?? [])
        : table === "invoices" ? (columns.includes("issued_at") ? [] : (options.invoicesGuard ?? [])) : null;
      if (!rows) throw new Error("unexpected IO " + table + ":" + op);
      const esLecturaReenvio = table === "invoices" && columns.includes("issued_at");
      if (esLecturaReenvio) reads.push({ columns, filters: filters.map(f => [f.col, f.value]), limit });
      const data = filtra(rows as Row[], filters)
        .slice(desde, hasta === Infinity ? undefined : hasta + 1).slice(0, limit)
        .map(row => columns === "*" ? { ...row } : Object.fromEntries(columns.split(",").map(c => c.trim()).filter(c => c in row).map(c => [c, row[c]])));
      return { data: single ? data[0] ?? null : data, error: esLecturaReenvio && options.readError ? { code: "57014" } : null };
    }
    const q = { select: (s: string) => { columns = s; return q; }, eq: (k: string,v: unknown) => { filters.push({col:k,op:"eq",value:v}); return q; },
      is: (k: string,v: unknown) => { filters.push({col:k,op:"is",value:v}); return q; }, neq: (k: string,v: unknown) => { filters.push({col:k,op:"neq",value:v}); return q; },
      in: (k: string,v: unknown[]) => { filters.push({col:k,op:"in",value:v}); return q; }, ilike: (k: string,v: unknown) => { filters.push({col:k,op:"ilike",value:v}); return q; },
      order: () => q, range: (a: number, b: number) => { desde = a; hasta = b; return q; },
      limit: (n: number) => { limit=n; return q; },
      update: (v: Row) => { op="update"; values=v; return q; }, insert: (v: Row) => { op="insert"; values=v; return q; },
      maybeSingle: async () => result(true), then: (fn: (v: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(fn) };
    return q;
  } };
  io.client.mockResolvedValue(db); io.admin.mockReturnValue(db);
  return { rpc, events, writes, reads };
}
beforeEach(() => {
  vi.clearAllMocks();
  io.denial.mockResolvedValue(null);
  io.post.mockResolvedValue({ ok: true });
  tarifaAuto.fn.mockReset();
  tarifaAuto.fn.mockResolvedValue({ estado: "congelada" });
});
const run = () => changeReceiptStatusAction("receipt", "consolidado", { destinationCity: "Caracas" });
describe("SDD-0732 · tarifa automática al consolidar", () => {
  it("al pasar a consolidado congela con el servicio consolidado LCL para esa recepción", async () => {
    setup({ ...emitted, issued_at: "2026-10-20" });
    expect(await run()).toEqual({ ok: true });
    expect(tarifaAuto.fn).toHaveBeenCalledTimes(1);
    expect(tarifaAuto.fn).toHaveBeenCalledWith(expect.anything(), "receipt", "consolidado_lcl");
  });

  it("actualiza el destino de la recepción ANTES de llamar la automática al consolidar", async () => {
    const state = setup({ ...emitted, issued_at: "2026-10-20" });
    let destinoVistoAlCongelar: unknown = null;
    tarifaAuto.fn.mockImplementationOnce(async () => {
      destinoVistoAlCongelar = state.writes.find((w) => w.status === "consolidado");
      return { estado: "congelada" };
    });
    expect(await run()).toEqual({ ok: true });
    expect(destinoVistoAlCongelar).toMatchObject({
      status: "consolidado",
      destination_city: "Caracas",
    });
  });

  it("un error de tarifa automática no bloquea la consolidación", async () => {
    setup({ ...emitted, issued_at: "2026-10-20" });
    tarifaAuto.fn.mockResolvedValueOnce({ estado: "error", error: "fallo sintético" });
    expect(await run()).toEqual({ ok: true });
  });
});

describe("C1 · caller CN conserva el estado real de emisión", () => {
  it.each(["fecha presente inválida", "readback fallido"])("%s: evento emitida/asiento pendiente sin prefijo contradictorio", async kind => {
    const state=setup(kind === "fecha presente inválida" ? { ...emitted, issued_at: "2026-02-30" } : emitted, { readError: true });
    expect(await run()).toEqual({ ok: true });
    expect(state.events.find(e => e.event_type === "note")?.description).toBe("Factura F-C1 emitida; asiento pendiente: no se pudo confirmar su fecha de emisión. Requiere revisión contable.");
    expect(state.events.every(e => e.tenant_id === TENANT && e.receipt_id === "receipt")).toBe(true);
    expect(state.rpc).toHaveBeenCalledOnce(); expect(io.post).not.toHaveBeenCalled(); expect(io.mail).not.toHaveBeenCalled();
    expect(state.writes).toEqual([{ status: "consolidado", destination_city: "Caracas", shipment_id: "container" }]);
    expect(state.reads).toHaveLength(kind === "fecha presente inválida" ? 0 : 1);
  });
  it("emisión completa conserva evento, importe y fecha persistida del asiento", async () => {
    const state=setup({ ...emitted, issued_at: "2026-10-20" }); expect(await run()).toEqual({ ok: true });
    expect(state.events.find(e => e.event_type === "note")?.description).toBe("Factura F-C1 generada automáticamente · $10.25 (SDD-0072 Fase 2).");
    expect(io.post).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ tenantId: TENANT, invoiceId: INVOICE, entryDate: "2026-10-20", totalAmount: 10.25 }));
    expect(state.rpc).toHaveBeenCalledOnce(); expect(state.reads).toEqual([]);
  });
  it("error RPC conserva no facturada, sin fabricar emisión ni posteo", async () => {
    const state=setup({}, { rpcError: true }); expect(await run()).toEqual({ ok: true });
    expect(state.events.find(e => e.event_type === "note")?.description).toBe("No se facturó automáticamente: no se pudo facturar: rechazo sintético");
    expect(state.rpc).toHaveBeenCalledOnce(); expect(io.post).not.toHaveBeenCalled(); expect(state.reads).toEqual([]);
  });
  it("no aplicable no agrega aviso financiero ni poster", async () => {
    const state=setup({ outcome: "no_sales_order" }); expect(await run()).toEqual({ ok: true });
    expect(state.events.filter(e => e.event_type === "note")).toEqual([]); expect(state.rpc).toHaveBeenCalledOnce(); expect(io.post).not.toHaveBeenCalled();
  });
  it("guard denegado precede al motor y todos los efectos", async () => {
    const state=setup(emitted); io.denial.mockResolvedValue("Acceso denegado"); expect(await run()).toEqual({ error: "Acceso denegado" });
    expect(state.rpc).not.toHaveBeenCalled(); expect(state.events).toEqual([]); expect(state.writes).toEqual([]); expect(io.post).not.toHaveBeenCalled();
  });
  it("tenant no resuelto no invoca el cliente administrativo ni la RPC", async () => {
    const state=setup(emitted, { tenant: null }); expect(await run()).toEqual({ errorCode: "tenant_unresolved" });
    expect(io.admin).not.toHaveBeenCalled(); expect(state.rpc).not.toHaveBeenCalled(); expect(state.events).toEqual([]); expect(state.writes).toEqual([]);
  });
});

describe("SDD-0731 · el timeline explica por qué no se autofacturó", () => {
  it("comodín DTD-0000: no llama a la RPC y deja el motivo en la recepción", async () => {
    const state = setup(emitted, {
      receiptOverrides: { client_markbox: "DTD-0000" },
      prealerta: { id: "box", tenant_id: TENANT, client_markbox: "DTD-0000", shipment_id: null, sales_order_id: null, deleted_at: null },
    });
    expect(await run()).toEqual({ ok: true });
    expect(state.rpc).not.toHaveBeenCalled();
    expect(state.events.find(e => e.event_type === "note")?.description).toMatch(/^No se facturó automáticamente: .*DTD-0000/);
    expect(io.post).not.toHaveBeenCalled();
  });

  it("pre-orden vigente: no llama a la RPC y deja el motivo con el código en la recepción", async () => {
    const state = setup(emitted, {
      receiptOverrides: { client_markbox: "DTD-1001", shipment_id: "s1" },
      prealerta: { id: "box", tenant_id: TENANT, client_markbox: "DTD-1001", shipment_id: "s1", sales_order_id: null, deleted_at: null },
      invoicesGuard: [{ id: "i-pre", tenant_id: TENANT, shipment_id: "s1", status: "borrador", invoice_code: "F-PO-1", deleted_at: null }],
    });
    expect(await run()).toEqual({ ok: true });
    expect(state.rpc).not.toHaveBeenCalled();
    const nota = state.events.find(e => e.event_type === "note")?.description;
    expect(nota).toMatch(/^No se facturó automáticamente: /);
    expect(nota).toContain("F-PO-1");
    expect(io.post).not.toHaveBeenCalled();
  });

  it("caso real: receipt apunta al contenedor y prealerta.shipment_id es null; la pre-orden individual del cliente bloquea", async () => {
    const state = setup(emitted, {
      receiptOverrides: { client_markbox: "DTD-1001", shipment_id: null },
      prealerta: { id: "box", tenant_id: TENANT, client_markbox: "DTD-1001", shipment_id: null, sales_order_id: null, deleted_at: null },
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: "DTD-1001", deleted_at: null }],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
      ],
      invoicesGuard: [{ id: "i-pre", tenant_id: TENANT, shipment_id: "s1", status: "borrador", invoice_code: "F-PO-1", deleted_at: null }],
    });
    expect(await run()).toEqual({ ok: true });
    expect(state.writes).toEqual([{ status: "consolidado", destination_city: "Caracas", shipment_id: "container" }]);
    expect(state.rpc).not.toHaveBeenCalled();
    const nota = state.events.find(e => e.event_type === "note")?.description;
    expect(nota).toMatch(/^No se facturó automáticamente: /);
    expect(nota).toContain("F-PO-1");
    expect(io.post).not.toHaveBeenCalled();
  });

  it("caso real: un cliente de OTRO contenedor no bloquea la auto-factura", async () => {
    const state = setup({ ...emitted, issued_at: "2026-10-20" }, {
      receiptOverrides: { client_markbox: "DTD-1001", shipment_id: null },
      prealerta: { id: "box", tenant_id: TENANT, client_markbox: "DTD-1001", shipment_id: null, sales_order_id: null, deleted_at: null },
      shipments: [
        { id: "s1", tenant_id: TENANT, client_markbox: "DTD-1001", deleted_at: null },
        { id: "s-otro", tenant_id: TENANT, client_markbox: "DTD-9999", deleted_at: null },
      ],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
        { id: "ci2", tenant_id: TENANT, shipment_id: "s-otro", consolidation_id: "k65", created_at: "2026-10-03" },
      ],
      invoicesGuard: [{ id: "i-otro", tenant_id: TENANT, shipment_id: "s-otro", status: "borrador", invoice_code: "F-OTRO", deleted_at: null }],
    });
    expect(await run()).toEqual({ ok: true });
    expect(state.rpc).toHaveBeenCalledOnce();
    expect(state.events.find(e => e.event_type === "note")?.description).toBe("Factura F-C1 generada automáticamente · $10.25 (SDD-0072 Fase 2).");
  });
});
