import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { PaymentReport } from "@/lib/portal/payment-report-types";
vi.mock("../payment-report-actions", () => ({ resolvePaymentReport: vi.fn() }));
import { StudioInvoicePaymentReports } from "./StudioInvoicePaymentReports";
afterEach(cleanup);
const report = { id: "reporte", invoiceCode: "F-TEST", amount: 70, currency: "VES", status: "reportado", paidAt: "2026-12-01", method: "transferencia" } as PaymentReport;
it.each([["VES", 7, "$10,00"], ["CNY", 7, "$10,00"], ["USD", null, "$70,00"], ["USDT", null, "$70,00"]])("%s conserva monto guardado y muestra equivalente", (currency, rate, amount) => {
  render(<StudioInvoicePaymentReports items={[{ report: { ...report, currency: currency as PaymentReport["currency"] }, proofUrl: null }]} invoiceContext={{ currency: String(currency), fxRate: rate as number | null }} />);
  expect(screen.getByText(/Equivalente:/)).toHaveTextContent(String(amount));
  expect(screen.getByText(/Equivalente:/)).toHaveTextContent("No se convierte otra vez");
});
it.each(["VES", "CNY"])("%s sin tasa no inventa USD", (currency) => {
  const { container } = render(<StudioInvoicePaymentReports items={[{ report: { ...report, currency: currency as PaymentReport["currency"] }, proofUrl: null }]} invoiceContext={{ currency, fxRate: null }} />);
  expect(screen.getByText(/Sin equivalente/)).toBeInTheDocument();
  expect(container).toHaveTextContent(`${currency} 70,00`);
  expect(container).not.toHaveTextContent("$");
});
it("no aplica tasa de una factura con moneda distinta", () => {
  render(<StudioInvoicePaymentReports items={[{ report, proofUrl: null }]} invoiceContext={{ currency: "USD", fxRate: 7 }} />);
  expect(screen.getByText(/Sin equivalente/)).toBeInTheDocument();
});
it("distingue error de lista vacía", () => {
  const view = render(<StudioInvoicePaymentReports items={null} />);
  expect(screen.getByText(/No pudimos consultar/)).toBeInTheDocument();
  view.rerender(<StudioInvoicePaymentReports items={[]} />);
  expect(view.container).toBeEmptyDOMElement();
});
