import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPaged } from "@/lib/db/paginate";

export type PurchaseBillPostingState = "pending" | "linked" | "review";

/** El estado se deriva de la obligación, su asiento y líneas visibles por RLS. */
export async function listPurchaseBillPostingStates(supabase: SupabaseClient): Promise<Record<string, PurchaseBillPostingState>> {
  const { rows, complete } = await fetchAllPaged<{ id: string; purchase_bill_posting_state: PurchaseBillPostingState }>((from, to) => supabase
    .from("supplier_bills")
    .select("id,purchase_bill_posting_state")
    .not("purchase_order_id", "is", null)
    .is("deleted_at", null)
    .neq("status", "anulada")
    .order("id")
    .range(from, to));
  if (!complete) throw new Error("No pudimos completar la lectura del estado de causación.");
  return Object.fromEntries(rows.map(({ id, purchase_bill_posting_state }) => [id, purchase_bill_posting_state]));
}
