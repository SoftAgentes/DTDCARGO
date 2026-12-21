/**
 * SDD-0728 · Numeración de la nota de entrega (envuelve SDD-0733).
 *
 * La nota de entrega es el tipo `invoice` de la numeración general por tipo de
 * documento: prefijo por defecto «NT» y relleno 4, sin año en el código visible.
 * El código es inmutable: se asigna al crear la nota y se guarda en
 * `invoices.invoice_code`; cambiar prefijo/relleno solo afecta a notas nuevas.
 */

import {
  DEFAULT_DOCUMENT_NUMBERING,
  codigoDocumentoEmitido,
  formatearCodigoDocumento,
  formatearNumeroDocumento,
  normalizarConfiguracionDocumento,
  validateDocumentNumberingInput,
  type DocumentNumberingConfig,
} from "./document-numbering";

export type InvoiceNumberingConfig = DocumentNumberingConfig;

export const DEFAULT_INVOICE_NUMBERING: InvoiceNumberingConfig =
  DEFAULT_DOCUMENT_NUMBERING.invoice;

export const INVOICE_NUMBERING_PADDING_MIN = 1;
export const INVOICE_NUMBERING_PADDING_MAX = 6;
export const INVOICE_NUMBERING_PREFIX_MAX = 8;

export function normalizarConfiguracion(
  input: Partial<InvoiceNumberingConfig> | null | undefined,
): InvoiceNumberingConfig {
  return normalizarConfiguracionDocumento("invoice", input);
}

/** `16` con relleno 4 → `0016`; con relleno 1 → `16`; nunca recorta. */
export function formatearNumeroNotaEntrega(n: number, padding: number): string {
  return formatearNumeroDocumento(n, padding);
}

export function formatearCodigoNotaEntrega(
  n: number,
  config: Partial<InvoiceNumberingConfig> = DEFAULT_INVOICE_NUMBERING,
): string {
  return formatearCodigoDocumento("invoice", n, config);
}

/** Código visible de una nota de entrega: el `invoice_code` persistido, tal cual. */
export function codigoNotaEntrega(code: string): string {
  return codigoDocumentoEmitido(code);
}

export function validateInvoiceNumberingInput(fd: FormData): {
  input?: InvoiceNumberingConfig;
  error?: string;
} {
  const res = validateDocumentNumberingInput(fd);
  if (res.error || !res.input) return { error: res.error };
  return { input: { prefix: res.input.prefix, padding: res.input.padding } };
}

// Compatibilidad con importadores anteriores de la validación genérica.
export { formatearNumeroDocumento };
