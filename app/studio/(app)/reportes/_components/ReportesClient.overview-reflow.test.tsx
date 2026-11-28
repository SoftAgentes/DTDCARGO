import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
import { ReportesClient } from "./ReportesClient";
afterEach(cleanup);
it("conserva registros mensuales, destino y ausencia distinta de cero", () => {
  render(<ReportesClient category="op" period="3M" rep="overview" overview={{ shipments: 1234, cbm: 1234.56, revenueUsd: 123456789.5, active: 0, monthly: [{ month: "2026-06", label: "JUN", count: 1234, cbm: 1234.56 }], portSplit: [{ port: "Puerto Cabello", count: 1234, cbm: 1234.56, pct: 100 }], transitByPort: [{ port: "Sin medición", avgTransit: null, count: 0 }, { port: "Cero conocido", avgTransit: 0, count: 1 }], orphanRevenueUsd: 1234.5, unassigned: { count: 0, cbm: 0 } }} />);
  expect(screen.getByText("Volumen mensual")).toBeTruthy();
  expect(screen.getByText("Split por destino")).toBeTruthy();
  expect(screen.getAllByText("JUN").length).toBeGreaterThan(0);
  expect(screen.getByText("Puerto Cabello")).toBeTruthy();
  expect(screen.getByText("1.234 · 100%")).toBeTruthy();
  expect(screen.getByText("—")).toBeTruthy();
  expect(screen.getAllByText("0").length).toBeGreaterThan(0);
});
