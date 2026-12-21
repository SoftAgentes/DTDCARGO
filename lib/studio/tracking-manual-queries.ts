/**
 * SDD-0721 - lecturas y escrituras del plan manual de seguimiento.
 * Las funciones reciben el cliente Supabase; RLS filtra por tenant en Studio.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TrackingPlan, TrackingPlanWithMeta } from "./tracking-manual";

export type TrackingPlanRow = {
  id: string;
  tenant_id: string;
  consolidation_id: string;
  departure_date: string | null;
  transit_days: number | null;
  arrival_date: string | null;
  customs_days: number;
  warehouse_days: number;
  delivery_days: number;
  published: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

const COLUMNS =
  "id, tenant_id, consolidation_id, departure_date, transit_days, arrival_date, customs_days, warehouse_days, delivery_days, published, updated_by, created_at, updated_at";

function mapPlan(r: TrackingPlanRow): TrackingPlanWithMeta {
  return {
    departureDate: r.departure_date ?? null,
    transitDays: r.transit_days ?? null,
    arrivalDate: r.arrival_date ?? null,
    customsDays: Number(r.customs_days),
    warehouseDays: Number(r.warehouse_days),
    deliveryDays: Number(r.delivery_days),
    published: r.published === true,
    updatedAt: r.updated_at ?? null,
  };
}

export async function listTrackingPlans(
  supabase: SupabaseClient,
  consolidationIds: readonly string[],
): Promise<Record<string, TrackingPlanWithMeta>> {
  const ids = [...new Set(consolidationIds.filter(Boolean))];
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from("consolidation_tracking_plans")
    .select(COLUMNS)
    .in("consolidation_id", ids);
  if (error) return {};
  const out: Record<string, TrackingPlanWithMeta> = {};
  for (const row of (data ?? []) as TrackingPlanRow[]) {
    out[row.consolidation_id] = mapPlan(row);
  }
  return out;
}

export async function getTrackingPlan(
  supabase: SupabaseClient,
  consolidationId: string,
): Promise<TrackingPlanWithMeta | null> {
  const { data, error } = await supabase
    .from("consolidation_tracking_plans")
    .select(COLUMNS)
    .eq("consolidation_id", consolidationId)
    .maybeSingle();
  if (error || !data) return null;
  return mapPlan(data as TrackingPlanRow);
}

/**
 * Plan publicado de UN envio ya verificado como propio por el caller.
 * No devuelve el id de consolidacion ni otra referencia del contenedor.
 */
