/** SDD-0687 decisión 3. Solo lectores Studio; nunca entrada ni exportaciones. */
import { formatNumber as numeroI18n } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n";
import type { ExpenseCurrency } from "@/lib/i18n/region";

export function formatNumber(value: number, _locale: Locale, options?: Intl.NumberFormatOptions): string {
  return numeroI18n(value, "es-VE", options);
}

/** Conserva símbolo, posición y signo del idioma; cambia solo la cifra. */
export function formatCurrency(amount: number, currency: ExpenseCurrency, locale: Locale): string {
  if (!Number.isFinite(amount)) return "";
  const options = { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;
  const cifra = formatNumber(Math.abs(amount), locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const numericas = new Set(["integer", "group", "decimal", "fraction"]);
  let insertada = false;
  return new Intl.NumberFormat(locale, options).formatToParts(amount).map(part => {
    if (!numericas.has(part.type)) return part.value;
    if (insertada) return "";
    insertada = true;
    return cifra;
  }).join("");
}
