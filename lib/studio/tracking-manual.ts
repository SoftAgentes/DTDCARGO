/**
 * SDD-0720 - seguimiento manual por contenedor.
 *
 * Puro: sin DB, sin React y sin reloj propio. Las fechas se manejan como
 * `YYYY-MM-DD` en dias calendario y se suman en UTC para no correrse en Caracas.
 */

export const TRACKING_PLAN_DEFAULTS = {
  transitDays: 67,
  customsDays: 10,
  warehouseDays: 2,
  deliveryDays: 2,
} as const;

export type TrackingPlan = {
  departureDate: string | null;
  transitDays: number | null;
  arrivalDate: string | null;
  customsDays: number;
  warehouseDays: number;
  deliveryDays: number;
  published: boolean;
};

export type TrackingPlanWithMeta = TrackingPlan & {
  updatedAt: string | null;
};

export type TrackingPlanInput = Partial<TrackingPlan>;

export type TrackingPlanMilestones = {
  portArrival: string | null;
  customsReleased: string | null;
  outForDelivery: string | null;
  lastMile: string | null;
  delivered: string | null;
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function addDaysIso(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export function todayCaracas(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "America/Caracas" });
}

export function validateTrackingPlanInput(
  raw: unknown,
): { ok: true; input: TrackingPlan } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Datos del plan invalidos." };
  const r = raw as Record<string, unknown>;
  const dateOrNull = (v: unknown, label: string): { ok: true; value: string | null } | { ok: false; error: string } => {
    if (v == null || v === "") return { ok: true, value: null };
    if (typeof v !== "string" || !isValidDateOnly(v.trim())) {
      return { ok: false, error: `${label} debe ser una fecha valida.` };
    }
    return { ok: true, value: v.trim() };
  };
  const intRange = (
    v: unknown,
    label: string,
    min: number,
    max: number,
    fallback?: number,
  ): { ok: true; value: number } | { ok: false; error: string } => {
    if (v == null || v === "") {
      if (fallback != null) return { ok: true, value: fallback };
      return { ok: false, error: `${label} es obligatorio.` };
    }
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) {
      return { ok: false, error: `${label} debe estar entre ${min} y ${max}.` };
    }
    return { ok: true, value: n };
  };

  const departure = dateOrNull(r.departureDate, "La fecha de salida");
  if (!departure.ok) return departure;
  const arrival = dateOrNull(r.arrivalDate, "La llegada estimada");
  if (!arrival.ok) return arrival;
  if (departure.value && arrival.value && arrival.value < departure.value) {
    return { ok: false, error: "La llegada estimada no puede ser anterior a la salida." };
  }

  const transit = intRange(r.transitDays, "Los dias de transito", 1, 120, undefined);
  // null es valido: se usa la llegada explicita o no se calcula todavia.
  let transitDays: number | null = null;
  if (r.transitDays != null && r.transitDays !== "") {
    if (!transit.ok) return transit;
    transitDays = transit.value;
  }
  const customs = intRange(r.customsDays, "Los dias de aduana", 0, 90, TRACKING_PLAN_DEFAULTS.customsDays);
  if (!customs.ok) return customs;
  const warehouse = intRange(r.warehouseDays, "Los dias de almacen", 0, 90, TRACKING_PLAN_DEFAULTS.warehouseDays);
  if (!warehouse.ok) return warehouse;
  const delivery = intRange(r.deliveryDays, "Los dias de distribucion", 0, 90, TRACKING_PLAN_DEFAULTS.deliveryDays);
  if (!delivery.ok) return delivery;

  return {
    ok: true,
    input: {
      departureDate: departure.value,
      transitDays,
      arrivalDate: arrival.value,
      customsDays: customs.value,
      warehouseDays: warehouse.value,
      deliveryDays: delivery.value,
      published: r.published === true,
    },
  };
}

export function arrivalDateOf(plan: Pick<TrackingPlan, "departureDate" | "arrivalDate" | "transitDays">): string | null {
  if (plan.arrivalDate && isValidDateOnly(plan.arrivalDate)) return plan.arrivalDate;
  if (plan.departureDate && isValidDateOnly(plan.departureDate) && plan.transitDays != null) {
    return addDaysIso(plan.departureDate, plan.transitDays);
  }
  return null;
}

export function computeTrackingPlanMilestones(plan: TrackingPlan): TrackingPlanMilestones {
  const portArrival = arrivalDateOf(plan);
  if (!portArrival) {
    return { portArrival: null, customsReleased: null, outForDelivery: null, lastMile: null, delivered: null };
  }
  const customsReleased = addDaysIso(portArrival, plan.customsDays);
  const outForDelivery = addDaysIso(customsReleased, plan.warehouseDays);
  const delivered = addDaysIso(outForDelivery, plan.deliveryDays);
  const lastMile = addDaysIso(outForDelivery, Math.max(0, plan.deliveryDays - 1));
  return { portArrival, customsReleased, outForDelivery, lastMile, delivered };
}

export function defaultTrackingPlan(): TrackingPlan {
  return {
    departureDate: null,
    transitDays: TRACKING_PLAN_DEFAULTS.transitDays,
    arrivalDate: null,
    customsDays: TRACKING_PLAN_DEFAULTS.customsDays,
    warehouseDays: TRACKING_PLAN_DEFAULTS.warehouseDays,
    deliveryDays: TRACKING_PLAN_DEFAULTS.deliveryDays,
    published: false,
  };
}
