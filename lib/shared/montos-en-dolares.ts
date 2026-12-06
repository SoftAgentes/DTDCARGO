/**
 * Montos de documentos en dólares, con la tasa guardada en cada documento
 * (SDD-0687 §23).
 *
 * Decisión de Sam (2026-12-01, noche): «Todo el sistema tiene que ser en
 * dólares. [...] Mientras tanto, todo el sistema de visualización va a ser en
 * dólares y los reportes en dólares.» Una factura en bolívares se ve en su
 * equivalente en USD, convertido con SU `fx_rate` (la que quedó guardada al
 * emitirla), nunca con la tasa del día.
 *
 * Reglas:
 * - USD y USDT valen 1:1; VES y CNY se dividen por la tasa del documento. El
 *   cálculo es el del conversor canónico (`usdOrNull`/`sumarEnUsd` de
 *   `./fx`): aquí no se repite la aritmética.
 * - Sin tasa válida no hay equivalente: el monto se muestra en su moneda
 *   original con su símbolo (`Bs. 5.220,00`, `¥300,00`), con la etiqueta «Sin
 *   tasa», nunca con `$`. Ese monto NO entra en los totales en dólares; se
 *   cuenta aparte para avisarlo. Mismo formato que Tesorería (PR #866): el
 *   símbolo sale de `formatCurrency` (`lib/i18n/format.ts`).
 *
 * Solo presentación: lo que se guarda no cambia.
 */
import { formatCurrency } from "@/lib/i18n/format";
import type { ExpenseCurrency } from "@/lib/i18n/region";
import { fmtTasa, fmtUsd } from "./cifras";
import { necesitaTasa, normalizarMoneda, sumarEnUsd, tasaValida, usdOrNull } from "./fx";

/** La etiqueta de un monto que no se puede pasar a dólares. */
export const ETIQUETA_SIN_TASA = "Sin tasa";

/** Un monto en su moneda, con la tasa del documento. */
export type MontoConTasa = {
  amount: number | string | null | undefined;
  currency: string | null | undefined;
  fxRate?: number | string | null;
};

/** El equivalente en USD (USD/USDT 1:1, VES/CNY con su tasa) o `null` sin tasa. */
export function enDolares(m: MontoConTasa): number | null {
  return usdOrNull(m.amount, m.currency || "USD", m.fxRate);
}

/** La moneda en mayúsculas para el rótulo de un monto sin tasa. */
function codigoDeMoneda(currency: string | null | undefined): string {
  return normalizarMoneda(currency) ?? ((currency ?? "").trim().toUpperCase() || "USD");
}

/**
 * `Bs. 5.220,00` · `¥300,00`: el monto en su moneda original con su símbolo,
 * nunca con `$` si no es USD (una moneda sin símbolo lleva su código).
 */
export function fmtEnMonedaOriginal(
  amount: number | string | null | undefined,
  currency: string | null | undefined,
): string {
  const n = amount == null || amount === "" ? Number.NaN : Number(amount);
  return formatCurrency(n, codigoDeMoneda(currency) as ExpenseCurrency, "es-VE");
}

export type OpcionesEnDolares = {
  /** Cómo se escribe el monto en USD. Por defecto `$1.234,50`. */
  formatoUsd?: (usd: number) => string;
};

/**
 * El monto para leer: `$142,93` (VES 5.217 a 36,50) o, sin tasa,
 * `VES 5.217,00 · Sin tasa`.
 */
export function fmtEnDolares(m: MontoConTasa, opciones: OpcionesEnDolares = {}): string {
  const usd = enDolares(m);
  if (usd !== null) return (opciones.formatoUsd ?? fmtUsd)(usd);
  return `${fmtEnMonedaOriginal(m.amount, m.currency)} · ${ETIQUETA_SIN_TASA}`;
}

/** Lo que hace falta de una fila de la base (factura, recibo, reporte de pago). */
export type DocumentoConTasa = {
  currency?: string | null;
  fx_rate?: number | string | null;
};

/**
 * Atajo para una cifra de un documento con las columnas de la base:
 * `fmtDocEnDolares(inv.total_amount, inv)` → `$142,93` o `VES 5.217,00 · Sin tasa`.
 */
export function fmtDocEnDolares(
  amount: number | string | null | undefined,
  doc: DocumentoConTasa,
  opciones: OpcionesEnDolares = {},
): string {
  return fmtEnDolares({ amount, currency: doc.currency, fxRate: doc.fx_rate }, opciones);
}

/** Montos sin tasa sumados en su moneda original, para el aviso. */
export type SinTasaPorMoneda = { currency: string; amount: number; documentos: number }[];

export type TotalEnDolares = {
  /** Suma exacta en USD de lo que tiene tasa (o no la necesita). */
  usd: number;
  /** Cuántos documentos quedaron fuera por no tener tasa. */
  sinTasa: number;
  /** Lo que quedó fuera, agrupado por moneda original, en el orden de aparición. */
  sinTasaPorMoneda: SinTasaPorMoneda;
};

/**
 * Suma en USD con la tasa de cada documento. Lo que no tiene tasa no suma:
 * va a `sinTasaPorMoneda`, en su moneda, para avisarlo al lado del total.
 */
