import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CommercialCard } from "@/app/studio/(app)/direccion/_components/CommercialCard";
import { buildRenditionCsv, fmtAmount } from "./studio/renditions/rendition-csv";
import type { Rendition } from "./studio/renditions/types";

describe("SDD-0687: consumidores reales de main, datos ficticios", () => {
  it.each([[1234.5, "$1.234,50"], [-80.25, "-$80,25"], [0, "$0,00"]] as const)(
    "presenta pipeline %s sin modificar el número ni el contador", (pipeline, esperado) => {
      const commercial = { pipeline, leadsActivos: 3, oculto: false };
      const html = renderToStaticMarkup(createElement(CommercialCard, { commercial }));
      expect(html).toContain(esperado);
      expect(html).toContain("Leads activos");
      expect(commercial.pipeline).toBe(pipeline);
    });
  it.each([1234.5, -80.25, 0, 0.01])("CSV conserva números canónicos: %s", (monto) => {
    const rendition: Rendition = {
      id: "ficticio", tenant_id: "ficticio", rendition_code: "PRUEBA",
      period_from: "2026-01-01", period_to: "2026-01-15", third_party_usd: monto,
      local_revenue_usd: 0, net_to_operadora_usd: monto, receipt_count: 0,
      status: "emitida", void_reason: null, created_by: null,
      emitted_at: "2026-01-15", created_at: "2026-01-15",
    };
    const csv = buildRenditionCsv(rendition, []).content;
    expect(csv).toContain(`USD,${monto}`);
    // El reexport es humano; no participa en las celdas numéricas del CSV.
    expect(fmtAmount(1234.5)).toBe("1.234,50");
    expect(csv).not.toContain("1.234,50");
    expect(rendition.third_party_usd).toBe(monto);
  });
});
