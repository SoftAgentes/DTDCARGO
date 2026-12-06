/**
 * SDD-0687 §25 · «Se cobra en dólares» (Sam, 2026-12-01, opción A, sin migración).
 *
 * En una factura emitida en VES (o CNY), el formulario de cobro pide el monto en
 * USD. El servidor lo pasa a la moneda de la factura con la tasa guardada en ESA
 * factura (`fx_rate`, nunca la del día) y llama a las RPC de cobro existentes
 * con ese monto. Se envía el saldo exacto para liquidar o un abono que
 * conserva los USD escritos en el asiento y deja un saldo cobrable en USD.
 * USD y USDT pasan 1:1. Un saldo positivo sin tasa, o que redondea a cero
 * en USD, se cobra en la moneda de la factura.
 *
 * Toda la aritmética sale de `./fx` (decimal exacto, mitad lejos de cero). Puro,
 * sin React: lo usan el Studio y el Portal.
 */
import { deUsdAMoneda, normalizarMoneda, toUsd, usdOrNull, type MonedaConvertible } from "./fx";

/** Texto aprobado por Sam para una factura en VES sin tasa. */
export const AVISO_COBRO_SIN_TASA = "Esta factura no tiene tasa: el cobro se registra en bolívares";

type FacturaParaCobro = {
  /** Moneda de la factura. */
  currency: string | null | undefined;
  /** Tasa guardada en la factura (unidades de su moneda por 1 USD). */
  fxRate: number | string | null | undefined;
  /** Total de la factura, en su moneda. */
  total: number | string | null | undefined;
  /** Lo ya cobrado, en su moneda. Cero si falta. */
  paid: number | string | null | undefined;
};

export type CobroEnDolaresInput = FacturaParaCobro & {
  /** Lo que escribió el usuario, en USD. Positivo y con 2 decimales como máximo. */
  usd: number | string | null | undefined;
};

type SaldoNoDisponibleEnUsd =
  | {
      ok: false;
      motivo: "sin-tasa" | "saldo-redondea-a-cero";
      moneda: "VES" | "CNY";
      saldoFactura: number;
      mensaje: string;
    }
  | { ok: false; motivo: "monto-invalido" | "moneda-desconocida" | "sin-saldo" };

type SaldoParaCobroEnDolares =
  | {
      ok: true;
      saldoFactura: number;
      /** Único saldo en USD que muestran los formularios de cobro. */
      usdSaldo: number;
    }
  | SaldoNoDisponibleEnUsd;

export type CobroEnDolares =
  | {
      ok: true;
      /** El monto que se manda a la RPC, en la moneda de la factura. */
      montoFactura: number;
      /** true si el cobro deja la factura en saldo 0. */
      liquida: boolean;
      /** El mismo saldo que devuelve `saldoParaCobroEnDolares`. */
      usdSaldo: number;
    }
  | SaldoNoDisponibleEnUsd
  | { ok: false; motivo: "excede"; usdSaldo: number }
  | { ok: false; motivo: "abono-deja-saldo-redondeado-a-cero"; usdSaldo: number; mensaje: string }
  | { ok: false; motivo: "no-exacto" };

/** Centavos exactos de un monto que ya trae 2 decimales como máximo; null si no. */
function centavosExactos(valor: number | string | null | undefined): number | null {
  if (valor == null || valor === "") return null;
  const r = toUsd(valor, "USD"); // USD 1:1: solo valida y redondea a 2 decimales.
  if (!r.ok || r.usd !== Number(valor)) return null;
  return Math.round(r.usd * 100);
}

function calcularSaldo(input: FacturaParaCobro, moneda: MonedaConvertible): SaldoParaCobroEnDolares {
  const totalCent = centavosExactos(input.total);
  const paidCent = centavosExactos(input.paid ?? 0);
  if (totalCent === null || paidCent === null || paidCent < 0) {
    return { ok: false, motivo: "monto-invalido" };
  }
  const saldoFactura = (totalCent - paidCent) / 100;
  if (moneda === "USD" || moneda === "USDT") {
    return { ok: true, saldoFactura, usdSaldo: saldoFactura };
  }

  const saldoConvertido = toUsd(saldoFactura, moneda, input.fxRate);
  if (!saldoConvertido.ok) {
    if (saldoConvertido.reason !== "missing-fx-rate") return { ok: false, motivo: "monto-invalido" };
    if (saldoFactura <= 0) return { ok: false, motivo: "sin-saldo" };
    const mensaje = moneda === "CNY"
      ? "Esta factura no tiene tasa: el cobro se registra en yuanes"
      : AVISO_COBRO_SIN_TASA;
    return { ok: false, motivo: "sin-tasa", moneda, saldoFactura, mensaje };
  }
  if (saldoFactura > 0 && saldoConvertido.usd === 0) {
    const monedaTexto = moneda === "CNY" ? "yuanes" : "bolívares";
    return {
      ok: false,
      motivo: "saldo-redondea-a-cero",
      moneda,
      saldoFactura,
      mensaje: `El saldo se redondea a USD 0,00. Registra el cobro en ${monedaTexto}.`,
    };
  }
  return { ok: true, saldoFactura, usdSaldo: saldoConvertido.usd };
}

/** Saldo para mostrar antes de que la persona escriba un monto de cobro. */
export function saldoParaCobroEnDolares(input: FacturaParaCobro): SaldoParaCobroEnDolares {
  const moneda = normalizarMoneda(input.currency);
  if (moneda === null) return { ok: false, motivo: "moneda-desconocida" };
  return calcularSaldo(input, moneda);
}

/**
 * El monto que se cobra en la moneda de la factura a partir de los USD escritos,
 * o por qué no se puede.
 */
export function montoDeFacturaDesdeUsd(input: CobroEnDolaresInput): CobroEnDolares {
  const moneda = normalizarMoneda(input.currency);
  if (moneda === null) return { ok: false, motivo: "moneda-desconocida" };

  const usdCent = centavosExactos(input.usd);
  if (usdCent === null || usdCent <= 0) return { ok: false, motivo: "monto-invalido" };

  const resultadoSaldo = calcularSaldo(input, moneda);
  if (!resultadoSaldo.ok) return resultadoSaldo;
  const { saldoFactura, usdSaldo } = resultadoSaldo;
  const usdSaldoCent = Math.round(usdSaldo * 100);

  if (usdCent > usdSaldoCent) return { ok: false, motivo: "excede", usdSaldo };
  if (usdCent === usdSaldoCent) {
    return { ok: true, montoFactura: saldoFactura, liquida: true, usdSaldo };
  }
  if (moneda === "USD" || moneda === "USDT") {
    return { ok: true, montoFactura: usdCent / 100, liquida: false, usdSaldo };
  }

  const montoFactura = deUsdAMoneda(usdCent / 100, input.fxRate);
  if (montoFactura === null) return { ok: false, motivo: "no-exacto" };
  const restanteCent = Math.round(saldoFactura * 100) - Math.round(montoFactura * 100);
  const vuelta = usdOrNull(montoFactura, moneda, input.fxRate);
  if (vuelta !== usdCent / 100 || restanteCent <= 0) {
    return { ok: false, motivo: "no-exacto" };
  }
  if (usdOrNull(restanteCent / 100, moneda, input.fxRate) === 0) {
    return {
      ok: false,
      motivo: "abono-deja-saldo-redondeado-a-cero",
      usdSaldo,
      mensaje: "El abono dejaría un saldo que se redondea a USD 0,00. Ingresa el saldo completo para liquidar la factura.",
    };
  }
  return { ok: true, montoFactura, liquida: false, usdSaldo };
}
