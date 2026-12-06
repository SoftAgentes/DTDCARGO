/**
 * SDD-0687 fase 4 (grupo B): las cifras que se ven en Fiscal pasan por el
 * formateador único (`1.234,50`, `16,00%`). El libro y los comprobantes
 * impresos (window.print) cambian en la fase 5 (decisión 4 A de Sam,
 * 2026-12-01) y se comprueban aparte: mismo formato, sin restos de `1,234.50`.
 * Datos inventados.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FISCAL_SETTINGS, type FiscalSettings } from "@/lib/studio/fiscal/config-types";
import type { SalesBookRow } from "@/lib/studio/fiscal/types";
import type { TaxWithholding } from "@/lib/studio/fiscal/withholding-types";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams("tab=ventas&period=2026-07"),
}));
vi.mock("./FiscalConfig", () => ({ FiscalConfig: () => null }));
vi.mock("./WithholdingDrawer", () => ({ WithholdingDrawer: () => null }));
vi.mock("../actions", () => ({
  postFiscalBookAction: vi.fn(),
  voidFiscalBookAction: vi.fn(),
  voidWithholdingAction: vi.fn(),
}));

import { FiscalClient } from "./FiscalClient";
import { WithholdingsView } from "./WithholdingsView";

afterEach(cleanup);

const SETTINGS: FiscalSettings = {
  ...DEFAULT_FISCAL_SETTINGS,
  fiscal_module_enabled: true,
  tenant_id: "tenant-test",
  updated_at: null,
  updated_by: null,
};

const VENTA: SalesBookRow = {
  date: "2026-07-03",
  invoiceCode: "FAC-0001",
  controlNumber: null,
  rif: null,
  clientName: "Cliente sintético",
  ivaClass: "gravada",
  base: 12345.5,
  rate: 16,
  iva: 1975.28,
  total: 14320.78,
  retention: null,
  currency: "USD",
};

const COMPROBANTE: TaxWithholding = {
  id: "w1", withholdingType: "iva", voucherNumber: "20260700000001", period: "2026-07", opDate: "2026-07-05",
  supplierId: null, supplierName: "Proveedor sintético", rif: null, sourceBillId: null, sourceDoc: null,
  base: 1234.5, pct: 75, amount: 925.88, currency: "USD", status: "emitido", notes: null,
  createdAt: "2026-07-05T12:00:00Z",
};

function impreso(): HTMLElement {
  const nodo = document.getElementById("dtd-fiscal-print");
  if (!nodo) throw new Error("falta el layout impreso");
  return nodo;
}

describe("Fiscal · cifras en pantalla (SDD-0687)", () => {
  it("el Libro de Ventas muestra base, alícuota, IVA y total en 1.234,50", () => {
    render(
      <ToastProvider>
        <FiscalClient tab="ventas" period="2026-07" settings={SETTINGS} canEditConfig={false} sales={[VENTA]} />
      </ToastProvider>,
    );
    const tabla = screen.getAllByRole("table").find((t) => !impreso().contains(t));
    if (!tabla) throw new Error("falta la tabla de pantalla");
    const fila = within(tabla).getByText("FAC-0001").closest("tr") as HTMLElement;
    expect(within(fila).getByText("12.345,50")).toBeInTheDocument();
    expect(within(fila).getByText("16,00%")).toBeInTheDocument();
    expect(within(fila).getByText("1.975,28")).toBeInTheDocument();
    expect(within(fila).getByText("14.320,78")).toBeInTheDocument();
    expect(within(tabla).queryByText("12,345.50")).toBeNull();
    // Desglose por alícuota, fuera de la tabla.
    expect(screen.getByText(/^16,00%: base/)).toBeInTheDocument();
  });

  it("el libro impreso va en 1.234,50 como la pantalla (fase 5, decisión 4 A)", () => {
    render(
      <ToastProvider>
        <FiscalClient tab="ventas" period="2026-07" settings={SETTINGS} canEditConfig={false} sales={[VENTA]} />
      </ToastProvider>,
    );
    const papel = within(impreso());
    // Fila y fila de totales: base, IVA y total.
    expect(papel.getAllByText("12.345,50")).toHaveLength(2);
    expect(papel.getAllByText("1.975,28")).toHaveLength(2);
    expect(papel.getAllByText("14.320,78")).toHaveLength(2);
    expect(papel.getByText("16,00%")).toBeInTheDocument();
    expect(papel.queryByText("12,345.50")).toBeNull();
    expect(papel.queryByText("16.00%")).toBeNull();
  });

  it("Retenciones muestra base, porcentaje, retenido y KPI en 1.234,50", () => {
    render(
      <ToastProvider>
        <WithholdingsView period="2026-07" rows={[COMPROBANTE]} canPost onPeriod={vi.fn()} />
      </ToastProvider>,
    );
    const tabla = screen.getAllByRole("table").find((t) => !impreso().contains(t));
    if (!tabla) throw new Error("falta la tabla de pantalla");
    const fila = within(tabla).getByText("20260700000001").closest("tr") as HTMLElement;
    expect(within(fila).getByText("1.234,50")).toBeInTheDocument();
    expect(within(fila).getByText("75,00%")).toBeInTheDocument();
    expect(within(fila).getByText("925,88")).toBeInTheDocument();
    // KPI de Retención IVA (solo emitidos).
    expect(screen.getAllByText("925,88").length).toBeGreaterThanOrEqual(2);

    // Comprobante impreso (fase 5, decisión 4 A): el mismo formato.
    const papel = within(impreso());
    expect(papel.getByText("1.234,50")).toBeInTheDocument();
    expect(papel.getByText("75,00%")).toBeInTheDocument();
    expect(papel.getByText("925,88")).toBeInTheDocument();
    expect(papel.queryByText("1,234.50")).toBeNull();
    expect(papel.queryByText("75.00%")).toBeNull();
    expect(impreso().textContent).toContain("Retención de IVA: 925,88");
  });
});
