import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
import { ReportesClient } from "./ReportesClient";
afterEach(cleanup);
describe("Pipeline · lectura completa", () => {
  it("ofrece una región enfoc able y conserva cantidades y centavos", () => {
    render(<ReportesClient category="com" period="3M" rep="pipeline" pipeline={{ byStatus: [{ status: "draft", label: "Borrador", tone: "neutral", count: 1234, cbm: 1234.56, usd: -1234.5, open: true }], openCount: 1234, openCbm: 1234.56, openUsd: 123456789.5, wonCount: 0, wonUsd: 0, monthlyTargetCbm: 133, months: 3, avgMonthlyOpenCbm: 1234.56, pctOfTarget: 2.5, range: { from: "2026-01-01", to: "2026-03-31" } }} />);
    const region = screen.getByRole("region", { name: "Estados del estimado" });
    expect(region.tabIndex).toBe(0);
    for (const text of ["Estado", "Cantidad", "CBM", "USD", "1.234", "1.234,56", "-$1.234,50"]) expect(within(region).getByText(text)).toBeTruthy();
    expect(screen.getByText("$123.456.790")).toBeTruthy();
    expect(screen.getByText("$0")).toBeTruthy();
  });
});
