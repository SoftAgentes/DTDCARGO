import { parseNumero } from "@/lib/shared/cifras";

/** Precargas numéricas: sin agrupación ni exponente y sin redondear a dinero. */
export function textoNumeroPrecargado(value: number | null | undefined): string {
  return value == null ? "" : value.toLocaleString("en-US", { useGrouping: false, maximumSignificantDigits: 21 });
}

/** Frontera humana exclusiva del formulario móvil; no modifica DTO ni API. */
export function leerNumeroGasto(texto: string, campo: "amount" | "fx_rate") {
  return parseNumero(texto, campo === "amount" ? "dinero" : "tasa");
}

export function gastoNumerosValidos(amount: string, currency: string, fxRate: string): boolean {
  const monto = leerNumeroGasto(amount, "amount");
  const tasa = leerNumeroGasto(fxRate, "fx_rate");
  return monto.ok && monto.valor > 0 && (currency === "USD" || (tasa.ok && tasa.valor > 0));
}

/** Acepta el literal humano o el hidden canónico; nunca convierte un fallo a cero. */
export function extraerNumerosGasto(form: FormData) {
  const amount = leerNumeroGasto(String(form.get("amount") ?? ""), "amount");
  const usd = !form.get("currency") || form.get("currency") === "USD";
  const tasa = usd ? undefined : leerNumeroGasto(String(form.get("fx_rate") ?? ""), "fx_rate");
  const fieldErrors: Record<string, string> = {};
  if (!amount.ok) fieldErrors.amount = amount.mensaje;
  if (tasa && !tasa.ok) fieldErrors.fx_rate = tasa.mensaje;
  return {
    amount: amount.ok ? amount.valor : NaN,
    fx_rate: tasa?.ok ? tasa.valor : undefined,
    fieldErrors,
  };
}
