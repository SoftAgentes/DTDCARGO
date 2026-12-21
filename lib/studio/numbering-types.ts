/**
 * Numeración & legal (SDD-0122, SDD-0728) - types + formatos de referencia + validator.
 *
 * Los correlativos viven en RPCs. El de las notas de entrega tiene prefijo y
 * relleno configurables por empresa (SDD-0728); el resto se lista como
 * referencia read-only. Solo Notas de entrega y Estimados muestran el
 * "próximo" en vivo (sus RPCs son SELECT max+1, no consumen). Lo editable son
 * las leyendas legales del pie del documento.
 */

import type { InvoiceNumberingConfig } from "./invoice-numbering";

export interface NumberingFormat {
  /** Etiqueta visible. */
  label: string;
  /** Patrón del código (informativo). */
  format: string;
  /** Próximo código, si se pudo calcular en vivo sin consumir correlativo. */
  next: string | null;
  /** Nota corta del origen (RPC / secuencia). */
  source: string;
}

export interface LegalLegends {
  footer: string;
  terms: string;
}

export interface NumberingOverview {
  formats: NumberingFormat[];
  legends: LegalLegends;
  /** SDD-0728: prefijo y relleno del correlativo de nota de entrega. */
  notasEntrega: InvoiceNumberingConfig;
  /** Próximo código de nota de entrega, calculado sin consumir correlativo. */
  proximoNotaEntrega: string | null;
}

export interface NumberingActionState {
  ok?: boolean;
  error?: string;
}

/**
 * Catálogo estático de correlativos del Studio (fijos por diseño). `live`
 * marca los que tienen preview seguro del próximo valor.
 */
export const NUMBERING_CATALOG: Array<{
  label: string;
  format: string;
  source: string;
  live: boolean;
}> = [
  { label: "Estimados", format: "Q-YYYY-NNNN", source: "next_quote_code()", live: true },
  { label: "Notas de entrega", format: "NT-NNNN", source: "next_invoice_code()", live: true },
  { label: "Shipping Mark (cliente)", format: "DTD-NNNN", source: "next_markbox()", live: false },
  { label: "Embarques", format: "S-YYYY-NNNN", source: "correlativo por año", live: false },
  { label: "Rutas", format: "R-YYYY-NNNN", source: "correlativo por año", live: false },
];

const MAX_LEN = 2000;

export function validateLegalLegendsInput(fd: FormData): {
  input?: LegalLegends;
  error?: string;
} {
  const footer = typeof fd.get("footer") === "string" ? (fd.get("footer") as string).trim() : "";
  const terms = typeof fd.get("terms") === "string" ? (fd.get("terms") as string).trim() : "";

  if (footer.length > MAX_LEN || terms.length > MAX_LEN) {
    return { error: `Cada leyenda admite hasta ${MAX_LEN} caracteres.` };
  }
  return { input: { footer, terms } };
}
