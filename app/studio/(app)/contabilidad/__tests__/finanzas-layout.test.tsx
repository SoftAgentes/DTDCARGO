/**
 * SDD-0744: tablas contables con región desplazable, filas pasivas sin flecha
 * de apertura, conciliación responsive y contraste en la tira navy. Datos sintéticos.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Account } from "@/lib/studio/account-types";
import type { AccountLedger } from "@/lib/studio/journal-queries";
import type { JournalEntry } from "@/lib/studio/journal-types";
import type { BankStatement } from "@/lib/studio/accounting/bank-statement-types";
import type { FixedAsset } from "@/lib/studio/accounting/fixed-asset-types";
import finanzas from "../../_finanzas/finanzas.module.css";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/studio/contabilidad",
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn(), show: vi.fn() }),
}));
vi.mock("@/app/studio/(app)/contabilidad/actions", () => ({
  postEntry: vi.fn(),
  voidEntry: vi.fn(),
  softDeleteEntry: vi.fn(),
  createJournalEntry: vi.fn(),
}));
vi.mock("@/app/studio/(app)/contabilidad/reconcile-actions", () => ({
  setLineStatus: vi.fn(),
  matchLine: vi.fn(),
  createStatement: vi.fn(),
  addLines: vi.fn(),
}));
vi.mock("@/app/studio/(app)/contabilidad/assets-actions", () => ({
  disposeAsset: vi.fn(),
  postDepreciationAction: vi.fn(),
}));
vi.mock("../_components/AccountDrawer", () => ({ AccountDrawer: () => null }));

import { PlanCuentasTab } from "../_components/PlanCuentasTab";
import { LibroDiarioTab } from "../_components/LibroDiarioTab";
import { LibroMayorTab } from "../_components/LibroMayorTab";
import { ActivosFijosTab } from "../_components/ActivosFijosTab";
import { ConciliacionTab } from "../_components/ConciliacionTab";

const BANCO: Account = {
  id: "a-demo",
  tenant_id: "t-demo",
  code: "1.1.1.01",
  name: "Banco sintético",
  type: "A",
  parent_id: null,
  qbo_type: "Bank",
  subtype: null,
  is_postable: true,
  notes: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const ENTRADA: JournalEntry = {
  id: "entry-demo",
  tenant_id: "t-demo",
  entry_code: "A-2026-9992",
  entry_date: "2026-12-10",
  memo: "Asiento sintético",
  source: "manual",
  status: "borrador",
  invoice_id: null,
  receipt_id: null,
  bill_id: null,
  supplier_payment_id: null,
  posted_at: null,
  created_at: "",
  updated_at: "",
  deleted_at: null,
  protection: { state: "sin_vinculo_visible", reading: "completa", relation: "ninguno_visible" },
  lines: [],
};

const LEDGER: AccountLedger = {
  account: BANCO,
  movements: [
    {
      entry_id: "entry-demo",
      entry_code: "A-2026-9992",
      entry_date: "2026-12-10",
      status: "asentado",
      memo: "Movimiento sintético",
      line_memo: "Movimiento sintético",
      debit: 100,
      credit: 0,
      running: 100,
    },
  ],
  totalDebit: 100,
  totalCredit: 0,
  balance: 100,
};

const EXTRACTO: BankStatement = {
  id: "st-demo",
  tenant_id: "t-demo",
  account_id: "a-demo",
  period_label: "2026-12",
  period_start: null,
  period_end: null,
  bank_name: "Banco sintético",
  statement_ref: null,
  opening_balance: 100,
  closing_balance: 125.5,
  currency: "USD",
  status: "open",
  notes: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  account_code: "1.1.1.01",
  account_name: "Banco sintético",
  lines: [
    {
      id: "line-demo",
      statement_id: "st-demo",
      tenant_id: "t-demo",
      line_date: "2026-12-02",
      description: "Movimiento sintético",
      reference: null,
      direction: "credit",
      amount: 25.5,
      status: "pending",
      matched_entry_id: null,
      match_confidence: null,
      note: null,
      reconciled_at: null,
      reconciled_by: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    } as unknown as NonNullable<BankStatement["lines"]>[number],
  ],
};

const ACTIVO: FixedAsset = {
  id: "asset-demo",
  tenant_id: "t-demo",
  name: "Equipo sintético",
  asset_account_id: "a-demo",
  accum_dep_account_id: null,
  expense_account_id: null,
  cost: 1200,
  salvage_value: 0,
  acquired_on: "2026-01-01",
  useful_life_months: 24,
  method: "linea_recta",
  status: "activo",
  disposed_on: null,
  notes: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

afterEach(cleanup);

function expectRegion(name: string, minWidth: string) {
  const region = screen.getByRole("region", { name });
  expect(region.tabIndex).toBe(0);
  expect(region.style.overflowX).toBe("auto");
  expect((region.firstElementChild as HTMLElement).style.minWidth).toBe(minWidth);
}

describe("SDD-0744 · Contabilidad en pantalla angosta", () => {
  it("plan de cuentas, diario, mayor y activos son regiones desplazables", () => {
    const vista = render(
      <PlanCuentasTab
        accounts={[BANCO]}
        balances={{}}
        showCreate={false}
        onOpenCreate={() => {}}
        onCloseCreate={() => {}}
      />,
    );
    expectRegion("Plan de cuentas", "900px");
    vista.unmount();

    const diario = render(
      <LibroDiarioTab
        entries={[ENTRADA]}
        totalEntries={1}
        postableAccounts={[BANCO]}
        accountsCount={1}
        asentadosCount={0}
        showCreate={false}
        onOpenCreate={() => {}}
        onCloseCreate={() => {}}
      />,
    );
    expectRegion("Libro diario", "1040px");
    const filaDiario = diario.container.querySelector('[data-row-id="A-2026-9992"]') as HTMLElement;
    expect(filaDiario.className).toContain("studio-row-hover");
    expect(filaDiario.className).not.toContain("studio-tracking-row");
    diario.unmount();

    const mayor = render(
      <LibroMayorTab
        accounts={[BANCO]}
        balances={{}}
        ledger={LEDGER}
        ledgerAccountId="a-demo"
      />,
    );
    expectRegion("Movimientos del libro mayor", "900px");
    const filaMayor = screen.getByText("Movimiento sintético").parentElement as HTMLElement;
    expect(filaMayor.className).toBe("studio-row-hover");
    mayor.unmount();

    render(
      <ActivosFijosTab
        assets={[ACTIVO]}
        assetAccounts={[BANCO]}
        closingDate={null}
        showCreate={false}
        onCloseCreate={() => {}}
      />,
    );
    expectRegion("Activos fijos", "980px");
  });

  it("conciliación usa filas responsive y colores legibles sobre navy", () => {
    const { container } = render(
      <ConciliacionTab
        statements={[EXTRACTO]}
        activeStatement={EXTRACTO}
        bankAccounts={[BANCO]}
        candidates={[]}
        showCreate={false}
        onCloseCreate={() => {}}
      />,
    );

    const fila = container.querySelector('[data-row-id="st-demo"]') as HTMLElement;
    expect(fila.className).toBe(finanzas.extractoFila);
    const enlace = screen.getByText("2026-12").closest("a") as HTMLElement;
    expect(enlace.className).toBe(finanzas.extractoLink);

    const movimiento = screen.getByText("Movimiento sintético").parentElement?.parentElement as HTMLElement;
    expect(movimiento.className).toBe(finanzas.movimientoFila);

    const etiquetaDebitos = screen.getByText("Débitos");
    expect(etiquetaDebitos.style.color).toBe("var(--ink-side)");
    expect((etiquetaDebitos.nextElementSibling as HTMLElement).style.color).toBe(
      "var(--ink-side-strong)",
    );
    const etiquetaCreditos = screen.getByText("Créditos");
    expect((etiquetaCreditos.nextElementSibling as HTMLElement).style.color).toBe(
      "var(--color-status-success-on-dark)",
    );
  });

  it("las tiras navy de los drawers contables usan tokens de superficie oscura", () => {
    for (const archivo of ["EntryDrawer.tsx", "StatementDrawer.tsx", "AssetDrawer.tsx"]) {
      const fuente = readFileSync(
        join(process.cwd(), "app", "studio", "(app)", "contabilidad", "_components", archivo),
        "utf8",
      );
      expect(fuente).toContain("var(--color-status-success-on-dark)");
      expect(fuente).not.toContain("--ink-inv");
    }
  });
});
