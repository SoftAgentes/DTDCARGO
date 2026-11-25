/** Presentación humana de SDD-0687; independiente del idioma y del payload. */
export function packingNumber(value: number, maximumFractionDigits = 3, minimumFractionDigits = 0): string {
  if (!Number.isFinite(value)) return "\u2014";
  return value.toLocaleString("es-VE", { useGrouping: "always", minimumFractionDigits, maximumFractionDigits });
}
export function packingMoney(value: number, currency: string, maximumFractionDigits = 2): string {
  return Number.isFinite(value) ? `${currency} ${packingNumber(value, maximumFractionDigits, 2)}` : "\u2014";
}
