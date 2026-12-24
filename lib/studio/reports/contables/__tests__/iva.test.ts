import { describe, expect, it } from "vitest";
import { DEFAULT_FISCAL_SETTINGS, type FiscalSettings } from "@/lib/studio/fiscal/config-types";
import type { RawBill, RawInvoice } from "@/lib/studio/fiscal/types";
import {
  buildPosicionIvaCsv,
  buildPosicionIvaPdf,
} from "../export";
import {
  calcularPosicionIva,
  parseFiltrosPosicionIva,
  TITULO_POSICION_IVA,
  type PosicionIvaReporte,
} from "../iva";
import type { FiltrosPeriodo } from "../estados";

const FILTROS: FiltrosPeriodo = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  moneda: "USD",
  tasa: null,
};

function settings(over: Partial<FiscalSettings> = {}): FiscalSettings {
  return {
    ...DEFAULT_FISCAL_SETTINGS,
    fiscal_module_enabled: true,
    default_invoice_iva_mode: "sin_iva",
    tenant_id: "t-sintetico",
    updated_at: null,
    updated_by: null,
    ...over,
  };
}

function factura(over: Partial<RawInvoice> = {}): RawInvoice {
  return {
    invoice_code: "F-1",
    client_name: "Cliente sintético",
    rif: null,
    iva_mode: "con_iva",
    base_amount: 1000,
    iva_amount: 160,
    iva_rate: 16,
    total_amount: 1160,
    issued_at: "2026-03-05",
    created_at: "2026-03-05T12:00:00Z",
    currency: "USD",
    ...over,
  };
}

function compra(over: Partial<RawBill> = {}): RawBill {
  return {
    bill_code: "CXP-1",
    supplier_name: "Proveedor sintético",
    reference: "REF-1",
    tax_id: null,
    total_amount: 580,
    issue_date: "2026-03-10",
    created_at: "2026-03-10T12:00:00Z",
    currency: "USD",
    ...over,
  };
}

function calcular(over: {
  settings?: FiscalSettings;
  ventas?: RawInvoice[];
  compras?: RawBill[];
} = {}): PosicionIvaReporte {
  return calcularPosicionIva({
    filtros: FILTROS,
    settings: over.settings ?? settings(),
    ventas: over.ventas ?? [factura()],
    compras: over.compras ?? [compra()],
  });
}

describe("SDD-0757 · Posición IVA (motor puro)", () => {
  it("calcula débito, crédito, cuota y bases con la clasificación fiscal publicada", () => {
    const r = calcular();
    expect(r.rango).toEqual({ desde: "2026-03-01", hasta: "2026-03-31" });
    expect(r.debito).toBe(160);
    expect(r.credito).toBe(0); // V1: compras no discriminan IVA
    expect(r.cuota).toBe(160);
    expect(r.aPagar).toBe(160);
    expect(r.excedente).toBe(0);
    expect(r.baseGravada).toBe(1000);
    expect(r.baseNoGravada).toBe(0);
    expect(r.salesRows).toBe(1);
    expect(r.purchaseRows).toBe(1);
    expect(r.purchaseRowsWithIva).toBe(0);
    expect(r.currencies).toEqual(["USD"]);
    expect(r.advertencias.some((a) => /todavía no discriminan el IVA/.test(a))).toBe(true);
  });

  it("con el módulo fiscal OFF las ventas por defecto van exentas: débito 0 y lo advierte", () => {
    const r = calcular({
      settings: settings({ fiscal_module_enabled: false }),
      ventas: [factura({ iva_mode: null, iva_amount: 0 })],
    });
    expect(r.enabled).toBe(false);
    expect(r.debito).toBe(0);
    expect(r.cuota).toBe(0);
    expect(r.advertencias.some((a) => /módulo fiscal está desactivado/.test(a))).toBe(true);
  });

  it("avisa cuando hay mezcla de monedas sin normalizar", () => {
    const r = calcular({
      ventas: [factura(), factura({ invoice_code: "F-2", currency: "VES" })],
      compras: [compra({ currency: "CNY" })],
    });
    expect(r.currencies).toEqual(["CNY", "USD", "VES"]);
    expect(r.advertencias.some((a) => /Hay más de una moneda en el período/.test(a))).toBe(true);
  });

  it("el parser de fechas ignora moneda/tasa y rechaza un rango invertido", () => {
    const ok = parseFiltrosPosicionIva(
      { desde: "2026-03-01", hasta: "2026-03-31", moneda: "VES" },
      "2026-03-31",
    );
    expect(ok.errores).toEqual([]);
    expect(ok.filtros).toEqual(FILTROS);
    const malo = parseFiltrosPosicionIva(
      { desde: "2026-03-31", hasta: "2026-03-01" },
      "2026-03-31",
    );
    expect(malo.errores.length).toBeGreaterThan(0);
  });

  it("CSV y PDF llevan marca, filtros, advertencias y la misma cifra", () => {
    const r = calcular();
    const csv = buildPosicionIvaCsv(r, new Date("2026-03-31T12:00:00Z"));
    expect(csv.filename).toBe("reporte-contable-posicion-iva-2026-03-31.csv");
    expect(csv.content).toContain("DTD Cargo — Posición IVA");
    expect(csv.content).toContain("Período,2026-03-01 a 2026-03-31");
    expect(csv.content).toContain("Moneda,Moneda original de cada documento (V1 no normaliza)");
    expect(csv.content).toContain("Débito fiscal (IVA ventas),160");
    expect(csv.content).toContain("Cuota tributaria,160");
    expect(csv.content).toContain("Facturas de venta,1");
    expect(csv.content).toContain("El crédito fiscal es 0 aproximado");

    const pdf = buildPosicionIvaPdf(r, "2026-03-31");
    expect(pdf.titulo).toBe(TITULO_POSICION_IVA);
    expect(pdf.generadoEl).toBe("2026-03-31");
    expect(pdf.filtros).toContainEqual({ label: "Período", value: "2026-03-01 a 2026-03-31" });
    expect(pdf.secciones[0].filas).toContainEqual(["Débito fiscal (IVA ventas)", "$160,00"]);
    expect(pdf.secciones[0].totales).toEqual(["Cuota tributaria", "$160,00"]);
  });
});
