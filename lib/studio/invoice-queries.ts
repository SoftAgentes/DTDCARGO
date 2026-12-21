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
import { fetchAllPaged } from "@/lib/db/paginate";
import {
  computeBalance,
  isInvoiceIvaMode,
  isOverdue,
  lineShipmentCode,
  type Invoice,
  type InvoiceStatus,
} from "./invoice-types";
import {
  sumarEnDolares,
  type MontoConTasa,
  type SinTasaPorMoneda,
} from "@/lib/shared/montos-en-dolares";

/** Tab del listado. Mapea a los filtros visuales del header. */
export type InvoiceTab = "all" | "pending" | "overdue" | "paid";

export type InvoiceFilters = {
  tab?: InvoiceTab;
  q?: string;
  clientMarkbox?: string;
};

const INVOICE_COLUMNS =
  "id, tenant_id, invoice_code, client_markbox, client_name, client_rif, client_doc_kind, shipment_id, shipment_code, currency, fx_rate, fx_rate_source, fx_rate_valid_on, iva_rate, iva_mode, base_amount, iva_amount, total_amount, status, issued_at, due_date, paid_amount, last_payment_at, lines, notes, created_at, updated_at, deleted_at";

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
          ...(l.itemId ? { itemId: l.itemId, unit: l.unit } : {}),
          ...(l.subtotal ? { subtotal: true as const } : {}),
          ...(l.descuento ? { descuento: l.descuento } : {}),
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
 * El tenant casi nunca tiene > 200 facturas vivas a la vez (cap del query).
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
  /**
   * Facturado en el año, en USD (SDD-0687 §23): cada factura VES o CNY pasa a
   * dólares con SU tasa guardada (`fx_rate`); USD y USDT 1:1.
   */
  billedYtd: number;
  /** Saldo por cobrar en USD, con la tasa de cada factura. */
  outstanding: number;
  /** Saldo vencido en USD, con la tasa de cada factura. */
  overdue: number;
  /**
   * Lo que quedó FUERA de cada cifra por no tener tasa, en su moneda original
   * (aviso «Sin tasa»). Vacío si todo convirtió.
   */
  sinTasa: {
    billedYtd: SinTasaPorMoneda;
    outstanding: SinTasaPorMoneda;
    overdue: SinTasaPorMoneda;
  };
};

/**
 * KPIs agregados por tenant para las 3 cards del header.
 * - billedYtd: total facturado en el año (emitidas; excluye anuladas/borrador)
 * - outstanding: saldo por cobrar (balance > 0, excluye anuladas)
 * - overdue: saldo de facturas vencidas
 *
 * SDD-0687 §23 · todo en dólares: cada factura suma su equivalente en USD con
 * la tasa guardada en ella (conversor canónico). Una factura sin tasa no suma:
 * va a `sinTasa`, en su moneda, y la pantalla lo avisa. Nunca se usa la tasa
 * del día ni se suman bolívares como dólares.
 *
 * Se calcula in-memory sobre las facturas vivas del tenant (RLS) porque
 * `overdue` depende de `due_date < today` y `outstanding` de `balance`.
 */
export async function invoiceKpis(
  supabase: SupabaseClient,
): Promise<InvoiceKpis> {
  // Paginado: los KPI de facturación (por cobrar, vencido) salen de sumar
  // estas filas. Es la fuente que reusan el tablero y el flujo de caja.
  // Sin las borradas (SDD-0465): una factura eliminada no es saldo por cobrar.
  const { rows: data, complete } = await fetchAllPaged<Record<string, unknown>>(
    (d, h) =>
      supabase
        .from("invoices")
        .select(
          "status, currency, fx_rate, due_date, issued_at, total_amount, paid_amount, created_at",
        )
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(d, h),
  );
  if (!complete) {
    throw new Error("Las facturas superan el tope de lectura para los KPI.");
  }

  const rows = ((data as Record<string, unknown>[] | null) ?? []).map((r) => ({
    status: r.status as InvoiceStatus,
    currency: (r.currency as string | null) || "USD",
    fx_rate: (r.fx_rate as number | string | null) ?? null,
    due_date: (r.due_date as string | null) ?? null,
    issued_at: (r.issued_at as string | null) ?? null,
    total_amount: Number(r.total_amount) || 0,
    paid_amount: Number(r.paid_amount) || 0,
    created_at: (r.created_at as string | null) ?? null,
  }));

  const year = new Date().getFullYear();
  const billed: MontoConTasa[] = [];
  const outstanding: MontoConTasa[] = [];
  const overdue: MontoConTasa[] = [];

  for (const r of rows) {
    if (r.status === "anulada") continue;
    const balance = Math.round((r.total_amount - r.paid_amount) * 100) / 100;
    const conTasa = (amount: number): MontoConTasa => ({
      amount,
      currency: r.currency,
      fxRate: r.fx_rate,
    });

    // Facturado YTD: facturas con fecha de emisión (o creación) en el año
    // actual, que no son borrador.
    const refDate = r.issued_at ?? r.created_at;
    if (
      r.status !== "borrador" &&
      refDate &&
      Number(refDate.slice(0, 4)) === year
    ) {
      billed.push(conTasa(r.total_amount));
    }

    if (balance > 0 && r.status !== "borrador") {
      outstanding.push(conTasa(balance));
      if (isOverdue({ due_date: r.due_date, status: r.status })) {
        overdue.push(conTasa(balance));
      }
    }
  }

  const b = sumarEnDolares(billed);
  const o = sumarEnDolares(outstanding);
  const v = sumarEnDolares(overdue);
  return {
    billedYtd: b.usd,
    outstanding: o.usd,
    overdue: v.usd,
    sinTasa: {
      billedYtd: b.sinTasaPorMoneda,
      outstanding: o.sinTasaPorMoneda,
      overdue: v.sinTasaPorMoneda,
    },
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
