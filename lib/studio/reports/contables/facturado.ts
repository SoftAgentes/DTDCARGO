/**
 * SDD-0757 · Facturado contra cobrado — motor puro del Módulo Reportes.
 *
 * Reutiliza el cálculo ya publicado en la central: facturado con IVA y cobrado
 * normalizados a USD con la tasa guardada en cada documento (`invoiceUsdAmount`)
 * y serie mensual continua (`monthlyCashflow`). Los saldos vivos por cobrar y
 * vencido reutilizan `invoiceKpis`. No es un estado de flujos de efectivo; el
 * rótulo y la base se conservan.
 *
 * Sin Supabase, sin React y sin `"use client"`.
 */

import type { SinTasaPorMoneda } from "@/lib/shared/montos-en-dolares";
import { invoiceUsdAmount } from "@/lib/studio/fidelizacion/types";
import type { FiltrosPeriodo } from "./estados";
import { round2, type RangoFechas } from "./types";
import {
  monthlyCashflow,
  type CashflowPoint,
  type FlowItem,
} from "../types";
import type { InvoiceCurrency } from "@/lib/studio/invoice-types";

export const TITULO_FACTURADO_CONTRA_COBRADO = "Facturado contra cobrado";

export const NOTA_BASE_FACTURADO_CONTRA_COBRADO =
  "Facturado con IVA = total de facturas emitidas, parciales, pagadas o vencidas (sin borradores, anuladas ni borradas), por fecha de referencia issued_at ?? created_at. Cobrado = recibos vivos por received_at. Ambos se normalizan a USD con la tasa guardada en cada factura o recibo (VES y CNY por la tasa; sin tasa quedan fuera de los totales y se cuentan aparte). Por cobrar y vencido son saldos vivos totales (no del rango), con la tasa de cada factura. El facturado lleva IVA porque se compara con lo cobrado; el ingreso sin IVA está en el Estado de resultados. No es un estado de flujos de efectivo.";

export type FacturaFacturadoRow = {
  total_amount?: number | string | null;
  currency?: string | null;
  fx_rate?: number | string | null;
  status?: string | null;
  issued_at?: string | null;
  created_at?: string | null;
};

export type ReciboFacturadoRow = {
  amount?: number | string | null;
  currency?: string | null;
  fx_rate?: number | string | null;
  received_at?: string | null;
};

export type KpisFacturado = {
  outstanding: number;
  overdue: number;
  sinTasa?: {
    outstanding?: SinTasaPorMoneda;
    overdue?: SinTasaPorMoneda;
  };
};

export type FacturadoContraCobradoInput = {
  filtros: FiltrosPeriodo;
  facturas: readonly FacturaFacturadoRow[];
  recibos: readonly ReciboFacturadoRow[];
  kpis: KpisFacturado;
};

export type FacturadoContraCobradoReporte = {
  filtros: FiltrosPeriodo;
  rango: RangoFechas;
  series: CashflowPoint[];
  totalBilled: number;
  totalCollected: number;
  outstanding: number;
  overdue: number;
  outstandingSinTasa?: SinTasaPorMoneda;
  overdueSinTasa?: SinTasaPorMoneda;
  facturasSinTasa: number;
  recibosSinTasa: number;
  advertencias: string[];
};

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function calcularFacturadoContraCobrado(
  input: FacturadoContraCobradoInput,
): FacturadoContraCobradoReporte {
  const { filtros, facturas, recibos, kpis } = input;
  const rango: RangoFechas = { desde: filtros.desde, hasta: filtros.hasta };

  const billed: FlowItem[] = [];
  let totalBilled = 0;
  let facturasSinTasa = 0;
  for (const row of facturas) {
    const status = String(row.status ?? "");
    if (status === "anulada" || status === "borrador") continue;
    const refDate = (row.issued_at ?? row.created_at) ?? null;
    const refDay = refDate?.slice(0, 10) ?? null;
    if (!refDay || refDay < rango.desde || refDay > rango.hasta) continue;
    const usd = invoiceUsdAmount({
      currency: row.currency as InvoiceCurrency,
      total_amount: num(row.total_amount),
      fx_rate: numOrNull(row.fx_rate),
    });
    if (usd === null) {
      facturasSinTasa += 1;
      billed.push({ dateIso: refDate, usd: null });
      continue;
    }
    if (usd <= 0) continue;
    billed.push({ dateIso: refDate, usd });
    totalBilled += usd;
  }

  const collected: FlowItem[] = [];
  let totalCollected = 0;
  let recibosSinTasa = 0;
  for (const row of recibos) {
    const usd = invoiceUsdAmount({
      currency: row.currency as InvoiceCurrency,
      total_amount: num(row.amount),
      fx_rate: numOrNull(row.fx_rate),
    });
    if (usd === null) {
      recibosSinTasa += 1;
      collected.push({ dateIso: row.received_at ?? null, usd: null });
      continue;
    }
    if (usd <= 0) continue;
    collected.push({ dateIso: row.received_at ?? null, usd });
    totalCollected += usd;
  }

  const advertencias: string[] = [];
  if (facturasSinTasa + recibosSinTasa > 0) {
    advertencias.push(
      `Sin tasa, fuera de los totales: ${facturasSinTasa} factura(s) y ${recibosSinTasa} recibo(s).`,
    );
  }

  return {
    filtros,
    rango,
    series: monthlyCashflow(billed, collected, {
      from: rango.desde,
      to: rango.hasta,
    }),
    totalBilled: round2(totalBilled),
    totalCollected: round2(totalCollected),
    outstanding: kpis.outstanding,
    overdue: kpis.overdue,
    outstandingSinTasa: kpis.sinTasa?.outstanding,
    overdueSinTasa: kpis.sinTasa?.overdue,
    facturasSinTasa,
    recibosSinTasa,
    advertencias,
  };
}

export function hrefPdfFacturadoContraCobrado(f: FiltrosPeriodo): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  if (f.moneda !== "USD") {
    sp.set("moneda", f.moneda);
    if (f.tasa != null) sp.set("tasa", String(f.tasa));
  }
  return `/studio/reportes/facturado-contra-cobrado/pdf?${sp.toString()}`;
}
