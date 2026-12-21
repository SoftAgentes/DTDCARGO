/**
 * Numeración & legal (SDD-0122, SDD-0727) - queries server-side.
 *
 * `getNumberingOverview(supabase)` arma la sección: formatos de correlativo
 * (con "próximo" en vivo solo para Notas de entrega/Estimados vía RPCs
 * read-only que NO consumen) + la configuración de la nota de entrega + las
 * leyendas legales guardadas en `tenants`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_INVOICE_NUMBERING,
  normalizarConfiguracion,
  type InvoiceNumberingConfig,
} from "./invoice-numbering";
import {
  NUMBERING_CATALOG,
  type NumberingFormat,
  type NumberingOverview,
} from "./numbering-types";

async function resolveTenantId(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .limit(1)
    .maybeSingle<{ tenant_id: string }>();
  return data?.tenant_id ?? null;
}

type TenantsNumberingRow = {
  invoice_footer_text: string | null;
  invoice_terms_text: string | null;
  invoice_code_prefix: string | null;
  invoice_code_padding: number | string | null;
};

/**
 * Configuración de numeración de la nota de entrega de un tenant. Tolera que
 * la migración 0600 todavía no esté aplicada: devuelve el default (NT, 4).
 */
export async function getInvoiceNumberingForTenant(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<InvoiceNumberingConfig> {
  try {
    const { data, error } = await supabase
      .from("tenants")
      .select("invoice_code_prefix, invoice_code_padding")
      .eq("id", tenantId)
      .maybeSingle<{ invoice_code_prefix: string | null; invoice_code_padding: number | null }>();
    if (error || !data) return DEFAULT_INVOICE_NUMBERING;
    return normalizarConfiguracion({
      prefix: data.invoice_code_prefix ?? DEFAULT_INVOICE_NUMBERING.prefix,
      padding: Number(data.invoice_code_padding ?? DEFAULT_INVOICE_NUMBERING.padding),
    });
  } catch {
    return DEFAULT_INVOICE_NUMBERING;
  }
}

export async function getInvoiceNumberingForCurrentTenant(
  supabase: SupabaseClient,
): Promise<InvoiceNumberingConfig> {
  const tenantId = await resolveTenantId(supabase);
  if (!tenantId) return DEFAULT_INVOICE_NUMBERING;
  return getInvoiceNumberingForTenant(supabase, tenantId);
}

export async function getNumberingOverview(
  supabase: SupabaseClient,
): Promise<NumberingOverview> {
  const tenantId = await resolveTenantId(supabase);

  const empty: NumberingOverview = {
    formats: NUMBERING_CATALOG.map((c) => ({
      label: c.label,
      format: c.format,
      next: null,
      source: c.source,
    })),
    legends: { footer: "", terms: "" },
    notasEntrega: DEFAULT_INVOICE_NUMBERING,
    proximoNotaEntrega: null,
  };
  if (!tenantId) return empty;

  // Previews en vivo (seguros: SELECT max+1, no consumen correlativo) +
  // leyendas del tenant + configuración de numeración, en paralelo. La lectura
  // de las columnas nuevas va aparte para que un 0600 pendiente no tumbe las
  // leyendas ni el preview.
  const [invoiceRes, quoteRes, tenantRes, numberingRes] = await Promise.all([
    supabase.rpc("next_invoice_code", { p_tenant_id: tenantId }),
    supabase.rpc("next_quote_code", { p_tenant_id: tenantId }),
    supabase
      .from("tenants")
      .select("invoice_footer_text, invoice_terms_text")
      .eq("id", tenantId)
      .maybeSingle<Pick<TenantsNumberingRow, "invoice_footer_text" | "invoice_terms_text">>(),
    supabase
      .from("tenants")
      .select("invoice_code_prefix, invoice_code_padding")
      .eq("id", tenantId)
      .maybeSingle<Pick<TenantsNumberingRow, "invoice_code_prefix" | "invoice_code_padding">>(),
  ]);

  const notasEntrega =
    numberingRes.error || !numberingRes.data
      ? DEFAULT_INVOICE_NUMBERING
      : normalizarConfiguracion({
          prefix: numberingRes.data.invoice_code_prefix ?? DEFAULT_INVOICE_NUMBERING.prefix,
          padding: Number(
            numberingRes.data.invoice_code_padding ?? DEFAULT_INVOICE_NUMBERING.padding,
          ),
        });

  const proximoNotaEntrega =
    !invoiceRes.error && typeof invoiceRes.data === "string" ? invoiceRes.data : null;
  const liveNext: Record<string, string | null> = {
    "Notas de entrega": proximoNotaEntrega,
    Estimados:
      !quoteRes.error && typeof quoteRes.data === "string" ? quoteRes.data : null,
  };

  const formats: NumberingFormat[] = NUMBERING_CATALOG.map((c) => ({
    label: c.label,
    format:
      c.label === "Notas de entrega"
        ? `${notasEntrega.prefix}-${"N".repeat(notasEntrega.padding)}`
        : c.format,
    next: c.live ? (liveNext[c.label] ?? null) : null,
    source: c.source,
  }));

  return {
    formats,
    legends: {
      footer: tenantRes.data?.invoice_footer_text ?? "",
      terms: tenantRes.data?.invoice_terms_text ?? "",
    },
    notasEntrega,
    proximoNotaEntrega,
  };
}
