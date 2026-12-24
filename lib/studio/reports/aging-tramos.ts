/**
 * SDD-0757 · Tramos de antigüedad compartidos.
 *
 * Una sola definición para el Aging de la Fase 1 (`contables/types.ts`), los
 * reportes de la central y la ficha del cliente: cinco tramos con los bordes
 * 0, 1-30, 31-60, 61-90 y 91+. No cambia las reglas de cálculo del Aging.
 *
 * Sin Supabase, sin React y sin `"use client"`.
 */

export type TramoAging = "al_dia" | "1_30" | "31_60" | "61_90" | "90_plus";

export const TRAMOS_AGING: { id: TramoAging; label: string }[] = [
  { id: "al_dia", label: "Al día" },
  { id: "1_30", label: "1-30" },
  { id: "31_60", label: "31-60" },
  { id: "61_90", label: "61-90" },
  { id: "90_plus", label: "90+" },
];

export function clasificarTramo(daysOverdue: number | null | undefined): TramoAging {
  if (daysOverdue == null || !Number.isFinite(Number(daysOverdue)) || Number(daysOverdue) <= 0) {
    return "al_dia";
  }
  const d = Number(daysOverdue);
  if (d <= 30) return "1_30";
  if (d <= 60) return "31_60";
  if (d <= 90) return "61_90";
  return "90_plus";
}
