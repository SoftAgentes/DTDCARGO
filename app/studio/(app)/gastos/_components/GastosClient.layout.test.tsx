/**
 * SDD-0744: la tabla de Gastos se desplaza sin recortarse y la fila pasiva ya
 * no promete una apertura que no existe. Datos sintéticos.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Expense } from "@/lib/studio/expense-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/studio/gastos",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }),
}));
vi.mock("@/lib/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/i18n")>()),
  useT: () => (key: string) => key,
  useLocale: () => "es",
}));
vi.mock("../actions", () => ({ resolveExpenseAlertAction: vi.fn(), exportExpensesCsvAction: vi.fn() }));
vi.mock("./ExpenseDrawer", () => ({ ExpenseDrawer: () => null }));
vi.mock("./ExpenseRowActions", () => ({ ExpenseRowActions: () => null }));

import { GastosClient } from "./GastosClient";

const GASTO: Expense = {
  id: "g-sintetico",
  tenant_id: "t-demo",
  user_id: "u-demo",
  expense_code: "G-2026-9994",
  amount: 10,
  currency: "USD",
  amount_usd: 10,
  fx_rate: 1,
  category: "otro",
  scope: "external",
  method: "cash",
  shipment_id: null,
  note: "Gasto sintético de prueba",
  location: null,
  billable: false,
  receipt_path: null,
  receipt_document_id: null,
  account_id: "c-demo",
  occurred_at: "2026-12-05T12:00:00Z",
  created_at: "2026-12-05T12:00:00Z",
  updated_at: "2026-12-05T12:00:00Z",
  deleted_at: null,
};

afterEach(cleanup);

describe("SDD-0744 · Gastos en pantalla angosta", () => {
  it("la tabla es región desplazable y la fila pasiva no usa la flecha de fila clicable", () => {
    const { container } = render(
      <GastosClient
        expenses={[GASTO]}
        shipments={[]}
        scope="external"
        month="2026-12"
        fxPrefill={{}}
        activeAlerts={[]}
        attachmentsPilotEnabled={false}
        canVoidExpense={false}
      />,
    );

    const region = screen.getByRole("region", { name: "Gastos" });
    expect(region.tabIndex).toBe(0);
    expect(region.style.overflowX).toBe("auto");
    expect((region.firstElementChild as HTMLElement).style.minWidth).toBe("980px");

    const fila = container.querySelector('[data-row-id="G-2026-9994"]') as HTMLElement;
    expect(fila.className).toContain("studio-row-hover");
    expect(fila.className).not.toContain("studio-tracking-row");
  });
});
