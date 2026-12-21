// @vitest-environment node
import { describe, expect, it } from "vitest";
import { estimarSeguimientoManual } from "@/lib/portal/seguimiento-manual";
import type { TrackingPlan } from "@/lib/studio/tracking-manual";

const plan: TrackingPlan = {
  departureDate: "2026-12-01",
  transitDays: 24,
  arrivalDate: "2026-12-25",
  customsDays: 10,
  warehouseDays: 2,
  deliveryDays: 2,
  published: true,
};

describe("SDD-0720 · seguimiento del cliente desde el plan manual", () => {
  it("publica fechas del plan para un envío en tránsito sin exponer identificadores", () => {
    const r = estimarSeguimientoManual({
      plan,
      status: "in_transit",
      service: "consolidado_lcl",
      stepDates: { shipped: "2026-12-01T12:00:00Z" },
      ahoraIso: "2026-12-21T12:00:00Z",
    });
    expect(r).not.toBeNull();
    expect(r?.fuente).toBe("manual");
    expect(r?.etaPuertoIso).toBe("2026-12-25T12:00:00.000Z");
    expect(r?.porEtapa.in_customs).toBe("2026-12-25T12:00:00.000Z");
    expect(r?.porEtapa.arrived_destination).toBe("2027-01-04T12:00:00.000Z");
    expect(r?.porEtapa.delivered).toBe("2027-01-08T12:00:00.000Z");
    expect(JSON.stringify(r)).not.toMatch(/contenedor|vessel|containerNo|seal/i);
  });

  it("un plan sin publicar no cambia la estimación del cliente", () => {
    expect(
      estimarSeguimientoManual({
        plan: { ...plan, published: false },
        status: "in_transit",
        service: "consolidado_lcl",
      }),
    ).toBeNull();
  });

  it("no confirma fechas vencidas ni cambia el estado", () => {
    const r = estimarSeguimientoManual({
      plan,
      status: "in_transit",
      service: "consolidado_lcl",
      ahoraIso: "2026-12-26T12:00:00Z",
    });
    expect(r?.etaPuertoIso).toBeNull();
    expect(r?.vencidas).toContain("in_customs");
    expect(r?.porEtapa.delivered).toBeTruthy();
  });

  it("respeta los hitos reales ya registrados", () => {
    const r = estimarSeguimientoManual({
      plan,
      status: "in_customs",
      service: "consolidado_lcl",
      stepDates: { in_customs: "2026-12-25T12:00:00Z" },
      ahoraIso: "2026-12-26T12:00:00Z",
    });
    expect(r?.puertoReal).toBe(true);
    expect(r?.porEtapa.in_customs).toBeUndefined();
  });

  it("un envío entregado o terrestre no recibe estimación manual", () => {
    expect(
      estimarSeguimientoManual({ plan, status: "delivered", service: "consolidado_lcl" }),
    ).toBeNull();
    expect(
      estimarSeguimientoManual({ plan, status: "in_transit", service: "transporte_terrestre" }),
    ).toBeNull();
  });
});
