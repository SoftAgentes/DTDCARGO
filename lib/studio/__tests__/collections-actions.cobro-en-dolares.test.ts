// @vitest-environment node
// SDD-0687: pruebas sintéticas, sin red ni datos reales.
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const postReceiptMock = vi.fn();
const postUnidentifiedMock = vi.fn();
const postReclassMock = vi.fn();
const voidEntriesMock = vi.fn();

vi.mock("@/lib/studio/accounting/receipt-posting", () => ({
  postReceiptJournalEntry: (...a: unknown[]) => postReceiptMock(...a),
  postUnidentifiedReceiptJournalEntry: (...a: unknown[]) =>
    postUnidentifiedMock(...a),
  postReceiptReclassEntry: (...a: unknown[]) => postReclassMock(...a),
  voidEntriesForReceipt: (...a: unknown[]) => voidEntriesMock(...a),
}));

// Admin client solo lo usa el audit (best-effort) → no-op.
vi.mock("@/lib/db/admin", () => ({
  createAdminClient: () => ({
    from: () => ({ insert: async () => ({ error: null }) }),
  }),
}));

import {
  registerCollectionFor,
} from "../collections-actions";

type Row = Record<string, unknown>;
type Captured = { table: string; payload: Row; filters: Row };
type RpcCall = { fn: string; args: Row };

/**
 * Stub chainable mínimo: select/eq/maybeSingle/single para lecturas,
 * update(...).eq(...) terminal (captura el payload), insert(...).select().single()
 * (captura el payload, devuelve id sintético), rpc (captura la llamada y
 * responde como las RPC de 0467, o con `rpcError`) y auth.getUser.
 */
function makeStub(opts: {
  receipts?: Row[];
  invoices?: Row[];
  userTenants?: Row[];
  nextReceiptCode?: string;
  rpcError?: string;
  /** SDD-0601: el código que acompaña a `rpcError`. Por defecto, 23514. */
  rpcErrorCode?: string;
  /** SDD-0601: lo que devuelve postgrest-js si el pedido no recibe respuesta. */
  rpcSinRespuesta?: boolean;
  /** SDD-0601: una respuesta 200 sin recibo. */
  rpcSinRecibo?: boolean;
}) {
  const updates: Captured[] = [];
  const inserts: { table: string; payload: Row }[] = [];
  const rpcCalls: RpcCall[] = [];
  const tables: Record<string, Row[]> = {
    payment_receipts: opts.receipts ?? [],
    invoices: opts.invoices ?? [],
    user_tenants: opts.userTenants ?? [{ tenant_id: "t1" }],
  };
  const byId = (table: string, id: unknown) =>
    (tables[table] ?? []).find((r) => r.id === id) ?? null;

  function from(table: string) {
    const filters: Row = {};
    let updatePayload: Row | null = null;
    let insertPayload: Row | null = null;
    const match = () =>
      (tables[table] ?? []).find((r) =>
        Object.entries(filters).every(([k, v]) => r[k] === v),
      ) ?? null;

    const chain: Record<string, unknown> = {
      select: () => chain,
      insert: (payload: Row) => {
        insertPayload = payload;
        inserts.push({ table, payload });
        return chain;
      },
      update: (payload: Row) => {
        updatePayload = payload;
        return chain;
      },
      eq: (col: string, val: unknown) => {
        filters[col] = val;
        if (updatePayload) {
          updates.push({ table, payload: updatePayload, filters: { ...filters } });
          return Promise.resolve({ data: null, error: null });
        }
        return chain;
      },
      maybeSingle: () => Promise.resolve({ data: match(), error: null }),
      single: () => {
        if (insertPayload) {
          return Promise.resolve({ data: { id: `${table}-new` }, error: null });
        }
        const row = match();
        return Promise.resolve({
          data: row,
          error: row ? null : { message: "not found" },
        });
      },
    };
    return chain;
  }

  // Respuesta de cada RPC con la forma del jsonb de 0467.
  function rpcResult(fn: string, args: Row): Row | string {
    if (fn === "next_receipt_code") return opts.nextReceiptCode ?? "R-2026-0042";
    if (fn === "register_collection_receipt") {
      const inv = byId("invoices", args.p_invoice_id)!;
      const paid = Number(inv.paid_amount) + Number(args.p_amount);
      return {
        receipt_id: "payment_receipts-new", receipt_code: opts.nextReceiptCode ?? "R-2026-0042",
        tenant_id: inv.tenant_id, invoice_id: inv.id, invoice_code: inv.invoice_code,
        currency: inv.currency, fx_rate: inv.fx_rate, amount: args.p_amount, paid_amount: paid,
        total_amount: inv.total_amount, status: paid >= Number(inv.total_amount) ? "pagada" : "parcial",
        fully_paid: paid >= Number(inv.total_amount),
      };
    }
    if (fn === "identify_collection_receipt") {
      const rec = byId("payment_receipts", args.p_receipt_id)!;
      const inv = byId("invoices", args.p_invoice_id)!;
      const paid = Number(inv.paid_amount) + Number(rec.amount);
      return {
        receipt_id: rec.id, receipt_code: rec.receipt_code, tenant_id: rec.tenant_id,
        invoice_id: inv.id, invoice_code: inv.invoice_code, amount: rec.amount, currency: rec.currency,
        fx_rate: rec.fx_rate, received_at: rec.received_at, paid_amount: paid,
        total_amount: inv.total_amount, status: paid >= Number(inv.total_amount) ? "pagada" : "parcial",
        fully_paid: paid >= Number(inv.total_amount),
      };
    }
    if (fn === "void_collection_receipt") {
      const rec = byId("payment_receipts", args.p_receipt_id)!;
      return {
        receipt_id: rec.id, receipt_code: rec.receipt_code, tenant_id: rec.tenant_id,
        invoice_id: rec.invoice_id, paid_amount: null, status: null,
      };
    }
    throw new Error("RPC inesperada: " + fn);
  }

  const client = {
    from,
    rpc: async (fn: string, args: Row) => {
      rpcCalls.push({ fn, args });
      if (opts.rpcSinRespuesta) {
        return { data: null, error: { message: "TypeError: fetch failed", details: "", hint: "", code: "" }, status: 0 };
      }
      if (opts.rpcSinRecibo) return { data: null, error: null, status: 200 };
      if (opts.rpcError) {
        return { data: null, error: { message: opts.rpcError, code: opts.rpcErrorCode ?? "23514" }, status: 400 };
      }
      return { data: rpcResult(fn, args), error: null, status: 200 };
    },
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
  } as unknown as SupabaseClient;

  return { client, updates, inserts, rpcCalls };
}

