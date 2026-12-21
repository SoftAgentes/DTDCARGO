// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  arrivalDateOf,
  computeTrackingPlanMilestones,
  defaultTrackingPlan,
  validateTrackingPlanInput,
} from "@/lib/studio/tracking-manual";

describe("SDD-0720 · plan manual de seguimiento", () => {
  it("suma días calendario sin correrse de zona", () => {
    expect(addDaysIso("2026-12-25", 10)).toBe("2027-01-04");
  });

  it("calcula la llegada desde salida + tránsito si no hay fecha explícita", () => {
    expect(
      arrivalDateOf({ departureDate: "2026-10-20", transitDays: 67, arrivalDate: null }),
    ).toBe("2026-12-26");
    expect(
      arrivalDateOf({ departureDate: "2026-10-20", transitDays: 67, arrivalDate: "2026-12-25" }),
    ).toBe("2026-12-25");
  });

  it("encadena aduana, almacén y distribución desde la llegada", () => {
    expect(
      computeTrackingPlanMilestones({
        ...defaultTrackingPlan(),
        departureDate: "2026-10-20",
        arrivalDate: "2026-12-25",
        customsDays: 10,
        warehouseDays: 2,
        deliveryDays: 2,
      }),
    ).toEqual({
      portArrival: "2026-12-25",
      customsReleased: "2027-01-04",
      outForDelivery: "2027-01-06",
      lastMile: "2027-01-07",
      delivered: "2027-01-08",
    });
  });

  it("valida rangos, fechas y orden de salida/llegada", () => {
    const ok = validateTrackingPlanInput({
      departureDate: "2026-10-20",
      arrivalDate: "2026-12-25",
      transitDays: 67,
      customsDays: 10,
      warehouseDays: 2,
      deliveryDays: 2,
      published: true,
    });
    expect(ok.ok).toBe(true);
    expect(validateTrackingPlanInput({ customsDays: -1 }).ok).toBe(false);
    expect(
      validateTrackingPlanInput({ departureDate: "2026-12-25", arrivalDate: "2026-12-20" }).ok,
    ).toBe(false);
    expect(validateTrackingPlanInput({ departureDate: "2026-02-31" }).ok).toBe(false);
  });

  it("un plan nuevo nace despublicado con los valores predeterminados", () => {
    expect(defaultTrackingPlan().published).toBe(false);
    expect(defaultTrackingPlan().customsDays).toBe(10);
  });
});
