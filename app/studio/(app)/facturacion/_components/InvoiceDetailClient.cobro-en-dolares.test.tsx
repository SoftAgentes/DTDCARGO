/**
 * SDD-0573 · El detalle de la factura y «Anular». Con cobros vivos la base no la
 * anula (0497): el botón se ve deshabilitado, con el motivo y dónde resolverlo.
 * Sin cobros, se ofrece, y el diálogo dice que el asiento de venta se revierte.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("../actions", () => ({
  createInvoice: vi.fn(async () => ({})),
  updateInvoice: vi.fn(async () => ({})),
  emitInvoice: vi.fn(async () => ({})),
  voidInvoice: vi.fn(async () => ({ ok: true })),
  registerPayment: vi.fn(),
  getManualCollectionIdentity: vi.fn(),
  getManualCollectionReceipt: vi.fn(),
  getManualCollectionBalance: vi.fn(),
  recoverManualCollectionEntry: vi.fn(),
  softDeleteInvoice: vi.fn(async () => ({})),
  duplicateInvoice: vi.fn(async () => ({})),
  lookupShipmentForInvoice: vi.fn(async () => ({ shipment: null })),
  lookupInvoiceBillingOptions: vi.fn(async () => null),
}));
vi.mock("@/app/studio/(app)/cobranzas/actions", () => ({
  registerCollection: vi.fn(),
  getManualCollectionIdentity: vi.fn(),
  getManualCollectionReceipt: vi.fn(),
  getManualCollectionBalance: vi.fn(),
  recoverManualCollectionEntry: vi.fn(),
  logActivity: vi.fn(),
  voidReceipt: vi.fn(),
  getReceivableHistory: vi.fn(async () => ({ receipts: [], activities: [] })),
}));
vi.mock("@/app/studio/(app)/cobranzas/_components/PendingReportsNotice", () => ({ PendingReportsNotice: () => null }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

import { InvoiceDetailClient } from "./InvoiceDetailClient";

import { getManualCollectionBalance, getManualCollectionIdentity, getManualCollectionReceipt, recoverManualCollectionEntry, registerPayment } from "../actions";
import { CobranzaDrawer } from "@/app/studio/(app)/cobranzas/_components/CobranzaDrawer";
import {
  getManualCollectionIdentity as getIdentidadCobranzas,
  registerCollection,
} from "@/app/studio/(app)/cobranzas/actions";
import type { IntentoCobro } from "@/lib/studio/collections/cobro-manual-sesion";

const FACTURA: Invoice = {
  id: "inv-0573",
  tenant_id: "t1",
  invoice_code: "F-2026-0573",
  client_markbox: "DTD-1001",
  client_name: "Cliente de prueba",
  client_rif: null,
  client_doc_kind: null,
  shipment_id: null,
  shipment_code: null,
  currency: "USD",
  fx_rate: null,
  iva_rate: 0,
  iva_mode: null,
  base_amount: 300,
  iva_amount: 0,
  total_amount: 300,
  status: "parcial",
  issued_at: "2026-10-01",
  due_date: null,
  paid_amount: 100,
  last_payment_at: null,
  lines: [{ desc: "Flete", qty: 1, unitPrice: 300 }],
  notes: null,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
  deleted_at: null,
};

let numeroActor = 0;
beforeEach(() => {
  vi.clearAllMocks();
  const identidad = { actor: `actor-facturacion-${++numeroActor}`, tenant: FACTURA.tenant_id };
  vi.mocked(getManualCollectionIdentity).mockResolvedValue(identidad);
  vi.mocked(getIdentidadCobranzas).mockResolvedValue(identidad);
  vi.mocked(registerPayment).mockResolvedValue({ resultado: "incierto" });
  vi.mocked(registerCollection).mockResolvedValue({ resultado: "incierto" });
  vi.mocked(getManualCollectionReceipt).mockResolvedValue(null);
  vi.mocked(getManualCollectionBalance).mockResolvedValue(null);
});
afterEach(() => { cleanup(); sessionStorage.clear(); });

describe("Facturación · cobro en dólares", () => {
  it.each([["VES", 36.5, "USD"], ["CNY", 7.2, "USD"], ["VES", null, "VES"], ["CNY", null, "CNY"]])("muestra la unidad cobrable %s", async (currency, fx_rate, unidad) => {
    render(<InvoiceDetailClient invoice={{ ...FACTURA, currency, fx_rate, total_amount: 1000, paid_amount: 0 } as Invoice} ivaOn={false} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} />);
    await userEvent.click(screen.getByRole("button", { name: /Registrar pago/ }));
    expect(screen.getByLabelText(`Monto a cobrar (${unidad})`)).toBeTruthy();
    if (!fx_rate) expect(screen.getByText(/Esta factura no tiene tasa/).closest('[role="status"]')).toHaveClass("studio-aviso");
  vi.mocked(registerPayment).mockClear();
    const confirmar = screen.getByRole("button", { name: "Registrar cobro" });
    await waitFor(() => expect(confirmar).toBeEnabled());
    await userEvent.click(confirmar);
    await waitFor(() => expect(registerPayment).toHaveBeenCalledWith(expect.objectContaining({ tenant: "t1" }), expect.objectContaining({
      factura: { id: FACTURA.id, codigo: FACTURA.invoice_code },
      datos: expect.objectContaining({ unidad: unidad === "USD" ? "USD" : "original" }),
    })));

  });
  it("con la fecha a medio escribir o inválida bloquea el cobro y no envía una fecha distinta", async () => {
    render(<InvoiceDetailClient invoice={{ ...FACTURA, status: "emitida", paid_amount: 0 }} ivaOn={false} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} />);
    await userEvent.click(screen.getByRole("button", { name: /Registrar pago/ }));
    const dialogo = screen.getByRole("dialog", { name: "Registrar cobro" });
    const fecha = within(dialogo).getByLabelText("Fecha") as HTMLInputElement;
    const confirmar = within(dialogo).getByRole("button", { name: "Registrar cobro" });
    await waitFor(() => expect(confirmar).toBeEnabled());

    await userEvent.clear(fecha);
    await userEvent.type(fecha, "1802");
    await waitFor(() => expect(confirmar).toBeDisabled());
    await userEvent.click(confirmar);
    expect(registerPayment).not.toHaveBeenCalled();

    await userEvent.clear(fecha);
    await userEvent.type(fecha, "31022026");
    expect(fecha).toHaveValue("31/02/2026");
    await waitFor(() => expect(confirmar).toBeDisabled());
    await userEvent.click(confirmar);
    expect(registerPayment).not.toHaveBeenCalled();
  });

  it("envía al servidor la fecha escrita en ISO", async () => {
    render(<InvoiceDetailClient invoice={{ ...FACTURA, status: "emitida", paid_amount: 0 }} ivaOn={false} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} />);
    await userEvent.click(screen.getByRole("button", { name: /Registrar pago/ }));
    const dialogo = screen.getByRole("dialog", { name: "Registrar cobro" });
    const fecha = within(dialogo).getByLabelText("Fecha") as HTMLInputElement;
    await userEvent.clear(fecha);
    await userEvent.type(fecha, "15122026");
    expect(fecha).toHaveValue("15/12/2026");
    const confirmar = within(dialogo).getByRole("button", { name: "Registrar cobro" });
    await waitFor(() => expect(confirmar).toBeEnabled());
    await userEvent.click(confirmar);
    await waitFor(() => expect(registerPayment).toHaveBeenCalledTimes(1));
    expect(vi.mocked(registerPayment).mock.calls[0][1]).toMatchObject({
      datos: expect.objectContaining({ fecha: "2026-12-15" }),
    });
  });

  it("anuncia y bloquea el cobro cuando se agota el saldo con el formulario abierto", async () => {
    let invoice: Invoice = { ...FACTURA, currency: "VES", fx_rate: null, total_amount: 1000, paid_amount: 0 };
    const { rerender } = render(<InvoiceDetailClient invoice={invoice} ivaOn={false} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Registrar pago" }));
    invoice = { ...invoice, paid_amount: 1000 };
    rerender(<InvoiceDetailClient invoice={invoice} ivaOn={false} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} />);
    expect(screen.getByRole("alert")).toHaveTextContent("La factura no tiene saldo disponible para cobrar.");
    expect(screen.getByRole("alert")).toHaveClass("studio-aviso");
    expect(screen.queryByText(/Esta factura no tiene tasa/)).toBeNull();
    const confirmar = screen.getByRole("button", { name: "Registrar cobro" });
    expect(confirmar).toBeDisabled();
    vi.mocked(registerPayment).mockClear();
    await userEvent.click(confirmar);
    expect(registerPayment).not.toHaveBeenCalled();
  });

});

const factura = { id: "7cda3b13-60f5-4a0f-ac61-acde7871b56c", codigo: FACTURA.invoice_code };
const cuenta = [{ id: "36ed7d9d-1467-4c31-8e0f-af5830f3d5cc", code: "C1", name: "Caja" }];
const recibo = (intento: IntentoCobro, id = "a6783dfb-a94d-45f0-81cb-76a4bb7bc1cc") => ({
  request_id: intento.clave.id, invoice_id: factura.id, invoice_code: factura.codigo,
  receipt_id: id, receipt_code: "R-2026-0001", receipt_state: "active" as const, replayed: true,
  posteo: "pendiente" as const,
});

describe("Formularios reales · recuperación de cobro manual", () => {
  it("el doble clic y el cambio a Facturación conservan el mismo intento tras perderse la respuesta", async () => {
    const invoice = { ...FACTURA, id: factura.id };
    let perderRespuesta = () => {};
    vi.mocked(registerCollection).mockImplementationOnce(() => new Promise((_, reject) => {
      perderRespuesta = () => reject(new Error("Respuesta perdida"));
    }));
    vi.mocked(registerPayment).mockImplementationOnce(async (_, intento) => recibo(intento));
    vi.mocked(getManualCollectionBalance).mockResolvedValue({ factura, saldo: 0, moneda: "USD", tasa: null });
    const { unmount } = render(<CobranzaDrawer receivable={{ invoice, balance: 200, balanceUsd: 200,
      lastActivity: null, promiseDate: null, daysOverdue: null, stage: "al-dia" }} cashAccounts={cuenta} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Registrar cobro" }));
    const confirmar = screen.getByRole("button", { name: "Confirmar cobro" });
    await waitFor(() => expect(confirmar).toBeEnabled());
    fireEvent.click(confirmar);
    fireEvent.click(confirmar);
    expect(registerCollection).toHaveBeenCalledTimes(1);
    const [identidad, intento] = vi.mocked(registerCollection).mock.calls[0];
    perderRespuesta();
    expect(await screen.findByText(/Operación incierta/)).toBeVisible();
    expect(Object.values(sessionStorage).map((v) => JSON.parse(v))).toEqual([intento.clave]);
    unmount();

    render(<InvoiceDetailClient invoice={{ ...invoice, status: "pagada", paid_amount: 300 }} ivaOn={false} cashAccounts={cuenta} />);
    await userEvent.click(await screen.findByRole("button", { name: "Revisar cobro" }));
    await userEvent.click(screen.getByRole("button", { name: "Reenviar el mismo intento" }));
    expect(registerPayment).toHaveBeenCalledExactlyOnceWith(identidad, intento);
    expect(await screen.findByText(/Constancia recuperada/)).toBeVisible();
    expect(await screen.findByText(/Saldo vigente \$0,00/)).toBeVisible();
    expect(await screen.findByText("Asiento por verificar.")).toBeVisible();
    vi.mocked(recoverManualCollectionEntry).mockResolvedValueOnce("pendiente_configuracion").mockResolvedValueOnce("asentado");
    await userEvent.click(screen.getByRole("button", { name: "Recuperar asiento" }));
    expect(await screen.findByText("Asiento pendiente. Falta configurar el cierre contable.")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Recuperar asiento" }));
    expect(await screen.findByText("Asiento registrado.")).toBeVisible();
    expect(recoverManualCollectionEntry).toHaveBeenCalledTimes(2);
    expect(registerPayment).toHaveBeenCalledTimes(1);
  });

  it("una clave de recarga sin constancia cierra el envío; la misma consulta puede recuperar el recibo revertido", async () => {
    const identidad = await getManualCollectionIdentity();
    const clave = { version: 1 as const, id: "c6e544bf-4484-4cf0-8ebd-80d9d218f348" };
    sessionStorage.setItem(`cobro-manual:${identidad!.tenant}:${identidad!.actor}:${factura.id}`, JSON.stringify(clave));
    vi.mocked(getManualCollectionReceipt).mockResolvedValueOnce(null).mockResolvedValueOnce({
      request_id: clave.id, invoice_id: factura.id, invoice_code: factura.codigo,
      receipt_id: "a6783dfb-a94d-45f0-81cb-76a4bb7bc1cc", receipt_code: "R-2026-0001", receipt_state: "voided",
    });
    vi.mocked(getManualCollectionBalance).mockResolvedValue({ factura, saldo: 200, moneda: "USD", tasa: null });
    render(<InvoiceDetailClient invoice={{ ...FACTURA, id: factura.id }} ivaOn={false} cashAccounts={cuenta} />);
    await userEvent.click(await screen.findByRole("button", { name: "Revisar cobro" }));
    await userEvent.click(screen.getByRole("button", { name: "Consultar recibo" }));
    expect(await screen.findByText(/Operación incierta/)).toBeVisible();
    const dialogo = screen.getByRole("dialog", { name: "Registrar cobro" });
    const aviso = within(dialogo).getByRole("status");
    expect(aviso).toHaveAttribute("data-tono", "atencion");
    expect(aviso).toHaveTextContent(/Operación incierta.*contacta a Contabilidad/);
    expect(aviso).toHaveTextContent(factura.codigo);
    expect(within(dialogo).getByRole("button", { name: "Consultar recibo" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Registrar cobro" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reenviar el mismo intento" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Consultar recibo" }));
    expect(await screen.findByText(/Recibo revertido/)).toBeVisible();
    expect(getManualCollectionReceipt).toHaveBeenLastCalledWith(identidad, clave, factura);
    expect(registerPayment).not.toHaveBeenCalled();
  });

  it("una nueva confirmación después de la constancia usa otra clave aunque el contenido sea igual", async () => {
    vi.mocked(registerPayment).mockImplementation(async (_, intento) => recibo(intento));
    vi.mocked(getManualCollectionBalance).mockResolvedValue({ factura, saldo: 200, moneda: "USD", tasa: null });
    render(<InvoiceDetailClient invoice={{ ...FACTURA, id: factura.id }} ivaOn={false} cashAccounts={cuenta} />);
    await userEvent.click(screen.getByRole("button", { name: "Registrar pago" }));
    const confirmar = screen.getByRole("button", { name: "Registrar cobro" });
    await waitFor(() => expect(confirmar).toBeEnabled());
    await userEvent.click(confirmar);
    await userEvent.click(await screen.findByRole("button", { name: "Registrar otro pago" }));
    await userEvent.click(screen.getByRole("button", { name: "Registrar cobro" }));
    expect(registerPayment).toHaveBeenCalledTimes(2);
    const [primero, segundo] = vi.mocked(registerPayment).mock.calls.map(([, intento]) => intento);
    expect(primero.datos).toEqual(segundo.datos);
    expect(primero.clave).not.toEqual(segundo.clave);
  });
});
