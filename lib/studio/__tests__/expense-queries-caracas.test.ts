// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computeExpenseKpis, listMonthExpensesForExport, listExpenseContainersForPicker, listTenantExpenses, listShipmentsForPicker, sumMyExpensesTodayUsd } from "../expense-queries";

const STUDIO = "tenant-studio", PORTAL = "tenant-portal";
type Row = { id: string; tenant_id: string; occurred_at: string; amount_usd: number; scope: string; deleted_at: string | null; consolidations?: { ref: string; container_no?: string | null; notes?: string | null }; shipments?: { code: string } };
/** Ejecuta filtros/paginación sobre filas sintéticas; el agregador real no se simula. */
function db(rows: Row[], pageLimit = Infinity) {
  return { from: () => {
    const predicates: ((r: Row) => boolean)[] = [];
    let lower = 0, upper = Infinity;
    const q = {
      select: () => q, order: () => q,
      is: (key: keyof Row, value: unknown) => { predicates.push(r => r[key] === value); return q; },
      eq: (key: keyof Row, value: unknown) => { predicates.push(r => r[key] === value); return q; },
      gte: (key: keyof Row, value: string) => { predicates.push(r => String(r[key]) >= value); return q; },
      lt: (key: keyof Row, value: string) => { predicates.push(r => String(r[key]) < value); return q; },
      range: (from: number, to: number) => { lower = from; upper = to + 1; return q; },
      limit: (n: number) => { upper = n; return q; },
      then: (resolve: (result: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: rows.filter(r => predicates.every(p => p(r))).slice(lower, Math.min(upper, lower + pageLimit)), error: null }).then(resolve),
    };
    return q;
  } } as unknown as SupabaseClient;
}
const row = (id: string, occurred_at: string, amount_usd: number, scope = "shipment"): Row => ({ id, tenant_id: STUDIO, occurred_at, amount_usd, scope, deleted_at: null });
afterEach(() => vi.useRealTimers());

describe("C1 · gastos en intervalos Caracas", () => {
  it("hoy incluye inicio y excluye fin/futuro sin depender del TZ del proceso", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T02:30:00Z"));
    const client = db([
      row("prev", "2026-10-20T03:59:59.999Z", 1000),
      row("start", "2026-10-20T04:00:00.000Z", 10.25),
      row("end-1", "2026-10-21T03:59:59.999Z", 20.25),
      row("end", "2026-10-21T04:00:00.000Z", 2000),
      row("future", "2026-10-25T12:00:00.000Z", 4000),
    ]);
    // Conserva el redondeo histórico del KPI, no redefine importes.
    expect(await sumMyExpensesTodayUsd(client)).toEqual({ total: 31, count: 2 });
  });
  it("mes actual y mes explícito usan ambos límites para lista, export y KPI", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-01T02:30:00Z"));
    const client = db([
      row("prev", "2026-10-01T03:59:59.999Z", 1000),
      row("start", "2026-10-01T04:00:00.000Z", 10.25),
      row("end-1", "2026-11-01T03:59:59.999Z", 20.25),
      row("end", "2026-11-01T04:00:00.000Z", 2000),
    ]);
    expect((await listTenantExpenses(client, { scope: "shipment" })).map(r => r.id)).toEqual(["start", "end-1"]);
    expect((await listMonthExpensesForExport(client, "2026-10")).map(r => r.id)).toEqual(["start", "end-1"]);
    expect(await computeExpenseKpis(client, "2026-10")).toEqual({ shipmentTotalUsd: 31, externalTotalUsd: 0, containerTotalUsd: 0, count: 2 });
  });
  it.each(["2026-13", "2026-00", "2026-2", "", "2026-02-30"])("mes inválido no se normaliza: %j", async month => {
    await expect(listMonthExpensesForExport(db([]), month)).rejects.toThrow();
  });
});


it("el selector de gastos conserva embarques anteriores a los 200 más recientes", async () => {
  const records = Array.from({ length: 202 }, (_, index) =>
    row(`envio-${index}`, "2026-10-20T04:00:00.000Z", 0),
  );
  const client = db([
    { ...row("portal-ajeno", "2026-10-20T04:00:00.000Z", 0), tenant_id: PORTAL },
    ...records,
    { ...row("eliminado", "2026-10-20T04:00:00.000Z", 0), deleted_at: "2026-12-10" },
  ], 100);
  const result = await listShipmentsForPicker(client, STUDIO);
  expect(result).toHaveLength(202);
  expect(result.at(-1)?.id).toBe("envio-201");
});

