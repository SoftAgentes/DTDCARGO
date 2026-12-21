import { validarTramos, type TramoVolumen } from "./tarifa-volumen";
import type { InvoiceCurrency, InvoiceLine } from "./invoice-types";

export const UNIDADES = ["unidad", "servicio", "m³", "kg", "caja", "hora", "día", "viaje", "contenedor"] as const;
export const TIPOS = ["Servicio", "Producto", "Flete"] as const;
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
