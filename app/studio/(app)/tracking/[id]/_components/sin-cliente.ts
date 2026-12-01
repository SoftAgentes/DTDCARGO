/**
 * Comodín de un embarque cuyo dueño todavía no se conoce (SDD-0662). Vive aparte
 * para que la ventana de asignación (cliente) y la franja (servidor) lean la
 * misma regla sin importarse entre sí.
 */

/** Shipping Mark comodín de un embarque cuyo dueño todavía no se conoce. */
export const MARKBOX_SIN_CLIENTE = "DTD-0000";

/** ¿El embarque está sin cliente? Shipping Mark vacío o el comodín. */
export function esSinCliente(markbox: string | null | undefined): boolean {
  const m = markbox?.trim();
  return !m || m === MARKBOX_SIN_CLIENTE;
}
