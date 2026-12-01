/**
 * Tesorería muestra solo dólares (decisión de Sam del 2026-12-01: «Quitar el
 * signo de dólares de los bolívares: solamente tenemos que dejar los dólares»).
 *
 * Antes la cola, los KPI, el tab «Pagos» y el drawer de la CxP ponían `$`
 * delante de los bolívares de una CxP en VES (36.500 Bs salían «$36.500,00») y
 * los sumaban a los totales como si fueran dólares. Aquí los datos se arman con
 * las mismas funciones del servidor (buildPayable, computeTreasuryKpis,
 * paymentWithUsd, paymentTotalsUsd) y se mira lo que ve la persona.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TesoreriaClient } from "./TesoreriaClient";
import {
  buildPayable,
  computeTreasuryKpis,
  paymentTotalsUsd,
  paymentWithUsd,
} from "@/lib/studio/treasury/bill-queries";
import type { Supplier, SupplierBill, SupplierPayment } from "@/lib/studio/treasury/types";

const mocks = vi.hoisted(() => ({
  getPayableForBill: vi.fn(),
  getBillHistory: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }),
}));

vi.mock("../actions", () => ({
  getPayableForBill: (...a: unknown[]) => mocks.getPayableForBill(...a),
  getBillHistory: (...a: unknown[]) => mocks.getBillHistory(...a),
  createBill: vi.fn(),
  registerPayment: vi.fn(),
  voidBill: vi.fn(),
  voidPayment: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
  linkBillCost: vi.fn(),
}));

const TODAY = "2026-12-01";

/** CxP en bolívares: 36.500 Bs a 36,5 Bs/USD = 1.000 USD; pagado 3.650 Bs = 100 USD. */
const CXP_VES: SupplierBill = {
  id: "b-ves",
  tenant_id: "t1",
  bill_code: "CXP-2026-0007",
  supplier_id: "s1",
  supplier_name: "Proveedor Demo",
  concept: "Flete",
  expense_account_id: "e1",
  currency: "VES",
  fx_rate: 36.5,
  total_amount: 36500,
  paid_amount: 3650,
  status: "parcial",
  bill_kind: "full",
  issue_date: "2026-11-01",
  due_date: "2026-11-15",
  reference: null,
  shipment_id: null,
  journal_entry_id: null,
  notes: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
  deleted_at: null,
};

/** Su orden de pago, que hereda moneda y tasa de la CxP. */
const ORDEN_VES: SupplierPayment = {
  id: "p-ves",
  tenant_id: "t1",
  payment_code: "OP-2026-0009",
  bill_id: "b-ves",
  supplier_id: "s1",
  supplier_name: "Proveedor Demo",
  amount: 3650,
  currency: "VES",
  fx_rate: 36.5,
  method: "transferencia",
  cash_account_id: "c1",
  reference: null,
  paid_at: TODAY,
  journal_entry_id: null,
  notes: null,
  created_at: "2026-12-01T00:00:00Z",
  deleted_at: null,
};

const PROVEEDOR = {
  id: "s1",
  tenant_id: "t1",
  supplier_code: "PRV-0001",
  name: "Proveedor Demo",
  type: "naviera",
} as unknown as Supplier;

const PAYABLE = buildPayable(CXP_VES, TODAY);
const PAGOS = [paymentWithUsd(ORDEN_VES)];

function renderTesoreria() {
  return render(
    <TesoreriaClient
      payables={[PAYABLE]}
      kpis={computeTreasuryKpis([PAYABLE], PAGOS, TODAY)}
      payments={PAGOS}
      paymentTotals={paymentTotalsUsd(PAGOS)}
      suppliers={[PROVEEDOR]}
      expenseAccounts={[{ id: "e1", code: "5.1", name: "Flete" }]}
      cashAccounts={[{ id: "c1", code: "1.1.1", name: "Banco" }]}
    />,
  );
}

/** Ninguna cifra en bolívares con `$` delante, con o sin decimales. */
function sinBolivaresConDolar(root: HTMLElement) {
  const texto = root.textContent ?? "";
  expect(texto).not.toMatch(/\$\s?36\.500/);
  expect(texto).not.toMatch(/\$\s?32\.850/);
  expect(texto).not.toMatch(/\$\s?3\.650/);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getBillHistory.mockResolvedValue({ payments: PAGOS });
});

afterEach(cleanup);

describe("Tesorería · solo dólares (Sam, 2026-12-01)", () => {
  it("KPI y cola de CxP: el saldo de la CxP en VES sale en USD", () => {
    const { container } = renderTesoreria();

    // KPI «Por pagar» y «Vencido»: 900 USD, no 32.850 Bs.
    expect(screen.getAllByText("$900").length).toBe(2);
    // KPI «Pagado en el mes»: 100 USD, no 3.650 Bs.
    expect(screen.getByText("$100")).toBeTruthy();
    // La fila de la cola.
    expect(screen.getByText("$900,00")).toBeTruthy();
    sinBolivaresConDolar(container);
  });

  it("tab «Pagos»: la orden y los totales en USD", async () => {
    const user = userEvent.setup();
    const { container } = renderTesoreria();
    await user.click(screen.getByRole("button", { name: "Pagos" }));

    expect(screen.getByText("$100,00")).toBeTruthy();
    expect(screen.getAllByText("$100").length).toBeGreaterThan(0);
    sinBolivaresConDolar(container);
  });

  it("drawer de la CxP: saldo, total / pagado e historial en USD", async () => {
    const user = userEvent.setup();
    renderTesoreria();
    await user.click(screen.getByRole("button", { name: /CXP-2026-0007/ }));

    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByText("$1.000,00 / $100,00")).toBeTruthy();
    expect(within(drawer).getAllByText(/\$900,00/).length).toBeGreaterThan(0);
    expect(await within(drawer).findByText("$100,00")).toBeTruthy();
    sinBolivaresConDolar(drawer);
  });
});
