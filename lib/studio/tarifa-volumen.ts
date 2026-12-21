/** El umbral es inclusivo. Un solo precio aplica a todos los m³ de la línea. */
export type TramoVolumen = { desde: number; precio: number };
export type TarifaVolumen = { base: number; tramos: TramoVolumen[] };

export function validarTramos(unidad: string, tramos: TramoVolumen[] = []) {
  if (!Array.isArray(tramos)) return "Revisa los tramos de la tarifa.";
  if (tramos.length && unidad !== "m³") return "Las tarifas por volumen requieren la unidad m³.";
  let anterior = 0;
  for (const tramo of tramos) {
    if (!tramo || !Number.isFinite(tramo.desde) || tramo.desde <= anterior ||
        tramo.desde >= 1e9 || Number(tramo.desde.toFixed(4)) !== tramo.desde)
      return "Los mínimos deben ser positivos, crecientes y tener hasta cuatro decimales.";
    if (!Number.isFinite(tramo.precio) || tramo.precio <= 0 || tramo.precio >= 1e9 ||
        Number(tramo.precio.toFixed(2)) !== tramo.precio)
      return "Cada tramo necesita un precio positivo con hasta dos decimales.";
    anterior = tramo.desde;
  }
  return null;
}

export function tramoAplicado(tarifa: TarifaVolumen, cantidad: number): TramoVolumen | null {
  if (!Number.isFinite(cantidad) || cantidad <= 0) return null;
  let actual = { desde: 0, precio: tarifa.base };
  for (const tramo of tarifa.tramos) {
    if (cantidad < tramo.desde) break;
    actual = tramo;
  }
  return actual;
}
