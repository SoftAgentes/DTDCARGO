/**
 * SDD-0687 fase 4 · El `$` va con el formateador único de los reportes:
 *  - un monto negativo sale `-$1.234,50` (signo delante del símbolo) y una
 *    pérdida no pierde el signo; en cero no lleva signo.
 *  - Libro mayor: el saldo en paréntesis contables lleva el `$` dentro,
 *    `($1.234,50)`; Debe y Haber, `$1.234,50`.
 * Montos inventados.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Account } from "@/lib/studio/account-types";
import { formatearMontoReporte } from "@/lib/studio/reports/contables/types";
import type { AccountLedger } from "@/lib/studio/journal-queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/studio/contabilidad",
  useSearchParams: () => new URLSearchParams(""),
}));

import { LibroMayorTab } from "../_components/LibroMayorTab";

afterEach(() => cleanup());

describe("SDD-0687 · montos con signo de los reportes", () => {
  it("negativo con -$ delante; positivo y cero sin signo", () => {
    expect(formatearMontoReporte(-1234.5, "USD", null)).toBe("-$1.234,50");
    expect(formatearMontoReporte(-634.5, "USD", null)).toBe("-$634,50");
    expect(formatearMontoReporte(1000, "USD", null)).toBe("$1.000,00");
    expect(formatearMontoReporte(0, "USD", null)).toBe("$0,00");
    expect(formatearMontoReporte(-1234.5, "USD", null)).not.toContain("$-");
    expect(formatearMontoReporte(-1234.5, "USD", null)).not.toMatch(/\u2212/);
  });
});

describe("SDD-0687 · Libro mayor con paréntesis contables", () => {
  const cuentaCaja: Account = {
    id: "caja", code: "1.1.1.01", type: "A", name: "Caja", tenant_id: "t", parent_id: null,
    qbo_type: null, subtype: null, is_postable: true, notes: null, created_at: "", updated_at: "",
  };

  function vista(ledger: AccountLedger) {
    render(<LibroMayorTab accounts={[cuentaCaja]} balances={{} as never} ledger={ledger} ledgerAccountId="caja" />);
  }

  it("saldo negativo: ($1.234,50), con el símbolo dentro", () => {
    vista({ account: cuentaCaja, movements: [], totalDebit: 100, totalCredit: 1334.5, balance: -1234.5 });
    expect(screen.getByText("($1.234,50)")).toBeInTheDocument();
    expect(screen.getByText("$100,00")).toBeInTheDocument();
    expect(screen.getByText("$1.334,50")).toBeInTheDocument();
    expect(screen.queryByText("$(1.234,50)")).toBeNull();
  });

  it("saldo positivo: $1.234,50, sin paréntesis", () => {
    vista({ account: cuentaCaja, movements: [], totalDebit: 1234.5, totalCredit: 0, balance: 1234.5 });
    expect(screen.getAllByText("$1.234,50").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("($1.234,50)")).toBeNull();
  });
});
