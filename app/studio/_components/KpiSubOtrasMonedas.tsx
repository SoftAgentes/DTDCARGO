/**
 * Sub-texto de un KPI en dólares con las otras monedas aparte (SDD-0687 §20):
 * primero «Aparte: VES 5.220» y debajo el sub-texto de siempre. Sin otras
 * monedas devuelve el sub-texto tal cual. No convierte nada.
 */
import type { ReactNode } from "react";
import { textoOtrasMonedas, type MontosPorMoneda } from "@/lib/studio/montos-por-moneda";

export function kpiSubOtrasMonedas(
  base: ReactNode,
  otras: MontosPorMoneda | null | undefined,
  opciones: { max?: number } = {},
): ReactNode {
  const texto = otras ? textoOtrasMonedas(otras, opciones) : null;
  if (!texto) return base;
  return (
    <>
      <span data-otras-monedas style={{ display: "block", color: "var(--ink)" }}>
        {texto}
      </span>
      {base}
    </>
  );
}
