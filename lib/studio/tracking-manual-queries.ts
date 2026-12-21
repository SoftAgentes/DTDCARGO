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
