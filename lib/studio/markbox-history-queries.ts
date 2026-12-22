/**
 * Queries del historial de Shipping Mark (SDD-0258).
 *
 * Funciones puras que reciben el SupabaseClient, patrón del proyecto. El
 * aislamiento por tenant lo hace la RLS de `client_markbox_history` (política
 * "client_markbox_history by tenant", migr 0367).
 *
 * ⚠️ La tabla NO tiene política de escritura a propósito: con RLS activa y sin
 * política, todo INSERT directo queda negado. La única vía es la RPC
 * `rename_client_markbox()`, que es security definer.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { MarkboxHistoryEntry } from "./markbox-history-types";

/** Resumen del Shipping Mark de una nota de entrega (SDD-0728). */
export type ShippingMarkDeNota = {
  /** El Shipping Mark con el que llegó la caja / quedó sellado en la nota. */
  caja: string;
  /** El Shipping Mark vigente del cliente según su ficha; null si no se pudo resolver. */
  actual: string | null;
  /** Códigos anteriores del cliente (historial de renombres), del más reciente al más viejo. */
  anteriores: { markbox: string; retiredAt: string; reason: string | null }[];
};

/** ¿Dos Shipping Marks son el mismo, sin importar espacios ni mayúsculas? */
export function markboxCoincide(a: string | null | undefined, b: string | null | undefined): boolean {
  return String(a ?? "").trim().toUpperCase() === String(b ?? "").trim().toUpperCase();
}

/**
 * Resuelve el cliente de una nota por el Shipping Mark sellado en ella y trae
 * su historial. Nunca lanza: si la RPC o el historial fallan, la nota sigue
 * mostrando el Shipping Mark de la caja sin historial.
 */
export async function shippingMarkDeNota(
  supabase: SupabaseClient,
  tenantId: string,
  markboxCaja: string,
): Promise<ShippingMarkDeNota> {
  const base: ShippingMarkDeNota = { caja: markboxCaja, actual: null, anteriores: [] };
  if (!markboxCaja?.trim()) return base;
  try {
    const { data, error } = await supabase.rpc("resolve_markbox", {
      p_tenant_id: tenantId,
      p_markbox: markboxCaja,
    });
    if (error) return base;
    const fila = (Array.isArray(data) ? data[0] : data) as
      | { client_id?: string | null; canonical_markbox?: string | null }
      | null
      | undefined;
    if (!fila?.client_id) return base;
    const actual = (fila.canonical_markbox ?? "").trim() || null;
    let historial: MarkboxHistoryEntry[] = [];
    try {
      historial = await listMarkboxHistory(supabase, fila.client_id);
    } catch {
      historial = [];
    }
    return {
      caja: markboxCaja,
      actual,
      anteriores: historial.map((h) => ({
        markbox: h.markbox,
        retiredAt: h.retiredAt,
        reason: h.reason,
      })),
    };
  } catch {
    return base;
  }
}

/** Los códigos que este cliente TUVO, del más reciente al más viejo. */
export async function listMarkboxHistory(
  supabase: SupabaseClient,
  clientId: string,
): Promise<MarkboxHistoryEntry[]> {
  const { data, error } = await supabase
    .from("client_markbox_history")
    .select("id, markbox, reason, retired_at")
    .eq("client_id", clientId)
    .order("retired_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((r) => ({
    id: r.id as string,
    markbox: r.markbox as string,
    reason: (r.reason as string | null) ?? null,
    retiredAt: r.retired_at as string,
  }));
}
