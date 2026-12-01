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
import { fmtTasa, fmtUsd } from "@/lib/money";
import type { FuenteTasa } from "@/lib/studio/fx-rates";
import { formatCurrency } from "@/lib/i18n/format";
import type { ExpenseCurrency } from "@/lib/i18n/region";
import { necesitaTasa, tasaPersistible, usdOrNull } from "@/lib/shared/fx";
import type { NumericCurrency } from "@/app/studio/_components/ui/NumericInput";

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

// ── Formularios (decisión de Sam del 2026-12-01: «Solo dólares», modelo QuickBooks) ──
//
// El documento se registra en su moneda (USD, VES, CNY o USDT); fuera de USD y
// USDT lleva tasa obligatoria (Bs. o ¥ por USD): la escrita o, si se deja vacía,
// la vigente del catálogo (`fx_rates`, regla de la SDD-0569, que la congela con
// su fuente y fecha). El campo de monto lleva el símbolo real de la moneda y al
// lado se ve, en vivo, el equivalente en USD con el conversor canónico
// (`usdOrNull`). Lo que se guarda no cambia.

/** Una fila de `fx_rates` tal como la lee el servidor (`tasasRecientes`). */
export type TasaDelCatalogo = { rate: number | string; validOn: string; source: FuenteTasa };
/** Las filas recientes del catálogo por moneda, para elegir según la fecha de emisión. */
export type TasasRecientes = Partial<Record<"VES" | "CNY", TasaDelCatalogo[]>>;

/** Precedencia de un mismo día, copiada de `fx_rate_on` (0495): bcv 0, manual 1, el resto 2. */
function rangoDeFuente(source: string): number {
  return source === "bcv" ? 0 : source === "manual" ? 1 : 2;
}

/**
 * La tasa que congelará el servidor para una CxP emitida el `emision`
 * (AAAA-MM-DD), con la regla exacta de `fx_rate_on` (0495): la fila con la
 * fecha más reciente <= emisión y, ese día, bcv > manual > operacion. null si
 * no hay ninguna <= emisión entre las filas recibidas. PURA.
 */
export function tasaVigenteEn(
  filas: readonly TasaDelCatalogo[] | undefined,
  emision: string,
): TasaDelCatalogo | null {
  const dia = emision.slice(0, 10);
  let elegida: TasaDelCatalogo | null = null;
  for (const f of filas ?? []) {
    if (f.validOn > dia) continue;
    if (
      !elegida ||
      f.validOn > elegida.validOn ||
      (f.validOn === elegida.validOn && rangoDeFuente(f.source) < rangoDeFuente(elegida.source))
    ) {
      elegida = f;
    }
  }
  return elegida;
}

/** Sin una tasa vigente que mostrar: el servidor la resuelve (o la rechaza) al guardar. */
export const TASA_LA_FIJA_EL_SERVIDOR = "La tasa la fija el servidor al guardar.";

const FUENTE: Record<FuenteTasa, string> = { bcv: "BCV", manual: "manual", operacion: "de operación" };

/** `2026-12-01` → `01/12/2026`, sin pasar por `Date` (que corre el día por la zona). */
function fechaVe(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

/** «Se usará la tasa vigente: 36,5000 (BCV, 01/12/2026)». */
export function textoTasaVigente(t: TasaDelCatalogo): string {
  return `Se usará la tasa vigente: ${fmtTasa(t.rate)} (${FUENTE[t.source] ?? t.source}, ${fechaVe(t.validOn)})`;
}

/** El símbolo del campo de monto para la moneda del documento. */
export function monedaDelCampo(currency: string): NumericCurrency {
  return currency === "VES" || currency === "CNY" || currency === "USDT" ? currency : "USD";
}

/** «Bs. por USD» · «¥ por USD»: lo que se escribe en el campo de tasa. */
export function unidadDeTasa(currency: string): string {
  return currency === "VES" ? "Bs. por USD" : currency === "CNY" ? "¥ por USD" : `${currency} por USD`;
}

/** El error del campo de tasa cuando falta o no sirve. null si la tasa sirve o no hace falta. */
export function errorDeTasa(currency: string, rate: number | string | null | undefined): string | null {
  if (!necesitaTasa(currency)) return null;
  if (tasaPersistible(rate) !== null) return null;
  const nombre = currency === "VES" ? "bolívares" : "yuanes";
  return `Sin tasa no se guarda: no hay tasa vigente de ${nombre} en el catálogo. Escribe la tasa (${unidadDeTasa(currency)}) o cárgala en Admin › Tasas.`;
}

/**
 * El equivalente en USD de un monto en otra moneda, para ver al lado del campo:
 * `≈ $1.000,00`. null en USD (no hace falta) o si todavía no hay monto o tasa.
 */
export function equivalenteUsd(
  amount: number | null | undefined,
  currency: string,
  rate: number | string | null | undefined,
): string | null {
  if (currency === "USD" || amount == null || !(amount > 0)) return null;
  const usd = usdOrNull(amount, currency, rate);
  return usd === null ? null : `≈ ${fmtUsd(usd)}`;
}

/**
 * Lo que queda por pagar tras un abono, en USD y, si la CxP es de otra moneda,
 * con el monto original como referencia: `$100,00 (Bs. 3.650,00)`.
 */
export function quedanTexto(
  resto: number,
  currency: string,
  rate: number | string | null | undefined,
): string {
  if (currency === "USD") return fmtUsd(resto);
  const usd = usdOrNull(resto, currency, rate);
  const original = montoOriginal(resto, currency);
  return usd === null ? `${original} · ${ETIQUETA_SIN_TASA}` : `${fmtUsd(usd)} (${original})`;
}
