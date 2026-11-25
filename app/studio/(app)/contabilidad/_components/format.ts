/** Formateadores compartidos del módulo Contabilidad (SDD-0040). */

import { fmtNumeroPantalla } from "@/lib/shared/cifras";

/** Lectura humana con 2 decimales; la moneda y las guardas son del caller.
 * Conserva Number(n) || 0, incluso infinito y normalización de -0 (SDD-0687).
 * No usar para entrada, DTO ni archivos contables exportados.
 */
export function fmtAmount(n: number): string {
  return fmtNumeroPantalla(Number(n) || 0, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Monto firmado: negativos entre paréntesis (convención contable). */
export function fmtSigned(n: number): string {
  const v = Number(n) || 0;
  if (v < 0) return `(${fmtAmount(Math.abs(v))})`;
  return fmtAmount(v);
}

/** Histórico sin consumidores confirmados en el módulo; no es el default humano. */
export function fmtMoney(n: number): string {
  return (Number(n) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}