const INVOICE: Row = {
  id: "i1",
  tenant_id: "t1",
  invoice_code: "F-2026-0031",
  client_markbox: "DTD-5452",
  client_name: "Comercial Pérez, C.A.",
  status: "emitida",
  currency: "USD",
  fx_rate: null,
  total_amount: 2000,
  paid_amount: 0,
  fund_class: "third_party",
};

beforeEach(() => {
  postReceiptMock.mockReset().mockResolvedValue({ ok: true, entryId: "je-cobro" });
  postUnidentifiedMock.mockReset().mockResolvedValue({ ok: true, entryId: "je-unid" });
  postReclassMock.mockReset().mockResolvedValue({ ok: true, entryId: "je-reclass" });
  voidEntriesMock.mockReset().mockResolvedValue({ ok: true });
});

describe("cobro en dólares · servidor", () => {
  const base = { ...INVOICE, currency: "VES", fx_rate: 36.5, total_amount: 1000, paid_amount: 0 };
  const pago = { amount: 27.4, amountCurrency: "USD" as const, cashAccountId: "c1", receivedAt: "2026-12-01" };
  it.each([
    [base, 27.4, 1000], [base, 10, 365],
    [{ ...base, currency: "CNY", fx_rate: 7.2, total_amount: 720 }, 100, 720],
  ])("convierte con la factura del servidor y liquida exactamente", async (invoice, amount, esperado) => {
    const { client, rpcCalls } = makeStub({ invoices: [invoice] });
    const r = await registerCollectionFor(client, "i1", { ...pago, amount });
    expect(r.ok).toBe(true);
    expect(rpcCalls[0].args.p_amount).toBe(esperado);
    expect(rpcCalls[0].args.p_received_at).toBe(pago.receivedAt);
  });
  it.each([27.41, 100])("rechaza exceso sin escribir", async amount => {
    const { client, rpcCalls } = makeStub({ invoices: [base] });
    expect((await registerCollectionFor(client, "i1", { ...pago, amount })).error).toMatch(/saldo/);
    expect(rpcCalls).toHaveLength(0);
  });
  it("relee saldo desfasado antes de convertir", async () => {
    const { client, rpcCalls } = makeStub({ invoices: [{ ...base, paid_amount: 500 }] });
    expect((await registerCollectionFor(client, "i1", pago)).error).toMatch(/saldo/);
    expect(rpcCalls).toHaveLength(0);
  });
  it("propaga rechazo concurrente de la RPC y no asienta", async () => {
    const { client } = makeStub({ invoices: [base], rpcError: "PAYMENT_BALANCE" });
    expect((await registerCollectionFor(client, "i1", pago)).ok).not.toBe(true);
    expect(postReceiptMock).not.toHaveBeenCalled();
  });
  it.each([{ ...base, fx_rate: null }, { ...base, total_amount: 0.01 }])("permite moneda original solo para fallback", async invoice => {
    const { client, rpcCalls } = makeStub({ invoices: [invoice] });
    await registerCollectionFor(client, "i1", { ...pago, amountCurrency: "original", amount: invoice.total_amount });
    expect(rpcCalls[0].args.p_amount).toBe(invoice.total_amount);
  });
  it("conserva llamadores existentes en moneda original", async () => {
    const { client, rpcCalls } = makeStub({ invoices: [base] });
    await registerCollectionFor(client, "i1", { amount: 10, cashAccountId: "c1" });
    expect(rpcCalls[0].args.p_amount).toBe(10);
  });
  it.each([1000, 1001])("bloquea moneda original sin saldo", async paid_amount => {
    const { client, rpcCalls } = makeStub({ invoices: [{ ...base, fx_rate: null, paid_amount }] });
    const r = await registerCollectionFor(client, "i1", { ...pago, amountCurrency: "original", amount: 1 });
    expect(r.error).toMatch(/saldo/);
    expect(rpcCalls).toHaveLength(0);
  });

});
