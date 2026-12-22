// @vitest-environment node
/**
 * SDD-0739 · Bloqueo 1 de la revisión: móvil no puede duplicar el asiento al
 * editar (método, monto, etc.) un gasto bill_created / bill_linked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const io = vi.hoisted(() => ({
  client: vi.fn(),
  admin: { current: null as unknown },
  account: vi.fn(async () => "acct-cost"),
  post: vi.fn(),
  void: vi.fn(),
  revalidate: vi.fn(),
  role: vi.fn(async () => "accounting"),
}));
vi.mock("@/lib/db/server", () => ({ createClient: io.client }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => io.admin.current }));
vi.mock("@/lib/studio/rbac-guard", async (orig) => ({
  ...(await orig<typeof import("@/lib/studio/rbac-guard")>()),
  getStudioRole: io.role,
}));
vi.mock("@/lib/studio/expense-queries", () => ({ resolveExpenseAccountId: io.account }));
vi.mock("@/lib/studio/accounting/expense-posting", () => ({
  syncExpenseEntry: io.post,
  voidExpenseEntriesForExpense: io.void,
}));
vi.mock("next/cache", () => ({ revalidatePath: io.revalidate }));

import { updateExpenseAction } from "../actions";

const T = "10000000-0000-4000-8000-000000000001";
const U = "20000000-0000-4000-8000-000000000001";
const G = "30000000-0000-4000-8000-000000000001";
const A = "40000000-0000-4000-8000-000000000001";
const BILL = "60000000-0000-4000-8000-000000000001";
type Row = Record<string, unknown>;

function setup(options: {
  origin?: Row;
  bill?: Row | null;
  entries?: Row[];
} = {}) {
  const updates: Row[] = [];
  const reads: { table: string; filters: [string, unknown][] }[] = [];
  const original: Row = {
    id: G, tenant_id: T, user_id: U, deleted_at: null, expense_code: "EXP-fixture",
    receipt_path: null, amount_usd: 25, account_id: A, method: "cash",
    occurred_at: "2026-10-21T02:30:00.000Z", scope: "external", shipment_id: null,
    amount: 25, currency: "USD", fx_rate: 1,
    ...options.origin,
  };
  const bill = options.bill === undefined
    ? { id: BILL, tenant_id: T, status: "pendiente", deleted_at: null }
    : options.bill;
  const rows: Record<string, Row[]> = {
    accounting_settings: [{ tenant_id: T, closing_date: null }],
    expenses: [original],
    supplier_bills: bill ? [bill] : [],
    journal_entries: options.entries ?? [{
      id: "50000000-0000-4000-8000-000000000001", tenant_id: T, expense_id: G,
      source: "expense", entry_date: "2026-10-20", status: "asentado", deleted_at: null,
    }],
  };
  const project = (row: Row, columns: string): Row =>
    columns === "*" ? { ...row } : Object.fromEntries(
      columns.split(",").map((k) => k.trim()).map((k) => [k, row[k]]),
    );
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: U } }, error: null }) },
    rpc: async (name: string) => {
      if (name === "get_user_tenant_id") return { data: T, error: null };
      return { data: null, error: { message: `rpc inesperada ${name}` } };
    },
    storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) },
    from(table: string) {
      let columns = "*";
      let max = Infinity;
      let patch: Row | null = null;
      const filters: [string, unknown][] = [];
      const execute = () => {
        if (patch) {
          updates.push(patch);
          return { data: [{ ...original, ...patch }], error: null };
        }
        reads.push({ table, filters: [...filters] });
        return {
          data: (rows[table] ?? [])
            .filter((row) => filters.every(([k, v]) => row[k] === v))
            .slice(0, max)
            .map((row) => project(row, columns)),
          error: null,
        };
      };
      const single = async () => {
        const res = execute();
        return { data: res.data[0] ?? null, error: res.error };
      };
      const query = {
        select(value: string) { columns = value; return query; },
        eq(key: string, value: unknown) { filters.push([key, value]); return query; },
        is(key: string, value: unknown) { filters.push([key, value]); return query; },
        limit(value: number) { max = value; return query; },
        insert(value: Row) { patch = value; return query; },
        update(value: Row) { patch = value; return query; },
        maybeSingle: single,
        single,
        then(resolve: (value: unknown) => unknown, reject?: (e: unknown) => unknown) {
          return Promise.resolve().then(() => execute()).then(resolve, reject);
        },
      };
      return query;
    },
  };
  io.client.mockResolvedValue(client);
  io.admin.current = client;
  io.account.mockImplementation(async () => A);
  return { updates, reads, original };
}

function form(values: Record<string, string> = {}) {
  const data = new FormData();
  Object.entries({
    amount: "25", currency: "USD", fx_rate: "1", category: "taxi", method: "cash",
    note: "Traslado", location: "Sitio", billable: "false", ...values,
  }).forEach(([k, v]) => data.set(k, v));
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  io.account.mockResolvedValue("acct-cost");
  io.post.mockResolvedValue(undefined);
  io.void.mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe("SDD-0739 · móvil no duplica el asiento de un gasto con CxP", () => {
  it.each(["bill_created", "bill_linked"] as const)(
    "editar el método de un gasto %s no anula ni reposta asiento de gasto",
    async (mode) => {
      const context = setup({
        origin: {
          billing_mode: mode,
          supplier_id: "70000000-0000-4000-8000-000000000001",
          supplier_bill_id: BILL,
        },
        bill: { id: BILL, tenant_id: T, status: "pendiente", deleted_at: null },
      });
      const res = await updateExpenseAction(G, {}, form({ method: "transfer" }));
      expect(res).toMatchObject({ ok: true });
      expect(context.updates).toHaveLength(1);
      expect(context.updates[0]).toMatchObject({ method: "transfer" });
      expect(io.void).not.toHaveBeenCalled();
      expect(io.post).not.toHaveBeenCalled();
    },
  );

  it("un gasto pagado normal sí reposta y pasa billing_mode/supplier_bill_id", async () => {
    const context = setup({
      origin: { billing_mode: "paid", supplier_bill_id: null },
      bill: null,
    });
    await expect(updateExpenseAction(G, {}, form({ method: "transfer" }))).resolves.toMatchObject({ ok: true });
    expect(context.updates).toHaveLength(1);
    expect(io.void).toHaveBeenCalledOnce();
    expect(io.post).toHaveBeenCalledWith(expect.objectContaining({
      billingMode: "paid",
      supplierBillId: null,
    }));
  });

  it("con CxP viva bloquea cambios de monto, scope, embarque o contenedor", async () => {
    const context = setup({
      origin: {
        billing_mode: "bill_linked",
        supplier_id: "70000000-0000-4000-8000-000000000001",
        supplier_bill_id: BILL,
        scope: "shipment",
        shipment_id: "80000000-0000-4000-8000-000000000001",
        amount: 25,
        currency: "USD",
      },
      bill: { id: BILL, tenant_id: T, status: "parcial", deleted_at: null },
    });
    expect(await updateExpenseAction(G, {}, form({ amount: "30" })))
      .toMatchObject({ error: expect.stringMatching(/CxP viva/) });
    expect(context.updates).toEqual([]);
    expect(io.post).not.toHaveBeenCalled();
    expect(io.void).not.toHaveBeenCalled();

    // La app móvil no manda shipment_id: el scope inferido external rompería la atribución.
    expect(await updateExpenseAction(G, {}, form()))
      .toMatchObject({ error: expect.stringMatching(/CxP viva/) });
    expect(context.updates).toEqual([]);
  });
});
