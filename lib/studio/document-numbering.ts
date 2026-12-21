/**
 * SDD-0733 · Siglas y relleno por tipo de documento (SDD-0728 generalizada).
 *
 * Cada tipo de documento tiene su sigla (prefijo) y relleno configurables por
 * empresa. Los valores por defecto son el mapa aprobado por Sam el 2026-12-21
 * (DTD-AGT-010), sin año en el código:
 *   PR cotización/presupuesto · OR orden de venta · OD orden de despacho
 *   FA factura (pendiente de implementación) · NT nota de entrega
 *   OC orden de compra · NC nota de crédito (pendiente) · ND nota de débito
 *   (pendiente) · RC recibo de cobro · OP orden de pago.
 *
 * El código es inmutable: se asigna al emitir el documento y se persiste en su
 * tabla; cambiar la sigla en Ajustes solo afecta a documentos nuevos.
 */

export const DOCUMENT_NUMBERING_TYPES = [
  "quote",
  "sales_order",
  "dispatch_order",
  "invoice",
  "purchase_order",
  "payment_receipt",
  "supplier_payment",
] as const;

export type DocumentNumberingType = (typeof DOCUMENT_NUMBERING_TYPES)[number];

export type DocumentNumberingConfig = {
  /** Prefijo en mayúsculas, sin separador (ej. «PR»). */
  prefix: string;
  /** Cantidad mínima de dígitos; 1 = sin ceros a la izquierda. */
  padding: number;
};

export type DocumentNumberingCatalogItem = {
  type: DocumentNumberingType;
  label: string;
  source: string;
  defaultConfig: DocumentNumberingConfig;
};

export const DEFAULT_DOCUMENT_NUMBERING: Record<
  DocumentNumberingType,
  DocumentNumberingConfig
> = {
  quote: { prefix: "PR", padding: 4 },
  sales_order: { prefix: "OR", padding: 4 },
  dispatch_order: { prefix: "OD", padding: 4 },
  invoice: { prefix: "NT", padding: 4 },
  purchase_order: { prefix: "OC", padding: 4 },
  payment_receipt: { prefix: "RC", padding: 4 },
  supplier_payment: { prefix: "OP", padding: 4 },
};

export const DOCUMENT_NUMBERING_CATALOG: DocumentNumberingCatalogItem[] = [
  {
    type: "quote",
    label: "Cotizaciones y presupuestos",
    source: "next_estimate_code()",
    defaultConfig: DEFAULT_DOCUMENT_NUMBERING.quote,
  },
  {
    type: "sales_order",
    label: "Órdenes de venta",
    source: "next_sales_order_code()",
    defaultConfig: DEFAULT_DOCUMENT_NUMBERING.sales_order,
  },
  {
    type: "dispatch_order",
    label: "Órdenes de despacho",
    source: "next_dispatch_order_code()",
    defaultConfig: DEFAULT_DOCUMENT_NUMBERING.dispatch_order,
  },
  {
    type: "invoice",
    label: "Notas de entrega",
    source: "next_invoice_code()",
    defaultConfig: DEFAULT_DOCUMENT_NUMBERING.invoice,
  },
  {
    type: "purchase_order",
    label: "Órdenes de compra",
    source: "next_purchase_order_code()",
    defaultConfig: DEFAULT_DOCUMENT_NUMBERING.purchase_order,
  },
  {
    type: "payment_receipt",
    label: "Recibos de cobro",
    source: "next_receipt_code()",
    defaultConfig: DEFAULT_DOCUMENT_NUMBERING.payment_receipt,
  },
  {
    type: "supplier_payment",
    label: "Órdenes de pago",
    source: "next_payment_order_code()",
    defaultConfig: DEFAULT_DOCUMENT_NUMBERING.supplier_payment,
  },
];

export const DOCUMENT_NUMBERING_PADDING_MIN = 1;
export const DOCUMENT_NUMBERING_PADDING_MAX = 6;
export const DOCUMENT_NUMBERING_PREFIX_MAX = 8;
const PREFIX_RE = /^[A-Z][A-Z0-9]{0,7}$/;

export function esTipoDocumentoNumeracion(raw: unknown): raw is DocumentNumberingType {
  return (
    typeof raw === "string" &&
    (DOCUMENT_NUMBERING_TYPES as readonly string[]).includes(raw)
  );
}

export function normalizarPrefijo(raw: unknown): string {
  return String(raw ?? "").trim().toUpperCase();
}

export function esPrefijoValido(raw: unknown): boolean {
  return PREFIX_RE.test(normalizarPrefijo(raw));
}

export function esPaddingValido(raw: unknown): boolean {
  const n = Number(raw);
  return (
    Number.isInteger(n) &&
    n >= DOCUMENT_NUMBERING_PADDING_MIN &&
    n <= DOCUMENT_NUMBERING_PADDING_MAX
  );
}

/** Deja una configuración siempre utilizable, venga de DB o de un fallo. */
export function normalizarConfiguracionDocumento(
  tipo: DocumentNumberingType,
  input: Partial<DocumentNumberingConfig> | null | undefined,
): DocumentNumberingConfig {
  const defaults = DEFAULT_DOCUMENT_NUMBERING[tipo];
  const prefix = esPrefijoValido(input?.prefix)
    ? normalizarPrefijo(input?.prefix)
    : defaults.prefix;
  const padding = esPaddingValido(input?.padding)
    ? Number(input?.padding)
    : defaults.padding;
  return { prefix, padding };
}

/** `16` con relleno 4 → `0016`; con relleno 1 → `16`; nunca recorta. */
export function formatearNumeroDocumento(n: number, padding: number): string {
  const valor = Math.max(0, Math.trunc(Number.isFinite(Number(n)) ? Number(n) : 0));
  const texto = String(valor);
  const relleno = esPaddingValido(padding)
    ? Number(padding)
    : DEFAULT_DOCUMENT_NUMBERING.invoice.padding;
  return texto.length >= relleno ? texto : texto.padStart(relleno, "0");
}

export function formatearCodigoDocumento(
  tipo: DocumentNumberingType,
  n: number,
  config: Partial<DocumentNumberingConfig> = DEFAULT_DOCUMENT_NUMBERING[tipo],
): string {
  const c = normalizarConfiguracionDocumento(tipo, config);
  return `${c.prefix}-${formatearNumeroDocumento(n, c.padding)}`;
}

/**
 * Código visible de un documento emitido: el guardado en la fila, tal cual.
 * No se deriva de la configuración vigente ni se reenumera.
 */
export function codigoDocumentoEmitido(code: string): string {
  return String(code ?? "").trim();
}

export function validateDocumentNumberingInput(fd: FormData): {
  input?: { docType: DocumentNumberingType } & DocumentNumberingConfig;
  error?: string;
} {
  const rawType = fd.get("docType") ?? "invoice";
  if (!esTipoDocumentoNumeracion(rawType)) {
    return { error: "Tipo de documento no válido." };
  }
  const prefix = normalizarPrefijo(fd.get("prefix"));
  if (!esPrefijoValido(prefix)) {
    return {
      error:
        "El prefijo debe tener entre 1 y 8 caracteres: una letra inicial y luego letras o números.",
    };
  }
  const paddingRaw = fd.get("padding");
  const padding = Number(paddingRaw);
  if (!esPaddingValido(paddingRaw) || !Number.isInteger(padding)) {
    return { error: "El relleno debe ser un número entero entre 1 y 6." };
  }
  return { input: { docType: rawType, prefix, padding } };
}
