// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getPublishedTrackingPlanForShipment,
  listPublishedTrackingPlansForShipments,
  saveTrackingPlanRow,
} from "@/lib/studio/tracking-manual-queries";
import { portalDouble, TENANT_A, TENANT_B } from "@/lib/portal/__tests__/portal-tenant-double";
import type { TrackingPlan, TrackingPlanWithMeta } from "@/lib/studio/tracking-manual";

const TENANT = "10000000-0000-4000-8000-000000000001";
const CONSOLIDATION = "30000000-0000-4000-8000-000000000001";
const SHIPMENT = "40000000-0000-4000-8000-000000000001";

const PLAN: TrackingPlan = {
  departureDate: "2026-10-20",
  transitDays: 67,
  arrivalDate: "2026-12-25",
  customsDays: 10,
  warehouseDays: 2,
  deliveryDays: 2,
  published: true,
};

const ROW = {
  id: "50000000-0000-4000-8000-000000000001",
  tenant_id: TENANT,
  consolidation_id: CONSOLIDATION,
  departure_date: PLAN.departureDate,
  transit_days: PLAN.transitDays,
  arrival_date: PLAN.arrivalDate,
  customs_days: PLAN.customsDays,
  warehouse_days: PLAN.warehouseDays,
  delivery_days: PLAN.deliveryDays,
  published: PLAN.published,
  updated_by: "20000000-0000-4000-8000-000000000001",
  created_at: "2026-12-21T00:00:00Z",
  updated_at: "2026-12-21T00:00:00Z",
};

type Chain = {
  select: (columns: string) => Chain;
  eq: (column: string, value: unknown) => Chain;
  is: (column: string, value: unknown) => Chain;
  order: (column: string, options: unknown) => Chain;
  limit: (value: number) => Chain;
  maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: null }>;
};

function portalClient() {
  const calls: { table: string; ops: string[] }[] = [];
  const from = vi.fn((table: string) => {
    const call = { table, ops: [] as string[] };
    calls.push(call);
    const record = (text: string, chain: Chain) => {
      call.ops.push(text);
      return chain;
    };
    const chain: Chain = {
      select(columns) {
        return record(`select:${columns}`, chain);
      },
      eq(column, value) {
        return record(`eq:${column}=${String(value)}`, chain);
      },
      is(column, value) {
        return record(`is:${column}=${String(value)}`, chain);
      },
      order(column) {
        return record(`order:${column}`, chain);
      },
      limit(value) {
        return record(`limit:${value}`, chain);
      },
      async maybeSingle() {
        if (table === "consolidation_items") return { data: { consolidation_id: CONSOLIDATION }, error: null };
        if (table === "consolidations") return { data: { id: CONSOLIDATION, tenant_id: TENANT }, error: null };
        if (table === "consolidation_tracking_plans") return { data: ROW, error: null };
        throw new Error(`Tabla inesperada: ${table}`);
      },
    };
    return chain;
  });
  return { client: { from } as unknown as SupabaseClient, from, calls };
}

