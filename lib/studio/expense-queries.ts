import { caracasDayBounds, caracasMonthBounds } from "@/lib/shared/fechas-caracas";
/**
 * Queries del módulo Expenses · gastos rápidos del Mobile ERP.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPaged } from "@/lib/db/paginate";
import { ultimaTasa } from "./fx-rates";
import { leerContenedoresDeEmbarques } from "./embarques-contenedores-queries";
import { rotuloDeContenedor } from "./embarques-contenedores";
import type { ShipmentService } from "./shipment-types";
import { EXPENSE_CATEGORY_ACCOUNT_CODE } from "./expense-types";
import type {
  Expense,
  ExpenseCategory,
  ExpenseScope,
} from "./expense-types";

const EXPENSE_COLUMNS =
  "id, tenant_id, user_id, expense_code, amount, currency, amount_usd, fx_rate, category, scope, method, shipment_id, note, location, billable, receipt_path, receipt_document_id, account_id, occurred_at, created_at, updated_at, deleted_at";

const CONTAINER_COLUMNS = ", expense_consolidation_id, expense_client_id";
const SETTLEMENT_COLUMNS = ", supplier_id, supplier_bill_id, billing_mode, bank_account_id";

/** En una instalación anterior el formulario general queda deshabilitado. */
export async function expenseContainerSchemaAvailable(supabase: SupabaseClient): Promise<boolean> {
  const { error } = await supabase.from("expenses").select("expense_consolidation_id, expense_client_id").limit(0);
  return !error;
}

/** SDD-0739: columnas aditivas de liquidación (migración 0604) disponibles. */
export async function expenseSettlementSchemaAvailable(supabase: SupabaseClient): Promise<boolean> {
  const { error } = await supabase.from("expenses").select("supplier_id, supplier_bill_id, billing_mode, bank_account_id").limit(0);
  return !error;
}

function settlementColumns(available: boolean): string {
  return available ? SETTLEMENT_COLUMNS : "";
}

/**
 * Resuelve la cuenta del plan a la que se imputa un gasto, según su categoría
 * (mapeo EXPENSE_CATEGORY_ACCOUNT_CODE → code → account.id del tenant). Devuelve
 * null si el tenant no sembró esa cuenta (graceful). SDD-0077.
 */
export async function resolveExpenseAccountId(
  supabase: SupabaseClient,
  tenantId: string,
  category: ExpenseCategory,
): Promise<string | null> {
  const code = EXPENSE_CATEGORY_ACCOUNT_CODE[category];
  if (!code) return null;
  const { data, error } = await supabase
    .from("accounts")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("code", code)
    .eq("is_postable", true)
    .maybeSingle<{ id: string }>();
  if (error || !data) return null;
  return data.id;
}

/** Mis gastos · ordenados por occurred_at desc. RLS filtra por user_id. */
export async function listMyExpenses(
  supabase: SupabaseClient,
  opts: { limit?: number; sinceDays?: number } = {},
): Promise<Expense[]> {
  const limit = opts.limit ?? 100;
  const settlement = await expenseSettlementSchemaAvailable(supabase);
  let query = supabase
    .from("expenses")
    .select(EXPENSE_COLUMNS + settlementColumns(settlement))
    .is("deleted_at", null)
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (opts.sinceDays != null) {
    const since = new Date(
      Date.now() - opts.sinceDays * 24 * 60 * 60 * 1000,
    ).toISOString();
    query = query.gte("occurred_at", since);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as Expense[] | null) ?? [];
}


/**
 * Genera signed URLs para todos los expenses con receipt_path.
 * TTL 1h. Devuelve un map { receipt_path: signed_url }.
 * Pensado para uso server-side en el page que monta el Mobile ERP.
 */
