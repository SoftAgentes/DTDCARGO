/**
 * Regla de sobrepeso configurable (SDD-0732, aprobada por Sam el 2026-12-21):
 * kg por CBM incluidos y precio por kilo extra. Los valores vienen de la
 * configuración del sistema (calculator_settings; defaults aprobados 1.000
 * kg/CBM y $2/kg). Este archivo no fija umbrales: solo aplica la regla que
 * recibe.
 */
export type ReglaSobrepeso = {
  pesoIncluidoKg: number;
  recargoExcedenteKg: number;
};

/** Kilos que exceden el peso incluido por CBM; 0 si no hay peso o no hay exceso. */
export function excesoPesoKg(
  cbm: number,
  weightKg: number | null | undefined,
  pesoIncluidoKg: number,
): number {
  if (!Number.isFinite(cbm) || cbm <= 0) return 0;
  if (!Number.isFinite(pesoIncluidoKg) || pesoIncluidoKg <= 0) return 0;
  if (weightKg == null || !Number.isFinite(weightKg)) return 0;
  const incluido = Math.round(cbm * pesoIncluidoKg * 100) / 100;
  return Math.max(0, weightKg - incluido);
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
  return Math.round(exceso * precio * 100) / 100;
}
