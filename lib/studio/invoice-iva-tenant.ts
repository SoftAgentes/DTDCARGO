/**
 * IVA de una factura según la configuración del tenant (SDD-0073 §8), leído en el servidor.
 *
 * Es la misma resolución que usan `createInvoice` y `updateInvoice` al guardar: la configuración
 * fiscal del tenant, el interruptor `tenants.iva_enabled` y el `iva_mode` de la factura, pasados por
 * la función pura `resolveInvoiceIva`. Vive aquí para que Embarques (SDD-0718) calcule la
 * previsualización con el mismo IVA con que Facturación guarda la pre-orden.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getFiscalSettingsSafe } from "@/lib/studio/fiscal/queries";
import { resolveInvoiceIva, type InvoiceInput } from "@/lib/studio/invoice-types";

/** Lee el interruptor `iva_enabled` del tenant (fuente de verdad del IVA con el módulo fiscal apagado). */
async function tenantIvaOn(supabase: SupabaseClient, tenantId: string): Promise<boolean> {
  const { data } = await supabase
    .from("tenants")
    .select("iva_enabled")
    .eq("id", tenantId)
    .maybeSingle<{ iva_enabled: boolean }>();
  return data?.iva_enabled ?? false;
}

/**
 * IVA activo, alícuota y modo a persistir. Con el módulo fiscal apagado manda el interruptor del
 * tenant; con el módulo encendido, el `iva_mode` de la factura (o el del tenant por defecto).
 */
export async function resolverIvaDelTenant(
  supabase: SupabaseClient,
  tenantId: string,
  ivaMode: InvoiceInput["iva_mode"],
): Promise<{ ivaOn: boolean; ivaRate: number; ivaMode: string | null }> {
  const [settings, tenantIva] = await Promise.all([
    getFiscalSettingsSafe(supabase),
    tenantIvaOn(supabase, tenantId),
  ]);
  return resolveInvoiceIva({
    fiscalModuleEnabled: settings.fiscal_module_enabled,
    ivaMode,
    defaultMode: settings.default_invoice_iva_mode,
    ivaRateGeneral: settings.iva_rate_general,
    tenantIvaOn: tenantIva,
  });
}
