/**
 * SDD-0557 / SDD-0757 · «Facturado contra cobrado» en el Módulo Reportes.
 *
 * No es un flujo de caja: es facturado contra cobrado (SDD-0052; el Norte lo
 * rotula así). El slug heredado `?cat=con&rep=cashflow` redirige a la página
 * del módulo conservando el período; ninguna etiqueta visible dice «Cashflow».
 *
 * El «Facturado» de esta vista es el total CON IVA (se compara con lo cobrado):
 * el KPI, la leyenda y la nota lo dicen, para no confundirlo con la cifra
 * oficial sin IVA del Estado de resultados. Se prueba por texto, pintando la
 * vista.
 */
import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { buildFacturadoContraCobradoCsv } from "@/lib/studio/reports/contables/export";
import type { FacturadoContraCobradoReporte } from "@/lib/studio/reports/contables/facturado";
import { destinoCentralContable } from "@/lib/studio/reports/redirects";
import { REPORTES_CONTABLES } from "@/lib/studio/reports/contables/registry";
import { TABS_BY_CATEGORY } from "../_components/ReportesClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import { FacturadoContraCobradoView } from "../facturado-contra-cobrado/_components/FacturadoContraCobradoView";

function reporte(over: Partial<FacturadoContraCobradoReporte> = {}): FacturadoContraCobradoReporte {
  return {
    filtros: { desde: "2025-03-01", hasta: "2025-03-31", moneda: "USD", tasa: null },
    rango: { desde: "2025-03-01", hasta: "2025-03-31" },
    series: [{ month: "2025-03", label: "MAR 25", billed: 1160, collected: 500 }],
    totalBilled: 1160,
    totalCollected: 500,
    outstanding: 660,
    overdue: 0,
    facturasSinTasa: 0,
    recibosSinTasa: 0,
    advertencias: [],
    ...over,
  };
}

describe("Facturado contra cobrado", () => {
  it("el registro y la pestaña del módulo lo rotulan así y conservan el slug heredado", () => {
    const item = REPORTES_CONTABLES.find((r) => r.id === "facturado-contra-cobrado");
    expect(item).toMatchObject({
      titulo: "Facturado contra cobrado",
      estado: "disponible",
      href: "/studio/reportes/facturado-contra-cobrado",
    });
    expect(TABS_BY_CATEGORY.mod).toContainEqual({
      value: "facturado-contra-cobrado",
      label: "Facturado contra cobrado",
    });
    expect(
      destinoCentralContable(
        { cat: "con", rep: "cashflow", period: "MES" },
        new Date("2025-03-18T12:00:00Z"),
      ),
    ).toBe(
      "/studio/reportes/facturado-contra-cobrado?desde=2025-03-01&hasta=2025-03-18",
    );
  });

  it("ninguna pestaña de ninguna categoría se rotula «Cashflow»", () => {
    const rotulos = Object.values(TABS_BY_CATEGORY).flat().map((t) => t.label);
    expect(rotulos.filter((l) => /cashflow/i.test(l))).toEqual([]);
  });

  it("el facturado va «con IVA» en el KPI, la leyenda y la nota", () => {
    render(createElement(FacturadoContraCobradoView, { resultado: reporte() }));
    expect(screen.getAllByText("Facturado con IVA")).toHaveLength(2);
    expect(screen.queryByText("Facturado")).toBeNull();
    expect(screen.getByTestId("facturado-cobrado-nota")).toHaveTextContent(
      /^Facturado con IVA y cobrado del período se normalizan a USD/,
    );
    expect(screen.getByTestId("facturado-cobrado-nota")).toHaveTextContent(/el ingreso sin IVA está en el Estado de resultados/);
    expect(screen.getByRole("img", { name: "Facturado con IVA contra cobrado por mes" })).toBeInTheDocument();
  });

  it("el CSV de la vista se llama facturado-contra-cobrado", () => {
    const csv = buildFacturadoContraCobradoCsv(
      reporte({ series: [] }),
      new Date("2025-03-18T12:00:00Z"),
    );
    expect(csv.filename).toBe("reporte-contable-facturado-contra-cobrado-2025-03-18.csv");
    expect(csv.content).toContain("DTD Cargo — Facturado contra cobrado");
    expect(csv.content).toContain("Período,2025-03-01 a 2025-03-31");
  });
});
