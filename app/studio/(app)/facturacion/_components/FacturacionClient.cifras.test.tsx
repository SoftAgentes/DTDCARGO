import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./InvoiceDrawer", () => ({ InvoiceDrawer: () => null }));
vi.mock("@/app/studio/_components/ui/useRowHighlight", () => ({ useRowHighlight: () => () => "" }));
import { FacturacionClient } from "./FacturacionClient";

afterEach(cleanup);
it("presenta USD compacto con un símbolo y conserva CNY e inválidos", () => {
  const invoices = [
    { id: "usd", invoice_code: "F-USD", currency: "USD", total_amount: 1234.5 },
    { id: "cny", invoice_code: "F-CNY", currency: "CNY", total_amount: 1234.5 },
    { id: "invalid", invoice_code: "F-INVALID", currency: "CNY", total_amount: NaN },
  ].map((row) => ({
    client_name: "Cliente ficticio", client_markbox: "DEMO", status: "issued",
    paid_amount: 0, issued_at: "2026-11-24", due_date: "2026-12-24", ...row,
  })) as Invoice[];
  render(<FacturacionClient invoices={invoices} filters={{}}
    kpis={{ billedYtd: 0, outstanding: 0, overdue: 0 }}
    counts={{ all: 3, pending: 3, overdue: 0, paid: 0 }} ivaOn={false} />);
  const usd = screen.getByText("F-USD").closest("a")!;
  expect(within(usd).getAllByText("$1.234,50").length).toBeGreaterThan(0);
  expect(usd.textContent).not.toContain("$$");
  expect(usd.textContent).not.toContain(" USD");
  expect(screen.getByText("F-CNY").closest("a")!.textContent).toContain("$1,234.50");
  expect(screen.getByText("F-INVALID").closest("a")!.textContent).toContain("$NaN");
});
