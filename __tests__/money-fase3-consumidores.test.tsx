import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/app/studio/(app)/nomina/actions", () => ({ setPayrollRunStatusAction: vi.fn(), regeneratePayrollRunLinesAction: vi.fn(), softDeletePayrollRunAction: vi.fn(), listPayrollRunLinesAction: vi.fn() }));
vi.mock("@/app/studio/(app)/costing/actions", () => ({ saveShipmentCosts: vi.fn() }));
vi.mock("@/app/studio/(app)/tarifas/actions", () => ({ publishRateAction: vi.fn(), archiveRateAction: vi.fn() }));
vi.mock("@/app/studio/(app)/tarifas/_components/RateDrawer", () => ({ RateDrawer: () => null }));
vi.mock("@/app/studio/(app)/tarifas/_components/ImportRatesDrawer", () => ({ ImportRatesDrawer: () => null }));
vi.mock("@/app/studio/_components/ui/drawer/DrawerShell", () => ({ DrawerShell: ({ children }: { children: ReactNode }) => <section>{children}</section>, DrawerFooter: ({ children }: { children: ReactNode }) => <footer>{children}</footer> }));

import { CommercialCard } from "@/app/studio/(app)/direccion/_components/CommercialCard";
import { RecibosTab } from "@/app/studio/(app)/nomina/_components/RecibosTab";
import { ReceiptRateCell } from "@/app/studio/(app)/cn/_components/ReceiptRateCell";
import { CostEditorDrawer } from "@/app/studio/(app)/costing/_components/CostEditorDrawer";
import { TarifasClient } from "@/app/studio/(app)/tarifas/_components/TarifasClient";
import { LocaleProvider } from "@/lib/i18n";
import { emptyCosts, shipmentEconomics } from "@/lib/studio/costing/types";
import type { PayrollRun } from "@/lib/studio/nomina/payroll-run-types";

afterEach(cleanup);

describe("fase 3 · consumidores reales con fixtures, sin servicios", () => {
  it("Dirección conserva pipeline negativo y cero en el componente", () => {
    const { rerender } = render(<CommercialCard commercial={{ pipeline: -12323.5, leadsActivos: 0, oculto: false }} />);
    expect(screen.getByText("-$12.323,50")).toBeTruthy();
    rerender(<CommercialCard commercial={{ pipeline: 0, leadsActivos: 0, oculto: false }} />);
    expect(screen.getByText("$0,00")).toBeTruthy();
  });

  it("Nómina muestra bruto y neto sin cambiar el DTO", () => {
    const run: PayrollRun = { id: "demo", tenant_id: "demo", period_label: "Demo", period_start: "2026-11-01", period_end: "2026-11-15", pay_frequency: "quincenal", day_method: "30", rules_snapshot: {}, status: "borrador", total_gross_usd: 12323.5, total_deductions_usd: 12335.75, total_net_usd: -12.25, notes: null, created_by: null, confirmed_at: null, paid_at: null, created_at: "2026-11-01", updated_at: "2026-11-01", deleted_at: null };
    const serializado = JSON.stringify(run);
    render(<RecibosTab runs={[run]} onNew={vi.fn()} />);
    expect(screen.getByText("$12.323,50")).toBeTruthy();
    expect(screen.getByText("-$12,25")).toBeTruthy();
    expect(JSON.stringify(run)).toBe(serializado);
    expect(JSON.parse(serializado).total_net_usd).toBe(-12.25);
  });

  it.each(["es-VE", "zh-CN"] as const)("Almacén mantiene tarifa/importe y ausencia en %s", (locale) => {
    const snapshot = { per_cbm: 12323.5, amount_to_invoice: 1234567.89, cbm: 1, source: "manual" } as NonNullable<ComponentProps<typeof ReceiptRateCell>["snapshot"]>;
    const { rerender } = render(<LocaleProvider locale={locale} region={null}><ReceiptRateCell snapshot={snapshot} disponible currentCbm={1} receiptCode="DEMO" onOpen={vi.fn()} /></LocaleProvider>);
    expect(screen.getByText(/\$12\.323,50/)).toBeTruthy();
    expect(screen.getByText("$1.234.567,89")).toBeTruthy();
    rerender(<LocaleProvider locale={locale} region={null}><ReceiptRateCell snapshot={null} disponible currentCbm={1} receiptCode="DEMO" onOpen={vi.fn()} /></LocaleProvider>);
    expect(screen.queryByText("$0,00")).toBeNull();
  });

  it("Costing conserva agregación numérica y margen negativo", () => {
    const costs = { ...emptyCosts(), freight: 12335.75 };
    const eco = shipmentEconomics({ revenueUsd: 12323.5, costs });
    const row = { shipment: { id: "demo", code: "DEMO", client_name: "Cliente ficticio", origin: null, destination: null }, costs, eco } as ComponentProps<typeof CostEditorDrawer>["row"];
    const before = JSON.stringify(row);
    render(<CostEditorDrawer row={row} onClose={vi.fn()} />);
    expect(screen.getByText("$12.323,50")).toBeTruthy();
    expect(screen.getByText("$12.335,75")).toBeTruthy();
    expect(screen.getByText("-$12,25")).toBeTruthy();
    expect(eco.margin).toBe(-12.25);
    expect(JSON.stringify(row)).toBe(before);
  });

  it("Tarifas presenta el precio pactado conservando dos decimales", () => {
    const book = { id: "demo", name: "Lista ficticia", isHouse: false, discountPct: null, basePerCbm: 12323.5, aliadoId: "demo", aliadoPrefix: "DEMO", tarifas: 0 };
    render(<TarifasClient rates={[]} filters={{}} books={[book]} activeBook={book} />);
    expect(screen.getByText(/tiene \$12\.323,50 el CBM pactado/)).toBeTruthy();
  });
});
