/** SDD-0630 · aviso de reportes del portal sin revisar en el cobro (montos inventados). */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../actions", () => ({ getPendingPaymentReports: mocks.get }));

import { PendingReportsNotice } from "./PendingReportsNotice";

const INVOICE_ID = "11111111-1111-4111-8111-111111111111";
afterEach(() => { cleanup(); vi.resetAllMocks(); });

function mount(currency = "USD") {
  return render(<PendingReportsNotice invoiceId={INVOICE_ID} invoiceCode="F-0630-UI" currency={currency} />);
}

describe("PendingReportsNotice", () => {
  it("con reportes pendientes avisa cuántos, por cuánto, y enlaza a la factura", async () => {
    mocks.get.mockResolvedValue({ pending: { count: 2, amount: 150.5 } });
    mount();
    const note = await screen.findByRole("note");
    expect(note).toHaveTextContent(/reportó 2 pagos/i);
    expect(note).toHaveTextContent("por $150,50 que");
    expect(note).toHaveTextContent(/se contará dos veces/i);
    expect(note.textContent).toContain("reportados. Ir a la factura F-0630-UI");
    expect(screen.getByRole("link", { name: /ir a la factura F-0630-UI/i }))
      .toHaveAttribute("href", "/studio/facturacion/F-0630-UI");
    expect(mocks.get).toHaveBeenCalledWith(INVOICE_ID);
  });

  it("SDD-0687 §20 · en una factura VES el monto va en bolívares, sin $", async () => {
    mocks.get.mockResolvedValue({ pending: { count: 1, amount: 5220 } });
    mount("VES");
    const note = await screen.findByRole("note");
    expect(note).toHaveTextContent("VES 5.220,00");
    expect(note).not.toHaveTextContent("$");
  });

  it("un solo reporte usa el singular", async () => {
    mocks.get.mockResolvedValue({ pending: { count: 1, amount: 10 } });
    mount();
    expect(await screen.findByRole("note")).toHaveTextContent(/reportó un pago/i);
  });

  it("sin pendientes no muestra nada", async () => {
    mocks.get.mockResolvedValue({ pending: { count: 0, amount: 0 } });
    const view = mount();
    await vi.waitFor(() => expect(mocks.get).toHaveBeenCalled());
    await waitFor(() => expect(view.container).toBeEmptyDOMElement());
  });

  it.each([
    ["sin permiso", () => mocks.get.mockResolvedValue({ pending: null, error: "Sin acceso" })],
    ["error de lectura", () => mocks.get.mockResolvedValue({ pending: null })],
    ["la acción lanza", () => mocks.get.mockRejectedValue(new Error("red sintética"))],
  ])("%s: dice que no pudo revisar, no calla", async (_label, setup) => {
    setup();
    mount();
    expect(await screen.findByRole("note")).toHaveTextContent(/no pudimos revisar/i);
  });
});


describe("SDD-0687 §25 equivalencia informativa", () => {
  it.each([["VES", 36.5, 365, "$10,00"], ["CNY", 7, 70, "$10,00"], ["USD", null, 10, "$10,00"], ["USDT", null, 10, "$10,00"]])("%s usa la tasa de factura una sola vez", async (currency, fxRate, amount, expected) => {
    mocks.get.mockResolvedValue({ pending: { count: 2, amount } });
    render(<PendingReportsNotice invoiceId={INVOICE_ID} invoiceCode="F-TEST" currency={String(currency)} fxRate={fxRate as number | null} />);
    expect(await screen.findByRole("note")).toHaveTextContent(`Equivalente: ${expected}`);
    expect(screen.getByRole("note")).toHaveTextContent("se contará dos veces");
  });
  it.each(["VES", "CNY"])("%s sin tasa conserva original sin inventar USD", async (currency) => {
    mocks.get.mockResolvedValue({ pending: { count: 1, amount: 70 } });
    render(<PendingReportsNotice invoiceId={INVOICE_ID} invoiceCode="F-TEST" currency={currency} fxRate={null} />);
    const note = await screen.findByRole("note");
    expect(note).toHaveTextContent(`${currency} 70,00`);
    expect(note).toHaveTextContent("Sin equivalente disponible en USD");
    expect(note).not.toHaveTextContent("$");
  });
  it("distingue carga de cero", () => {
    mocks.get.mockReturnValue(new Promise(() => {}));
    mount();
    expect(screen.getByRole("status")).toHaveTextContent("Revisando reportes");
    expect(screen.queryByRole("note")).toBeNull();
  });
});

it("consolida primero el monto original y convierte una sola vez", async () => {
  mocks.get.mockResolvedValue({ pending: { count: 2, amount: 0.02 } });
  render(<PendingReportsNotice invoiceId={INVOICE_ID} invoiceCode="F-TEST" currency="VES" fxRate={3} />);
  expect(await screen.findByRole("note")).toHaveTextContent("Equivalente: $0,01");
});
it("residuo conserva la cifra original y no presenta USD cero como cobro", async () => {
  mocks.get.mockResolvedValue({ pending: { count: 1, amount: 0.01 } });
  render(<PendingReportsNotice invoiceId={INVOICE_ID} invoiceCode="F-TEST" currency="VES" fxRate={36.5} />);
  const note = await screen.findByRole("note");
  expect(note).toHaveTextContent("VES 0,01");
  expect(note).toHaveTextContent("Sin equivalente disponible");
  expect(note).not.toHaveTextContent("$0,00");
});
