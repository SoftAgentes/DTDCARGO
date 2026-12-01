/**
 * Montos de facturas en su moneda (SDD-0687 §20, decisión de Sam del
 * 2026-12-01: «no puede ir con signo de dólar, tiene que ir en bolívares»).
 *
 * Una factura guarda sus cifras en la moneda en que se emitió (`currency`).
 * Por eso:
 *
 * - Una cifra se muestra con la marca de SU moneda: `$1.234,50` si es USD y el
 *   código delante en las demás (`VES 5.220,00`, `CNY 300,00`), igual que el
 *   Portal y el estado de cuenta del cliente. Nunca `$` para una factura VES.
 * - Los totales no mezclan monedas: lo que va en dólares suma solo facturas
 *   USD, y cada otra moneda se suma aparte en la suya. Aquí no se convierte
 *   nada: este módulo no conoce tasas. Las pantallas que ya normalizan a USD
 *   con la tasa de la factura (Dirección, Reportes) siguen con su conversor.
 *
 * Solo presentación: lo que se guarda sigue siendo número de máquina.
 */
import { fmtMonto, type OpcionesFormato } from "@/lib/money";
import type { InvoiceCurrency } from "./invoice-types";

/** Orden fijo en que se listan las otras monedas. */
const ORDEN_MONEDAS: readonly InvoiceCurrency[] = ["USD", "VES", "USDT", "CNY"];

/** Suma por moneda. Una moneda ausente vale 0. */
export type MontosPorMoneda = Partial<Record<InvoiceCurrency, number>>;

/** Lo que va delante de la cifra: `$` para USD; el código y un espacio para el resto. */
export function simboloDeMoneda(currency: string | null | undefined): string {
  const c = currency || "USD";
  return c === "USD" ? "$" : `${c} `;
}

/** Una cifra en su moneda: `$1.234,50` · `VES 5.220,00` · `-VES 80,00`. */
export function fmtMontoEnMoneda(
  n: number | string | null | undefined,
  currency: string | null | undefined,
  opciones: OpcionesFormato = {},
): string {
  return fmtMonto(n, { ...opciones, simbolo: simboloDeMoneda(currency) });
}

/** La moneda de una fila; vacía o desconocida, USD (el default de la columna). */
export function monedaDe(currency: unknown): InvoiceCurrency {
  return ORDEN_MONEDAS.includes(currency as InvoiceCurrency)
    ? (currency as InvoiceCurrency)
    : "USD";
}

/** Suma `monto` a la moneda `currency` (muta y devuelve `montos`). */
export function sumarEnMoneda(
  montos: MontosPorMoneda,
  currency: unknown,
  monto: number,
): MontosPorMoneda {
  const c = monedaDe(currency);
  montos[c] = (montos[c] ?? 0) + monto;
  return montos;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Redondea cada moneda a centavos y quita las que quedan en 0. */
export function redondearMontos(montos: MontosPorMoneda): MontosPorMoneda {
  const out: MontosPorMoneda = {};
  for (const c of ORDEN_MONEDAS) {
    const v = round2(montos[c] ?? 0);
    if (v !== 0) out[c] = v;
  }
  return out;
}

/** Las monedas distintas de USD con monto, en orden fijo. */
export function otrasMonedas(
  montos: MontosPorMoneda,
): { currency: InvoiceCurrency; monto: number }[] {
  return ORDEN_MONEDAS.filter((c) => c !== "USD" && round2(montos[c] ?? 0) !== 0).map(
    (c) => ({ currency: c, monto: round2(montos[c] ?? 0) }),
  );
}

/**
 * Las otras monedas en una línea, para el sub-texto de un KPI en dólares:
 * `VES 5.220 · CNY 300`. `null` si todo es USD.
 */
export function fmtOtrasMonedas(
  montos: MontosPorMoneda,
  opciones: OpcionesFormato = {},
): string | null {
  const otras = otrasMonedas(montos);
  if (otras.length === 0) return null;
  return otras.map((o) => fmtMontoEnMoneda(o.monto, o.currency, opciones)).join(" · ");
}

/**
 * El sub-texto de un KPI en dólares cuando hay facturas en otras monedas:
 * `Aparte: VES 5.220`. `null` si todo es USD.
 */
export function textoOtrasMonedas(
  montos: MontosPorMoneda,
  opciones: OpcionesFormato = {},
): string | null {
  const otras = fmtOtrasMonedas(montos, opciones);
  return otras ? `Aparte: ${otras}` : null;
}
