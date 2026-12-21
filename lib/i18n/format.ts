/**
 * lib/i18n/format.ts · Formatters locale-aware con Intl.* nativo.
 *
 * Reemplaza los `toLocaleString("es-VE")` hardcoded del codebase por
 * helpers que respetan el locale del user activo. Cero dependencias
 * nuevas — usa `Intl.DateTimeFormat` e `Intl.NumberFormat` del browser.
 *
 * Convención:
 *   - es-VE: fecha "27 may. 2026", número "12.323,50"
 *   - zh-CN: fecha "2026年5月27日", número "12.323,50"
 *
 * Las fechas cambian con el idioma; las cifras no (SDD-0687, decisión 3 A):
 * `formatNumber` y `formatCurrency` delegan en el formateador único de
 * `lib/shared/cifras.ts`.
 *
 * Ver plan sección A.6.
 */

import { fmtMonto, fmtNumero } from "@/lib/shared/cifras";
import type { Locale } from "./locales";
import type { ExpenseCurrency } from "./region";

export type DateStyle = "short" | "long" | "datetime";

/**
 * Formatea una fecha según el locale.
 *
 *   formatDate("2026-05-27", "es-VE", "short")    → "27 may 2026"
 *   formatDate("2026-05-27", "zh-CN", "short")    → "2026年5月27日"
 *   formatDate(now, "es-VE", "datetime")          → "27 may 2026, 14:35"
 *   formatDate(now, "zh-CN", "datetime")          → "2026年5月27日 14:35"
 */
export function formatDate(
  value: Date | string | number,
  locale: Locale,
  style: DateStyle = "short",
): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";

  const options: Intl.DateTimeFormatOptions =
    style === "short"
      ? { year: "numeric", month: "short", day: "numeric" }
      : style === "long"
        ? { year: "numeric", month: "long", day: "numeric", weekday: "long" }
        : {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          };

  return new Intl.DateTimeFormat(locale, options).format(d);
}

/**
 * Decimales de `formatNumber`. Solo eso: los separadores no dependen del idioma.
 */
export type FormatNumberOptions = Pick<
  Intl.NumberFormatOptions,
  "minimumFractionDigits" | "maximumFractionDigits"
>;

/**
 * Formatea un número genérico. SDD-0687, decisión 3 A: las cifras se ven
 * igual en todos los idiomas del ERP (`12.323,5`), porque se comparan entre
 * oficinas. El `locale` se conserva en la firma por compatibilidad; ya no
 * cambia los separadores. Delegado en el formateador único.
 *
 *   formatNumber(12323.5, "es-VE")  → "12.323,5"
 *   formatNumber(12323.5, "zh-CN")  → "12.323,5"
 *   formatNumber(NaN, "es-VE")      → "—"
 */
export function formatNumber(
  value: number,
  _locale: Locale,
  options: FormatNumberOptions = {},
): string {
  return fmtNumero(value, {
    min: options.minimumFractionDigits ?? 0,
    // El máximo por defecto de Intl.NumberFormat: 3.
    max: options.maximumFractionDigits ?? Math.max(3, options.minimumFractionDigits ?? 0),
  });
}

const SIMBOLO_MONEDA: Record<ExpenseCurrency, string> = {
  USD: "$",
  VES: "Bs. ",
  CNY: "¥",
};

/**
 * Formatea un monto con su símbolo, dos decimales y el mismo formato en todos
 * los idiomas (SDD-0687, decisiones 1 A y 3 A).
 *
 *   formatCurrency(12323.5, "USD", "es-VE")  → "$12.323,50"
 *   formatCurrency(12323.5, "USD", "zh-CN")  → "$12.323,50"
 *   formatCurrency(12323.5, "CNY", "zh-CN")  → "¥12.323,50"
 *   formatCurrency(12323.5, "VES", "es-VE")  → "Bs. 12.323,50"
 *   formatCurrency(-80, "USD", "es-VE")      → "-$80,00"
 */
export function formatCurrency(
  amount: number,
  currency: ExpenseCurrency,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma conservada (decisión 3 A)
  _locale: Locale,
): string {
  return fmtMonto(amount, { simbolo: SIMBOLO_MONEDA[currency] ?? `${currency} ` });
}
