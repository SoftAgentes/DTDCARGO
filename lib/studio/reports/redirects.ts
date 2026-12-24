/**
 * SDD-0757 · Destinos puros de las redirecciones heredadas.
 *
 * Las superficies viejas (central «Contables & financieros» y Contabilidad ›
 * Reportes) redirigen al Módulo Reportes conservando sus filtros:
 *  - `period` de la central (MES/1M/3M/1A/YTD) se traduce a `desde`/`hasta`
 *    con la misma ventana que se consultaba antes;
 *  - `desde`/`hasta` de Contabilidad › Reportes se conservan tal cual.
 *
 * Sin Supabase, sin React y sin `"use client"`.
 */

import { asPeriod, periodRange } from "./types";

export type RepContableLegacy = "income" | "aging" | "iva" | "cashflow";

export const DESTINO_REPORTE_LEGACY: Record<RepContableLegacy, string> = {
  income: "/studio/reportes/estado-resultados",
  aging: "/studio/reportes/aging",
  iva: "/studio/reportes/posicion-iva",
  cashflow: "/studio/reportes/facturado-contra-cobrado",
};

type Raw = Record<string, string | string[] | undefined>;

function single(raw: Raw, key: string): string | undefined {
  const v = raw[key];
  const valor = Array.isArray(v) ? v[0] : v;
  return typeof valor === "string" ? valor.trim() : undefined;
}

function primerTexto(raw: Raw, key: string): string | undefined {
  const v = single(raw, key);
  return v && v.length > 0 ? v : undefined;
}

/** Resuelve el slug heredado de la central (`?cat=con&rep=`), default income. */
export function normalizarRepContableLegacy(rep: string | undefined): RepContableLegacy {
  return rep === "aging" || rep === "iva" || rep === "cashflow" ? rep : "income";
}

/**
 * Destino desde `/studio/reportes?cat=con&rep=...&period=...`. Conserva el
 * período traducido a fechas y los filtros compatibles que vinieran en la URL.
 */
export function destinoCentralContable(
  raw: Raw,
  today: Date = new Date(),
): string {
  const rep = normalizarRepContableLegacy(single(raw, "rep"));
  const period = asPeriod(single(raw, "period"));
  const rango = periodRange(period, today);
  const sp = new URLSearchParams();
  sp.set("desde", primerTexto(raw, "desde") ?? rango.from);
  sp.set("hasta", primerTexto(raw, "hasta") ?? rango.to);
  for (const k of ["moneda", "tasa", "cliente", "contenedor"] as const) {
    const v = primerTexto(raw, k);
    if (v) sp.set(k, v);
  }
  return `${DESTINO_REPORTE_LEGACY[rep]}?${sp.toString()}`;
}

/**
 * Destino desde `/studio/contabilidad?tab=reportes&desde=...&hasta=...`: el
 * Estado de resultados del módulo incluye la cifra oficial de ingreso y el
 * estado desde el mayor; conserva el rango y desde ahí se llega a Balance
 * general y Balance de comprobación con el corte en `hasta`.
 */
export function destinoContabilidadReportes(raw: Raw): string {
  const sp = new URLSearchParams();
  const desde = primerTexto(raw, "desde");
  const hasta = primerTexto(raw, "hasta");
  if (desde) sp.set("desde", desde);
  if (hasta) sp.set("hasta", hasta);
  const qs = sp.toString();
  return `/studio/reportes/estado-resultados${qs ? `?${qs}` : ""}`;
}
