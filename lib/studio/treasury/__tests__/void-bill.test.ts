import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { voidBillJournalEntry } from "@/lib/studio/accounting/bill-posting";
import { voidBillFor } from "../treasury-actions";

vi.mock("@/lib/studio/accounting/bill-posting", () => ({
  postBillJournalEntry: vi.fn(),
  voidBillJournalEntry: vi.fn(),
}));

const reason = "Motivo de anulación ficticio";
const bill = { id: "cxp", bill_code: "CxP ficticia", paid_amount: 0, status: "pendiente", journal_entry_id: "asiento" };
const read = vi.fn();
const select = vi.fn(() => ({ eq: () => ({ maybeSingle: read }) }));
const rpc = vi.fn();
const client = { from: () => ({ select }), rpc } as unknown as SupabaseClient;

beforeEach(() => {
  vi.resetAllMocks();
  select.mockImplementation(() => ({ eq: () => ({ maybeSingle: read }) }));
  read.mockResolvedValue({ data: { ...bill, purchase_order_id: "orden", journal_entry_id: null }, error: null });
  rpc.mockResolvedValue({ data: true, error: null });
  vi.mocked(voidBillJournalEntry).mockResolvedValue({ ok: true });
});

describe("anulación de CxP en Tesorería", () => {
  it("delega el puntero y el estado actual a la transacción de Compras", async () => {
    expect(await voidBillFor(client, bill.id, reason)).toEqual({ ok: true });
    expect(rpc.mock.calls).toEqual([["void_purchase_order_bill_with_audit_reason", { p_id: bill.id, p_reason: reason }]]);
    expect(voidBillJournalEntry).not.toHaveBeenCalled();
  });

  it.each([
    [{ data: null, error: { code: "PGRST202", message: "RPC ausente" } }, /no está disponible/],
    [{ data: null, error: { code: "PGRST000", message: "Respuesta interrumpida" } }, /No pudimos confirmar/],
    [{ data: null, error: null }, /No pudimos confirmar/],
    [{ data: false, error: null }, /ya no admite anulación/],
    [{ data: null, error: { code: "23514", message: "PO_BILL_VOID_REVIEW" } }, /requiere revisar su asiento/],
  ] as const)("no recurre al escritor anterior tras una respuesta sin éxito %j", async (result, message) => {
    rpc.mockResolvedValueOnce(result);
    expect((await voidBillFor(client, bill.id, reason)).error).toMatch(message);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("void_purchase_order_bill_with_audit_reason", { p_id: bill.id, p_reason: reason });
    expect(voidBillJournalEntry).not.toHaveBeenCalled();
  });

  it("mantiene el contrato manual si la CxP carece de origen y también en un esquema anterior", async () => {
    read.mockResolvedValueOnce({ data: { ...bill, purchase_order_id: null }, error: null });
    expect(await voidBillFor(client, bill.id, reason)).toEqual({ ok: true });
    read.mockResolvedValueOnce({
      data: null,
      error: { code: "42703", message: "column supplier_bills.purchase_order_id does not exist" },
    }).mockResolvedValueOnce({ data: bill, error: null });
    expect(await voidBillFor(client, bill.id, reason)).toEqual({ ok: true });
    expect(rpc.mock.calls).toEqual(Array.from({ length: 2 }, () => [
      "void_supplier_bill_with_audit_reason", { p_id: bill.id, p_reason: reason },
    ]));
    expect(vi.mocked(voidBillJournalEntry).mock.calls).toEqual([["asiento"], ["asiento"]]);
  });
});
