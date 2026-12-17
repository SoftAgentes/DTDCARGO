import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPayable } from "@/lib/studio/treasury/bill-queries";
import type { SolicitudPrevia } from "@/lib/studio/treasury/pagos-previos";
import { BillDrawer } from "./BillDrawer";
import { TesoreriaClient } from "./TesoreriaClient";
import { PagosPrevios } from "./PagosPrevios";

const m = vi.hoisted(() => ({
  context: vi.fn(), request: vi.fn(), read: vi.fn(), list: vi.fn(), decide: vi.fn(),
  execute: vi.fn(), post: vi.fn(), refresh: vi.fn(), history: vi.fn(), ordinary: vi.fn(), abrir: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }),
}));
vi.mock("../actions", () => ({
  createBill: vi.fn(), getBillHistory: m.history, linkBillCost: vi.fn(), registerPayment: m.ordinary,
  voidBill: vi.fn(), voidPayment: vi.fn(),
}));
vi.mock("../pagos-previos-actions", () => ({
  contextoPagoPrevio: m.context, solicitarPagoPrevio: m.request,
  consultarPagoPrevio: m.read, listarPagosPrevios: m.list, decidirPagoPrevio: m.decide,
  ejecutarPagoPrevio: m.execute, regularizarPagoPrevio: m.post,
}));

const pedido: SolicitudPrevia = {
  attempt_id: "intento", bill_id: "deuda", order_id: "orden", order_code: "OC-1", bill_code: "CXP-01",
  supplier_name: "Logística demo", cash_account_name: "Banco demo", amount: 70, balance: 70,
  current_balance: 70, paid_at: "2026-12-16", method: "transferencia", reference: "REF-1",
  reason: "Urgencia de prueba", support: "SOP-01", status: "requested", created_at: "2026-12-11T17:30:00Z",
  requested_by_name: "Solicitante de prueba", decided_by_name: null, decided_at: null, decision_reason: null,
  payment_code: null, payment_id: null, payment_status: null, executed_at: null,
  executed_by_name: null, payment_state: null, bill_state: "pending", can_decide: false, can_execute: false,
  can_revoke: false, can_post: false, can_reject: false,
};

const pagado: SolicitudPrevia = {
  ...pedido, status: "paid", payment_id: "pago", payment_code: "OP-0001", current_balance: 0,
  payment_state: "pending", payment_status: "active", can_post: true,
};
const ok = (data: unknown) => ({ ok: true, data });
const lista = (rows: SolicitudPrevia[], siguiente = false) => ok({ rows, siguiente });
const boton = (name: string) => screen.getByRole("button", { name });

function cuenta() {
  const payable = buildPayable({
    id: "deuda", bill_code: "CXP-01", tenant_id: "empresa", supplier_id: "proveedor",
    supplier_name: "Proveedor demo", concept: "Trámites", expense_account_id: "gasto",
    currency: "USD", fx_rate: null, total_amount: 70, paid_amount: 0, status: "pendiente",
    bill_kind: "full", issue_date: "2026-12-11", due_date: "2026-12-19", reference: null,
    shipment_id: null, journal_entry_id: null, notes: null, created_at: "2026-12-11T14:00:00Z",
    updated_at: "2026-12-11T14:00:00Z", deleted_at: null, purchase_order_id: "orden",
  });
  render(<BillDrawer payable={payable} supplier={null} cashAccounts={[{ id: "banco", code: "1", name: "Banco demo" }]}
    onClose={vi.fn()} onPrevios={m.abrir} />);
  fireEvent.click(boton("Registrar pago"));
}

function seguimiento(s: SolicitudPrevia, canPay = true) {
  m.list.mockResolvedValue(lista([s]));
  m.read.mockResolvedValue(ok(s));
  render(<PagosPrevios intento={s.attempt_id} canPay={canPay} canPostBill={canPay} />);
}

beforeEach(() => {
  vi.resetAllMocks();
  m.history.mockResolvedValue({ payments: [] });
  m.context.mockResolvedValue(ok({ state: "pending", order_id: "orden", can_request: true }));
});
afterEach(cleanup);

