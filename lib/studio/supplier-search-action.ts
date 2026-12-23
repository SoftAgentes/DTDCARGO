/**
 * SDD-0739 · Búsqueda read-only de proveedores para el PartyCombobox.
 *
 * Misma mecánica que `searchClientsAction` (SDD-0108): gate de VISTA, RLS del
 * tenant y tope de resultados. Devuelve solo lo mínimo para elegir:
 * id, supplier_code, name, name_cn, type, country.
 */

"use server";

import { createClient } from "@/lib/db/server";
import { getStudioRole } from "@/lib/studio/rbac-guard";
import { canAccessModule } from "@/lib/studio/rbac";

export type SupplierSearchHit = {
  id: string;
  supplier_code: string;
  name: string;
  name_cn: string | null;
  type: string;
  country: string;
};

export type SupplierSearchResult = {
  hits: SupplierSearchHit[];
  error?: string;
};

const LIMIT = 8;

export async function searchSuppliersAction(q: string): Promise<SupplierSearchResult> {
  const term = (q ?? "").trim();
  if (term.length < 2) return { hits: [] };

  const supabase = await createClient();
  const role = await getStudioRole(supabase);
  const canSearch =
    canAccessModule(role, "expenses") ||
    canAccessModule(role, "suppliers") ||
    canAccessModule(role, "treasury");
  if (!canSearch) {
    return { hits: [], error: "No tienes permiso para buscar proveedores." };
  }

  // Sanea separadores que romperían el `or` de PostgREST.
  const safe = term.replace(/[,()]/g, " ").replace(/\s+/g, " ").trim();
  if (!safe) return { hits: [] };
  const like = `%${safe}%`;

  try {
    const { data, error } = await supabase
      .from("suppliers")
      .select("id, supplier_code, name, name_cn, type, country")
      .is("deleted_at", null)
      .or(`supplier_code.ilike.${like},name.ilike.${like},name_cn.ilike.${like}`)
      .order("supplier_code", { ascending: true })
      .limit(LIMIT);
    if (error) return { hits: [], error: "No se pudo completar la búsqueda." };
    const hits = ((data as Record<string, unknown>[] | null) ?? []).map((row) => ({
      id: String(row.id),
      supplier_code: String(row.supplier_code ?? ""),
      name: String(row.name ?? ""),
      name_cn: (row.name_cn as string | null) ?? null,
      type: String(row.type ?? "proveedor_cn"),
      country: String(row.country ?? "CN"),
    }));
    return { hits };
  } catch {
    return { hits: [], error: "No se pudo completar la búsqueda." };
  }
}
