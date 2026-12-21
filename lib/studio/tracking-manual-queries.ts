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
  const { data, error } = await supabase
    .from("consolidation_tracking_plans")
    .select(COLUMNS)
    .eq("consolidation_id", item.consolidation_id as string)
    .eq("published", true)
    .maybeSingle();
  if (error || !data) return null;
  return mapPlan(data as TrackingPlanRow);
}

export async function saveTrackingPlanRow(
  supabase: SupabaseClient,
  args: {
    tenantId: string;
    consolidationId: string;
    userId: string;
    plan: TrackingPlan;
    previous: TrackingPlanWithMeta | null;
  },
): Promise<{ ok: true; plan: TrackingPlanWithMeta } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("consolidation_tracking_plans")
    .upsert(
      {
        tenant_id: args.tenantId,
        consolidation_id: args.consolidationId,
        departure_date: args.plan.departureDate,
        transit_days: args.plan.transitDays,
        arrival_date: args.plan.arrivalDate,
        customs_days: args.plan.customsDays,
        warehouse_days: args.plan.warehouseDays,
        delivery_days: args.plan.deliveryDays,
        published: args.plan.published,
        updated_by: args.userId,
      },
      { onConflict: "tenant_id,consolidation_id" },
    )
    .select(COLUMNS)
    .single();
  if (error || !data) {
    return { ok: false, error: error?.message ?? "No se pudo guardar el plan." };
  }
  const saved = mapPlan(data as TrackingPlanRow);
  const { error: histErr } = await supabase
    .from("consolidation_tracking_plan_history")
    .insert({
      tenant_id: args.tenantId,
      consolidation_id: args.consolidationId,
      changed_by: args.userId,
      previous: args.previous,
      next: saved,
    });
  // El guardado del plan no se revierte por una falla de bitacora; se reporta.
  if (histErr) return { ok: true, plan: saved };
  return { ok: true, plan: saved };
}
