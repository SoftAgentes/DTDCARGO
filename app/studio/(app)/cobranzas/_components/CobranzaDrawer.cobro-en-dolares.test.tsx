/**
 * SDD-0573 · El detalle de la factura y «Anular». Con cobros vivos la base no la
 * anula (0497): el botón se ve deshabilitado, con el motivo y dónde resolverlo.
 * Sin cobros, se ofrece, y el diálogo dice que el asiento de venta se revierte.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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
  registerCollection: vi.fn(),
  getManualCollectionIdentity: vi.fn(),
  getManualCollectionReceipt: vi.fn(),
  getManualCollectionBalance: vi.fn(),
  recoverManualCollectionEntry: vi.fn(),
  getPendingReportsSummary: vi.fn(),
  logActivity: vi.fn(),
  voidReceipt: vi.fn(),
  getReceivableHistory: vi.fn(async () => ({ receipts: [], activities: [] })),
  softDeleteInvoice: vi.fn(async () => ({})),
  duplicateInvoice: vi.fn(async () => ({})),
  lookupShipmentForInvoice: vi.fn(async () => ({ shipment: null })),
  lookupInvoiceBillingOptions: vi.fn(async () => null),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

import { CobranzaDrawer } from "./CobranzaDrawer";
import { CobranzasClient } from "./CobranzasClient";
import { computeCollectionKpis, computeFundsSeparation, type Receivable } from "@/lib/studio/payment-queries";
vi.mock("./PendingReportsNotice", () => ({ PendingReportsNotice: () => null }));

import {
  getManualCollectionBalance, getManualCollectionIdentity, getManualCollectionReceipt,
  getReceivableHistory, logActivity, recoverManualCollectionEntry, registerCollection, voidReceipt,
} from "../actions";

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

let actor = 0;
beforeEach(() => {
  vi.mocked(getManualCollectionIdentity).mockResolvedValue({ actor: `actor-cobranzas-${++actor}`, tenant: "t1" });
  vi.mocked(registerCollection).mockResolvedValue({ resultado: "incierto" });
});

it("Cobranzas recupera constancia y asiento de la factura saldada ausente de la cola", async () => {
  const identidad = await getManualCollectionIdentity();
  const factura = { id: "735261ad-e2de-4562-a0cb-4cb6f27bc7bf", codigo: FACTURA.invoice_code };
  const clave = { version: 1 as const, id: "988483fe-fdd7-41a7-934a-40fd012e53dd" };
  sessionStorage.setItem(`cobro-manual:${identidad!.tenant}:${identidad!.actor}:${factura.id}`, JSON.stringify(clave));
  vi.mocked(registerCollection).mockClear();
  vi.mocked(getManualCollectionBalance).mockResolvedValue({ factura, saldo: 0, moneda: "USD", tasa: null });
  vi.mocked(getManualCollectionReceipt).mockResolvedValue({
    request_id: clave.id, invoice_id: factura.id, invoice_code: factura.codigo,
    receipt_id: "2cdf1510-d16d-45b4-b670-a33cedc568a0", receipt_code: "R-2026-0012", receipt_state: "active",
  });
  render(<CobranzasClient receivables={[]} cashAccounts={[]} unidentified={[]}
    kpis={computeCollectionKpis([])} separation={computeFundsSeparation([], { from: "2026-12-01", to: "2026-12-12" })} />);
  expect(screen.getByText("No hay facturas con saldo por cobrar.")).toBeVisible();
  await userEvent.click(await screen.findByRole("button", { name: "Consultar recibo" }));
  expect(await screen.findByText(/Constancia recuperada/)).toBeVisible();
  expect(screen.getByRole("link", { name: "R-2026-0012" })).toBeVisible();
  expect(getManualCollectionReceipt).toHaveBeenCalledWith(identidad, clave, factura);
  vi.mocked(recoverManualCollectionEntry).mockResolvedValueOnce("asentado");
  await userEvent.click(await screen.findByRole("button", { name: "Recuperar asiento" }));
  expect(await screen.findByText("Asiento registrado.")).toBeVisible();
  expect(recoverManualCollectionEntry).toHaveBeenCalledWith(identidad, "2cdf1510-d16d-45b4-b670-a33cedc568a0");
  expect(registerCollection).not.toHaveBeenCalled();
});
afterEach(() => { cleanup(); sessionStorage.clear(); });

describe("Cobranzas · cobro en dólares", () => {
 it.each([["VES", 36.5, 1000, "USD"], ["CNY", 7.2, 720, "USD"], ["VES", null, 1000, "VES"], ["CNY", null, 720, "CNY"], ["VES", 36.5, 0.01, "VES"]])("unidad y aviso por saldo %s", async (currency, fx_rate, total_amount, unidad) => {
  const invoice: Invoice = { ...FACTURA, currency: currency as Invoice["currency"], fx_rate, total_amount, paid_amount: 0 };
  render(<CobranzaDrawer receivable={{ invoice, balance: total_amount, balanceUsd: null, lastActivity: null, promiseDate: null, daysOverdue: 0, stage: "vencido" } satisfies Receivable} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} onClose={() => {}} />);
  await userEvent.click(screen.getByRole("button", { name: /Registrar cobro/ }));
  expect(screen.getByLabelText(`Monto a cobrar (${unidad})`)).toBeTruthy();
  if (!fx_rate) expect(screen.getByText(/Esta factura no tiene tasa/).closest('[role="status"]')).toHaveClass("studio-aviso");
  if (total_amount === 0.01) expect(screen.getByText(/El saldo se redondea/).closest('[role="status"]')).toHaveClass("studio-aviso");
  vi.mocked(registerCollection).mockClear();
  const confirmar = screen.getByRole("button", { name: "Confirmar cobro" });
  await waitFor(() => expect(confirmar).toBeEnabled());
  await userEvent.click(confirmar);
  await waitFor(() => expect(registerCollection).toHaveBeenCalledWith(expect.objectContaining({ tenant: "t1" }), expect.objectContaining({
    factura: { id: FACTURA.id, codigo: FACTURA.invoice_code },
    datos: expect.objectContaining({ unidad: unidad === "USD" ? "USD" : "original" }),
  })));

 });
  it("anuncia y bloquea el cobro cuando se agota el saldo con el formulario abierto", async () => {
    let invoice: Invoice = { ...FACTURA, currency: "VES", fx_rate: null, total_amount: 1000, paid_amount: 0 };
    const { rerender } = render(<CobranzaDrawer receivable={{ invoice, balance: invoice.total_amount - invoice.paid_amount, balanceUsd: null, lastActivity: null, promiseDate: null, daysOverdue: 0, stage: "vencido" }} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Registrar cobro" }));
    invoice = { ...invoice, paid_amount: 1000 };
    rerender(<CobranzaDrawer receivable={{ invoice, balance: invoice.total_amount - invoice.paid_amount, balanceUsd: null, lastActivity: null, promiseDate: null, daysOverdue: 0, stage: "vencido" }} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} onClose={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent("La factura no tiene saldo disponible para cobrar.");
    expect(screen.getByRole("alert")).toHaveClass("studio-aviso");
    expect(screen.queryByText(/Esta factura no tiene tasa/)).toBeNull();
    const confirmar = screen.getByRole("button", { name: "Confirmar cobro" });
    expect(confirmar).toBeDisabled();
    vi.mocked(registerCollection).mockClear();
    await userEvent.click(confirmar);
    expect(registerCollection).not.toHaveBeenCalled();
  });

});

describe("Cobranzas · consulta del historial", () => {
  function abrirHistorial() {
    const receivable: Receivable = {
      invoice: FACTURA,
      balance: 200,
      balanceUsd: 200,
      lastActivity: null,
      promiseDate: null,
      daysOverdue: null,
      stage: "al-dia",
    };
    render(<CobranzaDrawer receivable={receivable} cashAccounts={[]} onClose={() => {}} />);
  }

  it("permite volver a consultar si la lectura falla y solo entonces muestra un vacío confirmado", async () => {
    vi.clearAllMocks();
    vi.mocked(getReceivableHistory).mockRejectedValueOnce(new Error("Lectura fallida"));
    abrirHistorial();

    expect(screen.getByText("Cargando historial…")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo consultar el historial de cobros y gestiones.");
    expect(screen.queryByText("Sin cobros registrados todavía.")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Sin cobros registrados todavía.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(getReceivableHistory).toHaveBeenCalledTimes(2);
    expect(getReceivableHistory).toHaveBeenLastCalledWith(FACTURA.id);
    expect(registerCollection).not.toHaveBeenCalled();
    expect(logActivity).not.toHaveBeenCalled();
    expect(voidReceipt).not.toHaveBeenCalled();
  });

  it("muestra una denegación sin presentar un historial vacío", async () => {
    vi.mocked(getReceivableHistory).mockResolvedValueOnce({
      error: "No tienes permiso para ver esto.",
      receipts: [],
      activities: [],
    });
    abrirHistorial();

    expect(await screen.findByRole("alert")).toHaveTextContent("No tienes permiso para ver esto.");
    expect(screen.queryByText("Sin cobros registrados todavía.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  });

  it("avisa si falla la relectura después de registrar una gestión", async () => {
    vi.clearAllMocks();
    vi.mocked(logActivity).mockResolvedValueOnce({ ok: true });
    vi.mocked(getReceivableHistory)
      .mockResolvedValueOnce({ receipts: [], activities: [] })
      .mockRejectedValueOnce(new Error("Lectura fallida"));
    abrirHistorial();
    expect(await screen.findByText("Sin cobros registrados todavía.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Registrar contacto" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo consultar el historial de cobros y gestiones.");
    expect(screen.queryByText("Sin cobros registrados todavía.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Sin cobros registrados todavía.")).toBeInTheDocument();
    expect(logActivity).toHaveBeenCalledTimes(1);
    expect(getReceivableHistory).toHaveBeenCalledTimes(3);
  });
});
