import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PedidoPrevio } from "@/lib/studio/treasury/pagos-previos";
import {
  consultarPagoPrevio, contextoPagoPrevio, decidirPagoPrevio, ejecutarPagoPrevio,
  listarPagosPrevios, regularizarPagoPrevio, solicitarPagoPrevio,
} from "../pagos-previos-actions";

const mock = vi.hoisted(() => ({
  client: vi.fn(), rpc: vi.fn(), gate: vi.fn(), view: vi.fn(), bill: vi.fn(), refresh: vi.fn(),
}));

vi.mock("@/lib/db/server", () => ({ createClient: mock.client }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleViewDenial: mock.view, moduleEditGate: mock.gate }));
vi.mock("@/lib/studio/purchase-orders/actions", () => ({ retryPurchaseOrderPosting: mock.bill }));
vi.mock("next/cache", () => ({ revalidatePath: mock.refresh }));

const id = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const p: PedidoPrevio = {
  attemptId: id(1), billId: id(2), amount: 57.25, cashAccountId: id(3),
  method: "transferencia", paidAt: "2026-12-16", reference: "  REF  ", notes: null,
  reason: "  Solicitud de prueba  ", support: "  SOP-1 ",
};

const solicitud = {
  attempt_id: p.attemptId, bill_id: p.billId, order_id: id(4), order_code: "OC-01",
  bill_code: "CXP-01", supplier_name: "Proveedor de prueba", cash_account_name: "Banco demo",
  amount: p.amount, balance: 57.25, current_balance: 57.25, currency: "USD",
  paid_at: p.paidAt, method: p.method, reason: p.reason.trim(), support: p.support.trim(),
  status: "requested", bill_state: "pending", created_at: "2026-12-16T17:00:00Z",
};
const pago = {
  ...solicitud, status: "paid", current_balance: 0,
  payment_id: id(5), payment_code: "OP-01", payment_status: "active", payment_state: "pending", can_post: true,
};
const ok = (data: unknown) => ({ data, error: null });
const fallo = (message: string) => ({ error: { message }, data: null });

beforeEach(() => {
  vi.resetAllMocks();
  mock.client.mockResolvedValue({ rpc: mock.rpc });
  mock.gate.mockResolvedValue({ ok: true, role: "accounting", tenantId: id(6), userId: id(7) });
  mock.view.mockResolvedValue(null);
});

