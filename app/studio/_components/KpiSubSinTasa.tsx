/**
 * Sub-texto de un KPI en dólares con lo que quedó fuera por no tener tasa
 * (SDD-0687 §23): primero «Sin tasa, fuera del total: VES 5.220,00 (1
 * factura)» y debajo el sub-texto de siempre. Si todo convirtió, devuelve el
 * sub-texto tal cual. No convierte nada: el total ya llega en USD.
 */
import type { ReactNode } from "react";
import { avisoSinTasa, type SinTasaPorMoneda } from "@/lib/shared/montos-en-dolares";

export function kpiSubSinTasa(
  base: ReactNode,
  sinTasa: SinTasaPorMoneda | null | undefined,
): ReactNode {
  const texto = sinTasa ? avisoSinTasa(sinTasa) : null;
  if (!texto) return base;
  return (
    <>
      <span data-sin-tasa style={{ display: "block", color: "var(--ink)" }}>
        {texto}
      </span>
      {base}
    </>
  );
}
