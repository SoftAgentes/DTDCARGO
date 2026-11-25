/**
 * Helpers de query reutilizables para el módulo Facturación (SDD-0021).
 *
 * RLS filtra por tenant_id automáticamente.
 *
 * SDD-0465 · Las facturas con `deleted_at` NO se leen desde acá. La RLS de
 * equipo dejó de filtrarlas a propósito (0230: el `deleted_at is null` en el
 * USING de una policy FOR ALL bloqueaba el propio soft delete), así que el
 * filtro vive en cada lector. No existe vista de papelera para facturas: una
 * borrada no se lista, no se abre por código y no suma a ningún KPI.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { validezImportesPantalla, leerImportePantalla } from "@/lib/shared/importe-pantalla";
import { saldoDisponiblePantalla } from "@/lib/shared/importe-pantalla";
import { resumenMonetarioPantalla, type DocumentoMonetarioPantalla, type ResumenMonetarioPantalla } from "@/lib/shared/resumen-monetario-pantalla";
import { fetchAllPaged } from "@/lib/db/paginate";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { INVOICE_PAGE_SIZE, invoiceTabTotal, type InvoiceListState, type InvoicePageMeta } from './invoice-list-page';
import {
  computeBalance,
  isInvoiceIvaMode,
  isOverdue,
  lineShipmentCode,
  type Invoice,
  type InvoiceStatus,
} from "./invoice-types";

/** Tab del listado. Mapea a los filtros visuales del header. */
export type InvoiceTab = "all" | "pending" | "overdue" | "paid";

export type InvoiceFilters = {
  tab?: InvoiceTab;
  q?: string;
  clientMarkbox?: string;
};

const INVOICE_COLUMNS =
  "id, tenant_id, invoice_code, client_markbox, client_name, client_rif, client_doc_kind, shipment_id, shipment_code, currency, fx_rate, iva_rate, iva_mode, base_amount, iva_amount, total_amount, status, issued_at, due_date, paid_amount, last_payment_at, lines, notes, created_at, updated_at, deleted_at";

