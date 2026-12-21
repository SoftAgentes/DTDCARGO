/**
 * SDD-0687 §23 · Cobranzas en dólares (decisión de Sam, 2026-12-01, noche:
 * «Todo el sistema tiene que ser en dólares»). La factura VES se ve en su
 * equivalente en USD con SU tasa guardada y suma a los KPI en dólares; la que
 * no tiene tasa se ve en su moneda con «Sin tasa», nunca con `$`, y queda
 * fuera de los totales con un aviso. Montos inventados.
 */
import { act, cleanup, render, screen } from "@testing-library/react";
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
vi.mock("./CobranzaDrawer", async () => {
  const { accionesCobroCobranzasSinIntentos } = await import("@/lib/studio/collections/__tests__/fixtures/cobro-manual-acciones-ui");
  return {
    accionesCobroCobranzas: accionesCobroCobranzasSinIntentos(),
    CobranzaDrawer: () => null,
  };
});
vi.mock("./IdentifyPaymentDrawer", () => ({ IdentifyPaymentDrawer: () => null }));
vi.mock("./UnidentifiedPaymentDrawer", () => ({ UnidentifiedPaymentDrawer: () => null }));
vi.mock("./RecordatoriosDrawer", () => ({ RecordatoriosDrawer: () => null }));
import { CobranzasClient } from "./CobranzasClient";

function cxc(
  code: string,
  currency: "USD" | "VES",
  balance: number,
  fxRate: number | null,
): Receivable {
  const balanceUsd =
    currency === "USD" ? balance : fxRate ? Math.round((balance / fxRate) * 100) / 100 : null;
  return {
    invoice: {
      id: code,
      invoice_code: code,
      currency,
      fx_rate: fxRate,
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

// 5.220 Bs a 36,5 = $143,01.
const CXC = [cxc("F-2026-0001", "USD", 1000, null), cxc("F-2026-0002", "VES", 5220, 36.5)];
const range = { from: "2026-06-01", to: "2026-06-30" };

async function vista(receivables: Receivable[], kpisDe: Receivable[] = receivables) {
  await act(async () => render(
    <CobranzasClient
      receivables={receivables}
      kpis={computeCollectionKpis(kpisDe)}
      cashAccounts={[]}
      unidentified={[]}
      separation={computeFundsSeparation([], range)}
    />,
  ));
}

afterEach(cleanup);

describe("SDD-0687 §23 · Cobranzas en dólares", () => {
  it("la fila de la factura VES muestra el saldo en dólares con su tasa, sin bolívares", async () => {
    await vista(CXC, []);
    expect(screen.getByText("$143,01")).toBeInTheDocument();
    expect(screen.getByText("$1.000,00")).toBeInTheDocument();
    expect(screen.queryByText("VES 5.220,00")).toBeNull();
    expect(screen.queryByText("$5.220,00")).toBeNull();
  });

  it("una factura VES sin tasa va en su moneda con «Sin tasa», nunca con $", async () => {
    await vista([cxc("F-2026-0003", "VES", 3650, null)], []);
    expect(screen.getByText("Bs. 3.650,00 · Sin tasa")).toBeInTheDocument();
    expect(screen.queryByText("$3.650,00")).toBeNull();
  });

  it("los KPI suman la VES convertida con su tasa, nunca sus bolívares", async () => {
    await vista([], CXC);
    // Por cobrar y Vencido: 1000 + 143,01 → $1.143, nunca $6.220 ni $1.000.
    expect(screen.getAllByText("$1.143")).toHaveLength(2);
    expect(screen.queryByText("$6.220")).toBeNull();
    expect(screen.queryByText("$1.000")).toBeNull();
  });

  it("lo sin tasa queda fuera de los KPI y se avisa en su moneda", async () => {
    await vista([], [cxc("F-2026-0001", "USD", 1000, null), cxc("F-2026-0003", "VES", 3650, null)]);
    expect(screen.getAllByText("$1.000")).toHaveLength(2);
    expect(screen.queryByText("$4.650")).toBeNull();
    expect(
      screen.getAllByText("Sin tasa, fuera del total: Bs. 3.650,00 (1 factura)"),
    ).toHaveLength(2);
  });

  it("con casos abiertos y ninguno con tasa, la tasa de cobro dice «—» y no «Meta cumplida»", async () => {
    await vista([], [cxc("F-2026-0003", "VES", 3650, null)]);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("100%")).toBeNull();
    expect(screen.queryByText("Meta cumplida")).toBeNull();
    expect(screen.getByText(/1 sin tasa/)).toBeInTheDocument();
  });
});
