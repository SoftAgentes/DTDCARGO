/**
 * Numeración & legal (SDD-0122, SDD-0728, SDD-0733) - types + formatos +
 * validators. Los correlativos viven en RPCs. Cada tipo de documento
 * implementado tiene sigla (prefijo) y relleno configurables por empresa; el
 * catálogo `NUMBERING_CATALOG` queda solo para los formatos fijos.
 */

import {
  DEFAULT_DOCUMENT_NUMBERING,
  DOCUMENT_NUMBERING_CATALOG,
  type DocumentNumberingConfig,
  type DocumentNumberingType,
} from "./document-numbering";

export type { DocumentNumberingConfig, DocumentNumberingType };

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

export interface DocumentNumberingOverviewItem {
  type: DocumentNumberingType;
  label: string;
  source: string;
  config: DocumentNumberingConfig;
  /** Próximo código calculado sin consumir correlativo (null si no disponible). */
  next: string | null;
}

export interface NumberingOverview {
  formats: NumberingFormat[];
  legends: LegalLegends;
  /** SDD-0733: configuración y próximo código por tipo de documento. */
  documentos: DocumentNumberingOverviewItem[];
  /** SDD-0728: compatibilidad; es el tipo `invoice` (nota de entrega). */
  notasEntrega: DocumentNumberingConfig;
  /** Próximo código de nota de entrega, calculado sin consumir correlativo. */
  proximoNotaEntrega: string | null;
}

export interface NumberingActionState {
  ok?: boolean;
  error?: string;
}

/** Catálogo de tipos configurables que la sección de Ajustes muestra. */
export { DOCUMENT_NUMBERING_CATALOG, DEFAULT_DOCUMENT_NUMBERING };

/**
 * Catálogo estático de correlativos fijos del Studio (no configurables por
 * tipo). Los tipos configurables se listan en `NumberingOverview.documentos`.
 */
export const NUMBERING_CATALOG: Array<{
  label: string;
  format: string;
  source: string;
  live: boolean;
}> = [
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
