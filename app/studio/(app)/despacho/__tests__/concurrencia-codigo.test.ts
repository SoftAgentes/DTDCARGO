/**
 * SDD-0733 · concurrencia del correlativo de Orden de despacho.
 *
 * Ante 23505 por una OD concurrente con el mismo order_code se pide el
 * siguiente correlativo y se reintenta el insert hasta 3 intentos.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: vi.fn(async () => null) }));
vi.mock("@/lib/studio/dispatch-queries", () => ({
  getTruckCapacity: vi.fn(async () => ({ capacity_kg: 1000, capacity_cbm: 20 })),
  cancelDispatchOrderGoverned: vi.fn(),
}));

type Reply = { data: unknown; error: { code?: string; message?: string } | null };

let rpcCodes: string[] = [];
let insertQueue: Reply[] = [];
let packageInserts = 0;

const supabase = {
  rpc: async (name: string) => {
    if (name !== "next_dispatch_order_code") throw new Error(`RPC inesperada: ${name}`);
    const code = `OD-${String(rpcCodes.length + 1).padStart(4, "0")}`;
    rpcCodes.push(code);
    return { data: code, error: null };
  },
  from(table: string) {
    if (table === "user_tenants") {
      return {
        select: () => ({
          maybeSingle: async () => ({ data: { tenant_id: "tenant-1" }, error: null }),
        }),
      };
    }
    if (table === "warehouse_receipts_cn") {
      return {
        select: () => ({
          in: async () => ({
            data: [{
              id: "pkg-1", markbox: "DTD-9001", client_name: "Cliente Sintético",
              destination_city: "Caracas", payment_status: "pendiente", description: "Caja",
              boxes: 2, weight_kg: 10, cbm: 1, hs_code: null, aes_code: null,
            }],
            error: null,
          }),
        }),
      };
    }
    if (table === "dispatch_orders") {
      return {
        insert: () => ({
          select: () => ({
            single: async () => insertQueue.shift() ?? { data: { id: "od-ok", order_code: "OD-0001" }, error: null },
          }),
        }),
      };
    }
    if (table === "dispatch_order_packages") {
      return {
        insert: async () => {
          packageInserts += 1;
          return { error: null };
        },
      };
    }
    throw new Error(`tabla inesperada: ${table}`);
  },
};

vi.mock("@/lib/db/server", () => ({ createClient: async () => supabase }));

const { createDispatchOrderAction } = await import("../actions");

function formData(): FormData {
  const f = new FormData();
  f.set("hub", "ccs");
  f.set("route_id", "route-1");
  f.set("truck_id", "truck-1");
  f.set("driver_id", "driver-1");
  f.set("packages", JSON.stringify([{ package_kind: "warehouse_receipt_cn", package_id: "pkg-1", boxes_shipped: 1 }]));
  return f;
}

beforeEach(() => {
  rpcCodes = [];
  insertQueue = [];
  packageInserts = 0;
});

describe("SDD-0733 · createDispatchOrderAction ante colisión de correlativo", () => {
  it("reintenta la OD con el siguiente código ante 23505 e inserta los paquetes una sola vez", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "duplicate key dispatch_orders_tenant_id_order_code_key" } },
      { data: { id: "od-2", order_code: "OD-0002" }, error: null },
    ];
    const res = await createDispatchOrderAction({}, formData());
    expect(res).toEqual({ ok: true, createdId: "od-2", createdCode: "OD-0002" });
    expect(rpcCodes).toEqual(["OD-0001", "OD-0002"]);
    expect(packageInserts).toBe(1);
  });

  it("tras 3 colisiones seguidas devuelve error explícito y no inserta paquetes", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "colisión 1" } },
      { data: null, error: { code: "23505", message: "colisión 2" } },
      { data: null, error: { code: "23505", message: "colisión 3" } },
    ];
    const res = await createDispatchOrderAction({}, formData());
    expect(res).toEqual({ error: "No se pudo crear la OD: colisión 3" });
    expect(rpcCodes).toEqual(["OD-0001", "OD-0002", "OD-0003"]);
    expect(packageInserts).toBe(0);
  });
});
