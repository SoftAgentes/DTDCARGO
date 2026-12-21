/**
 * SDD-0687 fase 4 (grupo C) — el comercial muestra las cifras con el
 * formateador único: punto de miles, coma decimal y el signo antes del `$`.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/studio",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("../actions", () => ({}));
vi.mock("@/app/studio/(app)/ordenes-venta/actions", () => ({}));

import { RateSuggestionLine } from "../_components/QuoteDrawer";
import { OrdenesVentaClient } from "@/app/studio/(app)/ordenes-venta/_components/OrdenesVentaClient";
import type { Rate } from "@/lib/studio/rate-types";

afterEach(cleanup);

function tarifa(over: Partial<Rate>): Rate {
  return { per_cbm: null, flat_rate: null, min_charge: null, ...over } as Rate;
}

describe("cotizador · tarifa sugerida", () => {
  it("la tarifa por CBM lleva coma decimal y dos decimales", () => {
    render(
      <RateSuggestionLine
        rate={tarifa({ per_cbm: 1250.5 })}
        pending={false}
        onApply={() => {}}
        origen={null}
        descuentoPct={null}
        bookName={null}
      />,
    );
    expect(screen.getByText(/\$1\.250,50\/CBM/)).toBeInTheDocument();
  });

  it("la tarifa fija por contenedor sale con el mismo formato", () => {
    render(
      <RateSuggestionLine
        rate={tarifa({ flat_rate: 3400 })}
        pending={false}
        onApply={() => {}}
        origen={null}
        descuentoPct={null}
        bookName={null}
      />,
    );
    expect(screen.getByText(/\$3\.400,00\/ctr/)).toBeInTheDocument();
  });
});

describe("órdenes de venta · total vendido", () => {
  it("el KPI usa punto de miles y el símbolo delante", () => {
    render(
      <OrdenesVentaClient
        orders={[]}
        stats={{
          total: 0,
          byStatus: {
            confirmada: 0,
            parcial: 0,
            facturada: 0,
            cerrada: 0,
            cancelada: 0,
          },
          totalUsd: 1234567.4,
        }}
        prealertasByOrder={{}}
        invoicesByOrder={{}}
        quotes={[]}
        prealertas={[]}
      />,
    );
    expect(screen.getByText("$1.234.567")).toBeInTheDocument();
  });
});
