import { fmtAmount, fmtUsdPantalla } from "../money";

export const IMPORTE_NO_DISPONIBLE = "— · Importe no disponible";

/** Frontera de presentación, no parser humano ni coerción de negocio. */
export function leerImportePantalla(valor: unknown): number | null {
  if (typeof valor !== "number" && typeof valor !== "string") return null;
  if (typeof valor === "string" && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(valor.trim())) return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

/** Enteros solo para conservar la abreviación preexistente de KPI válidos. */
export function formatoImportePantalla(valor: unknown, moneda = "USD", entero = false, mostrarCodigo = true): string {
  const numero = leerImportePantalla(valor);
  if (numero === null) return IMPORTE_NO_DISPONIBLE;
  if (entero && numero !== 0) return `$${numero.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  return moneda === "USD" ? fmtUsdPantalla(numero) : mostrarCodigo ? `${fmtAmount(numero)} ${moneda}` : fmtAmount(numero);
}

/** Valor y aclaración visible para las tarjetas monetarias de este corte. */
export function presentacionKpiPantalla(valor: unknown, valido: boolean | undefined, sub: string, conservarSub = false) {
  const disponible = valido !== false && leerImportePantalla(valor) !== null;
  return {
    value: disponible ? formatoImportePantalla(valor, "USD", true) : "—",
    sub: disponible ? sub : conservarSub ? `${sub} · Importe no disponible` : "Importe no disponible",
  };
}

export type ValidezImportesPantalla = { total: boolean; pagado: boolean; base?: boolean; iva?: boolean };

export function validezImportesPantalla(factura: { total_amount?: unknown; paid_amount?: unknown; base_amount?: unknown; iva_amount?: unknown }): ValidezImportesPantalla {
  return { base: leerImportePantalla(factura.base_amount) !== null, iva: leerImportePantalla(factura.iva_amount) !== null, total: leerImportePantalla(factura.total_amount) !== null, pagado: leerImportePantalla(factura.paid_amount) !== null };
}

/** Se evalúa ANTES de restar: null y vacío no pueden convertirse en cero. */
export function saldoDisponiblePantalla(factura: { total_amount?: unknown; paid_amount?: unknown; validezImportesPantalla?: ValidezImportesPantalla }): boolean {
  const actual = validezImportesPantalla(factura);
  const origen = factura.validezImportesPantalla;
  return actual.total && actual.pagado && origen?.total !== false && origen?.pagado !== false;
}
