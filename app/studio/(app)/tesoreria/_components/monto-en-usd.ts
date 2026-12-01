/**
 * Decisión de Sam del 2026-12-01: Tesorería muestra SOLO dólares.
 *
 * Los montos en USD llegan ya calculados del servidor (`lib/studio/treasury/
 * bill-queries.ts`: conversor canónico `usdOrNull`/`sumarEnUsd` con la tasa
 * guardada en cada CxP u orden de pago, la misma con que se asentó en USD
 * funcional). Esta pantalla no convierte nada.
 *
 * `usd === null` es un documento en otra moneda SIN tasa guardada: no tiene
 * equivalente en USD. Ese caso queda pendiente de decisión de Sam (handoff
 * `solo-dolares-fidelizacion-ordenes-tesoreria`) y se muestra como antes.
 */
import { fmtUsd } from "@/lib/money";

export function montoEnUsd(usd: number | null, original: number): string {
  return fmtUsd(usd ?? original);
}

/** Aviso de los documentos que no entran al total en USD por no tener tasa. */
export function fueraPorSinTasa(n: number): string {
  return n > 0 ? ` · ${n} sin tasa, fuera del total` : "";
}
