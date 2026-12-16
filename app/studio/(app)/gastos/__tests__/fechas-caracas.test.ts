// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const io = vi.hoisted(() => ({ client: vi.fn(), guard: vi.fn(), containers: vi.fn(), post: vi.fn(), void: vi.fn(), admin: { current: null as unknown } }));
vi.mock("@/lib/db/server", () => ({ createClient: io.client }));
// SDD-0624: el asiento histórico se lee con el cliente de servicio (la 0528 se
// lo oculta a operaciones y almacén); el doble devuelve el mismo cliente.
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => io.admin.current }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: io.guard, capabilityDenial: vi.fn() }));
vi.mock("@/lib/studio/accounting/expense-posting", () => ({ syncExpenseEntry: io.post, voidExpenseEntriesForExpense: io.void }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/studio/attachments/pilot-gate", () => ({ attachmentsPilotState: () => ({ enabled: false }) }));
vi.mock("@/lib/studio/embarques-contenedores-queries", () => ({ leerContenedoresDeEmbarques: io.containers }));
import { createExpenseAction, updateExpenseAction } from "../actions";

const tenant = "tenant-c1", expense = "expense-c1";
type Row = Record<string, unknown>;
function setup(options: { settings?: Row[]; entries?: Row[]; transportEntries?: unknown[]; origin?: Row[]; shipments?: Row[]; consolidations?: Row[]; clientMatch?: boolean; staleSchema?: boolean; lostInsert?: boolean; errorTable?: string; errorCode?: string; crossMidnight?: boolean } = {}) {
  const mutations: { table: string; patch: Row }[] = [];
  const reads: { table: string; filters: [string, unknown][]; columns: string }[] = [];
  const original = { id: expense, tenant_id: tenant, deleted_at: null, expense_code: "G-C1", amount_usd: 10.25, account_id: "cost", method: "cash", shipment_id: null, occurred_at: "2026-10-21T02:30:00Z" };
  const live = { id: "entry-c1", tenant_id: tenant, expense_id: expense, source: "expense", status: "asentado", entry_date: "2026-10-21", deleted_at: null };
  const rows: Record<string, Row[]> = {
    user_tenants: [{ tenant_id: tenant }], accounts: [{ id: "cost", is_postable: true }],
    expenses: options.origin ?? [original],
    shipments: options.shipments ?? [],
    consolidations: options.consolidations ?? [],
    accounting_settings: options.settings ?? [{ tenant_id: tenant, closing_date: null }],
    journal_entries: options.entries ?? [live],
  };
  const rpc = vi.fn(async (name: string) => ({
    data: name === "expense_container_client_matches" ? options.clientMatch ?? true : "G-2026-0001", error: null,
  }));
  const upload = vi.fn(async () => ({ error: null }));
  const remove = vi.fn();
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "actor-c1" } }, error: null }) }, rpc,
    storage: { from: () => ({ upload, remove }) },
    from(table: string) {
      let patch: Row | null = null, columns = "*", limit = Infinity;
      const filters: [string, unknown][] = [];
      const execute = () => {
        if (patch) {
          mutations.push({ table, patch });
          return options.lostInsert
            ? { data: null, error: { code: "", message: "se perdió la respuesta del alta" } }
            : { data: [{ ...original, ...patch }], error: null };
        }
        reads.push({ table, filters: [...filters], columns });
        if (options.staleSchema && table === "expenses" && columns.includes("expense_consolidation_id")) {
          return { data: null, error: { code: "42703", message: "falta una columna de Gastos" } };
        }
        if (table === options.errorTable) return { data: null, error: { code: options.errorCode ?? "PGRST205", message: "synthetic failure" } };
        // Account code lookup is a synthetic seeded account; all domain filters
        // on origins/config/journals are actually applied and observed.
        const data = (rows[table] ?? []).filter(r => table === "accounts" || filters.every(([k,v]) => r[k] === v)).slice(0, limit);
        // Malformación de transporte DESPUÉS de ejecutar la query: no lanzar
        // en el filtro r[k] ni fabricar un rechazo antes del guard del handler.
        return { data: table === "journal_entries" && options.transportEntries !== undefined ? options.transportEntries as Row[] : data, error: null };
      };
      const single = async () => { const r = execute(); return { ...r, data: r.data?.length === 1 ? r.data[0] : null, error: r.error ?? (r.data && r.data.length > 1 ? { code: "PGRST116", message: "multiple" } : null) }; };
      const q = { select: (value: string) => { columns = value; return q; },
        eq: (k:string,v:unknown) => { filters.push([k,v]); return q; }, is: (k:string,v:unknown) => { filters.push([k,v]); return q; },
        limit: (n:number) => { limit=n; return q; },
        update: (value: Row) => { patch=value; return q; }, insert: (value:Row) => { patch=value; return q; },
        maybeSingle: single, single,
        then: (resolve: (r: ReturnType<typeof execute>) => unknown) => Promise.resolve(execute()).then(resolve),
      };
      return q;
    },
  };
  io.client.mockResolvedValue(client);
  io.admin.current = client;
  io.guard.mockImplementation(async () => { if (options.crossMidnight) vi.setSystemTime(new Date("2026-10-21T04:00:00Z")); return null; });
  return { mutations, reads, rpc, upload, remove, original, live };
}
function form(amount = "20.25") {
  const f = new FormData();
  for (const [key,value] of Object.entries({ amount, currency:"USD", fx_rate:"1", category:"otro", scope:"external", method:"cash", note:"gasto sintético" })) f.set(key,value);
  return f;
}
beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers({ toFake:["Date"] }); vi.setSystemTime(new Date("2026-10-21T03:59:59.999Z")); io.post.mockResolvedValue({ ok:true }); io.void.mockResolvedValue({ ok:true }); });
afterEach(() => vi.useRealTimers());

