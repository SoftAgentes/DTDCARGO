import { tramoAplicado, validarTramos } from "./tarifa-volumen";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { InvoiceLine } from "./invoice-types";
import { esIdItem } from "./catalogo-venta";

/**
 * La tarifa del catálogo es la sugerida. Con `precioManual` se acepta el ajuste
 * por carga (SDD-0726); sin él, el precio se exige contra la tarifa y la cantidad.
 */
export async function validarItemsVenta(db: SupabaseClient, tenant: string, moneda: string, lines: InvoiceLine[]) {
  // SDD-0740 · el precio ajustado no se compara con la tarifa, pero sigue siendo
  // dinero positivo, finito y con máximo dos decimales, también en líneas libres.
  for (const l of lines) {
    if (!l.precioManual) continue;
    if (!Number.isFinite(l.unitPrice) || l.unitPrice <= 0 || Number(l.unitPrice.toFixed(2)) !== l.unitPrice)
      return "El precio ajustado debe ser mayor que cero y tener hasta dos decimales.";
  }
  const ids = [...new Set(lines.flatMap(l => l.itemId ? [l.itemId] : []))];
  if (!ids.length) return null;
  if (ids.length > 200 || !ids.every(esIdItem)) return "Referencia de catálogo no válida.";
  // SDD-0727: no se filtra por `sells` ni `deactivated_at`; las líneas históricas
  // deben seguir validando. El selector oculta inactivos/no vendibles en líneas nuevas.
  const { data, error } = await db.from("invoice_catalog").select("id,name,unit,price,tramos")
    .eq("tenant_id", tenant).eq("currency", moneda).in("id", ids);
  if (error || !data) return "No se pudo comprobar el catálogo. Vuelve a intentarlo.";
  const items = new Map(data.map(i => [i.id, i]));
  for (const l of lines) {
    if (!l.itemId) continue;
    const i = items.get(l.itemId);
    if (!i || l.desc !== i.name || l.unit !== i.unit || validarTramos(i.unit, i.tramos))
      return "La línea no coincide con el catálogo de esta empresa y moneda. Selecciona el ítem de nuevo.";
    if (!Number.isFinite(l.qty) || l.qty <= 0) return "Indica una cantidad mayor que cero.";
    if (i.unit === "m³" && Number(l.qty.toFixed(4)) !== l.qty)
      return "El volumen admite hasta cuatro decimales.";
    // SDD-0726 · con ajuste por carga (`precioManual`) el precio escrito se acepta;
    // sin ajuste, la tarifa sigue siendo la fuente del precio para esa cantidad.
    if (!l.precioManual) {
      const tarifa = tramoAplicado({ base: Number(i.price), tramos: i.tramos ?? [] }, l.qty);
      if (!tarifa || tarifa.precio !== l.unitPrice)
        return "El precio no corresponde a la cantidad indicada. Vuelve a seleccionar el ítem.";
    }
  }
  return null;
}
