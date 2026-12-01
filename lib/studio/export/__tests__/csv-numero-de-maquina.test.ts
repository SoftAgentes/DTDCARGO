// @vitest-environment node
/**
 * SDD-0687 · §6 «CSV» y decisión 9 A (Sam, 2026-12-01): los archivos para
 * máquinas llevan el número puro (`1234.50`), nunca `1.234,50` ni `1,234.50`.
 *
 * Cada caso arma el archivo con el constructor real, lo abre con un lector
 * propio (RFC 4180, independiente de `csvCell`) y comprueba:
 *   1. que todas las filas tienen las mismas columnas que la cabecera: una cifra
 *      con coma sin comillas partiría la fila (riesgo R2);
 *   2. que cada celda de monto es un número de máquina (`-?\d+(\.\d+)?`), sin
 *      separador de miles, y se lee como el mismo número que entró.
 *
 * Los montos de los datos de prueba pasan del millón con centavos a propósito:
 * con el formateador de pantalla saldrían `1.234.567,89`.
 */

import { describe, expect, it } from "vitest";
import { buildEstimadosCsv, buildFacturasCsv } from "../comercial-csv";
import { buildCobranzasCsv, buildTrackingCsv } from "../operativo-csv";
import { buildRenditionCsv } from "@/lib/studio/renditions/rendition-csv";
import {
  comprobacionCsv,
  diarioCsv,
  sinAsientoCsv,
  subdiarioCsv,
  type BalanceComprobacion,
  type DocumentosSinAsiento,
  type FilaDiario,
  type SubdiarioContraMayor,
} from "@/lib/studio/accounting/libro-control";
import { buildCostingCsv } from "@/lib/studio/costing/ui";
import { buildReportCsv, type ReportResult } from "@/lib/studio/reports/builder-types";
import type { Quote } from "@/lib/studio/quote-types";
import type { Invoice } from "@/lib/studio/invoice-types";
import type { Receivable } from "@/lib/studio/payment-queries";
import type { ShipmentListRow } from "@/lib/studio/shipment-queries";
import type { Rendition, RenditionLine } from "@/lib/studio/renditions/types";
import type { CostingRow } from "@/lib/studio/costing/queries";

const GRANDE = 1234567.89;
const NUMERO_DE_MAQUINA = /^-?\d+(\.\d+)?$/;

/** Lector RFC 4180 mínimo: comillas, comillas dobladas, CRLF. Quita el BOM. */
function leerCsv(csv: string): string[][] {
  const texto = csv.startsWith("﻿") ? csv.slice(1) : csv;
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let enComillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"' && texto[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (c === '"') enComillas = false;
      else celda += c;
    } else if (c === '"') enComillas = true;
    else if (c === ",") {
      fila.push(celda);
      celda = "";
    } else if (c === "\r" && texto[i + 1] === "\n") {
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
      i++;
    } else celda += c;
  }
  fila.push(celda);
  filas.push(fila);
  return filas;
}

/**
 * Abre el CSV y devuelve, por cada columna de monto pedida, sus valores leídos
 * como número. Falla si una fila no tiene el ancho de la cabecera o si una
 * celda de monto no es número de máquina.
 */
function montosDe(csv: string, columnas: readonly string[]): Record<string, number[]> {
  const [cabecera, ...cuerpo] = leerCsv(csv);
  for (const [i, f] of cuerpo.entries()) {
    expect(f.length, `fila ${i + 1}: ${JSON.stringify(f)}`).toBe(cabecera.length);
  }
  const out: Record<string, number[]> = {};
  for (const col of columnas) {
    const idx = cabecera.indexOf(col);
    expect(idx, `columna «${col}» en ${JSON.stringify(cabecera)}`).toBeGreaterThanOrEqual(0);
    out[col] = [];
    for (const f of cuerpo) {
      const celda = f[idx];
      if (celda === "") continue;
      expect(celda, `«${col}»`).toMatch(NUMERO_DE_MAQUINA);
      out[col].push(Number(celda));
    }
  }
  return out;
}

