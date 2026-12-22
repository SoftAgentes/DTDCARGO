// @vitest-environment node
/**
 * SDD-0730 · el plan manual publicado por contenedor alimenta la portada y el
 * seguimiento agrupado con la misma fuente que el detalle. Sin plan publicado
 * (o si el plan no aplica) se conserva la ETA anterior sin inventar fechas.
 */
import { describe, expect, it } from "vitest";
import { planPortEtaByShipment, resolveNextArrivalWithPlan } from "@/lib/portal/seguimiento-plan";
import { portalDouble, TENANT_A, TENANT_B } from "@/lib/portal/__tests__/portal-tenant-double";
import type { PortalNextArrival } from "@/lib/portal/portal-types";

const CONS_A = "30000000-0000-4000-8000-0000000000a1";
const CONS_B = "30000000-0000-4000-8000-0000000000b2";
const SHIP_A = "40000000-0000-4000-8000-0000000000a1";
const SHIP_B = "40000000-0000-4000-8000-0000000000b2";

function planRow(over: Record<string, unknown> = {}) {
  return {
    id: "50000000-0000-4000-8000-000000000001",
    tenant_id: TENANT_A,
    consolidation_id: CONS_A,
    departure_date: "2099-12-01",
    transit_days: 24,
    arrival_date: "2099-12-25",
    customs_days: 10,
    warehouse_days: 2,
    delivery_days: 2,
    published: true,
    updated_by: null,
    created_at: "2099-11-01T00:00:00Z",
    updated_at: "2099-11-01T00:00:00Z",
    ...over,
  };
}

function double(opciones: { planA?: Record<string, unknown> | null; planB?: Record<string, unknown> | null } = {}) {
  const plans: Record<string, unknown>[] = [];
  if (opciones.planA !== null) plans.push(opciones.planA ?? planRow());
  if (opciones.planB) plans.push(opciones.planB);
  return portalDouble({
    tables: {
      consolidation_items: [
        { shipment_id: SHIP_A, consolidation_id: CONS_A, created_at: "2099-11-01T00:00:00Z" },
        { shipment_id: SHIP_B, consolidation_id: CONS_B, created_at: "2099-11-01T00:00:00Z" },
      ],
      consolidations: [
        { id: CONS_A, tenant_id: TENANT_A, deleted_at: null },
        { id: CONS_B, tenant_id: TENANT_B, deleted_at: null },
      ],
      consolidation_tracking_plans: plans,
    },
  });
}

function arrival(over: Partial<PortalNextArrival> = {}): PortalNextArrival {
  return {
    id: SHIP_A,
    code: "DTD-0001-01",
    service: "consolidado_lcl",
    status: "in_warehouse",
    origin: "Yiwu",
    destination: "Valencia",
    etaIso: "2099-03-03T00:00:00.000Z",
    ...over,
  };
}

describe("SDD-0730 · portada con plan manual", () => {
  it("usa la entrega del plan publicado antes del zarpe y después del zarpe", async () => {
    for (const status of ["in_warehouse", "consolidating", "shipped", "in_transit"] as const) {
      const { db } = double();
      const r = await resolveNextArrivalWithPlan(db, arrival({ status }), "2099-11-15T12:00:00Z");
      expect(r?.etaIso, status).toBe("2100-01-08T12:00:00.000Z");
    }
  });

  it("sin plan publicado conserva la ETA heurística anterior", async () => {
    const { db } = double({ planA: planRow({ published: false }) });
    const ant = arrival();
    const r = await resolveNextArrivalWithPlan(db, ant, "2099-11-15T12:00:00Z");
    expect(r).toEqual(ant);
  });

  it("sin plan no toca nada", async () => {
    const { db } = double({ planA: null });
    const r = await resolveNextArrivalWithPlan(db, arrival(), "2099-11-15T12:00:00Z");
    expect(r?.etaIso).toBe("2099-03-03T00:00:00.000Z");
    expect(await resolveNextArrivalWithPlan(db, null)).toBeNull();
  });

  it("una entrega del plan ya vencida no se muestra con la fecha vieja", async () => {
    const { db } = double();
    const r = await resolveNextArrivalWithPlan(db, arrival(), "2100-02-01T12:00:00Z");
    expect(r?.etaIso).toBeNull();
  });

  it("no aplica el plan de otro container ni lo mezcla entre envíos", async () => {
    const { db } = double({
      planA: planRow(),
      // Plan de la consolidación B declarado con el tenant A: no corresponde a
      // su consolidación real (tenant B) y debe ignorarse.
      planB: planRow({
        id: "50000000-0000-4000-8000-000000000002",
        tenant_id: TENANT_A,
        consolidation_id: CONS_B,
        arrival_date: "2099-06-06",
      }),
    });
    const r = await resolveNextArrivalWithPlan(db, arrival({ id: SHIP_B }), "2099-11-15T12:00:00Z");
    // El plan de B no es de su tenant: no se usa; queda la ETA heurística.
    expect(r?.etaIso).toBe("2099-03-03T00:00:00.000Z");
  });
});

describe("SDD-0730 · seguimiento agrupado con plan manual", () => {
  it("devuelve la llegada a puerto del plan para los envíos con plan publicado", async () => {
    const { db } = double();
    const etas = await planPortEtaByShipment(
      db,
      [
        { id: SHIP_A, status: "in_warehouse", service: "consolidado_lcl" },
        { id: SHIP_B, status: "in_transit", service: "consolidado_lcl" },
      ],
      "2099-11-15T12:00:00Z",
    );
    expect(etas).toEqual({ [SHIP_A]: "2099-12-25T12:00:00.000Z" });
    expect(etas[SHIP_B]).toBeUndefined();
  });

  it("un contenedor sin plan publicado queda fuera del mapa y conserva la ETA del zarpe", async () => {
    const { db } = double({ planA: planRow({ published: false }) });
    const etas = await planPortEtaByShipment(
      db,
      [{ id: SHIP_A, status: "in_transit", service: "consolidado_lcl" }],
      "2099-11-15T12:00:00Z",
    );
    expect(etas).toEqual({});
  });

  it("no inventa fecha si el plan no tiene llegada calculable y no aplica a terrestre", async () => {
    const { db } = double({
      planA: planRow({ arrival_date: null, transit_days: null }),
    });
    expect(
      await planPortEtaByShipment(
        db,
        [{ id: SHIP_A, status: "in_transit", service: "consolidado_lcl" }],
        "2099-11-15T12:00:00Z",
      ),
    ).toEqual({});

    const { db: dbPlan } = double();
    expect(
      await planPortEtaByShipment(
        dbPlan,
        [{ id: SHIP_A, status: "in_transit", service: "transporte_terrestre" }],
        "2099-11-15T12:00:00Z",
      ),
    ).toEqual({});
  });

  it("una llegada a puerto vencida queda en null (el grupo no muestra fecha vieja)", async () => {
    const { db } = double();
    const etas = await planPortEtaByShipment(
      db,
      [{ id: SHIP_A, status: "in_transit", service: "consolidado_lcl" }],
      "2099-12-26T12:00:00Z",
    );
    expect(etas).toEqual({ [SHIP_A]: null });
  });
});