describe("C1 · gastos nuevos y guarda de historia", () => {
  it.each([null, false, 0, ""])("fila de asiento malformada %j no equivale a []", async value => {
    const state=setup({ transportEntries: [value] });
    expect(await updateExpenseAction(expense, {}, form())).toMatchObject({ error: expect.any(String) });
    expect(state.reads.find(r => r.table === "journal_entries")?.filters).toEqual([
      ["tenant_id",tenant],["expense_id",expense],["status","asentado"],["deleted_at",null],
    ]);
    expect(state.mutations).toEqual([]); expect(state.rpc).not.toHaveBeenCalled(); expect(state.upload).not.toHaveBeenCalled();
    expect(io.void).not.toHaveBeenCalled(); expect(io.post).not.toHaveBeenCalled();
  });
  it("una fila válida con fecha histórica coincidente conserva fecha al repostear", async () => {
    const state=setup({ entries: [{ id:"live",tenant_id:tenant,expense_id:expense,source:"expense",status:"asentado",entry_date:"2026-10-20",deleted_at:null }] });
    expect(await updateExpenseAction(expense, {}, form())).toMatchObject({ ok:true });
    expect(state.mutations).toHaveLength(1); expect(io.post).toHaveBeenCalledWith(expect.objectContaining({ entryDate:"2026-10-20" }));
  });
  it("persiste instante capturado antes del guard y asienta su día Caracas", async () => {
    const state = setup({ crossMidnight:true });
    expect(await createExpenseAction({},form())).toMatchObject({ ok:true });
    expect(state.mutations[0].patch).toMatchObject({ occurred_at:"2026-10-21T03:59:59.999Z", amount_usd:20.25 });
    expect(io.post).toHaveBeenCalledWith(expect.objectContaining({ entryDate:"2026-10-20", amountUsd:20.25 }));
  });
  it("cierre del día Caracas bloquea antes de correlativo/evidencia/insert", async () => {
    const state = setup({ settings:[{ tenant_id:tenant, closing_date:"2026-10-20" }] });
    expect(await createExpenseAction({},form())).toMatchObject({ error:expect.stringMatching(/cerrado/) });
    expect(state.rpc).not.toHaveBeenCalled(); expect(state.upload).not.toHaveBeenCalled(); expect(state.mutations).toEqual([]);
  });
  it("no refechar asiento histórico al editar importe", async () => {
    const state=setup();
    expect(await updateExpenseAction(expense,{},form())).toMatchObject({ error:expect.stringMatching(/fecha|hist[oó]ric|gobernad/i) });
    expect(state.mutations).toEqual([]); expect(io.void).not.toHaveBeenCalled(); expect(io.post).not.toHaveBeenCalled();
  });
  it.each(["PGRST205","42P01","PGRST116"])("error %s al leer cierre no significa período abierto", async errorCode => {
    const state=setup({ errorTable:"accounting_settings",errorCode });
    expect(await updateExpenseAction(expense,{},form())).toMatchObject({ error:expect.any(String) });
    expect(state.mutations).toEqual([]); expect(io.void).not.toHaveBeenCalled();
  });
  it("dos asientos vivos no se ocultan mediante limit1", async () => {
    const entry={ id:"a",tenant_id:tenant,expense_id:expense,source:"expense",status:"asentado",entry_date:"2026-10-20",deleted_at:null };
    const state=setup({ entries:[entry,{...entry,id:"b"}] });
    expect(await updateExpenseAction(expense,{},form())).toMatchObject({ error:expect.any(String) });
    expect(state.mutations).toEqual([]); expect(io.void).not.toHaveBeenCalled();
  });
  it("ausencia válida de asiento conserva cierre y autoriza repostear con fecha del origen", async () => {
    const state=setup({ entries:[],settings:[] });
    expect(await updateExpenseAction(expense,{},form())).toMatchObject({ ok:true });
    expect(io.post).toHaveBeenCalledWith(expect.objectContaining({ entryDate:"2026-10-20" }));
    const originRead=state.reads.find(r=>r.table==="expenses");
    expect(originRead?.filters).toEqual(expect.arrayContaining([["id",expense],["tenant_id",tenant],["deleted_at",null]]));
  });
  it("edición descriptiva conserva fecha y no repostea historia", async () => {
    setup();
    expect(await updateExpenseAction(expense,{},form("10.25"))).toMatchObject({ ok:true });
    expect(io.void).not.toHaveBeenCalled(); expect(io.post).not.toHaveBeenCalled();
  });
  it.each([null, "", "  ", true])("importe de origen malformado %j no autoriza reescritura de historia", async amount_usd => {
    const original = { id: expense, tenant_id: tenant, deleted_at: null, expense_code: "G-C1", amount_usd, account_id: "cost", method: "cash", occurred_at: "2026-10-21T02:30:00Z" };
    const state = setup({ origin: [original], entries: [] });
    expect(await updateExpenseAction(expense, {}, form())).toMatchObject({ error: expect.any(String) });
    expect(state.mutations).toEqual([]); expect(io.void).not.toHaveBeenCalled(); expect(io.post).not.toHaveBeenCalled();
  });
});


