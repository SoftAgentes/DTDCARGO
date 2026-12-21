/**
 * SDD-0733 · concurrencia del correlativo de recibo sin identificar.
 *
 * registerUnidentifiedPaymentFor calcula max+1 vía next_receipt_code y luego
 * inserta; si dos altas concurrentes chocan en el unique (23505), reintenta
 * con el siguiente código hasta 3 intentos, igual que las facturas (SDD-0728).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const posting = vi.hoisted(() => ({
  postUnidentifiedReceiptJournalEntry: vi.fn(async () => ({ ok: true, entryId: "entry-1" })),
}));
vi.mock("@/lib/studio/accounting/receipt-posting", () => ({
  postReceiptJournalEntry: vi.fn(),
  postReceiptReclassEntry: vi.fn(),
  postUnidentifiedReceiptJournalEntry: posting.postUnidentifiedReceiptJournalEntry,
  voidEntriesForReceipt: vi.fn(),
}));

import type { SupabaseClient } from "@supabase/supabase-js";
import { registerUnidentifiedPaymentFor } from "../collections-actions";

type Reply = { data: unknown; error: { code?: string; message?: string } | null };

let rpcCodes: string[] = [];
let insertQueue: Reply[] = [];
let insertRows: Array<Record<string, unknown>> = [];
let updates: Array<Record<string, unknown>> = [];

const supabase = {
  rpc: async (name: string) => {
    if (name !== "next_receipt_code") throw new Error(`RPC inesperada: ${name}`);
    const code = `RC-${String(rpcCodes.length + 1).padStart(4, "0")}`;
    rpcCodes.push(code);
    return { data: code, error: null };
  },
  from(table: string) {
    if (table === "user_tenants") {
      return {
        select: () => ({
          maybeSingle: async () => ({ data: { tenant_id: "tenant-1" }, error: null }),
        }),
      };
    }
    if (table === "payment_receipts") {
      return {
        insert: (row: Record<string, unknown>) => {
          insertRows.push(row);
          return {
            select: () => ({
              single: async () => insertQueue.shift() ?? { data: { id: "rec-ok" }, error: null },
            }),
          };
        },
        update: (patch: Record<string, unknown>) => {
          updates.push(patch);
          return {
            eq: async () => ({ error: null }),
          };
        },
      };
    }
    throw new Error(`tabla inesperada: ${table}`);
  },
} as unknown as SupabaseClient;

const INPUT = {
  amount: 75,
  currency: "USD" as const,
  cashAccountId: "cash-1",
  method: "transferencia" as const,
  receivedAt: "2026-12-21",
};

beforeEach(() => {
  rpcCodes = [];
  insertRows = [];
  insertQueue = [];
  updates = [];
  posting.postUnidentifiedReceiptJournalEntry.mockClear();
});

describe("SDD-0733 · registerUnidentifiedPaymentFor ante colisión de correlativo", () => {
  it("reintenta el recibo con el siguiente código ante 23505 y asienta con el código final", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "duplicate key payment_receipts_tenant_id_receipt_code_key" } },
      { data: { id: "rec-2" }, error: null },
    ];
    const res = await registerUnidentifiedPaymentFor(supabase, INPUT);
    expect(res).toEqual({ ok: true, receiptCode: "RC-0002" });
    expect(rpcCodes).toEqual(["RC-0001", "RC-0002"]);
    expect(insertRows.map((r) => r.receipt_code)).toEqual(["RC-0001", "RC-0002"]);
    expect(posting.postUnidentifiedReceiptJournalEntry).toHaveBeenCalledOnce();
    expect(posting.postUnidentifiedReceiptJournalEntry).toHaveBeenCalledWith(
      expect.objectContaining({ receiptId: "rec-2", receiptCode: "RC-0002" }),
    );
    expect(updates).toEqual([{ journal_entry_id: "entry-1" }]);
  });

  it("tras 3 colisiones seguidas devuelve error explícito sin asentar", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "colisión 1" } },
      { data: null, error: { code: "23505", message: "colisión 2" } },
      { data: null, error: { code: "23505", message: "colisión 3" } },
    ];
    const res = await registerUnidentifiedPaymentFor(supabase, INPUT);
    expect(res).toEqual({ error: "No se pudo registrar el pago: colisión 3" });
    expect(rpcCodes).toEqual(["RC-0001", "RC-0002", "RC-0003"]);
    expect(posting.postUnidentifiedReceiptJournalEntry).not.toHaveBeenCalled();
  });
});
