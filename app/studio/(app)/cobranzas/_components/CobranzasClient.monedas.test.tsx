/**
 * SDD-0687 §20 · Cobranzas con facturas en dólares y en bolívares (decisión de
 * Sam, 2026-12-01: «no puede ir con signo de dólar, tiene que ir en
 * bolívares»). La fila VES se ve en bolívares y los KPI en dólares no suman
 * bolívares: van aparte, sin convertir. Montos inventados.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeCollectionKpis,
  computeFundsSeparation,
  type Receivable,
} from "@/lib/studio/payment-queries";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("./CobranzaDrawer", () => ({ CobranzaDrawer: () => null }));
vi.mock("./IdentifyPaymentDrawer", () => ({ IdentifyPaymentDrawer: () => null }));
vi.mock("./UnidentifiedPaymentDrawer", () => ({ UnidentifiedPaymentDrawer: () => null }));
vi.mock("./RecordatoriosDrawer", () => ({ RecordatoriosDrawer: () => null }));
import { CobranzasClient } from "./CobranzasClient";

function cxc(code: string, currency: "USD" | "VES", balance: number, balanceUsd: number): Receivable {
  return {
    invoice: {
      id: code,
      invoice_code: code,
      currency,
      client_name: "Cliente de prueba",
      client_markbox: "DTD-0001",
      due_date: "2026-10-01",
    } as Receivable["invoice"],
    balance,
    balanceUsd,
    daysOverdue: 3,
    stage: "vencido",
    lastActivity: null,
    promiseDate: null,
  };
}

const CXC = [cxc("F-2026-0001", "USD", 1000, 1000), cxc("F-2026-0002", "VES", 5220, 143.01)];
const range = { from: "2026-06-01", to: "2026-06-30" };

afterEach(cleanup);

describe("SDD-0687 §20 · Cobranzas en dos monedas", () => {
  it("la fila de la factura VES muestra el saldo en bolívares, sin $", () => {
    render(
      <CobranzasClient
        receivables={CXC}
        kpis={computeCollectionKpis(CXC)}
        cashAccounts={[]}
        unidentified={[]}
        separation={computeFundsSeparation([], range)}
      />,
    );
    // El saldo con centavos solo sale en la fila (el KPI va sin decimales).
    expect(screen.getByText("VES 5.220,00")).toBeInTheDocument();
    expect(screen.getByText("$1.000,00")).toBeInTheDocument();
    expect(screen.queryByText("$5.220,00")).toBeNull();
  });

  it("los KPI en dólares suman solo USD y muestran los bolívares aparte", () => {
    render(
      <CobranzasClient
        receivables={[]}
        kpis={computeCollectionKpis(CXC)}
        cashAccounts={[]}
        unidentified={[]}
        separation={computeFundsSeparation([], range)}
      />,
    );
    // Por cobrar y Vencido: $1.000, nunca $6.220.
    expect(screen.getAllByText("$1.000")).toHaveLength(2);
    expect(screen.queryByText("$6.220")).toBeNull();
    expect(screen.getAllByText("Aparte: VES 5.220")).toHaveLength(2);
  });

  it("con casos abiertos y ninguno con tasa, la tasa de cobro dice «—» y no «Meta cumplida»", () => {
    const sinTasa = [{ ...cxc("F-2026-0003", "VES", 3650, 0), balanceUsd: null }];
    render(
      <CobranzasClient
        receivables={[]}
        kpis={computeCollectionKpis(sinTasa)}
        cashAccounts={[]}
        unidentified={[]}
        separation={computeFundsSeparation([], range)}
      />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("100%")).toBeNull();
    expect(screen.queryByText("Meta cumplida")).toBeNull();
    expect(screen.getByText(/1 sin tasa/)).toBeInTheDocument();
  });
});
