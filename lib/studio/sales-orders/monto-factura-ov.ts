/**
 * SDD-0687 (addendum OV, migración 0575) · Cómo se ve el monto de una factura
 * en el drawer de Órdenes de venta.
 *
 * Decisión de Sam (2026-12-01): mostrarla en dólares con la tasa de la factura.
 * - USD: `$1.234,50`.
 * - Otra moneda con conversión: el monto en USD con el conversor canónico
 *   (`usdOrNull`, SDD-0572) y debajo el original con su tasa
 *   (`VES 3.650,00 · tasa 36,5000`). USDT va 1:1 y no lleva tasa.
 * - Sin tasa: el monto en SU moneda (`VES 5.220,00`) y la etiqueta «Sin tasa».
 *   Nunca `$` para una factura que no es USD (regla de la §20 de la 0687).
 *
 * La 0575 está aplicada (2026-12-02) y la RPC trae `currency`. Si una fila
 * llegara sin moneda, se trata como USD, el default de la columna.
 *
 * Solo presentación: no se guarda ni se suma nada.
 */
import { fmtTasa, fmtUsd } from "@/lib/shared/cifras";
import { usdOrNull } from "@/lib/shared/fx";
import { fmtMontoEnMoneda, monedaDe } from "@/lib/studio/montos-por-moneda";

export type MontoFacturaOv = {
  /** La cifra grande de la fila. */
  principal: string;
  /** La línea chica de abajo: original y tasa, o «Sin tasa». null en USD. */
  detalle: string | null;
  /** true si no se pudo pasar a USD por falta de tasa. */
  sinTasa: boolean;
};

export function montoFacturaOv(inv: {
  total_amount: number;
  currency?: string | null;
  fx_rate?: number | null;
}): MontoFacturaOv {
  const moneda = monedaDe(inv.currency);
  if (moneda === "USD") {
    return { principal: fmtUsd(inv.total_amount), detalle: null, sinTasa: false };
  }
  const usd = usdOrNull(inv.total_amount, moneda, inv.fx_rate);
  const original = fmtMontoEnMoneda(inv.total_amount, moneda);
  if (usd === null) {
    return { principal: original, detalle: "Sin tasa", sinTasa: true };
  }
  const conTasa = moneda !== "USDT" && inv.fx_rate != null;
  return {
    principal: fmtUsd(usd),
    detalle: conTasa ? `${original} · tasa ${fmtTasa(inv.fx_rate)}` : original,
    sinTasa: false,
  };
}