describe("SDD-0721 · consultas del plan manual", () => {
  it("el Portal acota el plan por el tenant real del consolidado", async () => {
    const { client, from, calls } = portalClient();

    const result = await getPublishedTrackingPlanForShipment(client, SHIPMENT);

    const expected: TrackingPlanWithMeta = { ...PLAN, updatedAt: ROW.updated_at };
    expect(result).toEqual(expected);
    expect(from.mock.calls.map(([table]) => table)).toEqual([
      "consolidation_items",
      "consolidations",
      "consolidation_tracking_plans",
    ]);
    const plan = calls.find((call) => call.table === "consolidation_tracking_plans");
    expect(plan?.ops).toContain(`eq:tenant_id=${TENANT}`);
    expect(plan?.ops).toContain(`eq:consolidation_id=${CONSOLIDATION}`);
    expect(plan?.ops).toContain("eq:published=true");
  });

  it("SDD-0730 · el lote devuelve el plan publicado por envío y respeta tenant, publicación y pertenencia", async () => {
    const SHIP_A = "40000000-0000-4000-8000-0000000000a1";
    const SHIP_B = "40000000-0000-4000-8000-0000000000b2";
    const SHIP_AJENO = "40000000-0000-4000-8000-0000000000c3";
    const CONS_A = "30000000-0000-4000-8000-0000000000a1";
    const CONS_B = "30000000-0000-4000-8000-0000000000b2";
    const planRow = (over: Record<string, unknown> = {}) => ({
      id: "50000000-0000-4000-8000-000000000001",
      tenant_id: TENANT_A,
      consolidation_id: CONS_A,
      departure_date: PLAN.departureDate,
      transit_days: PLAN.transitDays,
      arrival_date: PLAN.arrivalDate,
      customs_days: PLAN.customsDays,
      warehouse_days: PLAN.warehouseDays,
      delivery_days: PLAN.deliveryDays,
      published: true,
      updated_by: null,
      created_at: "2026-12-21T00:00:00Z",
      updated_at: "2026-12-21T00:00:00Z",
      ...over,
    });
    const double = portalDouble({
      tables: {
        consolidation_items: [
          { shipment_id: SHIP_A, consolidation_id: CONS_A, created_at: "2026-12-20T00:00:00Z" },
          { shipment_id: SHIP_B, consolidation_id: CONS_B, created_at: "2026-12-20T00:00:00Z" },
          { shipment_id: SHIP_AJENO, consolidation_id: CONS_A, created_at: "2026-12-20T00:00:00Z" },
        ],
        consolidations: [
          { id: CONS_A, tenant_id: TENANT_A, deleted_at: null },
          { id: CONS_B, tenant_id: TENANT_A, deleted_at: null },
        ],
        consolidation_tracking_plans: [
          planRow(),
          // Sin publicar: no se usa.
          planRow({
            id: "50000000-0000-4000-8000-000000000002",
            consolidation_id: CONS_B,
            published: false,
            arrival_date: "2099-01-01",
          }),
          // Otro tenant con el mismo id de consolidación: no se usa.
          planRow({
            id: "50000000-0000-4000-8000-000000000003",
            tenant_id: TENANT_B,
            arrival_date: "2099-02-02",
          }),
        ],
      },
    });

    const result = await listPublishedTrackingPlansForShipments(double.db, [SHIP_A, SHIP_B]);

    expect(Object.keys(result)).toEqual([SHIP_A]);
    expect(result[SHIP_A]).toEqual({ ...PLAN, updatedAt: ROW.updated_at });
    expect(result[SHIP_B]).toBeUndefined();
    expect(result[SHIP_AJENO]).toBeUndefined();
    // No viajan identificadores del contenedor ni el plan de otro tenant.
    expect(JSON.stringify(result)).not.toContain(CONS_A);
    expect(JSON.stringify(result)).not.toContain("2099-01-01");
    expect(JSON.stringify(result)).not.toContain("2099-02-02");
  });

  it("SDD-0730 · el lote no consulta el plan si no hay envíos", async () => {
    const from = vi.fn();
    const client = { from } as unknown as SupabaseClient;
    expect(await listPublishedTrackingPlansForShipments(client, [])).toEqual({});
    expect(from).not.toHaveBeenCalled();
  });

  it("un fallo de la RPC devuelve error explícito y nunca escribe por PostgREST", async () => {
    const single = vi.fn(async () => ({
      data: null,
      error: { code: "P0001", message: "falla de bitacora forzada" },
    }));
    const rpc = vi.fn(() => ({ single }));
    const from = vi.fn();
    const client = { rpc, from } as unknown as SupabaseClient;

    const result = await saveTrackingPlanRow(client, { consolidationId: CONSOLIDATION, plan: PLAN });

    expect(result).toEqual({
      ok: false,
      error: "No se pudo guardar el plan con su bitácora; no se aplicó ningún cambio.",
    });
    expect(from).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("save_consolidation_tracking_plan", {
      p_consolidation_id: CONSOLIDATION,
      p_departure_date: PLAN.departureDate,
      p_transit_days: PLAN.transitDays,
      p_arrival_date: PLAN.arrivalDate,
      p_customs_days: PLAN.customsDays,
      p_warehouse_days: PLAN.warehouseDays,
      p_delivery_days: PLAN.deliveryDays,
      p_published: PLAN.published,
    });
  });
});
