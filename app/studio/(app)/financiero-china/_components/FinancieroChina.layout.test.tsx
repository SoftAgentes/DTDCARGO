/**
 * SDD-0744: Financiero China usa grupos accesibles, regiones desplazables,
 * filas responsive y contraste correcto en la tira navy. Datos sintéticos.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import finanzas from "../../_finanzas/finanzas.module.css";
import type {
  PartnerLedgerEntry,
  PartnerStatement,
  PartnerStatementWithLines,
  SupplierChargeWithNet,
  SupplierOption,
} from "@/lib/studio/partner-finance/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));
vi.mock("../actions", () => ({
  importStatement: vi.fn(),
  reconcileNow: vi.fn(),
  decideMatchLine: vi.fn(),
  closePeriod: vi.fn(),
  addChargeAction: vi.fn(),
  addConversionAction: vi.fn(),
  addClaimOffsetAction: vi.fn(),
  transitionClaimOffsetAction: vi.fn(),
  transitionCharge: vi.fn(),
  addCreditNoteAction: vi.fn(),
  getSupplierFinance: vi.fn(),
  getStatementDetail: vi.fn(),
}));

import { LedgerTab } from "./LedgerTab";
import { ChargesTab } from "./ChargesTab";
import { ReconciliationTab } from "./ReconciliationTab";
import { StatementDetail } from "./StatementDetail";

const PROVEEDOR: SupplierOption = {
  id: "socio-demo",
  code: "PRV-9991",
  name: "Socio sintético",
  name_cn: null,
};

const ENTRADA_LEDGER = {
  id: "le-demo",
  tenant_id: "t-demo",
  supplier_id: "socio-demo",
  entry_code: "LE-2026-9990",
  entry_type: "otro",
  direction: "haber",
  amount_usd: 100,
  amount_rmb: 0,
  fx_rate: null,
  currency_paid: "USD",
  container_id: null,
  shipment_id: null,
  charge_id: null,
  occurred_on: "2026-12-01",
  description: "Movimiento sintético",
  description_cn: null,
  journal_entry_id: null,
  created_at: "2026-12-01T00:00:00Z",
  deleted_at: null,
} as unknown as PartnerLedgerEntry;

const CARGO = {
  id: "ch-demo",
  tenant_id: "t-demo",
  supplier_id: "socio-demo",
  container_id: null,
  description: "Cargo sintético",
  description_cn: null,
  amount: 100,
  currency: "USD",
  fx_rate: null,
  charged_on: "2026-12-01",
  status: "vigente",
  reconciled: false,
  statement_line_id: null,
  journal_entry_id: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  deleted_at: null,
  credited: 0,
  net_amount: 100,
} as SupplierChargeWithNet;

const ESTADO: PartnerStatement = {
  id: "st-demo",
  tenant_id: "t-demo",
  supplier_id: "socio-demo",
  period_label: "2026-12",
  imported_at: "2026-12-05T00:00:00Z",
  source_file_document_id: null,
  total_usd: 100,
  total_rmb: 0,
  status: "reconciliando",
  created_at: "2026-12-05T00:00:00Z",
  deleted_at: null,
};

const ESTADO_DETALLE: PartnerStatementWithLines = {
  ...ESTADO,
  lines: [
    {
      id: "line-demo",
      tenant_id: "t-demo",
      statement_id: "st-demo",
      raw_description: "Cargo sintético",
      raw_description_cn: null,
      amount: 100,
      currency: "USD",
      line_date: "2026-12-01",
      match_status: "match_manual",
      matched_charge_id: null,
      matched_ledger_entry_id: null,
      match_confidence: null,
      note: null,
      created_at: "2026-12-05T00:00:00Z",
      deleted_at: null,
    },
  ],
};

afterEach(cleanup);

function expectRegion(name: string, minWidth: string) {
  const region = screen.getByRole("region", { name });
  expect(region.tabIndex).toBe(0);
  expect(region.style.overflowX).toBe("auto");
  expect((region.firstElementChild as HTMLElement).style.minWidth).toBe(minWidth);
}

describe("SDD-0744 · Financiero China en pantalla angosta", () => {
  it("cuenta corriente, cargos y estados tienen región desplazable", () => {
    const ledger = render(
      <LedgerTab
        suppliers={[PROVEEDOR]}
        selectedSupplier={PROVEEDOR}
        supplierId={PROVEEDOR.id}
        onSupplierChange={() => {}}
        balance={{ net_usd: 100, net_rmb: 0, entry_count: 1 }}
        ledgerEntries={[ENTRADA_LEDGER]}
        loading={false}
        loadError={null}
      />,
    );
    expectRegion("Cuenta corriente del socio", "880px");
    expect(screen.getByRole("button", { name: "USD" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "RMB ¥" })).toHaveAttribute("aria-pressed", "false");
    ledger.unmount();

    const charges = render(
      <ChargesTab
        suppliers={[PROVEEDOR]}
        selectedSupplier={PROVEEDOR}
        supplierId={PROVEEDOR.id}
        onSupplierChange={() => {}}
        charges={[CARGO]}
        loading={false}
        loadError={null}
      />,
    );
    expectRegion("Cargos del socio", "980px");
    charges.unmount();

    render(
      <ReconciliationTab
        suppliers={[PROVEEDOR]}
        statements={[ESTADO]}
        defaultSupplierId={PROVEEDOR.id}
      />,
    );
    expectRegion("Estados de cuenta", "900px");
  });

  it("el detalle usa grupo de botones, tira navy legible y fila sin rol de botón anidado", () => {
    const { container } = render(
      <StatementDetail
        statement={ESTADO_DETALLE}
        charges={[]}
        ledgerEntries={[]}
        supplierName={PROVEEDOR.name}
        supplierId={PROVEEDOR.id}
        onBack={() => {}}
        onRefetch={() => {}}
      />,
    );

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByRole("button", { name: /A revisar/ })).toHaveAttribute("aria-pressed", "true");

    const etiquetaConciliado = screen.getByText("Conciliado");
    expect((etiquetaConciliado.nextElementSibling as HTMLElement).style.color).toBe(
      "var(--color-status-success-on-dark)",
    );

    fireEvent.click(screen.getByRole("button", { name: /Conciliados/ }));
    const fila = container.querySelector(".studio-tracking-row") as HTMLElement;
    expect(fila.getAttribute("role")).toBeNull();
    expect(fila.hasAttribute("tabindex")).toBe(false);
    expect(screen.getByRole("button", { name: "Ver detalle" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const filaGrid = fila.firstElementChild as HTMLElement;
    expect(filaGrid.className).toBe(finanzas.lineaEstadoRow);

    fireEvent.click(screen.getByText("Cargo sintético"));
    expect(
      screen.getByRole("textbox", {
        name: "Buscar cargo o movimiento para match manual",
      }),
    ).toBeInTheDocument();
    expect(
      container.querySelector(`.${finanzas.estadoDetalleLayout}`),
    ).not.toBeNull();
  });
});
