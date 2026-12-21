import type { DraftInvoiceLine } from "./invoice-types";

export type CargaNota = {
  envios: readonly {
    id: string;
    code: string;
    volume_m3: number | null;
    weight_kg: number | null;
  }[];
  cajas?: Readonly<Record<string, number>>;
};

/** Una línea enlazada usa solo su envío. El resto usa la carga de este cliente. */
export function cantidadPorCarga(unidad: string | undefined, codigo: string | undefined, carga?: CargaNota) {
  if (!unidad || !["m³", "kg", "caja"].includes(unidad)) return undefined;
  const envios = codigo ? carga?.envios.filter(e => e.code === codigo) : carga?.envios;
  if (!envios?.length || (codigo && envios.length !== 1)) return null;
  let cantidad = 0;
  for (const e of envios) {
    const valor = unidad === "m³" ? e.volume_m3 : unidad === "kg" ? e.weight_kg : carga?.cajas?.[e.id];
    if (valor == null || !Number.isFinite(Number(valor)) || Number(valor) <= 0) return null;
    cantidad += Number(valor);
  }
  const total = Number(cantidad.toFixed(4));
  return total > 0 ? total : null;
}

export function elegirConCarga(linea: DraftInvoiceLine, item: Partial<DraftInvoiceLine>, carga?: CargaNota) {
  const cantidad = cantidadPorCarga(item.unit, linea.shipmentCode, carga);
  if (cantidad === undefined) {
    return { ...item, qty: linea.unit && linea.unit !== item.unit ? "1" : linea.qty, carga: undefined };
  }
  return {
    ...item,
    qty: cantidad == null ? "" : String(cantidad),
    carga: cantidad == null ? "Falta la medida. Indica la cantidad." :
      linea.shipmentCode ? `Carga de ${linea.shipmentCode}` : "Carga del cliente",
  };
}
