/**
 * SDD-0757 · Posición IVA del período — motor puro del Módulo Reportes.
 *
 * Reutiliza la clasificación fiscal publicada (SDD-0073): débito fiscal de las
 * ventas emitidas del rango (`toSalesRow` → `salesTotals`), crédito fiscal de
 * las compras (`toPurchaseRow` → `purchaseTotals`) y `ivaOutcome` para a pagar
 * o excedente. No cambia reglas contables: V1 no discrimina IVA en compras,
 * retenciones soportadas en 0 y los importes quedan en la moneda original de
 * cada documento (sin normalizar; si mezcla monedas se avisa).
 *
 * La pantalla, el CSV y el PDF salen de este mismo resultado puro. Sin
 * Supabase, sin React y sin `"use client"`.
 */

import type { FiscalSettings } from "@/lib/studio/fiscal/config-types";
import {
  purchaseTotals,
  salesTotals,
  toPurchaseRow,
  toSalesRow,
  type RawBill,
  type RawInvoice,
} from "@/lib/studio/fiscal/types";
import { parseFiltrosPeriodo, type FiltrosPeriodo } from "./estados";
import { round2, type RangoFechas } from "./types";
import { ivaOutcome } from "../types";

export const TITULO_POSICION_IVA = "Posición IVA";

export const NOTA_BASE_POSICION_IVA =
  "Posición de IVA del período: débito fiscal de las facturas de venta emitidas del rango (clasificadas por la configuración fiscal vigente, por fecha de registro/creación como los Libros fiscales) y crédito fiscal de las compras por fecha de emisión. V1 no discrimina el IVA soportado en las CxP/compras (va al costo) y no modela retenciones soportadas; los importes están en la moneda original de cada documento y no se normalizan entre monedas. Reporte gerencial; la declaración oficial se presenta desde Fiscal.";

export const NOTA_RETENCIONES_IVA =
  "Retenciones de IVA soportadas asumidas en 0 (V1 sin comprobantes). Reporte gerencial acumulado del período seleccionado — la declaración oficial es mensual y se presenta desde /studio/fiscal.";

export function parseFiltrosPosicionIva(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosPeriodo; errores: string[] } {
  // La Posición IVA no normaliza monedas: ignora moneda/tasa de la URL para no
  // convertir los nominales con una tasa que el motor no usa.
  const soloFechas = { ...raw, moneda: undefined, tasa: undefined };
  // Comparte el mismo parser validado de fechas de los estados financieros.
  return parseFiltrosPeriodo(soloFechas, hoy);
}

export type PosicionIvaInput = {
  filtros: FiltrosPeriodo;
  settings: FiscalSettings;
  ventas: readonly RawInvoice[];
  compras: readonly RawBill[];
};

export type PosicionIvaReporte = {
  filtros: FiltrosPeriodo;
  rango: RangoFechas;
  enabled: boolean;
  debito: number;
  credito: number;
  cuota: number;
  retenciones: number;
  aPagar: number;
  excedente: number;
  baseGravada: number;
  baseNoGravada: number;
  salesRows: number;
  purchaseRows: number;
  purchaseRowsWithIva: number;
  currencies: string[];
  advertencias: string[];
};

export function calcularPosicionIva(input: PosicionIvaInput): PosicionIvaReporte {
  const { filtros, settings, ventas, compras } = input;
  const salesRows = ventas.map((inv) => toSalesRow(inv, settings));
  const st = salesTotals(salesRows);
  const purchaseRows = compras.map((bill) => toPurchaseRow(bill, settings));
  const pt = purchaseTotals(purchaseRows);

  const debito = st.iva;
  const credito = pt.iva;
  const cuota = round2(debito - credito);
  const retenciones = 0; // V1: sin comprobantes de retención (columna preparada).
  const { aPagar, excedente } = ivaOutcome(cuota, retenciones);

  const currencies = [
    ...new Set(
      [...ventas, ...compras]
        .map((r) => r.currency)
        .filter((c): c is string => typeof c === "string" && c.length > 0),
    ),
  ].sort();

  const advertencias: string[] = [];
  if (!settings.fiscal_module_enabled) {
    advertencias.push(
      "El módulo fiscal está desactivado: las ventas se registran exentas, por eso el débito fiscal es 0. Cuando se active el IVA por factura, este reporte reflejará el débito real.",
    );
  }
  if (pt.rows > 0 && pt.rowsWithData === 0) {
    advertencias.push(
      "El crédito fiscal es 0 aproximado: las compras todavía no discriminan el IVA soportado (va al costo). Cuando se capture por compra, aparecerá acá — no se estima.",
    );
  }
  if (currencies.length > 1) {
    advertencias.push(
      `Hay más de una moneda en el período (${currencies.join(", ")}). V1 no normaliza con tasa de cambio: los totales mezclan monedas — consulta los Libros fiscales para el detalle por moneda.`,
    );
  }

  return {
    filtros,
    rango: { desde: filtros.desde, hasta: filtros.hasta },
    enabled: settings.fiscal_module_enabled,
    debito,
    credito,
    cuota,
    retenciones,
    aPagar,
    excedente,
    baseGravada: st.baseGravada,
    baseNoGravada: round2(st.baseExenta + st.baseTasaCero),
    salesRows: st.rows,
    purchaseRows: pt.rows,
    purchaseRowsWithIva: pt.rowsWithData,
    currencies,
    advertencias,
  };
}

export function hrefPdfPosicionIva(f: FiltrosPeriodo): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  return `/studio/reportes/posicion-iva/pdf?${sp.toString()}`;
}
