import { describe, expect, it } from "vitest";
import {
  buildFacturadoContraCobradoCsv,
  buildFacturadoContraCobradoPdf,
} from "../export";
import {
  calcularFacturadoContraCobrado,
  TITULO_FACTURADO_CONTRA_COBRADO,
  type FacturadoContraCobradoReporte,
} from "../facturado";
import type { FiltrosPeriodo } from "../estados";

const FILTROS: FiltrosPeriodo = {
  desde: "2026-05-01",
  hasta: "2026-06-30",
  moneda: "USD",
  tasa: null,
};

function calcular(over: Partial<Parameters<typeof calcularFacturadoContraCobrado>[0]> = {}): FacturadoContraCobradoReporte {
  return calcularFacturadoContraCobrado({
    filtros: FILTROS,
    facturas: [
      // Facturado USD emitido en mayo.
      { status: "emitida", total_amount: 5000, currency: "USD", fx_rate: null, issued_at: "2026-05-10", created_at: "2026-05-09T10:00:00Z" },
      // VES convertido con su tasa (36500 / 36.5 = 1000), por issued_at en junio.
      { status: "parcial", total_amount: 36500, currency: "VES", fx_rate: 36.5, issued_at: "2026-06-05", created_at: "2026-06-01T10:00:00Z" },
      // Sin tasa: cuenta aparte, no suma (refDate por created_at).
      { status: "emitida", total_amount: 700, currency: "CNY", fx_rate: null, issued_at: null, created_at: "2026-06-06T10:00:00Z" },
      // Fuera de rango / borrador / anulada: excluidos.
      { status: "emitida", total_amount: 999, currency: "USD", fx_rate: null, issued_at: "2026-04-30", created_at: "2026-04-30T10:00:00Z" },
      { status: "borrador", total_amount: 999, currency: "USD", fx_rate: null, issued_at: "2026-05-15", created_at: "2026-05-15T10:00:00Z" },
      { status: "anulada", total_amount: 999, currency: "USD", fx_rate: null, issued_at: "2026-05-16", created_at: "2026-05-16T10:00:00Z" },
    ],
    recibos: [
      { amount: 2000, currency: "USD", fx_rate: null, received_at: "2026-05-20" },
      { amount: 3600, currency: "VES", fx_rate: null, received_at: "2026-06-10" }, // sin tasa
    ],
    kpis: {
      outstanding: 660,
      overdue: 120,
      sinTasa: {
        outstanding: [{ currency: "VES", amount: 5220, documentos: 1 }],
        overdue: [{ currency: "VES", amount: 5220, documentos: 1 }],
      },
    },
    ...over,
  });
}

describe("SDD-0757 · Facturado contra cobrado (motor puro)", () => {
  it("normaliza a USD por documento, filtra por issued_at ?? created_at y deja sin tasa aparte", () => {
    const r = calcular();
    expect(r.rango).toEqual({ desde: "2026-05-01", hasta: "2026-06-30" });
    expect(r.totalBilled).toBe(6000); // 5000 + 1000 VES
    expect(r.totalCollected).toBe(2000);
    expect(r.facturasSinTasa).toBe(1);
    expect(r.recibosSinTasa).toBe(1);
    expect(r.outstanding).toBe(660);
    expect(r.overdue).toBe(120);
    expect(r.outstandingSinTasa).toEqual([{ currency: "VES", amount: 5220, documentos: 1 }]);
    expect(r.series.find((p) => p.month === "2026-05")).toMatchObject({ billed: 5000, collected: 2000 });
    expect(r.series.find((p) => p.month === "2026-06")).toMatchObject({
      billed: 1000,
      collected: 0,
      facturasSinTasa: 1,
      recibosSinTasa: 1,
    });
    expect(r.advertencias.some((a) => /Sin tasa, fuera de los totales: 1 factura\(s\) y 1 recibo\(s\)/.test(a))).toBe(true);
  });

  it("CSV y PDF con marca y conversión a la moneda elegida (VES con tasa explícita)", () => {
    const r = calcular({
      filtros: { ...FILTROS, moneda: "VES", tasa: 40 },
    });
    expect(r.totalBilled).toBe(6000); // el motor sigue en USD canónico
    const csv = buildFacturadoContraCobradoCsv(r, new Date("2026-06-30T12:00:00Z"));
    expect(csv.filename).toBe("reporte-contable-facturado-contra-cobrado-2026-06-30.csv");
    expect(csv.content).toContain("DTD Cargo — Facturado contra cobrado");
    expect(csv.content).toContain("Moneda,VES (Bs.)");
    expect(csv.content).toContain("Tasa explícita,40 VES por 1 USD");
    expect(csv.content).toContain("Facturado con IVA,240000");
    expect(csv.content).toContain("Cobrado,80000");
    expect(csv.content).toContain("MAY 26,200000,80000,Completo,0,0");

    const pdf = buildFacturadoContraCobradoPdf(r, "2026-06-30");
    expect(pdf.titulo).toBe(TITULO_FACTURADO_CONTRA_COBRADO);
    expect(pdf.secciones[0].filas).toContainEqual(["Facturado con IVA", "Bs.240.000,00"]);
    expect(pdf.secciones[0].filas).toContainEqual(["Facturas sin tasa", "1"]);
  });
});
