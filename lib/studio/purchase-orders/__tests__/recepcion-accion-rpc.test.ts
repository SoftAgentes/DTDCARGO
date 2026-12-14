// @vitest-environment node
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { capabilityDenial, moduleEditDenial } from "@/lib/studio/rbac-guard";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { receivePurchaseOrder, retryPurchaseOrderPosting } from "@/app/studio/(app)/ordenes-compra/actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  capabilityDenial: vi.fn(),
  moduleEditDenial: vi.fn(),
}));

const orderId = "e56cabf1-08b8-41ad-bab0-a015deea2f49";
const anotherOrderId = "6fda4901-a268-4bfb-8e9d-61341e049bf3";
const billId = "72de0296-e815-4677-bf70-223ca8849399";
const billCode = "CXP-2026-0004";
const options = {
  supplierId: "0cab814c-9205-4fc9-81ee-054a64c4051f",
  expenseAccountId: "886494cf-59d5-40e5-bbe1-96723ee3e873",
  dueDate: "2026-12-15",
};
const validReceipt = {
  purchase_order_id: orderId,
  bill_id: billId,
  bill_code: billCode,
  result: "created",
};
const payload = {
  p_order_id: orderId,
  p_supplier_id: options.supplierId,
  p_expense_account_id: options.expenseAccountId,
  p_due_date: options.dueDate,
};
const rpcName = "receive_purchase_order_and_create_bill";
const postRpc = "post_purchase_order_bill";
const postPayload = { p_order_id: orderId, p_bill_id: billId };
const entryId = "963c9ed2-43e8-46ae-8ace-602c24d00afc";
const posting = { outcome: "posted", entryId, entryCode: "A-2026-0004" };
const postConfirmed = { data: { purchase_order_id: orderId, bill_id: billId, outcome: "posted", entry_id: entryId,
  entry_code: posting.entryCode }, error: null };
const collision = { data: null, error: { code: "23505", message: "PO_BILL_CODE_COLLISION" } };
const supabase = { rpc: vi.fn(), from: vi.fn() };

function confirmed(result = "created") {
  return { data: { ...validReceipt, result }, error: null };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createClient).mockResolvedValue(supabase as unknown as Awaited<ReturnType<typeof createClient>>);
  vi.mocked(capabilityDenial).mockResolvedValue(null);
  vi.mocked(moduleEditDenial).mockResolvedValue(null);
  supabase.rpc.mockResolvedValue(postConfirmed);
});

afterEach(() => {
  expect(supabase.from).not.toHaveBeenCalled();
});

