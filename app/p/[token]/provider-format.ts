import type { PackingListCurrency } from "@/lib/studio/prealertas/packlist-form";
import type { ProviderLocale } from "./PackingListGuidedForm";
import { packingNumber, packingMoney } from "@/lib/shared/packing-cifras";

/** El idioma traduce etiquetas; las cifras conservan punto de miles y coma decimal. */
export function formatProviderNumber(value: number, _locale: ProviderLocale, maximumFractionDigits = 4, minimumFractionDigits = 0) {
  return packingNumber(value, maximumFractionDigits, minimumFractionDigits);
}
export function formatProviderMoney(value: number, currency: PackingListCurrency, _locale: ProviderLocale, maximumFractionDigits = 2) {
  return packingMoney(value, currency, maximumFractionDigits);
}