export async function signReceiptUrls(
  supabase: SupabaseClient,
  expenses: Pick<Expense, "receipt_path">[],
  ttlSeconds = 60 * 60,
): Promise<Record<string, string>> {
  const paths = expenses
    .map((e) => e.receipt_path)
    .filter((p): p is string => !!p);
  if (paths.length === 0) return {};

  const { data, error } = await supabase.storage
    .from("expense-receipts")
    .createSignedUrls(paths, ttlSeconds);

  if (error || !data) return {};

  const out: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      out[item.path] = item.signedUrl;
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────
// Módulo web /studio/gastos (SDD-0039) · vista tenant-wide
// ─────────────────────────────────────────────────────────────

export interface ExpenseFilters {
  scope: ExpenseScope;
  /** Mes en formato 'YYYY-MM'. Si undefined, mes actual. */
  month?: string;
  search?: string;
}

/** Rango [inicio, fin) ISO de un mes 'YYYY-MM' (o mes actual). */
function monthRange(month?: string): { start: string; end: string } {
  return caracasMonthBounds(month);
}

/**
 * Gastos del tenant filtrados por scope + mes + search. RLS (policies
 * expenses_cn_team / expenses_ve_accounting de 0074) decide qué ve cada rol.
 */
export async function listTenantExpenses(
  supabase: SupabaseClient,
  filters: ExpenseFilters,
): Promise<Expense[]> {
  const { start, end } = monthRange(filters.month);
  const [settlement, container] = await Promise.all([
    expenseSettlementSchemaAvailable(supabase),
    expenseContainerSchemaAvailable(supabase),
  ]);
  let query = supabase
    .from("expenses")
    .select<string, Expense>(
      EXPENSE_COLUMNS
        + settlementColumns(settlement)
        // SDD-0739: el cliente y la dimensión de contenedor también se leen en
        // shipment/external para conservar el tercero al editar.
        + (container ? CONTAINER_COLUMNS : ""),
    )
    .is("deleted_at", null)
    .eq("scope", filters.scope)
    .gte("occurred_at", start)
    .lt("occurred_at", end)
    .order("occurred_at", { ascending: false })
    .limit(500);

  if (filters.search?.trim()) {
    const s = `%${filters.search.trim()}%`;
    query = query.or(`expense_code.ilike.${s},note.ilike.${s},location.ilike.${s}`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export interface ExportRow extends Expense {
  shipment_code: string | null;
  container_ref?: string | null;
}

/**
 * Todos los gastos del mes (ambos scopes) + código de contenedor, para el
 * export CSV. Ordenado cronológico. RLS scopea al tenant/rol.
 */
export async function listMonthExpensesForExport(
  supabase: SupabaseClient,
  month?: string,
): Promise<ExportRow[]> {
  const { start, end } = monthRange(month);
  const containerAvailable = await expenseContainerSchemaAvailable(supabase);
  const settlementAvailable = await expenseSettlementSchemaAvailable(supabase);
  const containerSelect = containerAvailable ? CONTAINER_COLUMNS + ", consolidations(ref, container_no, notes)" : "";
  // Paginado: es el EXPORT de los gastos del mes. Un export corto se ve igual
  // que un mes tranquilo — nadie nota que faltan filas.
  const { rows: data, complete } = await fetchAllPaged<Record<string, unknown>>(
    (d, h) =>
      supabase
        .from("expenses")
        .select(EXPENSE_COLUMNS + settlementColumns(settlementAvailable) + ", shipments(code)" + containerSelect)
        .is("deleted_at", null)
        .gte("occurred_at", start)
        .lt("occurred_at", end)
        .order("occurred_at", { ascending: true })
        .order("id", { ascending: true })
        .range(d, h),
  );
  if (!complete) {
    throw new Error(
      "Los gastos del mes superan el tope de lectura; el export quedaría incompleto.",
    );
  }

  type Raw = Expense & {
    shipments: { code: string | null } | { code: string | null }[] | null;
    consolidations?:
      | { ref: string; container_no: string | null; notes: string | null }
      | { ref: string; container_no: string | null; notes: string | null }[]
      | null;
  };
  return ((data as unknown as Raw[] | null) ?? []).map((r) => {
    const ship = Array.isArray(r.shipments) ? r.shipments[0] : r.shipments;
    const cons = Array.isArray(r.consolidations) ? r.consolidations[0] : r.consolidations;
    const { shipments: _drop, consolidations: _container, ...rest } = r;
    void _drop;
    void _container;
    return {
      ...rest,
      shipment_code: ship?.code ?? null,
      // Nombre histórico de la propiedad; su contenido ya es el rótulo visible.
      container_ref: cons ? rotuloDeContenedor(cons) : null,
    };
  });
}

export interface ExpenseKpis {
  shipmentTotalUsd: number;
  containerTotalUsd: number;
  externalTotalUsd: number;
  count: number;
}

/** KPIs del mes · suma por scope usando amount_usd (ya normalizado). */
export async function computeExpenseKpis(
  supabase: SupabaseClient,
  month?: string,
): Promise<ExpenseKpis> {
  const { start, end } = monthRange(month);
  const { data, error } = await supabase
    .from("expenses")
    .select("scope, amount_usd")
    .is("deleted_at", null)
    .gte("occurred_at", start)
    .lt("occurred_at", end);
  if (error) throw error;

  const rows = (data as { scope: ExpenseScope; amount_usd: number }[] | null) ?? [];
  let shipmentTotalUsd = 0;
  let containerTotalUsd = 0;
  let externalTotalUsd = 0;
  for (const r of rows) {
    if (r.scope === "shipment") shipmentTotalUsd += Number(r.amount_usd);
    else if (r.scope === "container") containerTotalUsd += Number(r.amount_usd);
    else externalTotalUsd += Number(r.amount_usd);
  }
  return {
    shipmentTotalUsd: Math.round(shipmentTotalUsd),
    containerTotalUsd: Math.round(containerTotalUsd),
    externalTotalUsd: Math.round(externalTotalUsd),
    count: rows.length,
  };
}

export interface ShipmentPick {
  id: string;
  code: string;
  status: string;
  client_markbox?: string | null;
  client_name?: string | null;
  shipment_service?: ShipmentService | null;
}

export type ExpenseContainerPicker = {
  containers: { id: string; label: string }[];
  containerByShipment: Record<string, string>;
  shipmentAssignmentsAvailable?: boolean;
  clientsByContainer?: Record<string, { id: string; markbox: string }[]>;
};

/** El selector necesita los embarques vigentes, también los más antiguos del contenedor. */
export async function listShipmentsForPicker(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<ShipmentPick[]> {
  const { rows, complete } = await fetchAllPaged<ShipmentPick>((from, to) =>
    supabase
      .from("shipments")
      .select("id, code, status, client_markbox, client_name, shipment_service")
      .eq("tenant_id", tenantId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  if (!complete) throw new Error("No se pudo completar la lectura de embarques.");
  return rows;
}

/** Misma normalización de marcas de embarque que upper(btrim(...)) en 0580. */
function expenseClientMark(value: string | null | undefined): string {
  return (value ?? "").replace(/^ +| +$/g, "").toUpperCase();
}

function filasRotuloGastos(
  shipments: readonly ShipmentPick[],
  containerId: string,
  porEmbarque: Readonly<Record<string, string>>,
) {
  return shipments.flatMap((shipment) =>
    porEmbarque[shipment.id] === containerId && shipment.shipment_service
      ? [{
          shipment_service: shipment.shipment_service,
          client_markbox: shipment.client_markbox ?? null,
          client_name: shipment.client_name ?? null,
        }]
      : [],
  );
}

export async function listExpenseContainersForPicker(
  supabase: SupabaseClient,
  shipments: readonly ShipmentPick[] | null,
  tenantId: string | null,
  general = false,
): Promise<ExpenseContainerPicker | null> {
  if (!tenantId) return null;
  const data = shipments && await leerContenedoresDeEmbarques(supabase, shipments.map(({ id }) => id), tenantId);
  const shippingPicker = data && {
    containers: data.contenedores
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
      .map((container) => ({
        id: container.id,
        label: rotuloDeContenedor(
          container,
          filasRotuloGastos(shipments ?? [], container.id, data.porEmbarque),
        ),
      })),
    containerByShipment: data.porEmbarque,
  };
  if (!general) return shippingPicker;

  const marks = new Set(
    (shipments ?? []).filter(({ id }) => data?.porEmbarque[id])
      .map(({ client_markbox }) => expenseClientMark(client_markbox))
      .filter((mark) => mark && mark !== "DTD-0000"),
  );
  try {
    const [containers, clients] = await Promise.all([
      fetchAllPaged<{ id: string; ref: string; container_no: string | null; notes: string | null }>(
        (from, to) => supabase.from("consolidations").select("id, ref, container_no, notes")
          .eq("tenant_id", tenantId).is("deleted_at", null).order("created_at", { ascending: false }).order("id").range(from, to),
      ),
      // La sesión también puede leer su propia ficha de Portal. Limitamos al tenant
      // de Studio y leemos todas sus fichas vigentes para detectar marcas duplicadas.
      marks.size > 0 ? fetchAllPaged<{ id: string; markbox: string | null }>((from, to) =>
        supabase.from("clients").select("id, markbox").eq("tenant_id", tenantId).is("deleted_at", null)
          .is("merged_into_client_id", null).order("id").range(from, to),
      ).catch(() => ({ rows: [], complete: false })) : { rows: [], complete: true },
    ]);
    if (!containers.complete) return shippingPicker;
    const clientsByMark = new Map<string, { id: string; markbox: string } | null>();
    for (const client of clients.complete ? clients.rows : []) {
      const mark = expenseClientMark(client.markbox);
      if (marks.has(mark)) clientsByMark.set(mark, clientsByMark.has(mark) ? null : { id: client.id, markbox: mark });
    }
    const links = new Map<string, Map<string, { id: string; markbox: string }>>();
    for (const shipment of shipments ?? []) {
      const container = data?.porEmbarque[shipment.id];
      const client = clientsByMark.get(expenseClientMark(shipment.client_markbox));
      if (!container || !client) continue;
      const group = links.get(container) ?? new Map();
      group.set(client.id, client);
      links.set(container, group);
    }
    return {
      containers: containers.rows.map((row) => ({
        id: row.id,
        label: rotuloDeContenedor(
          row,
          filasRotuloGastos(shipments ?? [], row.id, data?.porEmbarque ?? {}),
        ),
      })),
      shipmentAssignmentsAvailable: !!data,
      containerByShipment: data?.porEmbarque ?? {},
      clientsByContainer: Object.fromEntries([...links].map(([container, group]) =>
        [container, [...group.values()].sort((a, b) => a.markbox.localeCompare(b.markbox))],
      )),
    };
  } catch {
    return shippingPicker;
  }
}

/**
 * La última tasa del tenant para un par (prefill del drawer). SDD-0569: sale de
 * `fx_rates` (0495), no de `tenant_fx_history`; `setAt` es su fecha de valor.
 */
export async function getLastFxRate(
  supabase: SupabaseClient,
  currencyPair: string,
): Promise<{ rate: number; setAt: string } | null> {
  const moneda = currencyPair === "VES/USD" ? "VES" : currencyPair === "CNY/USD" ? "CNY" : null;
  if (!moneda) return null;
  const ultima = await ultimaTasa(supabase, moneda);
  return ultima ? { rate: ultima.rate, setAt: ultima.validOn } : null;
}

export async function sumMyExpensesTodayUsd(
  supabase: SupabaseClient,
): Promise<{ total: number; count: number }> {
  const { start, end } = caracasDayBounds();

  const { data, error } = await supabase
    .from("expenses")
    .select("amount_usd")
    .is("deleted_at", null)
    .gte("occurred_at", start)
    .lt("occurred_at", end);

  if (error) throw error;

  // SDD-0572: cada gasto guarda su `amount_usd` con la tasa del día en que se
  // cargó (antes se recalculaba con 36 y 7,18 fijos).
  const rows = (data as { amount_usd: number | string | null }[] | null) ?? [];
  const total = rows.reduce((s, r) => s + (Number(r.amount_usd) || 0), 0);
  return { total: Math.round(total), count: rows.length };
}