it("separa el total y exporta el rótulo visible del contenedor de los gastos históricos", async () => {
  const timestamp = "2026-10-21T04:00:00Z";
  const client = db([
    { ...row("gasto-c", timestamp, 10, "container"), consolidations: { ref: "DTD-CONSOL-0064", notes: "Carga · contenedor DTD #64 · ddp", container_no: null } },
    { ...row("gasto-e", timestamp, 20, "shipment"), shipments: { code: "DTD-A001" } },
    row("gasto-o", timestamp, 30, "external"),
    { ...row("gasto-anulado", timestamp, 40, "container"), deleted_at: timestamp },
  ]);
  expect(await computeExpenseKpis(client, "2026-10")).toEqual({
    shipmentTotalUsd: 20, externalTotalUsd: 30, containerTotalUsd: 10, count: 3,
  });
  expect(await listMonthExpensesForExport(client, "2026-10")).toMatchObject([
    { id: "gasto-c", scope: "container", container_ref: "DDP 64", shipment_code: null },
    { id: "gasto-e", scope: "shipment", container_ref: null, shipment_code: "DTD-A001" },
    { id: "gasto-o", scope: "external", container_ref: null, shipment_code: null },
  ]);
});

describe("atribución de clientes para el gasto general", () => {
  type FixtureRow = Record<string, unknown>;
  function fixture(clients: FixtureRow[], { brokenClientRead = false } = {}) {
    const created_at = "2026-12-01T12:00:00Z";
    const tablas: Record<string, FixtureRow[]> = {
      clients,
      shipments: [
        { id: "embarque-a", code: "DTD-A116-01", client_markbox: "DTD-A116", client_name: "Cliente A", shipment_service: "puerta_a_puerta_DDP", tenant_id: STUDIO, deleted_at: null },
        { id: "embarque-portal", code: "DTD-A116-02", client_markbox: "DTD-A116", tenant_id: PORTAL, deleted_at: null },
      ],
      consolidation_items: [
        { id: "asignacion-ajena", shipment_id: "embarque-a", consolidation_id: "contenedor-portal", tenant_id: PORTAL, created_at: "2026-12-02T12:00:00Z" },
        { id: "asignacion-1", shipment_id: "embarque-a", consolidation_id: "contenedor-64", tenant_id: STUDIO, created_at },
        { id: "asignacion-2", shipment_id: "embarque-b", consolidation_id: "contenedor-64", tenant_id: STUDIO, created_at },
      ],
      consolidations: [
        { id: "contenedor-64", ref: "DTD-CONSOL-0064", container_no: null, notes: "Carga · contenedor DTD #64 · ddp", tenant_id: STUDIO, created_at, deleted_at: null },
        { id: "contenedor-65", ref: "ffffffff-ffff-4fff-8fff-ffffffffffff", container_no: null, notes: "Carga · contenedor DTD #63 · fcl", tenant_id: STUDIO, created_at, deleted_at: null },
        { id: "contenedor-portal", ref: "DTD-CONSOL-0070", container_no: null, notes: null, tenant_id: PORTAL, created_at, deleted_at: null },
      ],
    };
    const lecturasCliente: { from: number; projection: string }[] = [];
    const tenants: { table: string; value: unknown }[] = [];
    const client = {
      from(table: string) {
        const filters: ((row: FixtureRow) => boolean)[] = [];
        let offset = 0, end = Infinity, projection = "";
        const q = {
          select: (columns: string) => { projection = columns; return q; },
          order: () => q,
          in: (key: string, values: readonly unknown[]) => {
            filters.push((row) => values.includes(row[key]));
            return q;
          },
          eq: (key: string, value: unknown) => {
            if (key === "tenant_id") tenants.push({ table, value });
            filters.push((row) => row[key] === value);
            return q;
          },
          is: (key: string, value: unknown) => {
            filters.push((row) => row[key] === value);
            return q;
          },
          range: (from: number, to: number) => { offset = from; end = to + 1; return q; },
          then: (resolve: (res: { data: FixtureRow[] | null; error: unknown }) => unknown) => {
            if (table === "clients") {
              lecturasCliente.push({ from: offset, projection });
              if (offset && brokenClientRead) return Promise.resolve({ data: null, error: { message: "error sintético de página" } }).then(resolve);
              end = Math.min(end, offset + 2);
            }
            const projected = tablas[table].filter((row) => filters.every((filter) => filter(row))).slice(offset, end)
              .map((row) => Object.fromEntries(projection.split(",").map((key) => [key.trim(), row[key.trim()]])));
            return Promise.resolve({ data: projected, error: null }).then(resolve);
          },
        };
        return q;
      },
    };
    return { client: client as unknown as SupabaseClient, lecturasCliente, tenants };
  }
  const shipments = [
    { id: "embarque-a", code: "DTD-A116-01", status: "in_transit", client_markbox: "DTD-A116", client_name: "Cliente A", shipment_service: "puerta_a_puerta_DDP" as const },
    { id: "embarque-b", code: "DTD-B202-01", status: "in_transit", client_markbox: "  dtd-b202  ", client_name: "Cliente B", shipment_service: "puerta_a_puerta_DDP" as const },
  ];
  const ficha = (id: string, markbox: string, extras: FixtureRow = {}) =>
    ({ id, markbox, tenant_id: STUDIO, deleted_at: null, merged_into_client_id: null, ...extras });

  it("encuentra marcas históricas y descarta una marca ambigua aun en páginas distintas", async () => {
    const { client, lecturasCliente } = fixture([
      ficha("01", " dtd-a116 "),
      ficha("02", "DTD-B202"),
      ficha("03", "  dtd-b202 "),
      ficha("04", "DTD-B202", { merged_into_client_id: "02" }),
      ficha("05", "DTD-A116", { deleted_at: "2026-12-05T12:00:00Z" }),
      ficha("06", "DTD-A116", { merged_into_client_id: "01" }),
    ]);
    const picker = await listExpenseContainersForPicker(client, shipments, STUDIO, true);
    expect(picker?.clientsByContainer).toEqual({ "contenedor-64": [{ id: "01", markbox: "DTD-A116" }] });
    expect(lecturasCliente).toEqual([
      { from: 0, projection: "id, markbox" },
      { from: 2, projection: "id, markbox" },
      { from: 3, projection: "id, markbox" },
    ]);
  });

  it("conserva contenedores y oculta la atribución cuando falta una página de clientes", async () => {
    const { client } = fixture([ficha("01", "DTD-A116"), ficha("02", "DTD-B202")], { brokenClientRead: true });
    const picker = await listExpenseContainersForPicker(client, shipments, STUDIO, true);
    expect(picker?.containers.map(({ id }) => id)).toEqual(["contenedor-64", "contenedor-65"]);
    expect(picker?.clientsByContainer).toEqual({});
  });

  it("omite el catálogo cuando ningún embarque asignado tiene una marca elegible", async () => {
    const { client, lecturasCliente } = fixture([ficha("01", "DTD-A116")]);
    const picker = await listExpenseContainersForPicker(client, [
      { ...shipments[0], client_markbox: "  dtd-0000 " },
      { ...shipments[1], id: "embarque-suelto" },
    ], STUDIO, true);
    expect(picker?.clientsByContainer).toEqual({});
    expect(lecturasCliente).toEqual([]);
  });

  it("una sesión con Studio y Portal solo cruza registros del tenant efectivo de Studio", async () => {
    const { client, tenants } = fixture([
      ficha("01", "  dtd-a116  "),
      ficha("02", "DTD-A116", { tenant_id: PORTAL }),
    ]);
    const visible = await listShipmentsForPicker(client, STUDIO);
    expect(visible.map(({ id }) => id)).toEqual(["embarque-a"]);
    const picker = await listExpenseContainersForPicker(client, visible, STUDIO, true);
    expect(picker?.containerByShipment).toEqual({ "embarque-a": "contenedor-64" });
    expect(picker?.containers.map(({ id }) => id)).toEqual(["contenedor-64", "contenedor-65"]);
    expect(picker?.containers.map(({ label }) => label)).toEqual(["DDP 64", "FCL 63"]);
    expect(picker?.containers.map(({ label }) => label).join(" ")).not.toMatch(/DTD-CONSOL|ffffffff-ffff-4fff-8fff-ffffffffffff/);
    expect(picker?.clientsByContainer).toEqual({ "contenedor-64": [{ id: "01", markbox: "DTD-A116" }] });
    const tables = [...new Set(tenants.map(({ table }) => table))].sort();
    expect(tables).toEqual(["clients", "consolidation_items", "consolidations", "shipments"]);
    expect(tenants.every(({ value }) => value === STUDIO)).toBe(true);
  });

  it("sin tenant efectivo no hace consultas de catálogo", async () => {
    const { client, tenants, lecturasCliente } = fixture([ficha("01", "DTD-A116")]);
    const from = vi.spyOn(client, "from");
    expect(await listExpenseContainersForPicker(client, shipments, null, true)).toBeNull();
    expect(from).not.toHaveBeenCalled();
    expect(tenants).toEqual([]);
    expect(lecturasCliente).toEqual([]);
  });
});