describe("CSV comerciales (estimados y facturas)", () => {
  it("estimados: montos, volumen y peso en número de máquina", () => {
    const quote = {
      quote_code: "EST-2026-0001",
      status: "sent",
      client_name: "Importadora de Prueba, C.A.",
      client_markbox: "DTD-0001",
      service: "consolidado_lcl",
      origin: "Yiwu",
      destination: "Puerto Cabello",
      cbm: 1250.125,
      weight_kg: 12500.5,
      boxes: 1200,
      packaging: "ninguno",
      rate_per_cbm: 987.5,
      flat_rate: null,
      subtotal_usd: GRANDE,
      packaging_cost: 1500.25,
      total_usd: GRANDE + 1500.25,
      valid_until: "2026-12-31",
      source: "studio",
      converted_to_shipment_id: null,
      created_at: "2026-12-01T10:00:00Z",
    } as unknown as Quote;
    const m = montosDe(buildEstimadosCsv([quote]), [
      "cbm",
      "peso_kg",
      "tarifa_por_cbm",
      "subtotal_usd",
      "costo_embalaje_usd",
      "total_usd",
    ]);
    expect(m.cbm).toEqual([1250.125]);
    expect(m.peso_kg).toEqual([12500.5]);
    expect(m.subtotal_usd).toEqual([GRANDE]);
    expect(m.total_usd).toEqual([1236068.14]);
  });

  it("facturas: tasa, base, iva, total, abonado y saldo en número de máquina", () => {
    const factura = {
      invoice_code: "F-2026-0001",
      status: "emitida",
      client_name: "Importadora de Prueba, C.A.",
      client_markbox: "DTD-0001",
      shipment_code: "SHP-2026-0001",
      currency: "VES",
      fx_rate: 36.51259999,
      base_amount: GRANDE,
      iva_rate: 16,
      iva_amount: 197530.86,
      total_amount: 1432098.75,
      paid_amount: 1000.5,
      issued_at: "2026-12-01",
      due_date: "2099-12-31",
      last_payment_at: null,
      created_at: "2026-12-01T10:00:00Z",
    } as unknown as Invoice;
    const m = montosDe(buildFacturasCsv([factura]), [
      "tasa",
      "base",
      "iva",
      "total",
      "abonado",
      "saldo",
    ]);
    expect(m.tasa).toEqual([36.51259999]);
    expect(m.base).toEqual([GRANDE]);
    expect(m.total).toEqual([1432098.75]);
    expect(m.saldo).toEqual([1431098.25]);
  });
});

describe("CSV operativos (cobranzas y tracking)", () => {
  it("cobranzas: saldo nativo y en USD", () => {
    const r = {
      invoice: {
        invoice_code: "F-2026-0001",
        client_name: "Importadora de Prueba, C.A.",
        client_markbox: "DTD-0001",
        shipment_code: null,
        currency: "VES",
        issued_at: "2026-11-01",
        due_date: "2026-11-30",
      },
      stage: "vencida",
      balance: GRANDE,
      balanceUsd: 33812.42,
      daysOverdue: 1,
      promiseDate: null,
    } as unknown as Receivable;
    const m = montosDe(buildCobranzasCsv([r]), ["saldo", "saldo_usd"]);
    expect(m.saldo).toEqual([GRANDE]);
    expect(m.saldo_usd).toEqual([33812.42]);
  });

  it("tracking: CBM y peso", () => {
    const s = {
      code: "SHP-2026-0001",
      status: "draft",
      client_name: "Importadora de Prueba, C.A.",
      client_markbox: "DTD-0001",
      shipment_service: "consolidado_lcl",
      origin: "Yiwu",
      destination: "Caracas",
      volume_m3: 1250.125,
      weight_kg: 12500.5,
      created_at: "2026-12-01T10:00:00Z",
    } as unknown as ShipmentListRow;
    const m = montosDe(buildTrackingCsv([s]), ["cbm", "peso_kg"]);
    expect(m.cbm).toEqual([1250.125]);
    expect(m.peso_kg).toEqual([12500.5]);
  });
});

describe("CSV de la rendición", () => {
  it("recibos y filas de totales en número de máquina", () => {
    const rendicion = {
      period_from: "2026-11-01",
      period_to: "2026-11-30",
      third_party_usd: GRANDE,
      local_revenue_usd: 2500.75,
      net_to_operadora_usd: -1500.5,
    } as unknown as Rendition;
    const lineas = [
      {
        receiptCode: "R-2026-0001",
        clientName: "Importadora de Prueba, C.A.",
        clientMarkbox: "DTD-0001",
        reference: null,
        receivedAt: "2026-11-15",
        amount: 45067891.5,
        currency: "VES",
        amountUsd: GRANDE,
      },
    ] as unknown as RenditionLine[];
    const { content } = buildRenditionCsv(rendicion, lineas);
    const m = montosDe(content, ["Monto", "Monto USD"]);
    expect(m.Monto).toEqual([45067891.5]);
    expect(m["Monto USD"]).toEqual([GRANDE, GRANDE, 2500.75, -1500.5]);
  });
});

