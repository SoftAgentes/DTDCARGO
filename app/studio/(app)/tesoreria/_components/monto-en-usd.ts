/**
 * Decisión de Sam del 2026-12-01: Tesorería muestra SOLO dólares.
 *
 * Los montos en USD llegan ya calculados del servidor (`lib/studio/treasury/
 * bill-queries.ts`: conversor canónico `usdOrNull`/`sumarEnUsd` con la tasa
 * guardada en cada CxP u orden de pago, la misma con que se asentó en USD
 * funcional). Esta pantalla no convierte nada.
 *
 * `usd === null` es un documento en otra moneda SIN tasa guardada: no tiene
 * equivalente en USD. Sam (2026-12-01) decidió «Mostrar "Sin tasa"»: el monto
 * va en su moneda original con su símbolo (`Bs. 5.000,00`, `¥700,00`) y la
 * etiqueta «Sin tasa», NUNCA con `$`. No se cambian datos.
 */
import { fmtUsd } from "@/lib/money";
import { formatCurrency } from "@/lib/i18n/format";
import type { ExpenseCurrency } from "@/lib/i18n/region";

/** La etiqueta que acompaña a un monto sin equivalente en USD. */
export const ETIQUETA_SIN_TASA = "Sin tasa";

/** Un monto en su moneda original con su símbolo: `Bs. 5.000,00` · `¥700,00`. */
export function montoOriginal(original: number, currency: string): string {
  // formatCurrency pone el código y un espacio a una moneda fuera de su mapa.
  return formatCurrency(original, currency as ExpenseCurrency, "es-VE");
}

/**
 * El monto para mostrar: en USD si el servidor lo convirtió; si no, en su
 * moneda original. `sinTasa` dice si hay que poner la etiqueta.
 */
export function cifraTesoreria(
  usd: number | null,
  original: number,
  currency: string,
): { texto: string; sinTasa: boolean } {
  if (usd !== null) return { texto: fmtUsd(usd), sinTasa: false };
  return { texto: montoOriginal(original, currency), sinTasa: true };
}

/** En una sola línea: `$900,00` · `Bs. 5.000,00 · Sin tasa`. */
export function montoEnUsd(usd: number | null, original: number, currency: string): string {
  const c = cifraTesoreria(usd, original, currency);
  return c.sinTasa ? `${c.texto} · ${ETIQUETA_SIN_TASA}` : c.texto;
}

/** Aviso de los documentos que no entran al total en USD por no tener tasa. */
export function fueraPorSinTasa(n: number): string {
  return n > 0 ? ` · ${n} sin tasa, fuera del total` : "";
}
