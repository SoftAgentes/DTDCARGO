"use server";

/**
 * SDD-0727 · Catálogo de productos y servicios dentro de Inventario.
 * Mismo permiso que la SDD-0718: admin o contabilidad con edición de Facturación.
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { moduleEditGate } from "@/lib/studio/rbac-guard";
import { rolFacturaExc0674 } from "@/lib/studio/exc0674";
import { listAccountsComplete } from "@/lib/studio/account-queries";
import { fetchAllPaged } from "@/lib/db/paginate";
import {
  esIdItem, fichaLimpia, validarFicha,
  type CuentaIngreso, type FichaItem, type ItemCatalogo,
} from "@/lib/studio/catalogo-venta";

const CAMPOS = "id,code,name,kind,unit,currency,price,tramos,account_id,sales_description,"
  + "purchase_description,notes,sells,purchases,cost,expense_account_id,preferred_vendor,deactivated_at";

type Respuesta<T> = { ok: true; dato: T } | { ok: false; error: string };

async function acceso() {
  const db = await createClient();
  const gate = await moduleEditGate(db, "invoices");
  if (!gate.ok || !rolFacturaExc0674(gate.role)) return null;
  return { db, tenant: gate.tenantId };
}

export async function listarCatalogo(): Promise<Respuesta<ItemCatalogo[]>> {
  const a = await acceso();
  if (!a) return { ok: false, error: "No tienes acceso al catálogo." };
  try {
    const { rows, complete } = await fetchAllPaged<ItemCatalogo>(async (desde, hasta) => {
      const { data, error } = await a.db.from("invoice_catalog").select(CAMPOS)
        .eq("tenant_id", a.tenant).order("code").range(desde, hasta);
      if (error || !data) throw new Error("Catálogo no disponible");
      return { data, error: null };
    });
    if (!complete) return { ok: false, error: "El catálogo supera el límite de lectura." };
    return { ok: true, dato: rows };
  } catch {
    return { ok: false, error: "No se pudo consultar el catálogo. Reintenta." };
  }
}

export async function cuentasDelCatalogo(): Promise<Respuesta<{
  ingresos: CuentaIngreso[]; gastos: CuentaIngreso[];
}>> {
  const a = await acceso();
  if (!a) return { ok: false, error: "No tienes permiso para ver las cuentas." };
  try {
    const cuentas = (await listAccountsComplete(a.db)).filter(c => c.tenant_id === a.tenant && c.is_postable);
    const mapa = ({ id, code, name }: CuentaIngreso) => ({ id, code, name });
    return {
      ok: true,
      dato: {
        ingresos: cuentas.filter(c => c.type === "I").map(mapa),
        gastos: cuentas.filter(c => c.type === "G" || c.type === "CGS").map(mapa),
      },
    };
  } catch {
    return { ok: false, error: "No se pudo leer el plan de cuentas." };
  }
}

export async function guardarItem(ficha: FichaItem): Promise<Respuesta<ItemCatalogo>> {
  const a = await acceso();
  if (!a) return { ok: false, error: "No tienes permiso para guardar ítems." };
  const fallo = validarFicha(ficha);
  if (fallo) return { ok: false, error: fallo };
  const limpia = fichaLimpia(ficha);
  const { id, code, currency, ...resto } = limpia;
  const datos = {
    ...resto,
    tramos: resto.tramos ?? [],
    cost: resto.purchases ? resto.cost : null,
  };
  try {
    const consulta = id
      ? a.db.from("invoice_catalog").update(datos).eq("id", id).eq("tenant_id", a.tenant)
      : a.db.from("invoice_catalog").insert({ ...datos, code, currency, tenant_id: a.tenant });
    const { data, error } = await consulta.select(CAMPOS).single();
    if (error || !data) {
      return {
        ok: false,
        error: error?.code === "23505"
          ? "Ese código ya existe. Elige otro o busca el ítem en el catálogo."
          : "No se pudo guardar. Revisa las cuentas, la unidad y tus permisos.",
      };
    }
    revalidatePath("/studio/inventario/catalogo");
    return { ok: true, dato: data as unknown as ItemCatalogo };
  } catch {
    return { ok: false, error: "No se confirmó el guardado. Busca el código antes de repetir." };
  }
}

export async function cambiarActivoItem(id: string, activar: boolean): Promise<Respuesta<null>> {
  const a = await acceso();
  if (!a) return { ok: false, error: "No tienes permiso para cambiar el estado." };
  if (!esIdItem(id)) return { ok: false, error: "El ítem no es válido." };
  if (typeof activar !== "boolean") return { ok: false, error: "Indica si el ítem queda activo o inactivo." };
  const { error } = await a.db.from("invoice_catalog")
    .update({ deactivated_at: activar ? null : new Date().toISOString() })
    .eq("id", id).eq("tenant_id", a.tenant);
  if (error) return { ok: false, error: "No se pudo cambiar el estado. Reintenta." };
  revalidatePath("/studio/inventario/catalogo");
  return { ok: true, dato: null };
}