describe("acción de recepción OC→CxP en la entrada real de Studio", () => {
  it.each(["created", "already_linked"])("comunica %s solo con el recibo completo de esa misma orden", async (result) => {
    supabase.rpc.mockResolvedValueOnce(confirmed(result));

    await expect(receivePurchaseOrder(orderId.toUpperCase(), options)).resolves.toEqual({
      ok: true, orderId, billId, billCode, result, posting,
    });
    expect(supabase.rpc.mock.calls).toEqual([[rpcName, payload], [postRpc, postPayload]]);
    expect(capabilityDenial).toHaveBeenCalledExactlyOnceWith(supabase, "approve_money");
    expect(moduleEditDenial).toHaveBeenCalledExactlyOnceWith(supabase, "purchase-orders");
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([
      ["/studio/ordenes-compra"], ["/studio/tesoreria"], ["/studio/contabilidad"],
    ]);
  });

  it("conserva vencimiento omitido como fecha por defecto de la RPC", async () => {
    supabase.rpc.mockResolvedValueOnce(confirmed());
    await expect(receivePurchaseOrder(orderId, { ...options, dueDate: undefined }))
      .resolves.toMatchObject({ ok: true });
    expect(supabase.rpc.mock.calls).toEqual([[rpcName, { ...payload, p_due_date: null }], [postRpc, postPayload]]);
  });

  it("reintenta dos transacciones con exactamente el mismo cliente y payload", async () => {
    supabase.rpc.mockResolvedValueOnce(collision).mockResolvedValueOnce(collision);
    supabase.rpc.mockResolvedValueOnce(confirmed());

    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: true, billId });
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(capabilityDenial).toHaveBeenCalledTimes(1);
    expect(moduleEditDenial).toHaveBeenCalledTimes(1);
    expect(supabase.rpc.mock.calls).toEqual([...Array.from({ length: 3 }, () => [rpcName, payload]), [postRpc, postPayload]]);
    const firstPayload = supabase.rpc.mock.calls[0][1];
    expect(supabase.rpc.mock.calls[1][1]).toBe(firstPayload);
    expect(supabase.rpc.mock.calls[2][1]).toBe(firstPayload);
    expect(revalidatePath).toHaveBeenCalledTimes(3);
  });

  it("agota el límite con tres colisiones comprobadas y sin comunicar éxito", async () => {
    supabase.rpc.mockResolvedValue(collision);
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: false, reason: "collision" });
    expect(supabase.rpc).toHaveBeenCalledTimes(3);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["23505", "duplicate key value violates unique constraint one_bill_per_purchase_order"],
    ["23505", "PO_BILL_CODE_COLLISION ajeno"],
    ["23514", "PO_BILL_CODE_COLLISION"],
    ["23514", "PO_BILL_ORDER_STATE"],
  ])("no reintenta el error %s con diagnóstico %s", async (code, message) => {
    supabase.rpc.mockResolvedValueOnce({ data: null, error: { code, message } });
    const result = await receivePurchaseOrder(orderId, options);
    expect(result).toMatchObject({ ok: false, reason: "rejected" });
    if (!result.ok) expect(result.error).not.toContain(message);
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each(["", "PGRST000"])("mantiene incierto el resultado del transporte con diagnóstico %s", async (code) => {
    supabase.rpc.mockResolvedValueOnce({ data: null, error: { code, message: "error de transporte" } });
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: false, reason: "unconfirmed" });
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("detiene la recepción si la RPC falta o la caché está desactualizada", async () => {
    supabase.rpc.mockResolvedValueOnce({
      data: null, error: { code: "PGRST202", message: "Could not find the function in the schema cache" },
    });
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: false, reason: "unavailable" });
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("traduce la orden inexistente o ajena a la misma respuesta genérica", async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { code: "PT404", message: "PO_BILL_ORDER_NOT_FOUND" } });
    const expected = { ok: false, reason: "not_found", error: "No encontramos la orden de compra." };
    await expect(receivePurchaseOrder(orderId, options)).resolves.toEqual(expected);
    await expect(receivePurchaseOrder(anotherOrderId, options)).resolves.toEqual(expected);
    expect(supabase.rpc).toHaveBeenCalledTimes(2);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("detiene el reintento al recibir otro error después de una colisión", async () => {
    supabase.rpc.mockResolvedValueOnce(collision).mockResolvedValueOnce({
      data: null, error: { code: "23505", message: "otra clave única" },
    });
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: false, reason: "rejected" });
    expect(supabase.rpc).toHaveBeenCalledTimes(2);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["sin respuesta", null],
    ["con código pero sin ID de CxP", { ...validReceipt, bill_id: undefined }],
    ["con ID de CxP mal formado", { ...validReceipt, bill_id: "cxp-1" }],
    ["con ID de CxP nulo", { ...validReceipt, bill_id: null }],
    ["sin ID de orden", { ...validReceipt, purchase_order_id: undefined }],
    ["de otra orden", { ...validReceipt, purchase_order_id: anotherOrderId }],
    ["sin correlativo", { ...validReceipt, bill_code: "" }],
    ["con correlativo de pago", { ...validReceipt, bill_code: "OP-2026-0004" }],
    ["con resultado ajeno al contrato", { ...validReceipt, result: "ok" }],
    ["con un arreglo en vez de recibo", [validReceipt]],
  ])("trata el recibo %s como no confirmado y evita otro intento automático", async (_label, data) => {
    supabase.rpc.mockResolvedValueOnce({ data, error: null });
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: false, reason: "unconfirmed" });
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("mantiene incierto el resultado si se pierde la respuesta y admite el mismo recibo al repetir explícitamente", async () => {
    supabase.rpc.mockRejectedValueOnce(new Error("conexión interrumpida"));
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: false, reason: "unconfirmed" });
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();

    supabase.rpc.mockResolvedValueOnce(confirmed("already_linked"));
    await expect(receivePurchaseOrder(orderId, options)).resolves.toEqual({
      ok: true, orderId, billId, billCode, result: "already_linked", posting,
    });
    expect(supabase.rpc.mock.calls).toEqual([[rpcName, payload], [rpcName, payload], [postRpc, postPayload]]);
  });

  it("conserva el ID de la obligación si se pierde la respuesta contable y reintenta únicamente el posteo", async () => {
    supabase.rpc.mockResolvedValueOnce(confirmed()).mockRejectedValueOnce(new Error("respuesta perdida"));
    const result = await receivePurchaseOrder(orderId, options);
    expect(result).toMatchObject({ ok: true, billId, posting: { outcome: "pending" } });

    supabase.rpc.mockResolvedValueOnce({ data: { ...postConfirmed.data, outcome: "already_posted" }, error: null });
    await expect(retryPurchaseOrderPosting(orderId, billId)).resolves.toEqual({ ...posting, outcome: "already_posted" });
    expect(supabase.rpc.mock.calls).toEqual([[rpcName, payload], [postRpc, postPayload], [postRpc, postPayload]]);
  });

  it("un recibo contable de otra CxP no confirma el asiento", async () => {
    supabase.rpc.mockResolvedValueOnce(confirmed()).mockResolvedValueOnce({
      data: { ...postConfirmed.data, bill_id: anotherOrderId }, error: null,
    });
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({
      ok: true, billId, posting: { outcome: "pending" },
    });
  });

  it.each([
    ["23514", "PO_BILL_LEGACY_REVIEW", "legacy"],
    ["42501", "PO_BILL_FORBIDDEN", "permission"],
  ])("devuelve la causa de rechazo %s sin reintentar", async (code, message, reason) => {
    supabase.rpc.mockResolvedValueOnce({ data: null, error: { code, message } });
    await expect(receivePurchaseOrder(orderId, options)).resolves.toMatchObject({ ok: false, reason });
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([capabilityDenial, moduleEditDenial])("respeta cada gate de Studio antes de invocar la RPC", async (gate) => {
    vi.mocked(gate).mockResolvedValueOnce("Acceso de solo lectura.");
    await expect(receivePurchaseOrder(orderId, options)).resolves.toEqual({
      ok: false, reason: "permission", error: "Acceso de solo lectura.",
    });
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("exige el PRV explícito y una fecha de vencimiento válida antes de iniciar la acción", async () => {
    await expect(receivePurchaseOrder(orderId, { ...options, supplierId: "" }))
      .resolves.toMatchObject({ ok: false, reason: "input" });
    await expect(receivePurchaseOrder(orderId, { ...options, dueDate: "2026-02-30" }))
      .resolves.toMatchObject({ ok: false, reason: "input" });
    expect(createClient).not.toHaveBeenCalled();
  });
});
