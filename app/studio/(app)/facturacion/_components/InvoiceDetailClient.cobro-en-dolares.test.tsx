/**
 * SDD-0573 · El detalle de la factura y «Anular». Con cobros vivos la base no la
 * anula (0497): el botón se ve deshabilitado, con el motivo y dónde resolverlo.
 * Sin cobros, se ofrece, y el diálogo dice que el asiento de venta se revierte.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("../actions", () => ({
  createInvoice: vi.fn(async () => ({})),
  updateInvoice: vi.fn(async () => ({})),
  emitInvoice: vi.fn(async () => ({})),
  voidInvoice: vi.fn(async () => ({ ok: true })),
  registerPayment: vi.fn(async () => ({})),
  softDeleteInvoice: vi.fn(async () => ({})),
  duplicateInvoice: vi.fn(async () => ({})),
  lookupShipmentForInvoice: vi.fn(async () => ({ shipment: null })),
  lookupInvoiceBillingOptions: vi.fn(async () => null),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

import { InvoiceDetailClient } from "./InvoiceDetailClient";

import { registerPayment } from "../actions";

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

afterEach(() => cleanup());

describe("Facturación · cobro en dólares", () => {
  it.each([["VES", 36.5, "USD"], ["CNY", 7.2, "USD"], ["VES", null, "VES"], ["CNY", null, "CNY"]])("muestra la unidad cobrable %s", async (currency, fx_rate, unidad) => {
    render(<InvoiceDetailClient invoice={{ ...FACTURA, currency, fx_rate, total_amount: 1000, paid_amount: 0 } as Invoice} ivaOn={false} cashAccounts={[{ id: "c1", code: "C1", name: "Caja" }]} />);
    await userEvent.click(screen.getByRole("button", { name: /Registrar pago/ }));
    expect(screen.getByLabelText(`Monto a cobrar (${unidad})`)).toBeTruthy();
    if (!fx_rate) expect(screen.getByText(/Esta factura no tiene tasa/).closest('[role="status"]')).toHaveClass("studio-aviso");
  vi.mocked(registerPayment).mockClear();
  await userEvent.click(screen.getByRole("button", { name: "Registrar cobro" }));
  await waitFor(() => expect(registerPayment).toHaveBeenCalledWith(FACTURA.id, expect.objectContaining({ amountCurrency: unidad === "USD" ? "USD" : "original" })));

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
