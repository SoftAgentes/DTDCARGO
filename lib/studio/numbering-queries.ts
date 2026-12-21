/**
 * Numeración & legal (SDD-0122, SDD-0728, SDD-0733) - queries server-side.
 *
 * `getNumberingOverview(supabase)` arma la sección: configuración y próximo
 * código de cada tipo de documento implementado (previews seguros: las RPC
 * `next_*` son SELECT max+1 y no consumen), correlativos fijos y leyendas
 * legales. Si la tabla `tenant_document_numbering` todavía no existe (0603 en
 * espera), cae a los valores por defecto del mapa aprobado.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_DOCUMENT_NUMBERING,
  DOCUMENT_NUMBERING_CATALOG,
  DOCUMENT_NUMBERING_TYPES,
  esTipoDocumentoNumeracion,
  normalizarConfiguracionDocumento,
  type DocumentNumberingConfig,
  type DocumentNumberingType,
} from "./document-numbering";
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
  invoice_code_prefix?: string | null;
  invoice_code_padding?: number | string | null;
};

type TenantDocumentNumberingRow = {
  doc_type: string;
  prefix: string | null;
  padding: number | string | null;
};

function defaultsByType(): Record<DocumentNumberingType, DocumentNumberingConfig> {
  return Object.fromEntries(
    DOCUMENT_NUMBERING_TYPES.map((type) => [
      type,
      { ...DEFAULT_DOCUMENT_NUMBERING[type] },
    ]),
  ) as Record<DocumentNumberingType, DocumentNumberingConfig>;
}

/** Aplica la configuración de la 0601 (columnas de tenants) como base de invoice. */
function aplicarNotaEntrega0601(
  configs: Record<DocumentNumberingType, DocumentNumberingConfig>,
  data: Pick<TenantsNumberingRow, "invoice_code_prefix" | "invoice_code_padding"> | null | undefined,
): void {
  if (!data) return;
  if (data.invoice_code_prefix == null && data.invoice_code_padding == null) return;
  configs.invoice = normalizarConfiguracionDocumento("invoice", {
    prefix: data.invoice_code_prefix ?? undefined,
    padding:
      data.invoice_code_padding == null
        ? undefined
        : Number(data.invoice_code_padding),
  });
}

function aplicarConfiguracionDocumentos(
  configs: Record<DocumentNumberingType, DocumentNumberingConfig>,
  rows: TenantDocumentNumberingRow[] | null | undefined,
): void {
  if (!rows) return;
  for (const row of rows) {
    if (!esTipoDocumentoNumeracion(row.doc_type)) continue;
    configs[row.doc_type] = normalizarConfiguracionDocumento(row.doc_type, {
      prefix: row.prefix ?? undefined,
      padding: Number(row.padding ?? DEFAULT_DOCUMENT_NUMBERING[row.doc_type].padding),
    });
  }
}

/**
 * Configuración de numeración de todos los tipos del tenant. Si la tabla
 * `tenant_document_numbering` todavía no existe (0603 en espera), mantiene la
 * configuración propia de la nota de entrega que ya guardaba la 0601 en
 * `tenants.invoice_code_prefix/padding`; el resto cae a los defaults del mapa.
 */