/** Coacciona los campos numéricos (Supabase devuelve numeric como string). */
function coerce(row: Record<string, unknown>): Invoice {
  const num = (v: unknown): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const numOrNull = (v: unknown): number | null => {
    if (v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const lines = Array.isArray(row.lines)
    ? (row.lines as Invoice["lines"]).map((l) => {
      const line = {
        validezImportesPantalla: { precio: leerImportePantalla(l.unitPrice) !== null, cantidad: leerImportePantalla(l.qty) !== null },
        desc: String((l as { desc?: unknown }).desc ?? ""),
        qty: num((l as { qty?: unknown }).qty),
        unitPrice: num((l as { unitPrice?: unknown }).unitPrice),
      };
      // SDD-0555 · sin esto el drawer nunca ve el embarque de la línea.
      const shipmentCode = lineShipmentCode(
        (l as { shipmentCode?: unknown }).shipmentCode,
      );
      return shipmentCode ? { ...line, shipmentCode } : line;
    })
    : [];

  return {
    ...(row as unknown as Invoice),
    validezImportesPantalla: validezImportesPantalla(row),
    fx_rate: numOrNull(row.fx_rate),
    iva_rate: num(row.iva_rate),
    iva_mode: isInvoiceIvaMode(row.iva_mode) ? row.iva_mode : null,
    base_amount: num(row.base_amount),
    iva_amount: num(row.iva_amount),
    total_amount: num(row.total_amount),
    paid_amount: num(row.paid_amount),
    lines,
  };
}

/**
 * Lista facturas con filtros.
 *
 * `tab` se resuelve client-side porque `pending`/`overdue` dependen de
 * `due_date < today` y de `balance > 0`, que no son columnas directas.
 * Conserva su cap histórico de 200 para otros llamadores. La pantalla paginada
 * usa listInvoicePage; no usar esta muestra para sus conteos completos.
 */
export async function listInvoices(
  supabase: SupabaseClient,
  filters: InvoiceFilters = {},
): Promise<Invoice[]> {
  let query = supabase
    .from("invoices")
    .select(INVOICE_COLUMNS)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(200);

  if (filters.clientMarkbox) {
    query = query.eq("client_markbox", filters.clientMarkbox);
  }

  if (filters.q && filters.q.trim()) {
    const q = filters.q.trim().replace(/[,()]/g, " ").replace(/\s+/g, " ").trim();
    query = query.or(
      [
        `invoice_code.ilike.%${q}%`,
        `client_name.ilike.%${q}%`,
        `client_markbox.ilike.%${q}%`,
        `shipment_code.ilike.%${q}%`,
      ].join(","),
    );
  }

  const { data, error } = await query;
  if (error) throw error;

  const rows = ((data as Record<string, unknown>[] | null) ?? []).map(coerce);
  return filterByTab(rows, filters.tab ?? "all");
}

/** Aplica el filtro de tab in-memory (deriva vencidas y por-cobrar). */
export function filterByTab(rows: Invoice[], tab: InvoiceTab): Invoice[] {
  if (tab === "all") return rows;
  if (tab === "paid") return rows.filter((i) => i.status === "pagada");
  if (tab === "overdue") return rows.filter((i) => isOverdue(i));
  // pending = con saldo, no vencidas, no anuladas (vencidas tienen su propio tab)
  return rows.filter(
    (i) =>
      computeBalance(i) > 0 &&
      i.status !== "anulada" &&
      i.status !== "pagada" &&
      !isOverdue(i),
  );
}

/** Counts por tab para los tabs del header (sobre el set ya cargado). */
export function tabCounts(rows: Invoice[]): Record<InvoiceTab, number> {
  return {
    all: rows.length,
    pending: filterByTab(rows, "pending").length,
    overdue: filterByTab(rows, "overdue").length,
    paid: filterByTab(rows, "paid").length,
  };
}

export type InvoiceListPage = InvoicePageMeta & { invoices: Invoice[]; counts: Record<InvoiceTab, number> };

/** Lectura separada del legado: una página y conteos completos en la misma instantánea SQL. */
export async function listInvoicePage(supabase: SupabaseClient, filters: InvoiceListState, today = fechaCaracas()): Promise<InvoiceListPage> {
  const { data, error } = await supabase.rpc('studio_invoice_page', {
    p_q: filters.q ?? null, p_client: filters.clientMarkbox ?? null,
    p_tab: filters.tab ?? 'all', p_sort: filters.sort, p_direction: filters.direction,
    p_page: filters.page, p_page_size: INVOICE_PAGE_SIZE, p_today: today,
  });
  // No degradar a las primeras 200 facturas si falta la migración o falla RLS.
  if (error) throw error;
  const result = data as { rows?: unknown; counts?: Partial<Record<InvoiceTab, unknown>>; total?: unknown; page?: unknown; pageSize?: unknown } | null;
  const integer = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  if (!result || !Array.isArray(result.rows) || !result.counts || !integer(result.page) || result.page < 1 || result.pageSize !== INVOICE_PAGE_SIZE || !integer(result.total)) throw new Error('La página de facturas no tiene un resultado válido.');
  const counts = result.counts;
  if (!(['all', 'pending', 'overdue', 'paid'] as const).every(tab => integer(counts[tab]))) throw new Error('Los conteos de facturas no están disponibles.');
  const validatedCounts = counts as Record<InvoiceTab, number>;
  if (Object.values(validatedCounts).some(count => count > validatedCounts.all)) throw new Error('Los conteos de facturas superan la población del filtro.');
  const lastPage = Math.max(1, Math.ceil(result.total / INVOICE_PAGE_SIZE));
  if (result.total !== invoiceTabTotal(validatedCounts, filters.tab) || result.page > lastPage || result.rows.length !== Math.min(INVOICE_PAGE_SIZE, Math.max(0, result.total - (result.page - 1) * INVOICE_PAGE_SIZE))) throw new Error('La página y los conteos de facturas no coinciden.');
  if (result.rows.some(row => !row || typeof row !== 'object' || typeof row.id !== 'string' || row.deleted_at !== null)) throw new Error('La página contiene una factura no válida.');
  return { invoices: result.rows.map(row => coerce(row as Record<string, unknown>)), counts: validatedCounts, total: result.total, page: result.page, pageSize: INVOICE_PAGE_SIZE, today };
}

export async function getInvoiceByCode(
  supabase: SupabaseClient,
  code: string,
): Promise<Invoice | null> {
  const { data, error } = await supabase
    .from("invoices")
    .select(INVOICE_COLUMNS)
    .eq("invoice_code", code)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    if (error.code === "PGRST116") return null;
    throw error;
  }
  if (!data) return null;
  return coerce(data as Record<string, unknown>);
}

export type InvoiceKpis = {
  presentacionMonetaria?: Record<"billedYtd" | "outstanding" | "overdue", ResumenMonetarioPantalla>;
  importesPantallaValidos?: { billedYtd: boolean; outstanding: boolean; overdue: boolean };
  billedYtd: number;
  outstanding: number;
  overdue: number;
};

/**
 * KPIs agregados por tenant para las 3 cards del header.
 * - billedYtd: total facturado en el año (emitidas; excluye anuladas/borrador)
 * - outstanding: saldo por cobrar (balance > 0, excluye anuladas)
 * - overdue: saldo de facturas vencidas
 *
 * Se calcula in-memory sobre las facturas vivas del tenant (RLS) porque
 * `overdue` depende de `due_date < today` y `outstanding` de `balance`.
 */
export async function invoiceKpis(
  supabase: SupabaseClient,
  incluirPresentacion = false,
): Promise<InvoiceKpis> {
  // Paginado: los KPI de facturación (por cobrar, vencido) salen de sumar
  // estas filas. Es la fuente que reusan el tablero y el flujo de caja.
  // Sin las borradas (SDD-0465): una factura eliminada no es saldo por cobrar.
  const { rows: data, complete } = await fetchAllPaged<Record<string, unknown>>(
    (d, h) =>
      supabase
        .from("invoices")
        .select(
          "status, due_date, issued_at, total_amount, paid_amount, created_at, currency, fx_rate",
        )
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(d, h),
  );
  if (!complete) {
    throw new Error("Las facturas superan el tope de lectura para los KPI.");
  }


  const rows = ((data as Record<string, unknown>[] | null) ?? []).map((r) => ({
    validezImportesPantalla: validezImportesPantalla(r),
    status: r.status as InvoiceStatus,
    due_date: (r.due_date as string | null) ?? null,
    issued_at: (r.issued_at as string | null) ?? null,
    total_amount: Number(r.total_amount) || 0,
    paid_amount: Number(r.paid_amount) || 0,
    created_at: (r.created_at as string | null) ?? null,
  }));

  const year = new Date().getFullYear();
  let billedYtd = 0;
  let outstanding = 0;
  let overdue = 0;

  for (const r of rows) {
    if (r.status === "anulada") continue;
    const balance = r.total_amount - r.paid_amount;

    // Facturado YTD: facturas con fecha de emisión (o creación) en el año
    // actual, que no son borrador.
    const refDate = r.issued_at ?? r.created_at;
    if (
      r.status !== "borrador" &&
      refDate &&
      Number(refDate.slice(0, 4)) === year
    ) {
      billedYtd += r.total_amount;
    }

    if (balance > 0 && r.status !== "borrador") {
      outstanding += balance;
      if (isOverdue({ due_date: r.due_date, status: r.status })) {
        overdue += balance;
      }
    }
  }

  const invalidas = rows.filter(r => r.status !== "anulada" && r.status !== "borrador" && (!r.validezImportesPantalla.total || !r.validezImportesPantalla.pagado));
  const validez = {
    billedYtd: !rows.some(r => r.status !== "anulada" && r.status !== "borrador" && Number((r.issued_at ?? r.created_at)?.slice(0, 4)) === year && !r.validezImportesPantalla.total),
    outstanding: invalidas.length === 0,
    overdue: !invalidas.some(r => isOverdue(r)),
  };
  const round2 = (n: number) =>
    Math.round((n + Number.EPSILON) * 100) / 100;
  return {
    billedYtd: round2(billedYtd),
    ...(incluirPresentacion ? { presentacionMonetaria: resumenesFacturacion(data, year) } : {}),
    ...(!validez.billedYtd || !validez.outstanding || !validez.overdue ? { importesPantallaValidos: validez } : {}),
    outstanding: round2(outstanding),
    overdue: round2(overdue),
  };
}

/** Misma población del KPI; DTO separado de los importes canónicos de caja. */
function resumenesFacturacion(rows: Record<string, unknown>[], year: number) {
  const grupos: Record<"billedYtd" | "outstanding" | "overdue", DocumentoMonetarioPantalla[]> = {
    billedYtd: [], outstanding: [], overdue: [],
  };
  for (const row of rows) {
    const invoice = coerce(row);
    if (invoice.status === "anulada") continue;
    const documento = { currency: invoice.currency, rate: row.fx_rate as number | string | null };
    const fecha = invoice.issued_at ?? invoice.created_at;
    if (invoice.status !== "borrador" && fecha && Number(fecha.slice(0, 4)) === year) {
      grupos.billedYtd.push({ ...documento, amount: row.total_amount });
    }
    if (invoice.status === "borrador") continue;
    const balance = saldoDisponiblePantalla(invoice) ? computeBalance(invoice) : null;
    if (balance !== null && balance <= 0) continue;
    grupos.outstanding.push({ ...documento, amount: balance });
    if (isOverdue(invoice)) grupos.overdue.push({ ...documento, amount: balance });
  }
  return {
    billedYtd: resumenMonetarioPantalla(grupos.billedYtd),
    outstanding: resumenMonetarioPantalla(grupos.outstanding),
    overdue: resumenMonetarioPantalla(grupos.overdue),
  };
}

export function parseInvoiceFiltersFromSearchParams(
  raw: Record<string, string | string[] | undefined>,
): InvoiceFilters {
  const single = (k: string): string | undefined => {
    const v = raw[k];
    if (Array.isArray(v)) return v[0];
    return v;
  };

  const tabRaw = single("tab");
  const tab: InvoiceTab =
    tabRaw === "pending" ||
      tabRaw === "overdue" ||
      tabRaw === "paid"
      ? tabRaw
      : "all";

  return {
    tab,
    q: single("q") || undefined,
    clientMarkbox: single("client") || undefined,
  };
}
