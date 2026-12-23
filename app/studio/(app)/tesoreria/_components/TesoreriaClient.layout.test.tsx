/**
 * SDD-0744: las tres tablas de Tesorería son regiones desplazables en pantallas
 * angostas y la fila de CxP tiene nombre accesible. Datos sintéticos.
 */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeTreasuryKpis,
  paymentTotalsUsd,
  type Payable,
  type SupplierPaymentView,
} from "@/lib/studio/treasury/bill-queries";
import type { Supplier } from "@/lib/studio/treasury/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }),
}));
vi.mock("../actions", () => ({
  getPayableForBill: vi.fn(),
  getBillHistory: vi.fn().mockResolvedValue({ payments: [] }),
  createBill: vi.fn(),
  registerPayment: vi.fn(),
  voidBill: vi.fn(),
  voidPayment: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
  linkBillCost: vi.fn(),
}));

import { TesoreriaClient } from "./TesoreriaClient";

const CXP: Payable = {
  bill: {
    id: "b-sintetica",
    tenant_id: "t-demo",
    bill_code: "CXP-2026-9997",
    supplier_id: "s-demo",
    supplier_name: "Proveedor sintético",
    concept: "Flete de prueba",
    expense_account_id: "e-demo",
    currency: "USD",
    fx_rate: null,
    total_amount: 500,
    paid_amount: 0,
    status: "pendiente",
    bill_kind: "full",
    issue_date: "2026-12-01",
    due_date: "2026-12-15",
    reference: null,
    shipment_id: null,
    journal_entry_id: null,
    notes: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    deleted_at: null,
  },
  balance: 500,
  balanceUsd: 500,
  totalUsd: 500,
  paidUsd: 0,
  daysOverdue: 8,
  stage: "vencida",
};

const PAGO: SupplierPaymentView = {
  id: "p-sintetico",
  tenant_id: "t-demo",
  payment_code: "OP-2026-9996",
  bill_id: "b-sintetica",
  supplier_id: "s-demo",
  supplier_name: "Proveedor sintético",
  amount: 100,
  amount_usd: 100,
  currency: "USD",
  fx_rate: null,
  method: "transferencia",
  cash_account_id: "c-demo",
  reference: null,
  paid_at: "2026-12-02",
  journal_entry_id: null,
  notes: null,
  created_at: "2026-12-02T00:00:00Z",
  deleted_at: null,
};

const PROVEEDOR = {
  id: "s-demo",
  tenant_id: "t-demo",
  supplier_code: "PRV-9995",
  name: "Proveedor sintético",
  type: "naviera",
} as unknown as Supplier;

const PROPS = {
  payables: [CXP],
  kpis: computeTreasuryKpis([CXP], [PAGO], "2026-12-10"),
  payments: [PAGO],
  paymentTotals: paymentTotalsUsd([PAGO]),
  suppliers: [PROVEEDOR],
  expenseAccounts: [{ id: "e-demo", code: "5.1", name: "Flete" }],
  cashAccounts: [{ id: "c-demo", code: "1.1.1", name: "Banco" }],
};

afterEach(cleanup);

function expectRegion(name: string, minWidth: string) {
  const region = screen.getByRole("region", { name });
  expect(region.tabIndex).toBe(0);
  expect(region.style.overflowX).toBe("auto");
  expect((region.firstElementChild as HTMLElement).style.minWidth).toBe(minWidth);
  return region;
}

describe("SDD-0744 · Tesorería en pantalla angosta", () => {
  it("CxP, Pagos y Proveedores tienen región desplazable y ancho mínimo", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TesoreriaClient
        {...PROPS}
        canPay
        canPostBill={false}
      />,
    );

    expectRegion("Cuentas por pagar", "960px");
    expect(
      screen.getByRole("button", { name: "Abrir la CxP CXP-2026-9997" }),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-row-id]')).toBeNull();

    await user.click(screen.getByRole("button", { name: "Pagos" }));
    expectRegion("Pagos a proveedores", "960px");

    await user.click(screen.getByRole("button", { name: "Proveedores" }));
    expectRegion("Proveedores", "880px");
  });
});
