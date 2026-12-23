/**
 * SDD-0744: la cola de cobranza se lee completa en móvil con desplazamiento
 * horizontal propio y la cabecera de acciones salta de línea. Datos sintéticos.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computeCollectionKpis, computeFundsSeparation, type Receivable } from "@/lib/studio/payment-queries";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("./CobranzaDrawer", async () => {
  const { accionesCobroCobranzasSinIntentos } = await import(
    "@/lib/studio/collections/__tests__/fixtures/cobro-manual-acciones-ui"
  );
  return { accionesCobroCobranzas: accionesCobroCobranzasSinIntentos(), CobranzaDrawer: () => null };
});
vi.mock("./IdentifyPaymentDrawer", () => ({ IdentifyPaymentDrawer: () => null }));
vi.mock("./UnidentifiedPaymentDrawer", () => ({ UnidentifiedPaymentDrawer: () => null }));
vi.mock("./RecordatoriosDrawer", () => ({ RecordatoriosDrawer: () => null }));

import { CobranzasClient } from "./CobranzasClient";

const CXC: Receivable = {
  invoice: {
    id: "f-sintetica",
    invoice_code: "F-2026-9998",
    client_name: "Cliente sintético de prueba",
    client_markbox: "DTD-9998",
    due_date: "2026-12-01",
  } as Receivable["invoice"],
  balance: 100,
  balanceUsd: 100,
  daysOverdue: 3,
  stage: "vencido",
  lastActivity: null,
  promiseDate: null,
};

const RANGO = { from: "2026-12-01", to: "2026-12-31" };

afterEach(cleanup);

describe("SDD-0744 · Cobranzas en pantalla angosta", () => {
  it("la tabla es una región desplazable y conserva sus columnas", () => {
    render(
      <CobranzasClient
        receivables={[CXC]}
        kpis={computeCollectionKpis([])}
        cashAccounts={[]}
        unidentified={[]}
        separation={computeFundsSeparation([], RANGO)}
      />,
    );

    const region = screen.getByRole("region", { name: "Cola de cobranza" });
    expect(region.tabIndex).toBe(0);
    expect(region.style.overflowX).toBe("auto");
    expect((region.firstElementChild as HTMLElement).style.minWidth).toBe("1040px");
    expect(screen.getByRole("button", { name: "Abrir factura F-2026-9998" })).toBeInTheDocument();
  });

  it("el grupo de acciones de la cabecera permite salto de línea", () => {
    render(
      <CobranzasClient
        receivables={[]}
        kpis={computeCollectionKpis([])}
        cashAccounts={[]}
        unidentified={[]}
        separation={computeFundsSeparation([], RANGO)}
      />,
    );

    const exportar = screen.getByRole("link", { name: "Exportar" });
    expect((exportar.parentElement as HTMLElement).style.flexWrap).toBe("wrap");
  });
});
