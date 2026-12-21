/**
 * Regla única de sobrepeso (SDD-0732, aprobada por Sam el 2026-12-21):
 * 1.000 kg por CBM incluidos y $2 por cada kilo que exceda ese peso.
 *
 * La calculadora pública y los estimados del importador ya usan estos mismos
 * valores (espejados en `lib/calculadora.ts` y `calculator_settings`). Acá vive
 * la regla pura que comparten los helpers de estimados del Studio.
 */
export const PESO_INCLUIDO_KG_POR_CBM = 1000;
export const EXCESO_USD_POR_KG = 2;

/** Kilos que exceden los 1.000 kg/CBM incluidos; 0 si no hay peso o no hay exceso. */
export function excesoPesoKg(cbm: number, weightKg: number | null | undefined): number {
  if (!Number.isFinite(cbm) || cbm <= 0) return 0;
  if (weightKg == null || !Number.isFinite(weightKg)) return 0;
  const incluido = Math.round(cbm * PESO_INCLUIDO_KG_POR_CBM * 100) / 100;
  return Math.max(0, weightKg - incluido);
}

/** Recargo en USD por el exceso de peso, redondeado a centavos. */
export function recargoExcesoUsd(cbm: number, weightKg: number | null | undefined): number {
  const exceso = excesoPesoKg(cbm, weightKg);
  return Math.round(exceso * EXCESO_USD_POR_KG * 100) / 100;
}
