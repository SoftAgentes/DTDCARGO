import { validarTramos, type TramoVolumen } from "./tarifa-volumen";
import type { InvoiceCurrency, InvoiceLine } from "./invoice-types";

export const UNIDADES = ["unidad", "servicio", "m³", "kg", "caja", "hora", "día", "viaje", "contenedor"] as const;
export const TIPOS = ["Servicio", "Producto", "Flete", "Mercancía"] as const;
export const MONEDAS = ["USD", "VES", "CNY", "USDT"] as const;
export type ItemVenta = {
  id: string;
  code: string;
  name: string;
  kind: typeof TIPOS[number];
  unit: typeof UNIDADES[number];
  currency: InvoiceCurrency;
  price: number;
  tramos?: TramoVolumen[];
};
export type AltaItem = Omit<ItemVenta, "id"> & { account_id: string };
export type CuentaIngreso = { id: string; code: string; name: string };
export const esIdItem = (id: unknown): id is string =>
  typeof id === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);

export function validarAlta(item: AltaItem) {
  if (!item || typeof item.code !== "string" || !/^[A-Z0-9][A-Z0-9._-]{0,31}$/.test(item.code))
    return "Usa un código de hasta 32 caracteres con letras, números, puntos, guiones o guiones bajos.";
  if (typeof item.name !== "string" || !item.name.trim() || item.name !== item.name.trim() || item.name.length > 120)
    return "Escribe un nombre de hasta 120 caracteres.";
  if (!TIPOS.includes(item.kind) || !UNIDADES.includes(item.unit)) return "Revisa el tipo y la unidad.";
  if (!["USD", "VES", "USDT", "CNY"].includes(item.currency)) return "Moneda no disponible.";
  if (!Number.isFinite(item.price) || item.price <= 0 || item.price >= 1e9 || Number(item.price.toFixed(2)) !== item.price)
    return "Escribe un precio positivo con máximo dos decimales.";
  const falloTramos = validarTramos(item.unit, item.tramos);
  if (falloTramos) return falloTramos;
  if (!esIdItem(item.account_id)) return "Selecciona una cuenta de ingresos.";
  return null;
}

/** SDD-0726 · ficha completa del ítem, con su lado de compra y su estado. */
export type ItemCatalogo = ItemVenta & {
  account_id: string;
  sales_description: string;
  purchase_description: string;
  notes: string;
  sells: boolean;
  purchases: boolean;
  cost: number | null;
  expense_account_id: string | null;
  preferred_vendor: string;
  deactivated_at: string | null;
};

export type FichaItem = Omit<ItemCatalogo, "id" | "deactivated_at"> & { id?: string };

const limiteTexto = (v: unknown, max: number) =>
  typeof v === "string" && v.length <= max && v === v.trim();

/** Alta y edición desde Inventario. Las cuentas se validan también en la base. */
export function validarFicha(ficha: FichaItem): string | null {
  if (!ficha || typeof ficha !== "object") return "Revisa la ficha del ítem.";
  const base = validarAlta({ ...ficha, tramos: ficha.tramos ?? [] });
  if (base) return base;
  if (!ficha.sells && !ficha.purchases) return "Marca si el ítem se vende, se compra o ambos.";
  if (!limiteTexto(ficha.sales_description, 240) || !limiteTexto(ficha.purchase_description, 240))
    return "Las descripciones admiten hasta 240 caracteres y sin espacios al final.";
  if (!limiteTexto(ficha.notes, 500)) return "El comentario interno admite hasta 500 caracteres.";
  if (!limiteTexto(ficha.preferred_vendor, 120)) return "El proveedor admite hasta 120 caracteres.";
  if (!ficha.purchases) return null;
  if (ficha.cost !== null && (!Number.isFinite(ficha.cost) || ficha.cost < 0 || ficha.cost >= 1e9
    || Number(ficha.cost.toFixed(2)) !== ficha.cost))
    return "El costo debe ser cero o positivo, con máximo dos decimales.";
  if (!esIdItem(ficha.expense_account_id)) return "Selecciona la cuenta de gasto o costo de la compra.";
  return null;
}

/** Lo que se guarda: sin compra no quedan costo, cuenta de gasto ni proveedor. */
export function fichaLimpia(ficha: FichaItem): FichaItem {
  return ficha.purchases ? ficha : { ...ficha, cost: null, expense_account_id: null, preferred_vendor: "" };
}

/** Las líneas históricas se conservan sin adivinar equivalencias por nombre. */
export function conceptosPermitidos(lines: InvoiceLine[], anteriores: InvoiceLine[]) {
  const previas = anteriores.filter(l => !l.itemId && !l.descuento);
  return lines.every(l => {
    if (l.descuento) return l.unitPrice < 0;
    if (l.itemId) return esIdItem(l.itemId);
    const i = previas.findIndex(p => p.desc === l.desc && p.shipmentCode === l.shipmentCode);
    if (i < 0) return false;
    previas.splice(i, 1);
    return true;
  });
}
