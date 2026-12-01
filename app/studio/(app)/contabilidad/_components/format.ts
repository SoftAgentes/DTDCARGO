/** Formateadores compartidos del módulo Contabilidad (SDD-0040). */

// SDD-0687 fase 4: el formato sale del formateador único (`lib/money.ts`,
// `1.234,50`). Este archivo solo conserva la convención contable propia: los
// negativos entre paréntesis. Los llamadores ponen el `$` delante.
import { SIN_DATO, fmtAmount as fmtCifra, fmtMonto, type CifraEntrada } from "@/lib/money";

/** Monto con 2 decimales y separador de miles: `1.234,50`; sin cifra, «—». */
export function fmtAmount(n: CifraEntrada): string {
  return fmtCifra(n);
}

/** Monto firmado: negativos entre paréntesis (convención contable). */
export function fmtSigned(n: CifraEntrada): string {
  const v = Number(n);
  if (n == null || !Number.isFinite(v)) return SIN_DATO;
  if (v < 0) return `(${fmtCifra(Math.abs(v))})`;
  return fmtCifra(n);
}

/** Monto entero sin símbolo, para KPI y totales grandes: `1.235`. */
export function fmtMoney(n: CifraEntrada): string {
  return fmtMonto(n, { simbolo: "", max: 0 });
}
