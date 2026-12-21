/**
 * SDD-0721 / SDD-0730 - seguimiento estimado a partir del plan manual del
 * contenedor. Puro: solo calcula fechas; el estado real y los eventos
 * confirmados mandan.
 *
 * SDD-0730: el plan publicado se aplica desde el primer momento del envio
 * (recepcion en China, consolidando, embarcado, transito), no solo desde el
 * zarpe. Las etapas sin fecha en el plan (p. ej. consolidando) siguen sin
 * inventar fecha.
 */
import {
  diaCaracas,
  leerFecha,
  type SeguimientoEstimado,
} from "./seguimiento-estimado";
import { flowForService } from "@/lib/studio/tracking-progress";
import type { ShipmentService, ShipmentStatus } from "@/lib/shared/shipment-public";
import {
  arrivalDateOf,
  computeTrackingPlanMilestones,
  type TrackingPlan,
} from "@/lib/studio/tracking-manual";

const SIN_ESTIMACION: ReadonlySet<ShipmentStatus> = new Set<ShipmentStatus>([
  "draft",
  "cancelled",
  "delivered",
  "exception",
]);

function isoNoon(date: string): string {
  return `${date}T12:00:00.000Z`;
}

export function estimarSeguimientoManual(input: {
  plan: TrackingPlan | null | undefined;
  status: ShipmentStatus;
  service: ShipmentService;
  stepDates?: Partial<Record<ShipmentStatus, string>> | null;
  ahoraIso?: string | null;
}): SeguimientoEstimado | null {
  const { plan, status, service } = input;
  if (!plan || !plan.published) return null;
  if (service === "transporte_terrestre") return null;
  if (SIN_ESTIMACION.has(status)) return null;

  const flow = flowForService(service);
  const idxActual = flow.indexOf(status === "delayed_warehouse" ? "arrived_destination" : status);
  // SDD-0730: se estima tambien antes del zarpe. Si el estado no pertenece al
  // flujo del servicio, no hay etapas que proyectar.
  if (idxActual < 0) return null;

  const portArrival = arrivalDateOf(plan);
  if (!portArrival) return null;
  const milestones = computeTrackingPlanMilestones(plan);
  if (!milestones.customsReleased || !milestones.outForDelivery || !milestones.delivered) return null;

  const stepDates = input.stepDates ?? {};
  const ahoraMs = leerFecha(input.ahoraIso);
  const hoy = ahoraMs == null ? null : diaCaracas(ahoraMs);
  const vencida = (date: string) => hoy != null && date < hoy;

  const puertoReal =
    idxActual >= flow.indexOf("in_customs") ||
    leerFecha(stepDates.in_customs) != null;

  const fechas: Partial<Record<ShipmentStatus, string>> = {
    shipped: plan.departureDate ?? undefined,
    in_transit: plan.departureDate ?? undefined,
    in_customs: milestones.portArrival ?? undefined,
    arrived_destination: milestones.customsReleased,
    out_for_delivery: milestones.outForDelivery,
    last_mile: milestones.lastMile ?? undefined,
    delivered: milestones.delivered,
  };

  const porEtapa: Partial<Record<ShipmentStatus, string>> = {};
  const vencidas: ShipmentStatus[] = [];
  for (let i = idxActual + 1; i < flow.length; i++) {
    const etapa = flow[i];
    if (stepDates[etapa]) continue;
    const fecha = fechas[etapa];
    if (!fecha) continue;
    if (vencida(fecha)) vencidas.push(etapa);
    else porEtapa[etapa] = isoNoon(fecha);
  }

  const ultima = flow[flow.length - 1];
  const departure = plan.departureDate ?? portArrival;
  const diasTransito =
    plan.transitDays ??
    (plan.departureDate
      ? Math.max(0, Math.round((Date.parse(isoNoon(portArrival)) - Date.parse(isoNoon(plan.departureDate))) / 86_400_000))
      : 0);

  return {
    zarpeIso: isoNoon(departure),
    etaPuertoIso: !puertoReal && !vencida(portArrival) ? isoNoon(portArrival) : null,
    puertoReal,
    diasTransito,
    fuente: "manual",
    vencidas,
    porEtapa,
    entregaIso: porEtapa[ultima] ?? null,
    entregaVencida: vencidas.includes(ultima),
  };
}
