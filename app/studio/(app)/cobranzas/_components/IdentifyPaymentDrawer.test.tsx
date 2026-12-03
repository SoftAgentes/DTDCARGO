import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Receivable } from "@/lib/studio/payment-queries";
import type { PaymentReceipt } from "@/lib/studio/payment-types";
const mocks = vi.hoisted(() => ({ identify: vi.fn() }));
vi.mock("../actions", () => ({ identifyPayment: mocks.identify }));
import { IdentifyPaymentDrawer } from "./IdentifyPaymentDrawer";
afterEach(() => { cleanup(); vi.resetAllMocks(); });
function mount(currency: string, rate: number | null) {
  const row = (id: string, c: string, balance: number) => ({ invoice: { id, invoice_code: id, currency: c, fx_rate: rate, client_markbox: "TEST", client_name: "Cliente sintético" }, balance }) as Receivable;
  const done = vi.fn();
  render(<IdentifyPaymentDrawer receipt={{ id: "recibo", receipt_code: "REC-TEST", amount: 70, currency, method: "transferencia", received_at: "2026-12-01" } as PaymentReceipt}
    receivables={[row("correcta", currency, 100), row("otra-moneda", currency === "USD" ? "VES" : "USD", 1000), row("sin-saldo", currency, 0), row("insuficiente", currency, 69)]} onClose={vi.fn()} onDone={done} />);
  fireEvent.change(screen.getByLabelText("Cliente"), { target: { value: "TEST" } });
  const select = screen.getByLabelText(/Factura \(saldo/);
  expect(select).not.toHaveTextContent("otra-moneda");
  expect(select).not.toHaveTextContent("sin-saldo");
  expect(select).not.toHaveTextContent("insuficiente");
  fireEvent.change(select, { target: { value: "correcta" } });
  return done;
}
it.each([["VES", 7, "$10,00"], ["CNY", 7, "$10,00"], ["USD", null, "$70,00"], ["USDT", null, "$70,00"]])("%s muestra equivalente sin cambiar IDs ni fecha", async (currency, rate, amount) => {
  mocks.identify.mockResolvedValue({ invoiceCode: "correcta", fullyPaid: false });
  const done = mount(String(currency), rate as number | null);
  expect(screen.getByText(/Equivalente:/)).toHaveTextContent(String(amount));
  expect(screen.getByText(/Se aplican/)).toHaveTextContent("2026-12-01");
  fireEvent.click(screen.getByRole("button", { name: /Identificar y aplicar/ }));
  await waitFor(() => expect(mocks.identify).toHaveBeenCalledWith("recibo", "correcta"));
  await waitFor(() => expect(done).toHaveBeenCalledWith("correcta", false));
});
it.each(["VES", "CNY"])("%s sin tasa conserva monto original", (currency) => {
  mount(currency, null);
  expect(screen.getByText(/Se aplican/)).toHaveTextContent(`${currency} 70,00`);
  expect(screen.getByText(/Se aplican/)).toHaveTextContent("Sin equivalente disponible");
});
