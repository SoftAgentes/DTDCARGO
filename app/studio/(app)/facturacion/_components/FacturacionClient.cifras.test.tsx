import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listInvoices } from "@/lib/studio/invoice-queries";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("./InvoiceDrawer", () => ({ InvoiceDrawer: () => null }));
vi.mock("@/app/studio/_components/ui/useRowHighlight", () => ({ useRowHighlight: () => () => "" }));
import { FacturacionClient } from "./FacturacionClient";

afterEach(cleanup);
it("dato crudo → lectura real → fila con moneda, cero y ausencia discernibles", async () => {
  const data = [
    { currency: "USD", total_amount: "1234.50", paid_amount: "0" },
    { currency: "CNY", total_amount: "1234.50", paid_amount: "0" },
    { currency: "VES", total_amount: "-1234.50", paid_amount: "0" },
    { currency: "USDT", total_amount: "1234.50", paid_amount: "0" },
    { currency: "USD", total_amount: null, paid_amount: "0" },
    { currency: "USD", total_amount: "0", paid_amount: "0" },
    { currency: "USD", total_amount: "80.25", paid_amount: "100" },
    { currency: "USD", total_amount: "100", paid_amount: "" },
  ].map((row, i) => ({ id: `demo-${i}`, invoice_code: `F-DEMO-${i}`, client_name: "Cliente ficticio", client_markbox: "DEMO", status: "emitida", issued_at: "2026-11-24", due_date: "2026-12-24", ...row }));
  const query: Record<string, unknown> = {};
  for (const method of ["select", "is", "order", "limit"]) query[method] = () => query;
  query.then = (resolve: (result: unknown) => void) => resolve({ data, error: null });
  const invoices = await listInvoices({ from: () => query } as unknown as SupabaseClient);
  render(<FacturacionClient invoices={invoices} filters={{}} kpis={{ billedYtd: 1234.5, outstanding: 0, overdue: NaN }} counts={{ all: 8, pending: 8, overdue: 0, paid: 0 }} ivaOn={false} />);
  const row = (i: number) => screen.getByText(`F-DEMO-${i}`).closest("tr")!;
  expect(within(row(0)).getAllByText("$1.234,50")).toHaveLength(2);
  for (const [i, expected] of [[1,"1,234.50 CNY"],[2,"-1,234.50 VES"],[3,"1,234.50 USDT"]] as const) {
    expect(row(i).textContent).toContain(expected);
    expect(row(i).textContent).not.toContain("$");
  }
  expect(row(4).textContent).toContain("— · Importe no disponible");
  expect(row(4).textContent).not.toContain("$0,00");
  expect(within(row(5)).getAllByText("$0,00")).toHaveLength(2);
  expect(row(6).textContent).toContain("-$19,75");
  expect(row(7).textContent).toContain("$100,00");
  expect(row(7).textContent).toContain("— · Importe no disponible");
  expect(screen.getByText("$1,235")).toBeTruthy();
  expect(screen.getByText("Importe no disponible")).toBeTruthy();
  expect(screen.getByRole("region", { name: /Facturas: tabla/ }).tabIndex).toBe(0);
  const region = screen.getByRole("region", { name: /Facturas: tabla/ });
  region.scrollBy = vi.fn();
  fireEvent.keyDown(region, { key: "ArrowRight" });
  expect(region.scrollBy).toHaveBeenCalledOnce();
  for (const anchor of row(0).querySelectorAll("a")) expect(anchor.getAttribute("href")).toBe("/studio/facturacion/F-DEMO-0");
  expect(row(0).querySelectorAll('a:not([tabindex="-1"])')).toHaveLength(1);
});
