/**
 * SDD-0733 · Forma de los códigos visibles de documentos.
 *
 * El código emitido se persiste en su tabla y no se recalcula: por eso la
 * validación acepta el formato nuevo sin año (`PREFIJO-NNNN`) y los históricos
 * con año (`PREFIJO-AAAA-NNNN`, `R-AAAA-NNNN`, `CA####`). Vive en `lib/shared`
 * para que Studio y Portal validen exactamente lo mismo.
 */

/** Formato nuevo sin año: prefijo de 1 a 8 letras/números + guion + correlativo. */
export function esCodigoSinAnoValido(code: unknown): code is string {
  return typeof code === "string" && /^[A-Z][A-Z0-9]{0,7}-[0-9]+$/.test(code);
}

/**
 * Código de recibo de cobro: acepta el nuevo (sigla configurable sin año, ej.
 * `RC-0001`) y el histórico `R-AAAA-NNNN`. Rechaza formas rotas como
 * `R-2026-1` o `INVALIDO`.
 */
export function esCodigoReciboValido(code: unknown): code is string {
  return (
    esCodigoSinAnoValido(code) ||
    (typeof code === "string" && /^R-[0-9]{4}-[0-9]{4,}$/.test(code))
  );
}
