/**
 * SDD-0687 fase 4 · La tira de saldos de Conciliación conserva el signo: un
 * saldo bancario sobregirado sale `-$1.234,50`, no positivo. Los flujos
 * (créditos y débitos) siguen con su signo fijo y en valor absoluto.
 * Montos inventados.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BankStatement, BankStatementLine } from "@/lib/studio/accounting/bank-statement-types";

vi.mock("@/app/studio/(app)/contabilidad/reconcile-actions", () => ({
  setLineStatus: vi.fn(),
  matchLine: vi.fn(),
  createStatement: vi.fn(),
  addLines: vi.fn(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn(), show: vi.fn() }),
}));

import { ConciliacionTab } from "../_components/ConciliacionTab";

afterEach(cleanup);

function extracto(apertura: number, cierre: number): BankStatement {
  return {
    id: "st-1", tenant_id: "t", account_id: "a", period_label: "2026-01",
    period_start: null, period_end: null, bank_name: "Banco de prueba", statement_ref: null,
    opening_balance: apertura, closing_balance: cierre, currency: "USD", status: "open", notes: null,
    created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    account_code: "1.1.1.01", account_name: "Banco", lines: [],
  };
}

function celda(label: string): HTMLElement {
  return screen.getByText(label).parentElement as HTMLElement;
}

function pintar(st: BankStatement) {
  render(
    <ConciliacionTab
      statements={[st]}
      activeStatement={st}
      bankAccounts={[]}
      candidates={[]}
      showCreate={false}
      onCloseCreate={() => {}}
    />,
  );
}

describe("SDD-0687 · tira de saldos con signo", () => {
  it("un saldo sobregirado se ve negativo, con el signo delante del símbolo", () => {
    pintar(extracto(-1234.5, -1234.5));
    expect(celda("Saldo inicial")).toHaveTextContent(/^Saldo inicial-\$1\.234,50$/);
    expect(celda("Saldo final")).toHaveTextContent(/^Saldo final-\$1\.234,50$/);
    expect(celda("Saldo inicial")).not.toHaveTextContent("$-");
  });

  it("un saldo positivo no lleva signo y los flujos conservan el suyo", () => {
    pintar(extracto(1234.5, 1234.5));
    expect(celda("Saldo inicial")).toHaveTextContent(/^Saldo inicial\$1\.234,50$/);
    expect(celda("Créditos")).toHaveTextContent(/^Créditos\+\$0,00$/);
    expect(celda("Débitos")).toHaveTextContent(/^Débitos-\$0,00$/);
    expect(celda("Diferencia")).toHaveTextContent(/^Diferencia\$0,00$/);
  });

  it("muestra los flujos del extracto con su signo, aunque haya movimientos sin ligar", () => {
    const st = extracto(100, 117.25);
    const movimientos: Pick<BankStatementLine, "direction" | "amount" | "status">[] = [
      { direction: "credit", amount: 25.5, status: "pending" },
      { direction: "debit", amount: 8.25, status: "ignored" },
    ];
    st.lines = movimientos.map((movimiento, index) => ({
      ...movimiento,
      id: `mov-${index}`,
      statement_id: st.id,
      tenant_id: st.tenant_id,
      line_date: "2026-01-02",
      description: `Movimiento ${index + 1}`,
      reference: null,
      matched_entry_id: null,
      match_confidence: null,
      note: null,
      reconciled_at: null,
      reconciled_by: null,
      created_at: st.created_at,
      updated_at: st.updated_at,
    }));

    pintar(st);

    expect(celda("Créditos")).toHaveTextContent(/^Créditos\+\$25,50$/);
    expect(celda("Débitos")).toHaveTextContent(/^Débitos-\$8,25$/);
    expect(celda("Diferencia")).toHaveTextContent(/^Diferencia\$0,00$/);
    expect(screen.getByText("Cuadrada")).toBeVisible();
    expect(screen.getByText("Pendiente")).toBeVisible();
  });

  // diferencia = saldo final declarado − saldo final esperado.
  it("una diferencia negativa conserva el signo; la positiva va sin él", () => {
    pintar(extracto(100, 0));
    expect(celda("Diferencia")).toHaveTextContent(/^Diferencia-\$100,00$/);
    cleanup();
    pintar(extracto(0, 100));
    expect(celda("Diferencia")).toHaveTextContent(/^Diferencia\$100,00$/);
  });

  it("el KPI «Tira de saldos» muestra la diferencia con su signo", () => {
    pintar(extracto(100, 0));
    // La celda «Diferencia» de la tira y el valor del KPI (el saldo inicial es `$100,00`).
    expect(screen.getAllByText("-$100,00")).toHaveLength(2);
    cleanup();
    pintar(extracto(50, 150));
    expect(screen.getAllByText("$100,00")).toHaveLength(2);
    expect(screen.queryByText("-$100,00")).toBeNull();
  });
});
