/**
 * Facturación — lista de facturas (SDD-0021).
 *
 * Reemplaza el placeholder EmptyState. Server component que fetchea facturas
 * con filtros desde searchParams, los KPIs agregados y el flag iva_enabled
 * del tenant, y delega la UI interactiva al FacturacionClient.
 */

import { createClient } from "@/lib/db/server";
import {
  invoiceKpis,
  listInvoicePage,
} from "@/lib/studio/invoice-queries";
import { getFiscalSettingsSafe } from "@/lib/studio/fiscal/queries";
import { FacturacionClient } from "./_components/FacturacionClient";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { parseInvoiceListState } from '@/lib/studio/invoice-list-page';

export const metadata = { title: "Facturación" };

export default async function FacturacionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // SDD-0624: el gate va también en la página, no sólo en el layout: un
  // layout compartido no se vuelve a ejecutar en la navegación parcial.
  await requireModuleView("invoices");

  const rawParams = await searchParams;
  const filters = parseInvoiceListState(rawParams);

  const supabase = await createClient();

  // La RPC pagina después de filtrar; sus conteos no salen de las filas visibles.
  // Los KPI conservan la población financiera completa y su API anterior.
  const [result, kpis, ivaRow, fiscal] = await Promise.all([
    listInvoicePage(supabase, filters),
    invoiceKpis(supabase, true),
    supabase.from("tenants").select("iva_enabled").maybeSingle(),
    getFiscalSettingsSafe(supabase),
  ]);

  const ivaOn = (ivaRow.data as { iva_enabled?: boolean } | null)?.iva_enabled ?? false;

  return (
    <FacturacionClient
      invoices={result.invoices}
      filters={filters}
      kpis={kpis}
      counts={result.counts}
      pagination={{ page: result.page, pageSize: result.pageSize, total: result.total, today: result.today }}
      ivaOn={ivaOn}
      fiscalModuleEnabled={fiscal.fiscal_module_enabled}
      defaultIvaMode={fiscal.default_invoice_iva_mode}
      ivaRateGeneral={fiscal.iva_rate_general}
    />
  );
}
