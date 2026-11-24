/** Shipping Mark comodín de un embarque cuyo dueño todavía no se conoce. */
export const MARKBOX_SIN_CLIENTE = "DTD-0000";

/** Criterio único compartido por la cabecera y las lecturas del formulario. */
export function esSinCliente(markbox: string | null | undefined): boolean {
  const m = markbox?.trim();
  return !m || m === MARKBOX_SIN_CLIENTE;
}
