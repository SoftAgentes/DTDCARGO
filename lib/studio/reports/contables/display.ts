/** SDD-0736 · Helpers de formato para las vistas y exportaciones. */
import {
  formatearMontoReporte,
  type FiltrosReporte,
  type Variacion,
} from "./types";

export function textoPct(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return `${v > 0 ? "+" : ""}${String(Math.round(v * 100) / 100).replace(".", ",")} %`;
}

export function margenTexto(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return `${String(Math.round(Number(n) * 100) / 100).replace(".", ",")} %`;
}

export function textoVariacion(
  v: Variacion | null | undefined,
  filtros: FiltrosReporte,
): { monto: string; pct: string } {
  if (!v) return { monto: "—", pct: "—" };
  const abs = formatearMontoReporte(Math.abs(v.delta), filtros.moneda, filtros.tasa);
  const monto = v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
  return { monto, pct: textoPct(v.pct) };
}
