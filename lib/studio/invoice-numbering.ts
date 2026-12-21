/**
 * SDD-0728 · Numeración de la nota de entrega.
 *
 * El documento que emite Facturación no es una factura fiscal: es una nota de
 * entrega. Su correlativo deja de llevar el año y usa un prefijo configurable
 * por empresa (por defecto «NT») con relleno de ceros opcional (1 a 6).
 *
 * El código es inmutable: se asigna al crear la nota y se guarda en
 * `invoices.invoice_code`; ninguna pantalla ni PDF lo recalcula con la
 * configuración vigente. Cambiar prefijo/relleno solo afecta a notas nuevas.
 * Las históricas conservan su `F-YYYY-NNNN` original (sin colisiones entre años).
 */

export type InvoiceNumberingConfig = {
  /** Prefijo en mayúsculas, sin separador (ej. «NT»). */
  prefix: string;
  /** Cantidad mínima de dígitos; 1 = sin ceros a la izquierda. */
  padding: number;
};

export const DEFAULT_INVOICE_NUMBERING: InvoiceNumberingConfig = {
  prefix: "NT",
  padding: 4,
};

export const INVOICE_NUMBERING_PADDING_MIN = 1;
export const INVOICE_NUMBERING_PADDING_MAX = 6;
export const INVOICE_NUMBERING_PREFIX_MAX = 8;
const PREFIX_RE = /^[A-Z][A-Z0-9]{0,7}$/;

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
    n >= INVOICE_NUMBERING_PADDING_MIN &&
    n <= INVOICE_NUMBERING_PADDING_MAX
  );
}

/** Deja una configuración siempre utilizable, venga de DB o de un fallo. */
export function normalizarConfiguracion(
  input: Partial<InvoiceNumberingConfig> | null | undefined,
): InvoiceNumberingConfig {
  const prefix = esPrefijoValido(input?.prefix)
    ? normalizarPrefijo(input?.prefix)
    : DEFAULT_INVOICE_NUMBERING.prefix;
  const padding = esPaddingValido(input?.padding)
    ? Number(input?.padding)
    : DEFAULT_INVOICE_NUMBERING.padding;
  return { prefix, padding };
}

/** `16` con relleno 4 → `0016`; con relleno 1 → `16`; nunca recorta. */
export function formatearNumeroNotaEntrega(n: number, padding: number): string {
  const valor = Math.max(0, Math.trunc(Number.isFinite(Number(n)) ? Number(n) : 0));
  const texto = String(valor);
  const relleno = esPaddingValido(padding)
    ? Number(padding)
    : DEFAULT_INVOICE_NUMBERING.padding;
  return texto.length >= relleno ? texto : texto.padStart(relleno, "0");
}

export function formatearCodigoNotaEntrega(
  n: number,
  config: Partial<InvoiceNumberingConfig> = DEFAULT_INVOICE_NUMBERING,
): string {
  const c = normalizarConfiguracion(config);
  return `${c.prefix}-${formatearNumeroNotaEntrega(n, c.padding)}`;
}

/**
 * Código visible de una nota de entrega: el `invoice_code` persistido, tal cual.
 * No se deriva de la configuración vigente ni se reenumera un documento ya
 * emitido: así `F-2026-0016` sigue siendo `F-2026-0016`, `NT-0017` sigue siendo
 * `NT-0017` aunque cambie el prefijo/relleno, y `F-2025-0007` no choca con
 * `F-2026-0007`.
 */
export function codigoNotaEntrega(code: string): string {
  return String(code ?? "").trim();
}

export function validateInvoiceNumberingInput(fd: FormData): {
  input?: InvoiceNumberingConfig;
  error?: string;
} {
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
  return { input: { prefix, padding } };
}
