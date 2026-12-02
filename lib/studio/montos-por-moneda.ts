/**
 * Un monto en la moneda del documento, para los FORMULARIOS que escriben en
 * esa moneda (SDD-0687 §20 y §23).
 *
 * Desde la decisión de Sam del 2026-12-01 (noche), lo que se MUESTRA va en
 * dólares con la tasa de cada documento: `fmtDocEnDolares` de
 * `@/lib/shared/montos-en-dolares`. Este formateador queda solo para los
 * sitios donde la persona teclea o confirma un monto que se guarda en la
 * moneda de la factura (registrar un cobro, un abono, identificar un pago,
 * crear la factura, revisar un pago reportado): ahí el monto de referencia
 * tiene que estar en la misma moneda que el campo. Nunca `$` para una cifra
 * en VES: `VES 5.220,00`.
 *
 * Solo presentación: lo que se guarda sigue siendo número de máquina.
 */
import { fmtMonto, type OpcionesFormato } from "@/lib/money";
import type { InvoiceCurrency } from "./invoice-types";

/** Las monedas de factura que se reconocen. */
const MONEDAS: readonly InvoiceCurrency[] = ["USD", "VES", "USDT", "CNY"];

/**
 * La moneda de una fila; vacía o desconocida, USD (el default de la columna).
 * La usa Órdenes de venta (`lib/studio/sales-orders/monto-factura-ov.ts`).
 */
export function monedaDe(currency: unknown): InvoiceCurrency {
  return MONEDAS.includes(currency as InvoiceCurrency)
    ? (currency as InvoiceCurrency)
    : "USD";
}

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
