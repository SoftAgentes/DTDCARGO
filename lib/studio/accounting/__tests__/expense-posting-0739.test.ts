/**
 * SDD-0739 · Posteo del gasto con liquidación y banco.
 *
 * - bill_created / bill_linked NO emiten asiento de gasto.
 * - Con bank_account_id, el haber es esa cuenta y method NO decide.
 * - Sin banco (fila vieja/móvil), fallback por method.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const bank = "acct-bank";
const card = "acct-card";
const cash = "acct-cash";
const expense = "acct-exp";

const io = vi.hoisted(() => ({
  insertedEntries: [] as Record<string, unknown>[],
  insertedLines: [] as Record<string, unknown>[],
  accountQueries: [] as { columns: string; filters: [string, unknown][] }[],
  rpcCalls: [] as string[],
  clientCreated: 0,
}));

vi.mock("@/lib/db/admin", () => ({
  createAdminClient: () => {
    io.clientCreated += 1;
    const accounts = [
      { id: expense, tenant_id: "t1", code: "6.99", qbo_type: "Expense", is_postable: true },
      { id: bank, tenant_id: "t1", code: "1.1.1.2", qbo_type: "Bank", is_postable: true },
      { id: card, tenant_id: "t1", code: "2.1.2", qbo_type: "Credit Card", is_postable: true },
      { id: cash, tenant_id: "t1", code: "1.1.1.1", qbo_type: "Bank", is_postable: true },
    ];
    const from = (table: string) => {
      let columns = "";
      const filters: [string, unknown][] = [];
      let patch: Record<string, unknown> | null = null;
      let inserted: Record<string, unknown> | null = null;
      const execute = () => {
        if (table === "accounts") {
          io.accountQueries.push({ columns, filters: [...filters] });
          const rows = accounts.filter((row) =>
            filters.every(([key, value]) => (row as Record<string, unknown>)[key] === value),
          );
          return { data: rows, error: null };
        }
        if (table === "journal_entries") {
          if (patch) return { data: null, error: null };
          if (inserted) {
            const row = { id: "je-1", ...inserted };
            io.insertedEntries.push(row);
            return { data: row, error: null };
          }
          return { data: [], count: 0, error: null };
        }
        if (table === "journal_lines") {
          if (inserted) {
            return { data: null, error: null };
          }
          return { data: [], error: null };
        }
        return { data: [], error: null };
      };
      const chain: Record<string, unknown> = {
        select: (_cols: string) => {
          columns = _cols;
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
        maybeSingle: async () => {
          const res = execute();
          const data = res.data as Record<string, unknown>[] | Record<string, unknown> | null;
          return {
            data: Array.isArray(data) ? data[0] ?? null : data ?? null,
            error: res.error,
          };
        },
        insert: (values: Record<string, unknown> | Record<string, unknown>[]) => {
          inserted = Array.isArray(values) ? values[0] : values;
          if (table === "journal_lines") {
            io.insertedLines.push(...(Array.isArray(values) ? values : [values]));
            return { error: null };
          }
          return chain;
        },
        update: (values: Record<string, unknown>) => {
          patch = values;
          return chain;
        },
        delete: () => chain,
        single: async () => {
          const res = execute();
          return { data: res.data, error: res.error };
        },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(execute()).then(resolve),
      };
      return chain;
    };
    return {
      from,
      rpc: async (name: string) => {
        io.rpcCalls.push(name);
        if (name === "next_entry_code") return { data: "A-2026-0042", error: null };
        return { data: null, error: { message: `rpc no esperada ${name}` } };
      },
    };
  },
}));

import { postExpenseJournalEntry } from "../expense-posting";

const base = {
  tenantId: "t1",
  expenseId: "exp-1",
  expenseCode: "EXP-1",
  accountId: expense,
  amountUsd: 100,
  method: "card" as const,
  entryDate: "2026-12-22",
};

beforeEach(() => {
  io.insertedEntries = [];
  io.insertedLines = [];
  io.accountQueries = [];
  io.rpcCalls = [];
  io.clientCreated = 0;
});

describe("SDD-0739 · no doble asiento cuando hay CxP", () => {
  it.each(["bill_created", "bill_linked"] as const)(
    "%s no crea asiento de gasto",
    async (billingMode) => {
      const res = await postExpenseJournalEntry({
        ...base, billingMode, supplierBillId: "bill-1",
      });
      expect(res).toEqual({ ok: true, skipped: "billing-mode-not-paid" });
      expect(io.clientCreated).toBe(0);
      expect(io.insertedEntries).toHaveLength(0);
      expect(io.rpcCalls).toEqual([]);
    },
  );

  it("un gasto con supplier_bill_id tampoco asienta aunque billingMode falte", async () => {
    const res = await postExpenseJournalEntry({ ...base, supplierBillId: "bill-1" });
    expect(res).toMatchObject({ ok: true, skipped: "billing-mode-not-paid" });
    expect(io.clientCreated).toBe(0);
  });
});

describe("SDD-0739 · el banco manda el haber y method es solo fallback", () => {
  it("con bank_account_id ignora method (aunque sea card) y acredita esa cuenta", async () => {
    const res = await postExpenseJournalEntry({ ...base, bankAccountId: bank, method: "card" });
    expect(res).toMatchObject({ ok: true, entryId: "je-1" });
    expect(io.accountQueries[0].filters).toContainEqual(["id", expense]);
    expect(io.accountQueries[1].filters).toContainEqual(["id", bank]);
    // No consulta la cuenta por código de método (2.1.2) ni asienta la tarjeta.
    expect(io.accountQueries.some((q) => q.filters.some(([k, v]) => k === "code" && v === "2.1.2"))).toBe(false);
    const credit = io.insertedLines.find((line) => Number(line.credit) > 0);
    expect(credit).toMatchObject({ account_id: bank, credit: 100, debit: 0 });
    expect(io.insertedEntries[0]).toMatchObject({ expense_id: "exp-1", source: "expense", status: "asentado" });
  });

  it("acepta tarjeta de crédito como cuenta de salida", async () => {
    const res = await postExpenseJournalEntry({ ...base, bankAccountId: card });
    expect(res).toMatchObject({ ok: true });
    const credit = io.insertedLines.find((line) => Number(line.credit) > 0);
    expect(credit).toMatchObject({ account_id: card, credit: 100 });
  });

  it("rechaza una cuenta de salida que no es banco/caja ni tarjeta (no cae al método)", async () => {
    const res = await postExpenseJournalEntry({ ...base, bankAccountId: expense });
    expect(res).toMatchObject({ ok: false, skipped: "invalid-bank-account" });
    expect(io.insertedEntries).toHaveLength(0);
    expect(io.insertedLines).toHaveLength(0);
    expect(io.rpcCalls).toEqual([]);
  });

  it("sin banco (fila vieja o móvil) usa el método como fallback", async () => {
    const res = await postExpenseJournalEntry({ ...base, method: "cash" });
    expect(res).toMatchObject({ ok: true });
    expect(io.accountQueries[1].filters).toContainEqual(["code", "1.1.1.1"]);
    const credit = io.insertedLines.find((line) => Number(line.credit) > 0);
    expect(credit).toMatchObject({ account_id: cash, credit: 100 });
  });
});
