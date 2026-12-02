/**
 * SDD-0687 §25 · «Se cobra en dólares» (Sam, 2026-12-01, opción A, sin migración).
 *
 * En una factura emitida en VES (o CNY), el formulario de cobro pide el monto en
 * USD. El servidor lo pasa a la moneda de la factura con la tasa guardada en ESA
 * factura (`fx_rate`, nunca la del día) y llama a las RPC de cobro existentes
 * con ese monto. Como `round2(round2(u·tasa)/tasa) = u` para tasa ≥ 1, el
 * asiento contable (que la RPC convierte a USD con la misma tasa) queda
 * exactamente en los USD escritos.
 *
 * Regla del saldo exacto:
 *  - si el USD escrito es igual al saldo en USD redondeado, se manda el saldo
 *    exacto en la moneda de la factura (liquida, sin centavos huérfanos);
 *  - si es menor, se convierte con la tasa de la factura;
 *  - si es mayor, se rechaza.
 * USD y USDT pasan 1:1. Una factura VES/CNY sin tasa no convierte: el formulario
 * queda en la moneda de la factura con el aviso `AVISO_COBRO_SIN_TASA`.
 *
 * Toda la aritmética sale de `./fx` (decimal exacto, mitad lejos de cero). Puro,
 * sin React: lo usan el Studio y el Portal.
 */
import { deUsdAMoneda, normalizarMoneda, tasaValida, toUsd, usdOrNull } from "./fx";

/** Texto aprobado por Sam para una factura sin tasa. */
export const AVISO_COBRO_SIN_TASA = "Esta factura no tiene tasa: el cobro se registra en bolívares";

export type CobroEnDolaresInput = {
  /** Lo que escribió el usuario, en USD. Positivo y con 2 decimales como máximo. */
  usd: number | string | null | undefined;
  /** Moneda de la factura. */
  currency: string | null | undefined;
  /** Tasa guardada en la factura (unidades de su moneda por 1 USD). */
  fxRate: number | string | null | undefined;
  /** Total de la factura, en su moneda. */
  total: number | string | null | undefined;
  /** Lo ya cobrado, en su moneda. */
  paid: number | string | null | undefined;
};

export type CobroEnDolares =
  | {
      ok: true;
      /** El monto que se manda a la RPC, en la moneda de la factura. */
      montoFactura: number;
      /** true si el cobro deja la factura en saldo 0. */
      liquida: boolean;
      /** El saldo de la factura en USD, con su tasa. */
      usdSaldo: number;
    }
  | { ok: false; motivo: "sin-tasa" }
  | { ok: false; motivo: "excede"; usdSaldo: number }
  | { ok: false; motivo: "monto-invalido" | "moneda-desconocida" | "no-exacto" };

/** Centavos exactos de un monto que ya trae 2 decimales como máximo; null si no. */
function centavosExactos(valor: number | string | null | undefined): number | null {
  if (valor == null || valor === "") return null;
  const r = toUsd(valor, "USD"); // USD 1:1: solo valida y redondea a 2 decimales.
  if (!r.ok || r.usd !== Number(valor)) return null;
  return Math.round(r.usd * 100);
}

/**
 * El monto que se cobra en la moneda de la factura a partir de los USD escritos,
 * o por qué no se puede.
 */
export function montoDeFacturaDesdeUsd(input: CobroEnDolaresInput): CobroEnDolares {
  const moneda = normalizarMoneda(input.currency);
  if (moneda === null) return { ok: false, motivo: "moneda-desconocida" };

  const usdCent = centavosExactos(input.usd);
  const totalCent = centavosExactos(input.total);
  const paidCent = centavosExactos(input.paid ?? 0);
  if (usdCent === null || usdCent <= 0 || totalCent === null || paidCent === null) {
    return { ok: false, motivo: "monto-invalido" };
  }
  const saldoCent = totalCent - paidCent;
  const saldo = saldoCent / 100;

  if (moneda === "USD" || moneda === "USDT") {
    if (usdCent > saldoCent) return { ok: false, motivo: "excede", usdSaldo: saldo };
    return { ok: true, montoFactura: usdCent / 100, liquida: usdCent === saldoCent, usdSaldo: saldo };
  }

  const tasa = tasaValida(input.fxRate);
  if (tasa === null) return { ok: false, motivo: "sin-tasa" };
  const usdSaldo = usdOrNull(saldo, moneda, input.fxRate);
  if (usdSaldo === null) return { ok: false, motivo: "sin-tasa" };
  const usdSaldoCent = Math.round(usdSaldo * 100);

  if (usdCent > usdSaldoCent) return { ok: false, motivo: "excede", usdSaldo };
  if (usdCent === usdSaldoCent) {
    return { ok: true, montoFactura: saldo, liquida: true, usdSaldo };
  }

  const montoFactura = deUsdAMoneda(usdCent / 100, input.fxRate);
  if (montoFactura === null) return { ok: false, motivo: "monto-invalido" };
  // Falla cerrado si la ida y vuelta no da los USD escritos (tasa < 1) o si el
  // monto convertido no deja saldo: el asiento tiene que ser exactamente `usd`.
  const vuelta = usdOrNull(montoFactura, moneda, input.fxRate);
  if (vuelta === null || Math.round(vuelta * 100) !== usdCent || Math.round(montoFactura * 100) >= saldoCent) {
    return { ok: false, motivo: "no-exacto" };
  }
  return { ok: true, montoFactura, liquida: false, usdSaldo };
}
