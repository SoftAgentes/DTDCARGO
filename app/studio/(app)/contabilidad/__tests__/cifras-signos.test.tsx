/**
 * SDD-0687 fase 4 · Contabilidad pone el `$` con el formateador único:
 *  - Estado de resultados: lo que se resta sale `-$1.234,50` (signo delante
 *    del símbolo) y una pérdida no pierde el signo.
 *  - Libro mayor: el saldo en paréntesis contables lleva el `$` dentro,
 *    `($1.234,50)`; Debe y Haber, `$1.234,50`.
 * Montos inventados.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Account } from "@/lib/studio/account-types";
import { computeBalances } from "@/lib/studio/account-queries";
import { balanceSheet, profitAndLoss } from "@/lib/studio/accounting/reports";
import { balanceDeComprobacion, type ReportesDelLibro } from "@/lib/studio/accounting/libro-control";
import {
  FACTURAS_EN_USD,
  RANGO_MES,
  control,
  resumirIngresoConContexto as resumirIngreso,
} from "@/lib/studio/accounting/__tests__/ingreso-fixture";
import type { AccountLedger } from "@/lib/studio/journal-queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/studio/contabilidad",
  useSearchParams: () => new URLSearchParams("tab=reportes"),
}));

import { ReportesTab } from "../_components/ReportesTab";
import { LibroMayorTab } from "../_components/LibroMayorTab";

afterEach(() => cleanup());

const RANGO = RANGO_MES;

function fila(label: string): HTMLElement {
  return screen.getByText(label).parentElement as HTMLElement;
}

describe("SDD-0687 · Estado de resultados con signo", () => {
  function vista(pnl: ReportesDelLibro["pnl"]) {
    const plan: Account[] = [];
    const saldos = computeBalances(plan, []);
    const reportes: ReportesDelLibro = {
      rango: RANGO,
      pnl: { ...profitAndLoss(plan, saldos), ...pnl },
      balance: balanceSheet(plan, saldos),
      comprobacion: balanceDeComprobacion(plan, saldos, RANGO.to),
      ingreso: resumirIngreso(FACTURAS_EN_USD, RANGO, control(600)),
    };
    render(<ReportesTab reportes={reportes} filtro={{ desde: RANGO.from, hasta: RANGO.to, error: null }} />);
  }

  it("costo y gastos con -$ delante; la pérdida conserva el signo", () => {
    vista({ income: 1000, cogs: 1234.5, grossProfit: -234.5, expenses: 400, netIncome: -634.5 });
    expect(fila("Ingresos (cuentas 4)")).toHaveTextContent("$1.000,00");
    expect(fila("Costo de ventas")).toHaveTextContent("-$1.234,50");
    expect(fila("Gastos operativos")).toHaveTextContent("-$400,00");
    expect(fila("Utilidad bruta")).toHaveTextContent("-$234,50");
    expect(fila("Utilidad neta")).toHaveTextContent("-$634,50");
    expect(fila("Costo de ventas")).not.toHaveTextContent("$-");
    expect(fila("Costo de ventas")).not.toHaveTextContent("−");
  });

  it("un costo en cero no lleva signo", () => {
    vista({ income: 50, cogs: 0, grossProfit: 50, expenses: 0, netIncome: 50 });
    expect(fila("Costo de ventas")).toHaveTextContent(/^Costo de ventas\$0,00$/);
  });
});

describe("SDD-0687 · Libro mayor con paréntesis contables", () => {
  const cuenta: Account = {
    id: "caja", code: "1.1.1.01", type: "A", name: "Caja", tenant_id: "t", parent_id: null,
    qbo_type: null, subtype: null, is_postable: true, notes: null, created_at: "", updated_at: "",
  };

  function vista(ledger: AccountLedger) {
    render(<LibroMayorTab accounts={[cuenta]} balances={{} as never} ledger={ledger} ledgerAccountId="caja" />);
  }

  it("saldo negativo: ($1.234,50), con el símbolo dentro", () => {
    vista({ account: cuenta, movements: [], totalDebit: 100, totalCredit: 1334.5, balance: -1234.5 });
    expect(screen.getByText("($1.234,50)")).toBeInTheDocument();
    expect(screen.getByText("$100,00")).toBeInTheDocument();
    expect(screen.getByText("$1.334,50")).toBeInTheDocument();
    expect(screen.queryByText("$(1.234,50)")).toBeNull();
  });

  it("saldo positivo: $1.234,50, sin paréntesis", () => {
    vista({ account: cuenta, movements: [], totalDebit: 1234.5, totalCredit: 0, balance: 1234.5 });
    expect(screen.getAllByText("$1.234,50").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("($1.234,50)")).toBeNull();
  });
});
