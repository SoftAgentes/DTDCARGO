/** Formateadores compartidos del módulo Contabilidad (SDD-0040). */

// SDD-0687 fase 4: el formato sale del formateador único (`lib/money.ts`,
// `1.234,50`). Este archivo solo conserva la convención contable propia: los
// negativos entre paréntesis. Para un monto con `$` usa `fmtUsd` de
// `lib/money.ts` (negativo `-$1.234,50`) o `fmtUsdSigned` (paréntesis).
import { SIN_DATO, fmtAmount as fmtCifra, fmtUsd, type CifraEntrada } from "@/lib/money";

/** Monto con 2 decimales y separador de miles: `1.234,50`; sin cifra, «—». */
export function fmtAmount(n: CifraEntrada): string {
  return fmtCifra(n);
}

/** El negativo de un libro: valor absoluto entre paréntesis; sin cifra, `null`. */
function conParentesis(n: CifraEntrada, formato: (v: CifraEntrada) => string): string | null {
  const v = Number(n);
  if (n == null || (typeof n === "string" && n.trim() === "") || !Number.isFinite(v)) return null;
  if (v < 0) return `(${formato(Math.abs(v))})`;
  return formato(n);
}

/** Monto firmado sin símbolo: negativos entre paréntesis, `(1.234,50)`. */
export function fmtSigned(n: CifraEntrada): string {
  return conParentesis(n, fmtCifra) ?? SIN_DATO;
}

/**
 * Monto firmado con `$`, convención contable: `$1.234,50` · `($1.234,50)`,
 * con el símbolo dentro del paréntesis. Sin cifra, «—» (nunca `$—`).
 */
export function fmtUsdSigned(n: CifraEntrada): string {
  return conParentesis(n, fmtUsd) ?? SIN_DATO;
}