describe("Tesorería · pago previo al asiento de una compra", () => {
  it("una lectura incompleta no habilita un pago ni se presenta como una lista vacía", async () => {
    mock.rpc.mockResolvedValueOnce(fallo("PGRST202")).mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok([solicitud, { amount: 1 }])).mockResolvedValueOnce(ok([]));
    expect((await contextoPagoPrevio(p.billId)).ok).toBe(false);
    expect((await listarPagosPrevios(0)).ok).toBe(false);
    expect((await listarPagosPrevios(0)).ok).toBe(false);
    expect(await listarPagosPrevios(0)).toEqual({ ok: true, data: { rows: [], siguiente: false } });
  });

  it("permite la vista con acceso de lectura y sin edición, conservando los pagos saldados", async () => {
    mock.gate.mockResolvedValue({ ok: false, denied: "Sin edición" });
    mock.rpc.mockResolvedValueOnce(ok(Array.from({ length: 21 }, (_, i) => ({
      ...pago, attempt_id: id(20 + i), receipt: { privado: true }, events: [{ interno: true }],
    }))));
    const list = await listarPagosPrevios(1);
    expect(mock.view).toHaveBeenCalledWith(expect.anything(), "treasury");
    expect(mock.rpc).toHaveBeenCalledWith("list_purchase_payment_requests", {
      p_offset: 20, p_limit: 21, p_bill_id: null, p_attempt_id: null, p_pending_only: false,
    });
    expect(list.ok && list.data.siguiente).toBe(true);
    if (!list.ok) throw Error();
    expect(list.data.rows).toHaveLength(20);
    expect(list.data.rows[0].current_balance).toBe(0);
    expect(list.data.rows[0]).not.toHaveProperty("receipt");
    expect(list.data.rows[0]).not.toHaveProperty("events");
    expect((await solicitarPagoPrevio(p)).ok).toBe(false);
    expect((await ejecutarPagoPrevio(p.attemptId)).ok).toBe(false);
    expect((await regularizarPagoPrevio(p.attemptId, "payment")).ok).toBe(false);
    expect(mock.rpc).toHaveBeenCalledTimes(1);
  });

  it("acota a la CxP de la orden desde la base y rechaza filas cruzadas o una clave inválida", async () => {
    mock.rpc.mockResolvedValueOnce(ok([pago])).mockResolvedValueOnce(ok([{ ...pago, bill_id: id(9) }]));
    expect(await listarPagosPrevios(2, true, p.billId)).toMatchObject({ ok: true, data: { rows: [{ bill_id: p.billId }] } });
    expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("list_purchase_payment_requests", {
      p_bill_id: p.billId, p_attempt_id: null, p_pending_only: true, p_offset: 40, p_limit: 21,
    });
    expect((await listarPagosPrevios(2, false, p.billId)).ok).toBe(false);
    expect((await listarPagosPrevios(0, false, "")).ok).toBe(false);
    expect(mock.rpc).toHaveBeenCalledTimes(2);
  });

  it("proyecta solo la constancia y el historial legibles del intento sin notas ni IDs personales o bancarios", async () => {
    const receipt = { paid_amount: 57.25, total_amount: 73, fully_paid: false };
    const evento = { action: "approved", reason: "Comprobado", created_at: solicitud.created_at, actor_name: "Revisora" };
    mock.rpc.mockResolvedValue(ok([{ ...pago, requested_by: id(20), notes: "privado", cash_account_id: id(21),
      receipt: { ...receipt, notes: "privado", cash_account_id: id(21) },
      events: [{ ...evento, actor_id: id(22), notes: "privado" }] }]));
    const detalle = await consultarPagoPrevio(p.attemptId);
    if (!detalle.ok) throw Error();
    expect(detalle.data.receipt).toStrictEqual(receipt);
    expect(detalle.data.events).toStrictEqual([evento]);
    expect(detalle.data).not.toHaveProperty("notes");
    expect(detalle.data).not.toHaveProperty("requested_by");
    expect(detalle.data).not.toHaveProperty("cash_account_id");
  });

  it("un dato inconsistente no inventa una constancia ni oculta la OP registrada", async () => {
    mock.rpc.mockResolvedValue(ok([{ ...pago, events: [{ action: "approved", created_at: "ayer" }],
      receipt: { paid_amount: 10, total_amount: 70, fully_paid: true } }]));
    expect(await consultarPagoPrevio(p.attemptId)).toMatchObject({
      ok: true, data: { payment_code: "OP-01", receipt: null, events: null },
    });
  });

  it("filtra los pendientes al solicitar la página y conserva las filas sin cuenta disponible", async () => {
    mock.rpc.mockResolvedValueOnce(ok([{ ...solicitud, cash_account_name: null, can_decide: true, can_execute: true, can_reject: true }]));
    const r = await listarPagosPrevios(0, true);
    expect(mock.rpc).toHaveBeenCalledWith("list_purchase_payment_requests", expect.objectContaining({
      p_offset: 0, p_pending_only: true,
    }));
    expect(r.ok && r.data.rows[0]).toMatchObject({ can_decide: false, can_execute: false, can_reject: true, cash_account_name: "Cuenta no disponible" });
  });

  const consultas = [
    { nombre: "listarPagosPrevios", leer: () => listarPagosPrevios(0), intento: null, limite: 21 },
    { nombre: "consultarPagoPrevio", leer: () => consultarPagoPrevio(p.attemptId), intento: p.attemptId, limite: 1 },
  ];

  it.each(consultas)("$nombre corta antes de la RPC si se deniega la vista de Tesorería", async ({ leer }) => {
    mock.view.mockResolvedValue("Acceso denegado");
    expect(await leer()).toMatchObject({ ok: false, error: "Acceso denegado" });
    expect(mock.view).toHaveBeenCalledExactlyOnceWith(expect.anything(), "treasury");
    expect(mock.rpc).not.toHaveBeenCalled();
    expect(mock.gate).not.toHaveBeenCalled();
  });

  it.each(consultas)("$nombre espera permiso y solo consulta con la misma sesión", async ({ leer, intento, limite }) => {
    const acceso = Promise.withResolvers<string | null>();
    const propiedades: PropertyKey[] = [];
    const sesion = new Proxy({ rpc: mock.rpc }, {
      get(target, key, receiver) {
        // La resolución de una promesa comprueba si el valor es otra promesa.
        if (key === "then") return undefined;
        propiedades.push(key);
        if (key !== "rpc") throw Error("Acceso distinto de la RPC de consulta");
        return Reflect.get(target, key, receiver);
      },
    });
    mock.client.mockResolvedValue(sesion);
    mock.view.mockReturnValue(acceso.promise);
    mock.gate.mockResolvedValue({ ok: false, denied: "Sin edición" });
    mock.rpc.mockResolvedValue(ok([pago]));

    const resultado = leer();
    await vi.waitFor(() => expect(mock.view).toHaveBeenCalledTimes(1));
    expect(mock.view.mock.calls[0][0] === sesion).toBe(true);
    expect(mock.view.mock.calls[0][1]).toBe("treasury");
    expect(propiedades).toEqual([]);
    expect(mock.rpc).not.toHaveBeenCalled();

    acceso.resolve(null);
    expect((await resultado).ok).toBe(true);
    expect(mock.client).toHaveBeenCalledTimes(1);
    expect(propiedades).toEqual(["rpc"]);
    expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("list_purchase_payment_requests", {
      p_attempt_id: intento, p_limit: limite, p_offset: 0, p_bill_id: null, p_pending_only: false,
    });
    expect(mock.gate).not.toHaveBeenCalled();
    expect(mock.bill).not.toHaveBeenCalled();
    expect(mock.refresh).not.toHaveBeenCalled();
  });

  it.each([{ amount: 0 }, { amount: 1.001 }, { amount: NaN }, { reason: " " }, { support: "" },
    { support: "x".repeat(501) }, { paidAt: "2026-02-30" }, { cashAccountId: "x" }, { attemptId: "" }])(
    "valida el intento antes de llamar la RPC (%j)", async cambio => {
      expect((await solicitarPagoPrevio({ ...p, ...cambio })).ok).toBe(false);
      expect(mock.rpc).not.toHaveBeenCalled();
    });

  it("normaliza el intento sin reenviar atributos de autorización", async () => {
    mock.rpc.mockResolvedValue(ok(solicitud));
    const payload = { ...p, can_decide: true, approved: true, tenant_id: id(8) };
    expect((await solicitarPagoPrevio(payload)).ok).toBe(true);
    expect(mock.rpc).toHaveBeenCalledWith("request_purchase_payment", {
      p_attempt_id: p.attemptId, p_bill_id: p.billId, p_amount: p.amount, p_cash_account_id: p.cashAccountId,
      p_method: p.method, p_paid_at: p.paidAt, p_reference: "REF", p_notes: null,
      p_reason: "Solicitud de prueba", p_support: "SOP-1",
    });
  });

  it("una respuesta ajena nunca confirma la solicitud", async () => {
    mock.rpc.mockResolvedValue(ok({ ...solicitud, attempt_id: id(9) }));
    expect(await solicitarPagoPrevio(p)).toMatchObject({ ok: false, incierto: true });
    expect((await consultarPagoPrevio(p.attemptId)).ok).toBe(false);
  });

  it("exige administración y conserva la denegación de autoaprobación de la base", async () => {
    expect((await decidirPagoPrevio(p.attemptId, "approved", "Revisado")).ok).toBe(false);
    expect(mock.rpc).not.toHaveBeenCalled();
    mock.gate.mockResolvedValue({ ok: true, role: "admin" });
    mock.rpc.mockResolvedValue(fallo("PAYMENT_SELF_APPROVAL"));
    expect(await decidirPagoPrevio(p.attemptId, "approved", "Revisado")).toMatchObject({
      ok: false, error: expect.stringContaining("Otra persona"),
    });
  });

  it.each(["approved", "rejected", "revoked"] as const)("exige motivo y respeta la decisión %s", async decision => {
    mock.gate.mockResolvedValue({ ok: true, role: "admin" });
    expect((await decidirPagoPrevio(p.attemptId, decision, " ")).ok).toBe(false);
    mock.rpc.mockResolvedValue(ok({ ...solicitud, status: decision }));
    expect((await decidirPagoPrevio(p.attemptId, decision, " Revisión ")).ok).toBe(true);
    expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("decide_purchase_payment", {
      p_attempt_id: p.attemptId, p_decision: decision, p_reason: "Revisión",
    });
  });

  it("si cambia el saldo detiene el intento y no usa el escritor anterior", async () => {
    mock.rpc.mockResolvedValue(fallo("PAYMENT_REQUEST_STALE"));
    expect((await ejecutarPagoPrevio(p.attemptId)).ok).toBe(false);
    expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("execute_purchase_payment", { p_attempt_id: p.attemptId });
  });

  it("recupera la constancia con una sola lectura tras un fallo de transporte", async () => {
    mock.rpc.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(ok([pago]));
    expect(await ejecutarPagoPrevio(p.attemptId)).toMatchObject({
      ok: true, data: { payment_code: "OP-01", current_balance: 0, bill_state: "pending" },
    });
    expect(mock.rpc.mock.calls.map(([rpc]) => rpc)).toEqual(["execute_purchase_payment", "list_purchase_payment_requests"]);
    expect(mock.rpc.mock.calls[1][1].p_attempt_id).toBe(p.attemptId);
  });

  it("no inventa pago confirmado ante respuestas incompletas ni registra un segundo intento", async () => {
    mock.rpc.mockResolvedValueOnce(ok({ ...pago, payment_id: null })).mockResolvedValueOnce(ok([]));
    expect(await ejecutarPagoPrevio(p.attemptId)).toMatchObject({ ok: false, incierto: true });
    expect(mock.rpc.mock.calls.map(([rpc]) => rpc)).toEqual(["execute_purchase_payment", "list_purchase_payment_requests"]);
  });

  it("conserva la OP tras fallo del asiento y permite recuperar solo ese asiento", async () => {
    mock.rpc.mockResolvedValueOnce(ok(pago)).mockResolvedValueOnce(fallo("FAIL"))
      .mockResolvedValueOnce(ok([pago])).mockResolvedValueOnce(ok({ ...pago, payment_state: "linked" }));
    expect(await ejecutarPagoPrevio(p.attemptId)).toMatchObject({
      ok: true, data: { payment_code: "OP-01" }, aviso: expect.stringContaining("sin volver a pagar"),
    });
    expect(await regularizarPagoPrevio(p.attemptId, "payment")).toMatchObject({
      ok: true, data: { payment_code: "OP-01", payment_state: "linked" },
    });
    expect(mock.rpc.mock.calls.map(([rpc]) => rpc)).toEqual([
      "execute_purchase_payment", "post_purchase_payment", "list_purchase_payment_requests", "post_purchase_payment",
    ]);
  });

  it("reintenta la causación de la deuda por la vía de Compras y relee la excepción", async () => {
    mock.rpc.mockResolvedValueOnce(ok([pago])).mockResolvedValueOnce(ok([{ ...pago, bill_state: "linked" }]));
    mock.bill.mockResolvedValueOnce({ outcome: "posted" });
    expect(await regularizarPagoPrevio(p.attemptId, "bill")).toMatchObject({ ok: true, data: { bill_state: "linked" } });
    expect(mock.bill).toHaveBeenCalledExactlyOnceWith(solicitud.order_id, solicitud.bill_id);
    expect(mock.rpc.mock.calls.every(([n]) => n === "list_purchase_payment_requests")).toBe(true);
  });
});
