/**
 * SDD-0730 - fuente unica del plan manual publicado para las vistas del Portal.
 *
 * El detalle de envio ya resolvia el plan con `getPublishedTrackingPlanForShipment`
 * y `estimarSeguimientoManual`. Aca se reutiliza esa misma cadena para la
 * portada y el seguimiento agrupado, de modo que las tres vistas muestren las
 * mismas fechas del contenedor cuando Operaciones publico su plan.
 *
 * Sin plan publicado, o si el plan no aplica (p. ej. transporte terrestre), las
 * funciones devuelven el dato anterior sin inventar fechas.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShipmentService, ShipmentStatus } from "@/lib/shared/shipment-public";
import type { TrackingPlanWithMeta } from "@/lib/studio/tracking-manual";
import {
  getPublishedTrackingPlanForShipment,
  listPublishedTrackingPlansForShipments,
} from "@/lib/studio/tracking-manual-queries";
import type { PortalNextArrival } from "./portal-types";
import { estimarSeguimientoManual } from "./seguimiento-manual";

export type EnvioParaPlan = {
  id: string;
  status: ShipmentStatus;
  service: ShipmentService;
  /** Hitos reales del envío (`shipment_events`), igual que el detalle. */
  stepDates?: Partial<Record<ShipmentStatus, string>> | null;
};

/**
 * Portada: si el contenedor del proximo arribo tiene un plan publicado, la
 * entrega estimada sale de ese plan (misma regla que el detalle). Si no hay
 * plan aplicable se conserva la ETA heuristica anterior.
 */
export async function resolveNextArrivalWithPlan(
  admin: SupabaseClient,
  arrival: PortalNextArrival | null,
  ahoraIso?: string,
  stepDates?: Partial<Record<ShipmentStatus, string>> | null,
): Promise<PortalNextArrival | null> {
  if (!arrival) return null;
  let plan: TrackingPlanWithMeta | null = null;
  try {
    plan = await getPublishedTrackingPlanForShipment(admin, arrival.id);
  } catch {
    plan = null;
  }
  if (!plan) return arrival;
  const manual = estimarSeguimientoManual({
    plan,
    status: arrival.status,
    service: arrival.service,
    stepDates,
    ahoraIso,
  });
  if (!manual) return arrival;
  return { ...arrival, etaIso: manual.entregaIso };
}

/**
 * Seguimiento agrupado: devuelve la llegada estimada a puerto del plan por
 * `shipment.id`. Solo incluye envios con plan publicado y aplicable; el resto
 * queda fuera del mapa y conserva la ETA del zarpe.
 */
export async function planPortEtaByShipment(
  admin: SupabaseClient,
  shipments: readonly EnvioParaPlan[],
  ahoraIso?: string,
): Promise<Record<string, string | null>> {
  if (shipments.length === 0) return {};
  let plans: Record<string, TrackingPlanWithMeta> = {};
  try {
    plans = await listPublishedTrackingPlansForShipments(
      admin,
      shipments.map((s) => s.id),
    );
  } catch {
    plans = {};
  }
  const out: Record<string, string | null> = {};
  for (const shipment of shipments) {
    const plan = plans[shipment.id];
    if (!plan) continue;
    const manual = estimarSeguimientoManual({
      plan,
      status: shipment.status,
      service: shipment.service,
      stepDates: shipment.stepDates ?? null,
      ahoraIso,
    });
    if (!manual) continue;
    out[shipment.id] = manual.etaPuertoIso;
  }
  return out;
}