describe("Pago previo en Tesorería", () => {
  it("pide motivo y soporte antes de enviar, conserva el intento ante respuesta perdida y no paga", async () => {
    m.request.mockRejectedValueOnce(new Error("corte"));
    cuenta();
    const enviar = await screen.findByRole("button", { name: "Solicitar aprobación" });
    expect(enviar).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Confirmar pago" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Motivo de la excepción"), { target: { value: pedido.reason } });
    expect(enviar).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Referencia del soporte"), { target: { value: pedido.support } });
    fireEvent.click(enviar);
    const recuperar = await screen.findByRole("button", { name: "Recuperar solicitud" });
    const intento = m.request.mock.calls[0][0].attemptId;
    expect(intento).toMatch(/^[a-f0-9-]{36}$/);
    expect(screen.getByLabelText("Motivo de la excepción")).toBeDisabled();
    m.read.mockResolvedValueOnce(ok({ ...pedido, attempt_id: intento }));
    fireEvent.click(recuperar);
    await waitFor(() => expect(m.abrir).toHaveBeenCalledWith(intento));
    expect(m.request).toHaveBeenCalledTimes(1);
    expect(m.read).toHaveBeenCalledWith(intento);
    expect(m.ordinary).not.toHaveBeenCalled();
    expect(m.execute).not.toHaveBeenCalled();
  });

  it.each([
    { ok: false, error: "RPC no disponible" },
    ok({ state: "pending", order_id: "orden", can_request: false }),
    ok({ state: "ordinary", order_id: "otra" }),
    ok({ state: "review", order_id: "orden" }),
  ])("bloquea ante contexto incompleto, ajeno o denegado", async r => {
    m.context.mockResolvedValueOnce(r);
    cuenta();
    expect(await screen.findByText(/No podemos confirmar/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar pago" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Solicitar aprobación" })).not.toBeInTheDocument();
  });

  it("mantiene la vía ordinaria de la compra causada", async () => {
    m.context.mockResolvedValueOnce(ok({ state: "ordinary", order_id: "orden" }));
    cuenta();
    expect(await screen.findByRole("button", { name: "Confirmar pago" })).toBeEnabled();
    expect(screen.queryByLabelText("Motivo de la excepción")).not.toBeInTheDocument();
  });

  it("exige otra persona y deja consultar los datos a quien solicitó", async () => {
    seguimiento(pedido);
    expect(await screen.findByText("SOP-01")).toBeInTheDocument();
    expect(screen.getByText("Banco demo")).toBeInTheDocument();
    expect(screen.getByText("REF-1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rechazar" })).not.toBeInTheDocument();
  });

  it.each([["Aprobar", "approved"], ["Rechazar", "rejected"], ["Revocar", "revoked"]])(
    "exige motivo para %s y no ejecuta el pago por decidir", async (nombre, decision) => {
      const revocar = decision === "revoked";
      seguimiento({ ...pedido, status: revocar ? "approved" : "requested", can_decide: !revocar, can_reject: !revocar, can_revoke: revocar });
      m.decide.mockResolvedValue(ok({ ...pedido, status: decision }));
      const decisionBtn = await screen.findByRole("button", { name: nombre });
      expect(decisionBtn).toBeDisabled();
      fireEvent.change(screen.getByLabelText("Motivo de la decisión"), { target: { value: "Verificado" } });
      fireEvent.click(decisionBtn);
      await waitFor(() => expect(m.decide).toHaveBeenCalledExactlyOnceWith(pedido.attempt_id, decision, "Verificado"));
      expect(m.execute).not.toHaveBeenCalled();
    });

  it.each([{ bill_state: "period_closed" as const }, { cash_account_name: "Cuenta no disponible" }])(
    "permite rechazar sin aprobar con período cerrado o cuenta retirada (%j)", async cambio => {
      seguimiento({ ...pedido, ...cambio, can_reject: true });
      const rechazar = await screen.findByRole("button", { name: "Rechazar" });
      expect(screen.queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
      expect(rechazar).toBeDisabled();
      fireEvent.change(screen.getByLabelText("Motivo de la decisión"), { target: { value: "Revisar pago" } });
      m.decide.mockResolvedValue(ok({ ...pedido, status: "rejected" }));
      fireEvent.click(rechazar);
      await waitFor(() => expect(m.decide).toHaveBeenCalledExactlyOnceWith(pedido.attempt_id, "rejected", "Revisar pago"));
    });

  it("respeta la vista de solo lectura aunque exista una acción en la fila", async () => {
    seguimiento({ ...pedido, can_decide: true, can_reject: true }, false);
    expect(await screen.findByText("SOP-01")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rechazar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
  });

  it("conserva la decisión anterior al revocar y la muestra en orden de registro", async () => {
    seguimiento({ ...pedido, status: "revoked", events: [
      { action: "approved", actor_name: "Revisor", reason: "Procede", created_at: pedido.created_at },
      { action: "revoked", actor_name: null, reason: "bill_posted", created_at: pedido.created_at },
    ] });
    const cambios = await screen.findByRole("region", { name: "Historial de cambios" });
    const eventos = within(cambios).getAllByRole("listitem");
    expect(eventos).toHaveLength(2);
    expect(eventos[0]).toHaveTextContent(/Aprobación.*Revisor.*Procede/);
    expect(eventos[1]).toHaveTextContent(/Revocación.*Se registró el asiento de la deuda/);
    expect(cambios).not.toHaveTextContent(/bill_posted/);
  });

  it("separa la constancia del primer abono del saldo vigente tras la liquidación", async () => {
    seguimiento({ ...pagado, balance: 95, receipt: { total_amount: 100, paid_amount: 75, fully_paid: false } });
    const recibo = await screen.findByRole("region", { name: "Constancia original" });
    expect(recibo).toHaveTextContent("Saldo al pagar$25,00");
    expect(recibo).toHaveTextContent("Pagado acumulado$75,00");
    expect(recibo).toHaveTextContent("Abono parcial");
    expect(screen.getByText("Saldo vigente").parentElement).toHaveTextContent("$0,00");
  });

  it("muestra el saldo original incluso si el pago que saldó la deuda se anuló", async () => {
    seguimiento({ ...pagado, current_balance: 70, payment_status: "void", payment_state: "void",
      receipt: { total_amount: 70, paid_amount: 70, fully_paid: true } });
    const recibo = await screen.findByRole("region", { name: "Constancia original" });
    expect(recibo).toHaveTextContent("Saldo al pagar$0,00");
    expect(recibo).toHaveTextContent("Deuda saldada");
    expect(screen.getByText("Saldo vigente").parentElement).toHaveTextContent("$70,00");
  });

  it("abre la CxP saldada desde la OC, mantiene el filtro al paginar y enlaza al historial completo", async () => {
    m.list.mockResolvedValueOnce(lista([pagado], true)).mockResolvedValueOnce(lista([pagado]));
    render(<TesoreriaClient previos billIdPrevios={pagado.bill_id} canPay={false} payables={[]} payments={[]}
      kpis={{ porPagar: 0, vencido: 0, porPagarUsd: 0, vencidoUsd: 0, pagadoMes: 70, pagadoMesUsd: 70,
        pagosMesSinTasa: 0, proveedoresActivos: 0, cxpSinTasa: 0, vencidasSinTasa: 0 }}
      paymentTotals={{ pagadoUsd: 70, pagadoSinTasa: 0, remesasUsd: 0, remesasSinTasa: 0 }}
      suppliers={[]} expenseAccounts={[]} cashAccounts={[]} />);
    expect(await screen.findByText(/OC-1 · CXP-01/)).toBeInTheDocument();
    expect(m.list).toHaveBeenCalledExactlyOnceWith(0, false, pagado.bill_id);
    expect(screen.getByRole("link", { name: "Ver historial completo" })).toHaveAttribute("href", "/studio/tesoreria?tab=previos");
    fireEvent.click(boton("Siguiente"));
    expect(await screen.findByText("Página 2")).toBeInTheDocument();
    expect(m.list).toHaveBeenLastCalledWith(1, false, pagado.bill_id);
  });

  it("confirma el registro de lo aprobado y recupera solo el asiento de pago pendiente", async () => {
    seguimiento({ ...pedido, status: "approved", can_execute: true });
    m.execute.mockResolvedValue(ok(pagado));
    m.post.mockResolvedValue(ok({ ...pagado, payment_state: "linked", can_post: false }));
    fireEvent.click(await screen.findByRole("button", { name: "Registrar pago aprobado" }));
    expect(m.execute).not.toHaveBeenCalled();
    expect(await screen.findByText(/Causación pendiente.*OC-1.*Banco demo/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar registro" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar asiento del pago" }));
    await waitFor(() => expect(m.post).toHaveBeenCalledExactlyOnceWith(pedido.attempt_id, "payment"));
    expect(m.execute).toHaveBeenCalledExactlyOnceWith(pedido.attempt_id);
    expect(screen.getByText("OP-0001")).toBeInTheDocument();
    expect(screen.getByText("Falta asiento de la deuda")).toBeInTheDocument();
  });

  it("conserva la deuda saldada durante el cierre sin mostrar acciones a quien solo consulta", async () => {
    seguimiento({ ...pagado, bill_state: "period_closed" }, false);
    expect(await screen.findByText("Saldo vigente")).toBeInTheDocument();
    expect(screen.getByText("$0,00")).toBeInTheDocument();
    expect(screen.getByText("Asiento de la deuda")).toBeInTheDocument();
    expect(screen.getByText("Asiento del pago")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar asiento de la deuda" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar asiento del pago" })).not.toBeInTheDocument();
  });

  it("calcula la antigüedad por día de Caracas aunque UTC ya cambió de fecha", async () => {
    // 00:05 UTC del 16 todavía es el 15 en Caracas. La solicitud anterior al
    // corte de las 04:00 UTC del 12 pertenece al 11 en la empresa.
    vi.setSystemTime(new Date("2026-12-16T00:05:00Z"));
    try {
      m.list.mockResolvedValueOnce(lista([
        { ...pedido, created_at: "2026-12-12T03:59:59Z" },
        { ...pedido, attempt_id: "otro", created_at: "2026-12-12T04:00:00Z" },
        { ...pedido, attempt_id: "hoy", created_at: "2026-12-15T04:00:00Z" },
      ]));
      render(<PagosPrevios intento={null} canPay={false} canPostBill={false} />);
      expect(await screen.findByText(/Hace 4 días/)).toBeInTheDocument();
      expect(screen.getByText(/Hace 3 días/)).toBeInTheDocument();
      expect(screen.getByText(/Hoy ·/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("filtra en el servidor y vuelve a la primera página sin ocultar el historial regularizado", async () => {
    const cerrada: SolicitudPrevia = { ...pagado, bill_state: "linked", payment_state: "linked" };
    m.list.mockResolvedValueOnce(lista([cerrada], true)).mockResolvedValueOnce(lista([pagado]))
      .mockResolvedValueOnce(lista([pagado])).mockResolvedValueOnce(lista([cerrada], true));
    render(<PagosPrevios intento={null} canPay={false} canPostBill={false} />);
    expect(await screen.findByText("Regularizada")).toBeInTheDocument();
    fireEvent.click(boton("Siguiente"));
    expect(await screen.findByText("Página 2")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Solo pendientes"));
    await waitFor(() => expect(m.list).toHaveBeenLastCalledWith(0, true, null));
    expect(await screen.findByText("Falta asiento de la deuda")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Solo pendientes"));
    expect(await screen.findByText("Regularizada")).toBeInTheDocument();
    expect(m.list).toHaveBeenLastCalledWith(0, false, null);
  });

  it("mantiene la trazabilidad de una revocación automática en español", async () => {
    seguimiento({ ...pedido, status: "revoked", decided_at: "2026-12-16T15:01:00Z", decision_reason: "balance_changed" });
    expect(await screen.findByText("Cambió el saldo de la cuenta por pagar.")).toBeInTheDocument();
    expect(screen.queryByText("balance_changed")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar pago aprobado" })).not.toBeInTheDocument();
  });

  it("requiere consultar el mismo intento tras una ejecución incierta", async () => {
    seguimiento({ ...pedido, status: "approved", can_execute: true });
    m.execute.mockRejectedValueOnce(new Error());
    fireEvent.click(await screen.findByRole("button", { name: "Registrar pago aprobado" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar registro" }));
    expect(await screen.findByText(/No pudimos confirmar el resultado/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar pago aprobado" })).not.toBeInTheDocument();
    m.read.mockResolvedValueOnce(ok(pagado));
    fireEvent.click(boton("Consultar resultado"));
    expect(await screen.findByText("OP-0001")).toBeInTheDocument();
    expect(m.execute).toHaveBeenCalledTimes(1);
    expect(m.read).toHaveBeenLastCalledWith(pedido.attempt_id);
  });

  it("distingue una lectura fallida de una página sin solicitudes", async () => {
    m.list.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(lista([]));
    render(<PagosPrevios intento={null} canPay={false} canPostBill={false} />);
    expect(await screen.findByText(/No se pudo cargar/)).toBeInTheDocument();
    expect(screen.queryByText(/No hay solicitudes/)).not.toBeInTheDocument();
    fireEvent.click(boton("Actualizar"));
    expect(await screen.findByText(/No hay solicitudes/)).toBeInTheDocument();
  });
});