export function sumarEnDolares(items: Iterable<MontoConTasa>): TotalEnDolares {
  const lista = [...items];
  const { usd, sinConvertir } = sumarEnUsd(
    lista.map((m) => ({ amount: m.amount, currency: m.currency || "USD", rate: m.fxRate })),
  );
  const porMoneda = new Map<string, { amount: number; documentos: number }>();
  if (sinConvertir > 0) {
    for (const m of lista) {
      if (enDolares(m) !== null) continue;
      const c = codigoDeMoneda(m.currency);
      const e = porMoneda.get(c) ?? { amount: 0, documentos: 0 };
      const n = Number(m.amount);
      e.amount = Math.round((e.amount + (Number.isFinite(n) ? n : 0)) * 100) / 100;
      e.documentos += 1;
      porMoneda.set(c, e);
    }
  }
  return {
    usd,
    sinTasa: sinConvertir,
    sinTasaPorMoneda: [...porMoneda.entries()].map(([currency, e]) => ({ currency, ...e })),
  };
}

/**
 * El aviso de lo que quedó fuera de un total en dólares:
 * `Sin tasa, fuera del total: VES 5.220,00 (1 factura)`. `null` si no hay.
 */
export function avisoSinTasa(
  sinTasa: SinTasaPorMoneda,
  documento: { singular: string; plural: string } = { singular: "factura", plural: "facturas" },
): string | null {
  if (sinTasa.length === 0) return null;
  const partes = sinTasa.map(
    (s) =>
      `${fmtEnMonedaOriginal(s.amount, s.currency)} (${s.documentos} ${
        s.documentos === 1 ? documento.singular : documento.plural
      })`,
  );
  return `${ETIQUETA_SIN_TASA}, fuera del total: ${partes.join(" · ")}`;
}

/** La fuente de la tasa, corta, para la línea de referencia. */
function fuenteCorta(fuente: string | null | undefined): string | null {
  switch (fuente) {
    case "bcv":
      return "BCV";
    case "manual":
      return "manual";
    case "operacion":
      return "de la operación";
    default:
      return null;
  }
}

/**
 * SDD-0687 §24 · La línea de referencia de un documento impreso (PDF de la
 * factura, comprobante) cuya moneda necesita tasa: el total en su moneda
 * original y la tasa con que se pasó a dólares.
 *
 * - Con tasa: `Referencia: total Bs. 5.220,00 a tasa 36,5000 Bs./USD (BCV, 01/08/2026)`
 *   (`¥/USD` en CNY). La fuente y la fecha van solo si se conocen; la fecha es
 *   la de la tasa (`invoices.fx_rate_valid_on`, 0495) y la pasa quien llama, ya
 *   formateada. Sin fecha guardada, se omite: no se sustituye por otra.
 * - Sin tasa: `Referencia: total Bs. 5.220,00 · Sin tasa`.
 * - USD y USDT no llevan línea: `null`.
 */
export function lineaReferenciaEnMonedaOriginal(doc: {
  total: number | string | null | undefined;
  currency: string | null | undefined;
  fxRate?: number | string | null;
  fuente?: string | null;
  fecha?: string | null;
}): string | null {
  if (!necesitaTasa(doc.currency)) return null;
  const total = fmtEnMonedaOriginal(doc.total, doc.currency);
  const convertible =
    tasaValida(doc.fxRate) !== null &&
    enDolares({ amount: doc.total, currency: doc.currency, fxRate: doc.fxRate }) !== null;
  if (!convertible) return `Referencia: total ${total} · ${ETIQUETA_SIN_TASA}`;
  const partes = [fuenteCorta(doc.fuente), doc.fecha?.trim() || null].filter(Boolean);
  const detalle = partes.length > 0 ? ` (${partes.join(", ")})` : "";
  return `Referencia: total ${total} a tasa ${fmtTasa(doc.fxRate)} ${unidadDeTasa(doc.currency)}${detalle}`;
}

/** La unidad de la tasa: `Bs./USD` en VES, `¥/USD` en CNY. */
export function unidadDeTasa(currency: string | null | undefined): string {
  const m = normalizarMoneda(currency);
  const simbolo = m === "VES" ? "Bs." : m === "CNY" ? "¥" : (m ?? String(currency ?? ""));
  return `${simbolo}/USD`;
}

/** La regla del redondeo de un impreso convertido (§24). */
export const NOTA_REDONDEO_POR_RENGLON =
  "Las cifras en USD se redondean por renglón; prevalece el total.";

/**
 * SDD-0687 §24 · En qué moneda van los montos de un impreso de la factura (pie
 * del PDF y del comprobante).
 *
 * - USD: «Los montos se expresan en USD.»
 * - USDT: «Los montos se expresan en USD (factura emitida en USDT, 1:1).»
 * - VES o CNY con tasa: «Los montos se expresan en USD, convertidos con la tasa
 *   de esta factura (emitida en VES). Las cifras en USD se redondean por
 *   renglón; prevalece el total.»
 * - Sin tasa: «Factura emitida en VES sin tasa de cambio registrada: los
 *   montos se expresan en VES.»
 */
export function pieDeMontosEnDolares(doc: {
  currency: string | null | undefined;
  fxRate?: number | string | null;
  total: number | string | null | undefined;
}): string {
  const currency = (doc.currency || "USD").trim().toUpperCase();
  if (currency === "USD") return "Los montos se expresan en USD.";
  if (!necesitaTasa(currency)) {
    return `Los montos se expresan en USD (factura emitida en ${currency}, 1:1).`;
  }
  const conTasa = enDolares({ amount: doc.total, currency, fxRate: doc.fxRate }) !== null;
  return conTasa
    ? `Los montos se expresan en USD, convertidos con la tasa de esta factura (emitida en ${currency}). ${NOTA_REDONDEO_POR_RENGLON}`
    : `Factura emitida en ${currency} sin tasa de cambio registrada: los montos se expresan en ${currency}.`;
}
