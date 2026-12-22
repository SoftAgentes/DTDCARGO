"use server";

import { createClient } from "@/lib/db/server";
import { moduleEditGate } from "@/lib/studio/rbac-guard";
import { rolFacturaExc0674 } from "@/lib/studio/exc0674";
import { listAccountsComplete } from "@/lib/studio/account-queries";
import { fetchAllPaged } from "@/lib/db/paginate";
import { esIdItem, validarAlta, type AltaItem, type ItemVenta, type CuentaIngreso } from "@/lib/studio/catalogo-venta";
import type { InvoiceCurrency } from "@/lib/studio/invoice-types";

const CAMPOS = "id,code,name,kind,unit,currency,price,tramos";
type Respuesta<T> = { ok: true; dato: T } | { ok: false; error: string };
async function acceso() {
  const db = await createClient();
  const gate = await moduleEditGate(db, "invoices");
  if (!gate.ok || !rolFacturaExc0674(gate.role)) return null;
  return { db, tenant: gate.tenantId };
}

/**
 * SDD-0727 · El selector de líneas nuevas solo recibe ítems vendibles y activos.
 * `incluirIds` suma los ítems de líneas históricas de un borrador/pre-orden aunque
 * estén inactivos o no se vendan, para conservar su tarifa original al guardar o emitir.
 */
export async function leerCatalogo(
  moneda: InvoiceCurrency,
  incluirIds: string[] = [],
): Promise<Respuesta<ItemVenta[]>> {
  const a = await acceso();
  if (!a) return { ok: false, error: "No tienes acceso al catálogo." };
  // Solo ids válidos: viajan dentro del filtro PostgREST, nunca texto libre del cliente.
  // Un cliente malformado puede mandar cualquier cosa en `incluirIds`; la acción no debe lanzar.
  const historicos = (Array.isArray(incluirIds) ? [...new Set(incluirIds)] : []).filter(esIdItem).slice(0, 200);
  const filtro = historicos.length
    ? `and(sells.eq.true,deactivated_at.is.null),id.in.(${historicos.join(",")})`
    : null;
  try {
    const { rows, complete } = await fetchAllPaged<ItemVenta>(async (desde, hasta) => {
      const base = a.db.from("invoice_catalog").select(CAMPOS)
        .eq("tenant_id", a.tenant).eq("currency", moneda);
      // Sin históricos: solo vendibles y activos. Con históricos: esos ids además.
      const consulta = filtro
        ? base.or(filtro)
        : base.eq("sells", true).is("deactivated_at", null);
      const { data, error } = await consulta.order("code").range(desde, hasta);
      if (error || !data) throw new Error("Catálogo no disponible");
      return { data, error: null };
    });
    if (!complete) return { ok: false, error: "El catálogo supera el límite de lectura." };
    return { ok: true, dato: rows };
  } catch {
    return { ok: false, error: "No se pudo consultar el catálogo. Reintenta antes de agregar líneas." };
  }
}

export async function cuentasDeVenta(): Promise<Respuesta<CuentaIngreso[]>> {
  const a = await acceso();
  if (!a) return { ok: false, error: "No tienes permiso para crear ítems." };
  try {
    const cuentas = (await listAccountsComplete(a.db))
      .filter(c => c.tenant_id === a.tenant && c.type === "I" && c.is_postable)
      .map(({ id, code, name }) => ({ id, code, name }));
    return { ok: true, dato: cuentas };
  } catch {
    return { ok: false, error: "No se pudo leer el plan de cuentas." };
  }
}

export async function crearItemVenta(item: AltaItem): Promise<Respuesta<ItemVenta>> {
  const a = await acceso();
  if (!a) return { ok: false, error: "No tienes permiso para crear ítems." };
  const mensaje = validarAlta(item);
  if (mensaje) return { ok: false, error: mensaje };
  const { code, name, kind, unit, price, currency, account_id, tramos = [] } = item;
  const { data, error } = await a.db.from("invoice_catalog")
    .insert({ tenant_id: a.tenant, code, name, kind, unit, price, currency, account_id, tramos })
    .select(CAMPOS).single();
  if (error || !data) return { ok: false, error: error?.code === "23505"
    ? "Ese código ya existe. Elige otro o busca el ítem en el catálogo."
    : "No se pudo crear el ítem. Verifica la cuenta de ingresos y tus permisos." };
  return { ok: true, dato: data as ItemVenta };
}