describe("destino del gasto web", () => {
  const shipment = { id: "envio-64", tenant_id: tenant, deleted_at: null };

  function shippingForm(container = "c64", shipmentId = shipment.id) {
    const data = form("10.25");
    data.set("scope", "shipment");
    data.set("shipment_id", shipmentId);
    data.set("expense_container_id", container);
    return data;
  }

  it("guarda el embarque vigente y solo usa el contenedor para verificarlo", async () => {
    const state = setup({ shipments: [shipment] });
    io.containers.mockResolvedValueOnce({ porEmbarque: { [shipment.id]: "c64" } });
    expect(await createExpenseAction({}, shippingForm())).toMatchObject({ ok: true });
    expect(state.mutations[0].patch.shipment_id).toBe(shipment.id);
    expect(state.mutations[0].patch).not.toHaveProperty("expense_container_id");
  });

  it("rechaza un cruce de contenedor antes del correlativo", async () => {
    const state = setup({ shipments: [shipment] });
    io.containers.mockResolvedValueOnce({ porEmbarque: { [shipment.id]: "c65" } });
    expect(await createExpenseAction({}, shippingForm())).toMatchObject({ error: expect.stringMatching(/pertenece/) });
    expect(state.mutations).toEqual([]);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("una lectura fallida no se interpreta como un embarque sin contenedor", async () => {
    const state = setup({ shipments: [shipment] });
    io.containers.mockResolvedValueOnce(null);
    expect(await createExpenseAction({}, shippingForm("sin-contenedor"))).toMatchObject({ error: expect.stringMatching(/comprobar/) });
    expect(state.mutations).toEqual([]);
  });

  it("permite el embarque confirmado sin consolidación", async () => {
    const state = setup({ shipments: [shipment] });
    io.containers.mockResolvedValueOnce({ porEmbarque: {} });
    expect(await createExpenseAction({}, shippingForm("sin-contenedor"))).toMatchObject({ ok: true });
    expect(state.mutations[0].patch.shipment_id).toBe(shipment.id);
  });

  it("deniega sin consultar embarques cuando no se permite editar Gastos", async () => {
    const state = setup({ shipments: [shipment] });
    io.guard.mockResolvedValueOnce("Edición denegada");
    expect(await createExpenseAction({}, shippingForm())).toMatchObject({ error: "Edición denegada" });
    expect(state.reads).toEqual([]);
    expect(state.mutations).toEqual([]);
  });

  it("rechaza un embarque de otro tenant", async () => {
    const state = setup({ shipments: [{ ...shipment, tenant_id: "otro" }] });
    expect(await createExpenseAction({}, shippingForm())).toMatchObject({ error: expect.stringMatching(/disponible/) });
    expect(state.reads.find(({ table }) => table === "shipments")?.filters).toContainEqual(["tenant_id", tenant]);
    expect(state.mutations).toEqual([]);
  });

  it("permite conservar un embarque histórico que ya no aparece en el selector", async () => {
    const previous = setup().original;
    const state = setup({ origin: [{ ...previous, shipment_id: shipment.id }] });
    const data = shippingForm("");
    expect(await updateExpenseAction(expense, {}, data)).toMatchObject({ ok: true });
    expect(state.mutations[0].patch.shipment_id).toBe(shipment.id);
    expect(state.reads.some(({ table }) => table === "shipments")).toBe(false);
    expect(await updateExpenseAction(expense, {}, shippingForm("", "envio-otro"))).toMatchObject({ error: expect.stringMatching(/contenedor/) });
    expect(state.mutations).toHaveLength(1);
  });
});

describe("destino general de contenedor", () => {
  const consolidation = { id: "c64", tenant_id: tenant, deleted_at: null };

  function containerForm({ client, billable }: { client?: string; billable?: boolean } = {}) {
    const data = form("10.25");
    data.set("scope", "container");
    data.set("expense_consolidation_id", consolidation.id);
    if (client) data.set("expense_client_id", client);
    if (billable) data.set("billable", "true");
    return data;
  }

  it("registra un gasto general sin embarque ni cliente y entrega el asiento habitual", async () => {
    const state = setup({ consolidations: [consolidation] });
    expect(await createExpenseAction({}, containerForm())).toMatchObject({ ok: true });
    expect(state.mutations[0].patch).toMatchObject({
      scope: "container", expense_consolidation_id: consolidation.id, shipment_id: null, expense_client_id: null, billable: false,
    });
    expect(state.rpc.mock.calls.map(([name]) => name)).toEqual(["next_expense_code"]);
    expect(io.post).toHaveBeenCalledOnce();
  });

  it("comprueba la atribución antes de pedir el correlativo", async () => {
    const state = setup({ consolidations: [consolidation] });
    expect(await createExpenseAction({}, containerForm({ client: "cliente-c64" }))).toMatchObject({ ok: true });
    expect(state.rpc.mock.calls.map(([name]) => name)).toEqual(["expense_container_client_matches", "next_expense_code"]);
    expect(state.mutations[0].patch).toMatchObject({ expense_client_id: "cliente-c64", billable: false });
  });

  it("rechaza cliente ajeno y cobro antes de crear el gasto", async () => {
    const state = setup({ consolidations: [consolidation], clientMatch: false });
    expect(await createExpenseAction({}, containerForm({ client: "cliente-ajeno" }))).toMatchObject({ error: expect.any(String) });
    expect(await createExpenseAction({}, containerForm({ billable: true }))).toMatchObject({ fieldErrors: { billable: expect.any(String) } });
    expect(state.rpc.mock.calls.map(([name]) => name)).toEqual(["expense_container_client_matches"]);
    expect(state.upload).not.toHaveBeenCalled();
    expect(state.mutations).toEqual([]);
    expect(io.post).not.toHaveBeenCalled();
  });

  it("rechaza contenedor ajeno y esquema sin 0580 sin correlativo", async () => {
    const foreign = setup({ consolidations: [{ ...consolidation, tenant_id: "otro" }] });
    expect(await createExpenseAction({}, containerForm())).toMatchObject({ error: expect.any(String) });
    expect(foreign.rpc).not.toHaveBeenCalled();
    const stale = setup({ staleSchema: true });
    expect(await createExpenseAction({}, containerForm())).toMatchObject({ error: expect.stringMatching(/todavía no está disponible/) });
    expect(stale.rpc).not.toHaveBeenCalled();
    expect(await createExpenseAction({}, form())).toMatchObject({ ok: true });
    expect(stale.mutations).toHaveLength(1);
  });

  it("conserva el recibo si la respuesta del alta se pierde", async () => {
    const state = setup({ consolidations: [consolidation], lostInsert: true });
    const data = containerForm();
    data.set("receipt", new File(["recibo ficticio"], "recibo.png", { type: "image/png" }));
    expect(await createExpenseAction({}, data)).toMatchObject({ error: "se perdió la respuesta del alta" });
    expect(state.upload).toHaveBeenCalledOnce();
    expect(state.mutations[0].patch).toHaveProperty("receipt_path", "tenant-c1/actor-c1/G-2026-0001.png");
    expect(state.remove).not.toHaveBeenCalled();
  });

  it("conserva la atribución histórica al editar con el mismo destino", async () => {
    const previous = setup().original;
    const state = setup({ origin: [{ ...previous, scope: "container", expense_consolidation_id: consolidation.id, expense_client_id: "cliente-histórico" }], clientMatch: false });
    expect(await updateExpenseAction(expense, {}, containerForm({ client: "cliente-histórico" }))).toMatchObject({ ok: true });
    expect(state.rpc).not.toHaveBeenCalled();
    expect(state.mutations[0]?.patch).toMatchObject({ expense_consolidation_id: consolidation.id, expense_client_id: "cliente-histórico" });
  });
});
