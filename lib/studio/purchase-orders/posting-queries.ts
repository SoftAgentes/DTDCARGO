import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPaged } from "@/lib/db/paginate";

export type PurchaseBillPostingState = "pending" | "linked";

/** El puntero persistido vuelve a informar el estado después de recargar Studio. */
export async function listPurchaseBillPostingStates(supabase: SupabaseClient): Promise<Record<string, PurchaseBillPostingState>> {
  const { rows, complete } = await fetchAllPaged<{ id: string; journal_entry_id: string | null }>((from, to) => supabase
    .from("supplier_bills")
    .select("id,journal_entry_id")
    .not("purchase_order_id", "is", null)
    .is("deleted_at", null)
    .neq("status", "anulada")
    .order("id")
    .range(from, to));
  if (!complete) throw new Error("No pudimos completar la lectura del estado de causación.");
  return Object.fromEntries<PurchaseBillPostingState>(rows.map(({ id, journal_entry_id }) => [id, journal_entry_id ? "linked" : "pending"]));
}