describe("CSV de Contabilidad (libro de control)", () => {
  it("diario: debe y haber", () => {
    const filas: FilaDiario[] = [
      {
        fecha: "2026-11-30",
        asiento: "AS-2026-0001",
        origen: "Factura",
        concepto: "Venta, con coma en el concepto",
        cuenta: "1.1.01",
        nombreCuenta: "Caja",
        debe: GRANDE,
        haber: 0,
        detalle: "",
      },
    ];
    const m = montosDe(diarioCsv(filas), ["Debe", "Haber"]);
    expect(m.Debe).toEqual([GRANDE]);
    expect(m.Haber).toEqual([0]);
  });

  it("balance de comprobación, documentos sin asiento y subdiario", () => {
    const balance = {
      corte: "2026-11-30",
      filas: [
        {
          accountId: "a1",
          code: "1.1.01",
          name: "Caja",
          type: "activo",
          debe: GRANDE,
          haber: 1000.5,
          saldoDeudor: 1233567.39,
          saldoAcreedor: 0,
        },
      ],
    } as unknown as BalanceComprobacion;
    const comprobacion = comprobacionCsv(balance);
    expect(comprobacion).not.toBeNull();
    const mc = montosDe(comprobacion!.content, ["Debe", "Haber", "Saldo deudor", "Saldo acreedor"]);
    expect(mc["Saldo deudor"]).toEqual([1233567.39]);

    const docs = {
      sinAsiento: [
        {
          tipo: "factura",
          codigo: "F-2026-0001",
          fecha: "2026-11-30",
          moneda: "USD",
          monto: GRANDE,
          motivo: "sin_asiento",
        },
      ],
      anuladosConAsiento: [],
    } as unknown as DocumentosSinAsiento;
    const sin = sinAsientoCsv(docs);
    expect(sin).not.toBeNull();
    expect(montosDe(sin!.content, ["Monto"]).Monto).toEqual([GRANDE]);

    const lado = {
      cuenta: "1.1.03",
      nombre: "Cuentas por cobrar",
      subdiarioUsd: GRANDE,
      mayorUsd: 1234000,
      diferenciaUsd: 567.89,
      documentos: 12,
      sinConvertir: 0,
      sinTasa: 0,
      estado: "no_cuadra",
    };
    const sub = { fecha: "2026-11-30", clientes: lado, proveedores: { ...lado, mayorUsd: null, diferenciaUsd: null } } as unknown as SubdiarioContraMayor;
    const ms = montosDe(subdiarioCsv(sub).content, ["Subdiario USD", "Mayor USD", "Diferencia USD"]);
    expect(ms["Subdiario USD"]).toEqual([GRANDE, GRANDE]);
    expect(ms["Diferencia USD"]).toEqual([567.89]);
  });
});

describe("CSV de costos y del constructor de reportes", () => {
  it("costos por embarque: montos y margen", () => {
    const fila = {
      shipment: {
        code: "SHP-2026-0001",
        client_name: "Importadora de Prueba, C.A.",
        origin: "Yiwu",
        destination: "Caracas",
        shipment_service: "consolidado_lcl",
      },
      eco: {
        revenue: GRANDE,
        freight: 450000.5,
        customs: 120000.25,
        transport: 30000,
        handling: 1500.75,
        insurance: 999.99,
        commission: 12345.67,
        other: 0,
        totalCost: 614847.16,
        margin: 619720.73,
        marginPct: 50.2,
      },
      facturasSinTasa: 0,
    } as unknown as CostingRow;
    const m = montosDe(buildCostingCsv([fila]), [
      "Revenue USD",
      "Flete",
      "Costo total USD",
      "Margen USD",
      "Margen %",
    ]);
    expect(m["Revenue USD"]).toEqual([GRANDE]);
    expect(m["Margen USD"]).toEqual([619720.73]);
  });

  it("constructor: valor y subtotal conocido", () => {
    const result: ReportResult = {
      rows: [
        { label: "Cliente, con coma", value: GRANDE, count: 3, subtotal: GRANDE, sinTasa: 0 },
      ],
      total: GRANDE,
      subtotal: GRANDE,
      sinTasa: 0,
      agg: "sum",
      money: true,
    };
    const m = montosDe(buildReportCsv(result, { dim: "Cliente", metric: "Total USD" }), [
      "Total USD",
      "Subtotal conocido USD",
    ]);
    expect(m["Total USD"]).toEqual([1234568]);
    expect(m["Subtotal conocido USD"]).toEqual([GRANDE]);
  });
});