export async function getPublishedTrackingPlanForShipment(
  supabase: SupabaseClient,
  shipmentId: string,
): Promise<TrackingPlanWithMeta | null> {
  const { data: item, error: itemErr } = await supabase
    .from("consolidation_items")
    .select("consolidation_id")
    .eq("shipment_id", shipmentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (itemErr || !item?.consolidation_id) return null;

  // Este cliente puede ser admin: la pertenencia del envío ya la verificó el
  // caller, pero el plan se acota igualmente por el tenant real del consolidado.
  const { data: consolidation, error: consolidationErr } = await supabase
    .from("consolidations")
    .select("id,tenant_id")
    .eq("id", item.consolidation_id as string)
    .is("deleted_at", null)
    .maybeSingle();
  if (consolidationErr || !consolidation?.tenant_id) return null;

  const { data, error } = await supabase
    .from("consolidation_tracking_plans")
    .select(COLUMNS)
    .eq("tenant_id", consolidation.tenant_id as string)
    .eq("consolidation_id", consolidation.id as string)
    .eq("published", true)
    .maybeSingle();
  if (error || !data) return null;
  return mapPlan(data as TrackingPlanRow);
}

/**
 * SDD-0730 - planes publicados para un lote de envíos ya verificados como
 * propios por el caller (portada y seguimiento agrupado). Misma cadena y mismo
 * corte que `getPublishedTrackingPlanForShipment`: envío → consolidación viva →
 * plan publicado del tenant real de esa consolidación. Devuelve solo fechas y
 * días, indexados por `shipment.id`; nunca identificadores del contenedor.
 *
 * Best-effort: cualquier error o lectura incompleta devuelve `{}` y la vista
 * conserva su comportamiento anterior.
 */
export async function listPublishedTrackingPlansForShipments(
  supabase: SupabaseClient,
  shipmentIds: readonly string[],
): Promise<Record<string, TrackingPlanWithMeta>> {
  const ids = [...new Set(shipmentIds.filter(Boolean))];
  if (ids.length === 0) return {};

  const { data: items, error: itemsErr } = await supabase
    .from("consolidation_items")
    .select("shipment_id, consolidation_id, created_at")
    .in("shipment_id", ids)
    .order("created_at", { ascending: false });
  if (itemsErr || !items?.length) return {};

  // Igual que la consulta individual: la asignación más reciente gana. Se
  // ordena también en JS para no depender del orden que devuelva el cliente.
  const ordenados = [...items].sort((a, b) =>
    String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")),
  );
  const consolidationByShipment = new Map<string, string>();
  for (const it of ordenados) {
    const sid = typeof it.shipment_id === "string" ? it.shipment_id : null;
    const cid = typeof it.consolidation_id === "string" ? it.consolidation_id : null;
    if (sid && cid && !consolidationByShipment.has(sid)) {
      consolidationByShipment.set(sid, cid);
    }
  }
  if (consolidationByShipment.size === 0) return {};

  const consolidationIds = [...new Set(consolidationByShipment.values())];
  const { data: consolidations, error: consolidationErr } = await supabase
    .from("consolidations")
    .select("id,tenant_id")
    .in("id", consolidationIds)
    .is("deleted_at", null);
  if (consolidationErr || !consolidations?.length) return {};

  const tenantByConsolidation = new Map<string, string>();
  for (const c of consolidations) {
    const id = typeof c.id === "string" ? c.id : null;
    const tenantId = typeof c.tenant_id === "string" ? c.tenant_id : null;
    if (id && tenantId) tenantByConsolidation.set(id, tenantId);
  }
  const validConsolidationIds = [...tenantByConsolidation.keys()];
  if (validConsolidationIds.length === 0) return {};

  const { data: plans, error: plansErr } = await supabase
    .from("consolidation_tracking_plans")
    .select(COLUMNS)
    .in("consolidation_id", validConsolidationIds)
    .in("tenant_id", [...new Set(tenantByConsolidation.values())])
    .eq("published", true);
  if (plansErr || !plans?.length) return {};

  const planByConsolidation = new Map<string, TrackingPlanWithMeta>();
  for (const row of plans as TrackingPlanRow[]) {
    // Mismo corte que la consulta individual: el plan pertenece al tenant real
    // de la consolidación, nunca a otro tenant con el mismo id.
    if (tenantByConsolidation.get(row.consolidation_id) !== row.tenant_id) continue;
    planByConsolidation.set(row.consolidation_id, mapPlan(row));
  }

  const out: Record<string, TrackingPlanWithMeta> = {};
  for (const [shipmentId, consolidationId] of consolidationByShipment) {
    const plan = planByConsolidation.get(consolidationId);
    if (plan) out[shipmentId] = plan;
  }
  return out;
}

export async function saveTrackingPlanRow(
  supabase: SupabaseClient,
  args: {
    consolidationId: string;
    plan: TrackingPlan;
  },
): Promise<{ ok: true; plan: TrackingPlanWithMeta } | { ok: false; error: string }> {
  // La RPC deriva tenant/autor de la sesión y hace plan + bitácora en una sola
  // transacción. No se aceptan tenant, autor ni snapshots desde el navegador.
  const { data, error } = await supabase
    .rpc("save_consolidation_tracking_plan", {
      p_consolidation_id: args.consolidationId,
      p_departure_date: args.plan.departureDate,
      p_transit_days: args.plan.transitDays,
      p_arrival_date: args.plan.arrivalDate,
      p_customs_days: args.plan.customsDays,
      p_warehouse_days: args.plan.warehouseDays,
      p_delivery_days: args.plan.deliveryDays,
      p_published: args.plan.published,
    })
    .single();
  if (error || !data) {
    return {
      ok: false,
      error: "No se pudo guardar el plan con su bitácora; no se aplicó ningún cambio.",
    };
  }
  return { ok: true, plan: mapPlan(data as TrackingPlanRow) };
}
