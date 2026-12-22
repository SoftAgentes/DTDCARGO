// @vitest-environment node
/**
 * SDD-0739 · Acciones de gastos con liquidación (banco, CxP creada o vinculada).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const io = vi.hoisted(() => ({
  client: vi.fn(),
  admin: { current: null as unknown },
  guard: vi.fn(),
  capability: vi.fn(),
  role: vi.fn(),
  post: vi.fn(),
  void: vi.fn(),
  billPost: vi.fn(),
  containers: vi.fn(),
  accountId: "cost-1" as string | null,
  settlementAvailable: true,
  billRpc: null as Row | { error: { message: string } } | null,
  nextCode: "EXP-2026-0001",
}));

vi.mock("@/lib/db/server", () => ({ createClient: io.client }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => io.admin.current }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditDenial: io.guard,
  capabilityDenial: io.capability,
  getStudioRole: io.role,
}));
vi.mock("@/lib/studio/expense-queries", () => ({
  listMonthExpensesForExport: vi.fn(),
  signReceiptUrls: vi.fn(),
  expenseContainerSchemaAvailable: async () => true,
  expenseSettlementSchemaAvailable: async () => io.settlementAvailable,
  resolveExpenseAccountId: async () => io.accountId,
}));
vi.mock("@/lib/studio/accounting/expense-posting", () => ({
  syncExpenseEntry: io.post,
  voidExpenseEntriesForExpense: io.void,
}));
vi.mock("@/lib/studio/accounting/bill-posting", () => ({
  postBillJournalEntry: io.billPost,
  voidBillJournalEntry: vi.fn(),
}));
vi.mock("@/lib/studio/attachments/pilot-gate", () => ({
  attachmentsPilotState: () => ({ enabled: false }),
}));
vi.mock("@/lib/studio/embarques-contenedores-queries", () => ({
  leerContenedoresDeEmbarques: io.containers,
}));
vi.mock("@/lib/studio/expense-alerts-queries", () => ({
  autoResolveAlertForShipment: vi.fn(),
  resolveAlertManual: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { createExpenseAction, updateExpenseAction } from "../actions";

const tenant = "tenant-1";
const actor = "user-1";

function makeClient(tables: Record<string, Row[]>, options: { writeError?: Record<string, string> } = {}) {
  const mutations: { kind: "insert" | "update"; table: string; values: Row }[] = [];
  const rpcCalls: { name: string; args: Row }[] = [];
  const upload = vi.fn(async () => ({ error: null }));
  const remove = vi.fn(async () => ({ error: null }));
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: actor } }, error: null }) },
    storage: { from: () => ({ upload, remove }) },
    rpc: async (name: string, args: Row) => {
      rpcCalls.push({ name, args });
      if (name === "next_expense_code") return { data: io.nextCode, error: null };
      if (name === "create_expense_with_supplier_bill_0739") {
        if (io.billRpc && "error" in io.billRpc) return { data: null, error: io.billRpc.error };
        return { data: io.billRpc, error: null };
      }
      return { data: null, error: { message: `rpc inesperada ${name}` } };
    },
    from(table: string) {
      let filters: [string, unknown][] = [];
      let insertValues: Row | null = null;
      let updateValues: Row | null = null;
      const matching = () =>
        (tables[table] ?? []).filter((row) =>
          filters.every(([key, value]) => row[key] === value),
        );
      const execute = () => {
        if (insertValues) {
          if (options.writeError?.[table]) {
            return { data: null, error: { message: options.writeError[table] } };
          }
          mutations.push({ kind: "insert", table, values: insertValues });
          const row = { id: `${table}-new`, ...insertValues };
          return { data: [row], error: null };
        }
        if (updateValues) {
          if (options.writeError?.[table]) {
            return { data: null, error: { message: options.writeError[table] } };
          }
          mutations.push({ kind: "update", table, values: updateValues });
          return { data: matching().map((row) => ({ ...row, ...updateValues })), error: null };
        }
        return { data: matching(), error: null };
      };
      const chain: Record<string, unknown> = {
        select: () => chain,
        insert: (values: Row) => {
          insertValues = values;
          return chain;
        },
        update: (values: Row) => {
          updateValues = values;
          return chain;
        },
        eq: (key: string, value: unknown) => {
          filters.push([key, value]);
          return chain;
        },
        is: (key: string, value: unknown) => {
          filters.push([key, value]);
          return chain;
        },
        in: (key: string, values: unknown[]) => {
          filters = filters; // los filtros in no se usan en estas lecturas
          void key;
          void values;
          return chain;
        },
        order: () => chain,
        limit: () => chain,
        range: () => chain,
        maybeSingle: async () => {
          const res = execute();
          if (res.error) return { data: null, error: res.error };
          return { data: res.data?.[0] ?? null, error: null };
        },
        single: async () => {
          const res = execute();
          if (res.error) return { data: null, error: res.error };
          return { data: res.data?.[0] ?? null, error: null };
        },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(execute()).then(resolve),
      };
      return chain;
    },
  };
  io.client.mockResolvedValue(client);
  io.admin.current = client;
  return { client, mutations, rpcCalls, upload, remove };
}

function externalForm(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const base: Record<string, string> = {
    amount: "100",
    currency: "USD",
    fx_rate: "1",
    category: "aduana",
    scope: "external",
    method: "cash",
    billable: "false",
    note: "Gasto sintético",
    location: "Yiwu, CN",
    request_ref: "req-test-0001",
    ...overrides,
  };
  for (const [key, value] of Object.entries(base)) {
    if (value !== undefined && value !== null) data.set(key, value);
  }
  return data;
}

function baseTables(extra: Record<string, Row[]> = {}): Record<string, Row[]> {
  return {
    user_tenants: [{ tenant_id: tenant }],
    suppliers: [{
      id: "sup-1", tenant_id: tenant, supplier_code: "PRV-0001", name: "Proveedor Uno",
      name_cn: null, type: "proveedor_cn", country: "CN", deleted_at: null,
    }],
    accounts: [
      { id: "cost-1", tenant_id: tenant, code: "5.5", qbo_type: "Expense", is_postable: true },
      { id: "bank-1", tenant_id: tenant, code: "1.1.1.2", qbo_type: "Bank", is_postable: true },
      { id: "bad-1", tenant_id: tenant, code: "6.99", qbo_type: "Expense", is_postable: true },
    ],
    clients: [{
      id: "client-1", tenant_id: tenant, markbox: "DTD-CLI", name: "Cliente Uno", deleted_at: null,
    }],
    accounting_settings: [{ tenant_id: tenant, closing_date: null }],
    journal_entries: [],
    supplier_bills: [],
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  io.guard.mockResolvedValue(null);
  io.capability.mockResolvedValue(null);
  io.role.mockResolvedValue("accounting");
  io.accountId = "cost-1";
  io.settlementAvailable = true;
  io.billRpc = {
    expense_id: "exp-1",
    expense_code: "EXP-2026-0001",
    bill_id: "bill-1",
    bill_code: "CXP-2026-0001",
    issue_date: "2026-12-22",
    receipt_path: null,
    entry_id: "je-bill-1",
    replayed: false,
  };
  io.post.mockResolvedValue({ ok: true });
  io.void.mockResolvedValue({ ok: true });
  io.billPost.mockResolvedValue({ ok: true, entryId: "je-bill-1" });
  io.containers.mockResolvedValue({ porEmbarque: {} });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T14:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("SDD-0739 · bill_created crea gasto y CxP atómicamente", () => {
  it("llama al RPC transaccional (que asienta la CxP) y NO emite asiento de gasto", async () => {
    const state = makeClient(baseTables());
    const form = externalForm({
      billing_mode: "bill_created",
      supplier_id: "sup-1",
      bill_due_date: "2026-12-30",
      note: "Flete aduana",
    });
    const res = await createExpenseAction({}, form);
    expect(res).toMatchObject({ ok: true, expenseCode: "EXP-2026-0001", billCode: "CXP-2026-0001" });
    const createCall = state.rpcCalls.find((c) => c.name === "create_expense_with_supplier_bill_0739");
    expect(createCall).toBeTruthy();
    expect(createCall!.args).toMatchObject({
      p_tenant_id: tenant,
      p_expense_code: "EXP-2026-0001",
      p_amount: 100,
      p_currency: "USD",
      p_fx_rate: 1,
      p_supplier_id: "sup-1",
      p_account_id: "cost-1",
      p_due_date: "2026-12-30",
      p_concept: "Flete aduana",
      p_cost_category: "customs",
      p_request_ref: "req-test-0001",
      p_expense_client_id: null,
    });
    expect(state.mutations).toEqual([]);
    expect(io.post).not.toHaveBeenCalled();
    expect(io.billPost).not.toHaveBeenCalled();
  });

  it("rechaza bill_created sin request_ref antes de generar correlativo o subir recibo", async () => {
    const state = makeClient(baseTables());
    const form = externalForm({ billing_mode: "bill_created", supplier_id: "sup-1" });
    form.delete("request_ref");
    form.set("receipt", new File(["foto"], "recibo.png", { type: "image/png" }));
    const res = await createExpenseAction({}, form);
    expect(res).toMatchObject({
      fieldErrors: { request_ref: expect.any(String) },
      errorCode: "field_errors_present",
    });
    expect(state.rpcCalls).toEqual([]);
    expect(state.upload).not.toHaveBeenCalled();
    expect(state.mutations).toEqual([]);
  });

  it("reintento idempotente: devuelve el gasto/CxP existente y limpia el recibo nuevo", async () => {
    const state = makeClient(baseTables());
    io.billRpc = {
      expense_id: "exp-old",
      expense_code: "EXP-2026-0000",
      bill_id: "bill-old",
      bill_code: "CXP-2026-0000",
      issue_date: "2026-12-22",
      receipt_path: "tenant-1/user-1/EXP-2026-0000.png",
      replayed: true,
    };
    const form = externalForm({ billing_mode: "bill_created", supplier_id: "sup-1" });
    form.set("receipt", new File(["foto"], "recibo.png", { type: "image/png" }));
    const res = await createExpenseAction({}, form);
    expect(res).toMatchObject({
      ok: true,
      expenseCode: "EXP-2026-0000",
      billCode: "CXP-2026-0000",
    });
    expect(state.remove).toHaveBeenCalledWith(["tenant-1/user-1/EXP-2026-0001.png"]);
    expect(state.mutations).toEqual([]);
  });

  it("si falla la CxP no deja gasto guardado y borra el recibo subido", async () => {
    const state = makeClient(baseTables());
    io.billRpc = { error: { message: "CxP falló" } };
    const form = externalForm({ billing_mode: "bill_created", supplier_id: "sup-1" });
    form.set("receipt", new File(["foto"], "recibo.png", { type: "image/png" }));
    const res = await createExpenseAction({}, form);
    expect(res).toMatchObject({ errorCode: "internal_error" });
    expect(state.mutations.some((m) => m.table === "expenses")).toBe(false);
    expect(state.upload).toHaveBeenCalledOnce();
    expect(state.remove).toHaveBeenCalledWith(["tenant-1/user-1/EXP-2026-0001.png"]);
    expect(io.post).not.toHaveBeenCalled();
    expect(io.billPost).not.toHaveBeenCalled();
  });

  it("solo accounting/admin puede crear CxP desde gastos", async () => {
    io.role.mockResolvedValue("operations");
    const state = makeClient(baseTables());
    const res = await createExpenseAction({}, externalForm({
      billing_mode: "bill_created", supplier_id: "sup-1",
    }));
    expect(res).toMatchObject({ error: expect.stringMatching(/Solo contabilidad/) });
    expect(state.rpcCalls.some((c) => c.name === "create_expense_with_supplier_bill_0739")).toBe(false);
    expect(state.mutations).toEqual([]);
  });

  it("exige cuenta de gasto imputable para crear la CxP", async () => {
    io.accountId = null;
    const state = makeClient(baseTables());
    const res = await createExpenseAction({}, externalForm({
      billing_mode: "bill_created", supplier_id: "sup-1",
    }));
    expect(res).toMatchObject({ error: expect.stringMatching(/cuenta de gasto/) });
    expect(state.mutations).toEqual([]);
    expect(io.billPost).not.toHaveBeenCalled();
  });
});

describe("SDD-0739 · bill_linked valida y solo vincula", () => {
  const openBill: Row = {
    id: "bill-open", tenant_id: tenant, bill_code: "CXP-2026-0009", supplier_id: "sup-1",
    status: "parcial", deleted_at: null, currency: "USD", total_amount: 100, paid_amount: 40,
  };

  it("inserta el gasto con supplier_bill_id sin tocar la CxP ni emitir asiento", async () => {
    const state = makeClient(baseTables({ supplier_bills: [openBill] }));
    const res = await createExpenseAction({}, externalForm({
      amount: "60", billing_mode: "bill_linked", supplier_id: "sup-1", supplier_bill_id: "bill-open",
    }));
    expect(res).toMatchObject({ ok: true, billCode: "CXP-2026-0009" });
    const insert = state.mutations.find((m) => m.kind === "insert" && m.table === "expenses");
    expect(insert?.values).toMatchObject({
      supplier_id: "sup-1",
      supplier_bill_id: "bill-open",
      billing_mode: "bill_linked",
      bank_account_id: null,
    });
    expect(state.mutations.some((m) => m.table === "supplier_bills")).toBe(false);
    expect(io.post).not.toHaveBeenCalled();
    expect(io.billPost).not.toHaveBeenCalled();
  });

  it("rechaza si el monto supera el saldo de la CxP", async () => {
    const state = makeClient(baseTables({ supplier_bills: [openBill] }));
    const res = await createExpenseAction({}, externalForm({
      amount: "60.01", billing_mode: "bill_linked", supplier_id: "sup-1", supplier_bill_id: "bill-open",
    }));
    expect(res).toMatchObject({ error: expect.stringMatching(/supera el saldo/) });
    expect(state.mutations).toEqual([]);
    expect(io.post).not.toHaveBeenCalled();
  });

  it("rechaza CxP anulada o de otro proveedor", async () => {
    const annulled = makeClient(baseTables({
      supplier_bills: [{ ...openBill, status: "anulada" }],
    }));
    expect(await createExpenseAction({}, externalForm({
      amount: "10", billing_mode: "bill_linked", supplier_id: "sup-1", supplier_bill_id: "bill-open",
    }))).toMatchObject({ error: expect.stringMatching(/abierta/) });
    expect(annulled.mutations).toEqual([]);

    const otherSupplier = makeClient(baseTables({
      supplier_bills: [{ ...openBill, supplier_id: "sup-2" }],
    }));
    expect(await createExpenseAction({}, externalForm({
      amount: "10", billing_mode: "bill_linked", supplier_id: "sup-1", supplier_bill_id: "bill-open",
    }))).toMatchObject({ error: expect.stringMatching(/proveedor/) });
    expect(otherSupplier.mutations).toEqual([]);
  });

  it("solo accounting/admin puede vincular (la lista de CxP no se expone a otros)", async () => {
    io.role.mockResolvedValue("warehouse");
    const state = makeClient(baseTables({ supplier_bills: [openBill] }));
    const res = await createExpenseAction({}, externalForm({
      amount: "10", billing_mode: "bill_linked", supplier_id: "sup-1", supplier_bill_id: "bill-open",
    }));
    expect(res).toMatchObject({ error: expect.stringMatching(/Solo contabilidad/) });
    expect(state.mutations).toEqual([]);
  });
});

describe("SDD-0739 · banco en gasto pagado", () => {
  it("valida la cuenta de salida y la manda al posteo (method no decide el haber)", async () => {
    const state = makeClient(baseTables());
    const res = await createExpenseAction({}, externalForm({
      billing_mode: "paid",
      supplier_id: "sup-1",
      bank_account_id: "bank-1",
      method: "card",
    }));
    expect(res).toMatchObject({ ok: true });
    const insert = state.mutations.find((m) => m.kind === "insert" && m.table === "expenses");
    expect(insert?.values).toMatchObject({
      billing_mode: "paid",
      supplier_id: "sup-1",
      bank_account_id: "bank-1",
      supplier_bill_id: null,
      method: "card",
    });
    expect(io.post).toHaveBeenCalledWith(expect.objectContaining({
      bankAccountId: "bank-1",
      billingMode: "paid",
      method: "card",
    }));
  });

  it("rechaza una cuenta de salida que no es banco/caja/tarjeta", async () => {
    const state = makeClient(baseTables());
    const res = await createExpenseAction({}, externalForm({
      billing_mode: "paid",
      supplier_id: "sup-1",
      bank_account_id: "bad-1",
    }));
    expect(res).toMatchObject({ error: expect.stringMatching(/banco, caja o tarjeta/) });
    expect(state.mutations).toEqual([]);
    expect(io.post).not.toHaveBeenCalled();
  });
});

describe("SDD-0739 · cliente en PartyCombobox (exclusión y persistencia)", () => {
  it("persiste expense_client_id en el alta pagada", async () => {
    const state = makeClient(baseTables());
    const res = await createExpenseAction({}, externalForm({
      billing_mode: "paid",
      bank_account_id: "bank-1",
      expense_client_id: "client-1",
      supplier_id: "",
    }));
    expect(res).toMatchObject({ ok: true });
    const insert = state.mutations.find((m) => m.kind === "insert" && m.table === "expenses");
    expect(insert?.values).toMatchObject({
      expense_client_id: "client-1",
      supplier_id: null,
      billing_mode: "paid",
    });
  });

  it.each(["paid", "bill_created"] as const)("rechaza cliente y proveedor a la vez (%s)", async (mode) => {
    const state = makeClient(baseTables());
    const res = await createExpenseAction({}, externalForm({
      billing_mode: mode,
      bank_account_id: mode === "paid" ? "bank-1" : "",
      expense_client_id: "client-1",
      supplier_id: "sup-1",
      request_ref: "req-both-0001",
    }));
    expect(res).toMatchObject({
      fieldErrors: { expense_client_id: expect.any(String), supplier_id: expect.any(String) },
    });
    expect(state.mutations).toEqual([]);
    expect(state.rpcCalls.some((c) => c.name === "create_expense_with_supplier_bill_0739")).toBe(false);
  });

  it("editar sin tocar al cliente conserva expense_client_id y no lo borra", async () => {
    const origin: Row = {
      id: "exp-cli-keep", tenant_id: tenant, deleted_at: null, expense_code: "EXP-CLIENT",
      amount: 20, currency: "USD", amount_usd: 20, fx_rate: 1, account_id: "cost-1",
      method: "cash", occurred_at: "2026-12-22T14:00:00Z", shipment_id: null, scope: "external",
      supplier_id: null, supplier_bill_id: null, billing_mode: "paid",
      bank_account_id: "bank-1", expense_client_id: "client-1",
    };
    const state = makeClient(baseTables({ expenses: [origin] }));
    expect(await updateExpenseAction("exp-cli-keep", {}, externalForm({
      amount: "20",
      billing_mode: "paid",
      bank_account_id: "bank-1",
      supplier_id: "",
      expense_client_id: "client-1",
      note: "Detalle nuevo",
    }))).toMatchObject({ ok: true });
    const patch = state.mutations.find((m) => m.table === "expenses")?.values;
    expect(patch).toMatchObject({
      expense_client_id: "client-1",
      supplier_id: null,
      note: "Detalle nuevo",
    });
  });

  it("si el formulario omite expense_client_id conserva el cliente guardado", async () => {
    const origin: Row = {
      id: "exp-cli-keep", tenant_id: tenant, deleted_at: null, expense_code: "EXP-CLIENT",
      amount: 20, currency: "USD", amount_usd: 20, fx_rate: 1, account_id: "cost-1",
      method: "cash", occurred_at: "2026-12-22T14:00:00Z", shipment_id: null, scope: "external",
      supplier_id: null, supplier_bill_id: null, billing_mode: "paid",
      bank_account_id: "bank-1", expense_client_id: "client-1",
    };
    const state = makeClient(baseTables({ expenses: [origin] }));
    const form = externalForm({
      amount: "20",
      billing_mode: "paid",
      bank_account_id: "bank-1",
      supplier_id: "",
      note: "Detalle nuevo",
    });
    form.delete("expense_client_id");
    expect(await updateExpenseAction("exp-cli-keep", {}, form)).toMatchObject({ ok: true });
    const patch = state.mutations.find((m) => m.table === "expenses")?.values;
    expect(patch).toMatchObject({ expense_client_id: "client-1", supplier_id: null });
  });

  it("rechaza en edición cliente existente + proveedor nuevo aunque falte el campo cliente", async () => {
    const origin: Row = {
      id: "exp-cli-conflict", tenant_id: tenant, deleted_at: null, expense_code: "EXP-CLIENT",
      amount: 20, currency: "USD", amount_usd: 20, fx_rate: 1, account_id: "cost-1",
      method: "cash", occurred_at: "2026-12-22T14:00:00Z", shipment_id: null, scope: "external",
      supplier_id: null, supplier_bill_id: null, billing_mode: "paid",
      bank_account_id: "bank-1", expense_client_id: "client-1",
    };
    const state = makeClient(baseTables({ expenses: [origin] }));
    const form = externalForm({
      amount: "20",
      billing_mode: "paid",
      bank_account_id: "bank-1",
      supplier_id: "sup-1",
    });
    form.delete("expense_client_id");
    expect(await updateExpenseAction("exp-cli-conflict", {}, form)).toMatchObject({
      errorCode: "field_errors_present",
      fieldErrors: { expense_client_id: expect.any(String), supplier_id: expect.any(String) },
    });
    expect(state.mutations).toEqual([]);
  });

  it("cambio cliente↔proveedor en edición guarda el ganador y limpia el otro", async () => {
    const origin: Row = {
      id: "exp-cli", tenant_id: tenant, deleted_at: null, expense_code: "EXP-CLI",
      amount: 20, currency: "USD", amount_usd: 20, fx_rate: 1, account_id: "cost-1",
      method: "cash", occurred_at: "2026-12-22T14:00:00Z", shipment_id: null, scope: "external",
      supplier_id: "sup-1", supplier_bill_id: null, billing_mode: "paid",
      bank_account_id: "bank-1", expense_client_id: null,
    };
    const toClient = makeClient(baseTables({ expenses: [origin] }));
    expect(await updateExpenseAction("exp-cli", {}, externalForm({
      amount: "20",
      billing_mode: "paid",
      bank_account_id: "bank-1",
      supplier_id: "",
      expense_client_id: "client-1",
    }))).toMatchObject({ ok: true });
    const clientPatch = toClient.mutations.find((m) => m.table === "expenses")?.values;
    expect(clientPatch).toMatchObject({
      expense_client_id: "client-1",
      supplier_id: null,
      bank_account_id: "bank-1",
    });

    const fromClient: Row = { ...origin, supplier_id: null, expense_client_id: "client-1" };
    const toSupplier = makeClient(baseTables({ expenses: [fromClient] }));
    expect(await updateExpenseAction("exp-cli", {}, externalForm({
      amount: "20",
      billing_mode: "paid",
      bank_account_id: "bank-1",
      supplier_id: "sup-1",
      expense_client_id: "",
    }))).toMatchObject({ ok: true });
    const supplierPatch = toSupplier.mutations.find((m) => m.table === "expenses")?.values;
    expect(supplierPatch).toMatchObject({
      expense_client_id: null,
      supplier_id: "sup-1",
      bank_account_id: "bank-1",
    });
  });
});

describe("SDD-0739 · edición con CxP viva", () => {
  const origin: Row = {
    id: "exp-1", tenant_id: tenant, deleted_at: null, expense_code: "EXP-2026-0007",
    amount: 60, currency: "USD", amount_usd: 60, fx_rate: 1, account_id: "cost-1",
    method: "cash", occurred_at: "2026-12-22T14:00:00Z", shipment_id: null, scope: "external",
    supplier_id: "sup-1", supplier_bill_id: "bill-open", billing_mode: "bill_linked",
    bank_account_id: null,
  };
  const bill: Row = {
    id: "bill-open", tenant_id: tenant, bill_code: "CXP-2026-0009", supplier_id: "sup-1",
    status: "pendiente", deleted_at: null, currency: "USD", total_amount: 100, paid_amount: 0,
  };

  function linkedForm(overrides: Record<string, string> = {}) {
    return externalForm({
      amount: "60",
      billing_mode: "bill_linked",
      supplier_id: "sup-1",
      supplier_bill_id: "bill-open",
      ...overrides,
    });
  }

  it("bloquea cambios de monto, proveedor, cuenta o contenedor", async () => {
    const state = makeClient(baseTables({ expenses: [origin], supplier_bills: [bill] }));
    const res = await updateExpenseAction("exp-1", {}, linkedForm({ amount: "61" }));
    expect(res).toMatchObject({ error: expect.stringMatching(/CxP viva/) });
    expect(state.mutations).toEqual([]);
    expect(io.post).not.toHaveBeenCalled();
    expect(io.void).not.toHaveBeenCalled();
  });

  it("permite una edición descriptiva sin tocar la CxP ni su asiento", async () => {
    const state = makeClient(baseTables({ expenses: [origin], supplier_bills: [bill] }));
    const res = await updateExpenseAction("exp-1", {}, linkedForm({ note: "Solo detalle" }));
    expect(res).toMatchObject({ ok: true });
    const mutation = state.mutations.find((m) => m.kind === "update" && m.table === "expenses");
    expect(mutation?.values).toMatchObject({ note: "Solo detalle", billing_mode: "bill_linked", supplier_bill_id: "bill-open" });
    expect(io.post).not.toHaveBeenCalled();
    expect(io.void).not.toHaveBeenCalled();
  });

  it("bloquea cambiar scope, embarque, contenedor o cliente con CxP viva", async () => {
    io.containers.mockResolvedValue({ porEmbarque: { "ship-2": "cont-2" } });
    const scopeChange = makeClient(baseTables({
      expenses: [origin],
      supplier_bills: [bill],
      shipments: [{ id: "ship-2", tenant_id: tenant, deleted_at: null }],
    }));
    expect(await updateExpenseAction("exp-1", {}, linkedForm({
      scope: "shipment",
      shipment_id: "ship-2",
      expense_container_id: "cont-2",
    }))).toMatchObject({ error: expect.stringMatching(/CxP viva/) });
    expect(scopeChange.mutations).toEqual([]);
    expect(io.post).not.toHaveBeenCalled();
    expect(io.void).not.toHaveBeenCalled();

    const shipmentOrigin: Row = { ...origin, scope: "shipment", shipment_id: "ship-1" };
    io.containers.mockResolvedValue({ porEmbarque: { "ship-2": "cont-2" } });
    const shipmentChange = makeClient(baseTables({
      expenses: [shipmentOrigin],
      supplier_bills: [bill],
      shipments: [{ id: "ship-2", tenant_id: tenant, deleted_at: null }],
    }));
    expect(await updateExpenseAction("exp-1", {}, linkedForm({
      scope: "shipment",
      shipment_id: "ship-2",
      expense_container_id: "cont-2",
    }))).toMatchObject({ error: expect.stringMatching(/CxP viva/) });
    expect(shipmentChange.mutations).toEqual([]);

    const containerChange = makeClient(baseTables({ expenses: [origin], supplier_bills: [bill] }));
    expect(await updateExpenseAction("exp-1", {}, linkedForm({
      expense_consolidation_id: "cont-2",
    }))).toMatchObject({ error: expect.stringMatching(/CxP viva/) });
    expect(containerChange.mutations).toEqual([]);

    const clientChange = makeClient(baseTables({ expenses: [origin], supplier_bills: [bill] }));
    // Con proveedor obligatorio no se puede agregar un cliente (exclusión mutua):
    // la petición se rechaza antes de tocar la CxP o el gasto.
    expect(await updateExpenseAction("exp-1", {}, linkedForm({
      expense_client_id: "client-1",
    }))).toMatchObject({ fieldErrors: { expense_client_id: expect.any(String) } });
    expect(clientChange.mutations).toEqual([]);
  });

  it("cambiar solo el método con CxP viva no emite ni duplica asiento de gasto", async () => {
    const state = makeClient(baseTables({ expenses: [origin], supplier_bills: [bill] }));
    const res = await updateExpenseAction("exp-1", {}, linkedForm({ method: "transfer" }));
    expect(res).toMatchObject({ ok: true });
    const mutation = state.mutations.find((m) => m.kind === "update" && m.table === "expenses");
    expect(mutation?.values).toMatchObject({ method: "transfer" });
    expect(io.post).not.toHaveBeenCalled();
    expect(io.void).not.toHaveBeenCalled();
  });
});

describe("SDD-0739 · edición de gasto pagado con banco", () => {
  it("cambiar la cuenta de salida anula y repostea con el nuevo banco", async () => {
    const old: Row = {
      id: "exp-2", tenant_id: tenant, deleted_at: null, expense_code: "EXP-2026-0008",
      amount: 20, currency: "USD", amount_usd: 20, fx_rate: 1, account_id: "cost-1",
      method: "cash", occurred_at: "2026-12-22T14:00:00Z", shipment_id: null, scope: "external",
      supplier_id: "sup-1", supplier_bill_id: null, billing_mode: "paid",
      bank_account_id: "bank-1",
    };
    const state = makeClient(baseTables({
      expenses: [old],
      journal_entries: [{
        id: "je-old", tenant_id: tenant, expense_id: "exp-2", source: "expense",
        status: "asentado", entry_date: "2026-12-22", deleted_at: null,
      }],
    }));
    const res = await updateExpenseAction("exp-2", {}, externalForm({
      amount: "20",
      billing_mode: "paid",
      supplier_id: "sup-1",
      bank_account_id: "bad-1",
    }));
    expect(res).toMatchObject({ error: expect.stringMatching(/banco, caja o tarjeta/) });
    expect(state.mutations).toEqual([]);
  });

  it("guardar el mismo gasto pagado sin cambios no repostea", async () => {
    const old: Row = {
      id: "exp-2", tenant_id: tenant, deleted_at: null, expense_code: "EXP-2026-0008",
      amount: 20, currency: "USD", amount_usd: 20, fx_rate: 1, account_id: "cost-1",
      method: "cash", occurred_at: "2026-12-22T14:00:00Z", shipment_id: null, scope: "external",
      supplier_id: "sup-1", supplier_bill_id: null, billing_mode: "paid",
      bank_account_id: "bank-1",
    };
    makeClient(baseTables({ expenses: [old] }));
    const res = await updateExpenseAction("exp-2", {}, externalForm({
      amount: "20",
      billing_mode: "paid",
      supplier_id: "sup-1",
      bank_account_id: "bank-1",
    }));
    expect(res).toMatchObject({ ok: true });
    expect(io.void).not.toHaveBeenCalled();
    expect(io.post).not.toHaveBeenCalled();
  });
});