export async function getDocumentNumberingForTenant(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<Record<DocumentNumberingType, DocumentNumberingConfig>> {
  const configs = defaultsByType();
  try {
    const [docsRes, tenantRes] = await Promise.all([
      supabase
        .from("tenant_document_numbering")
        .select("doc_type, prefix, padding")
        .eq("tenant_id", tenantId),
      supabase
        .from("tenants")
        .select("invoice_code_prefix, invoice_code_padding")
        .eq("id", tenantId)
        .maybeSingle<
          Pick<TenantsNumberingRow, "invoice_code_prefix" | "invoice_code_padding">
        >(),
    ]);
    aplicarNotaEntrega0601(configs, tenantRes.data);
    if (!docsRes.error && docsRes.data) {
      aplicarConfiguracionDocumentos(
        configs,
        docsRes.data as TenantDocumentNumberingRow[],
      );
    }
  } catch {
    // Migración pendiente o lectura caída: defaults (o NT/4 de la 0601 si se pudo leer).
  }
  return configs;
}

/**
 * Configuración de la nota de entrega (tipo `invoice`) de un tenant.
 * Compatibilidad con SDD-0728.
 */
export async function getInvoiceNumberingForTenant(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<DocumentNumberingConfig> {
  const configs = await getDocumentNumberingForTenant(supabase, tenantId);
  return configs.invoice;
}

export async function getInvoiceNumberingForCurrentTenant(
  supabase: SupabaseClient,
): Promise<DocumentNumberingConfig> {
  const tenantId = await resolveTenantId(supabase);
  if (!tenantId) return DEFAULT_DOCUMENT_NUMBERING.invoice;
  return getInvoiceNumberingForTenant(supabase, tenantId);
}

export async function getNumberingOverview(
  supabase: SupabaseClient,
): Promise<NumberingOverview> {
  const tenantId = await resolveTenantId(supabase);
  const defaultConfigs = defaultsByType();

  const emptyDocumentos = DOCUMENT_NUMBERING_CATALOG.map((item) => ({
    type: item.type,
    label: item.label,
    source: item.source,
    config: { ...item.defaultConfig },
    next: null,
  }));

  const empty: NumberingOverview = {
    formats: NUMBERING_CATALOG.map((c) => ({
      label: c.label,
      format: c.format,
      next: null,
      source: c.source,
    })),
    legends: { footer: "", terms: "" },
    documentos: emptyDocumentos,
    notasEntrega: defaultConfigs.invoice,
    proximoNotaEntrega: null,
  };
  if (!tenantId) return empty;

  // Previews en vivo (seguros: SELECT max+1, no consumen correlativo) +
  // leyendas del tenant + configuración por tipo, en paralelo.
  const [
    quoteRes,
    salesOrderRes,
    dispatchRes,
    invoiceRes,
    purchaseRes,
    receiptRes,
    paymentRes,
    tenantRes,
    numberingRes,
  ] = await Promise.all([
    supabase.rpc("next_estimate_code", { p_tenant_id: tenantId }),
    supabase.rpc("next_sales_order_code", { p_tenant_id: tenantId }),
    supabase.rpc("next_dispatch_order_code", { p_tenant_id: tenantId }),
    supabase.rpc("next_invoice_code", { p_tenant_id: tenantId }),
    supabase.rpc("next_purchase_order_code", { p_tenant_id: tenantId }),
    supabase.rpc("next_receipt_code", { p_tenant_id: tenantId }),
    supabase.rpc("next_payment_order_code", { p_tenant_id: tenantId }),
    supabase
      .from("tenants")
      .select(
        "invoice_footer_text, invoice_terms_text, invoice_code_prefix, invoice_code_padding",
      )
      .eq("id", tenantId)
      .maybeSingle<
        Pick<
          TenantsNumberingRow,
          | "invoice_footer_text"
          | "invoice_terms_text"
          | "invoice_code_prefix"
          | "invoice_code_padding"
        >
      >(),
    supabase
      .from("tenant_document_numbering")
      .select("doc_type, prefix, padding")
      .eq("tenant_id", tenantId),
  ]);

  const configs = defaultsByType();
  aplicarNotaEntrega0601(configs, tenantRes.data);
  if (!numberingRes.error && numberingRes.data) {
    aplicarConfiguracionDocumentos(
      configs,
      numberingRes.data as TenantDocumentNumberingRow[],
    );
  }

  const codeOf = (res: { data: unknown; error: unknown }): string | null =>
    !res.error && typeof res.data === "string" ? res.data : null;

  const nextByType: Record<DocumentNumberingType, string | null> = {
    quote: codeOf(quoteRes),
    sales_order: codeOf(salesOrderRes),
    dispatch_order: codeOf(dispatchRes),
    invoice: codeOf(invoiceRes),
    purchase_order: codeOf(purchaseRes),
    payment_receipt: codeOf(receiptRes),
    supplier_payment: codeOf(paymentRes),
  };

  const documentos = DOCUMENT_NUMBERING_CATALOG.map((item) => ({
    type: item.type,
    label: item.label,
    source: item.source,
    config: configs[item.type],
    next: nextByType[item.type],
  }));

  const formats: NumberingFormat[] = NUMBERING_CATALOG.map((c) => ({
    label: c.label,
    format: c.format,
    next: null,
    source: c.source,
  }));

  return {
    formats,
    legends: {
      footer: tenantRes.data?.invoice_footer_text ?? "",
      terms: tenantRes.data?.invoice_terms_text ?? "",
    },
    documentos,
    notasEntrega: configs.invoice,
    proximoNotaEntrega: nextByType.invoice,
  };
}
