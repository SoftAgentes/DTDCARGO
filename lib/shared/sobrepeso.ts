/**
 * Regla de sobrepeso configurable (SDD-0732, aprobada por Sam el 2026-12-21):
 * kg por CBM incluidos y precio por kilo extra. Los valores vienen de la
 * configuración del sistema (calculator_settings; defaults aprobados 1.000
 * kg/CBM y $2/kg). Este archivo no fija umbrales: solo aplica la regla que
 * recibe.
 *
 * El redondeo replica al de Postgres (round(numeric, 2), mitad hacia arriba)
 * con aritmética decimal escalada: cbm tiene 3 decimales, kg/precio 2 y el
 * peso incluido se usa como entero redondeado, igual que la RPC SQL. Así un
 * kg o CBM fraccionario no cambia el centavo entre TS y SQL.
 */
export type ReglaSobrepeso = {
  pesoIncluidoKg: number;
  recargoExcedenteKg: number;
};

/** Convierte un número positivo a entero escalado a `decimales`, redondeando como numeric. */
function aEscala(valor: number, decimales: number): bigint {
  if (!Number.isFinite(valor) || valor <= 0) return 0n;
  let texto = valor.toString();
  if (/e/i.test(texto)) texto = valor.toFixed(decimales);
  const [entera, fraccion = ""] = texto.split(".");
  if (fraccion.length <= decimales) {
    return BigInt(entera + fraccion.padEnd(decimales, "0"));
  }
  const conservado = BigInt(entera + fraccion.slice(0, decimales));
  const siguiente = fraccion.charCodeAt(decimales) - 48;
  return conservado + (siguiente >= 5 ? 1n : 0n);
}

/** División entera con redondeo mitad hacia arriba (solo no negativos). */
function dividirMitadArriba(numerador: bigint, denominador: bigint): bigint {
  if (numerador <= 0n) return 0n;
  return (numerador * 2n + denominador) / (denominador * 2n);
}

/**
 * round(a * b, 2) con a hasta 3 decimales (CBM) y b hasta 2 (tarifa USD),
 * igual que `pg_catalog.round(cbm * per_cbm, 2)`.
 */
export function productoRedondeado2(a: number, b: number): number {
  const a3 = aEscala(a, 3);
  const b2 = aEscala(b, 2);
  return Number(dividirMitadArriba(a3 * b2, 1000n)) / 100;
}

/** Kilos que exceden el peso incluido por CBM; 0 si no hay peso o no hay exceso. */
export function excesoPesoKg(
  cbm: number,
  weightKg: number | null | undefined,
  pesoIncluidoKg: number,
): number {
  if (!Number.isFinite(cbm) || cbm <= 0) return 0;
  if (!Number.isFinite(pesoIncluidoKg) || pesoIncluidoKg <= 0) return 0;
  if (weightKg == null || !Number.isFinite(weightKg)) return 0;
  // La RPC guarda y calcula con included_kg_per_cbm entero: greatest(1, round(kg)).
  const incluidoPorCbm = BigInt(Math.max(1, Math.round(pesoIncluidoKg)));
  const cbm3 = aEscala(cbm, 3);
  const incluidoCents = dividirMitadArriba(cbm3 * incluidoPorCbm, 10n);
  const pesoCents = aEscala(weightKg, 2);
  const excesoCents = pesoCents > incluidoCents ? pesoCents - incluidoCents : 0n;
  return Number(excesoCents) / 100;
}

/** Recargo en USD por el exceso de peso, redondeado a centavos. */
export function recargoExcesoUsd(
  cbm: number,
  weightKg: number | null | undefined,
  regla: ReglaSobrepeso,
): number {
  const precio = Number(regla.recargoExcedenteKg);
  if (!Number.isFinite(precio) || precio < 0) return 0;
  const exceso = excesoPesoKg(cbm, weightKg, Number(regla.pesoIncluidoKg));
  const excesoCents = aEscala(exceso, 2);
  const precioCents = aEscala(precio, 2);
  return Number(dividirMitadArriba(excesoCents * precioCents, 100n)) / 100;
}
