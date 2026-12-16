import type { SupabaseClient } from "@supabase/supabase-js";
import { isCashAccount } from "@/lib/studio/payment-queries";
import type { Account } from "@/lib/studio/account-types";

type CashAccount = Pick<Account, "code" | "qbo_type" | "is_postable">;

/** Comprueba en sesión la cuenta pagadora del tenant activo de Studio. */
export async function supplierPaymentCashAccountAvailable(
  supabase: SupabaseClient,
  accountId: string,
): Promise<boolean> {
  try {
    const { data: tenantId, error: tenantError } = await supabase.rpc("get_user_tenant_id");
    if (tenantError || typeof tenantId !== "string" || !tenantId) return false;

    const { data: account, error } = await supabase.from("accounts")
      .select("code, qbo_type, is_postable")
      .eq("id", accountId)
      .eq("tenant_id", tenantId)
      .maybeSingle<CashAccount>();
    return !error && !!account && isCashAccount(account);
  } catch {
    return false;
  }
}
