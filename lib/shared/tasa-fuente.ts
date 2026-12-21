/**
 * SDD-0687 §19 · Etiqueta de la tasa de una factura según su fuente.
 *
 * `invoices.fx_rate_source` (SDD-0569) dice de dónde salió la tasa: «bcv»,
 * «manual» u «operacion». Solo la de BCV se rotula así; una tasa escrita a
 * mano no puede llamarse BCV. Sin fuente conocida (facturas anteriores a la
 * columna) la etiqueta queda neutra.
 */
export function etiquetaTasaFactura(fuente: string | null | undefined): string {
  switch (fuente) {
    case "bcv":
      return "Tasa (BCV)";
    case "manual":
      return "Tasa (manual)";
    case "operacion":
      return "Tasa (de la operación)";
    default:
      return "Tasa aplicada";
  }
}
