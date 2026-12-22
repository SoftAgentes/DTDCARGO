/**
 * SDD-0733 · concurrencia del correlativo de Orden de compra.
 *
 * Antes 23505 por una OC concurrente con el mismo código se reintenta con el
 * siguiente correlativo hasta 3 intentos; el unique de la tabla es la barrera.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditDenial: vi.fn(async () => null),
  capabilityDenial: vi.fn(async () => null),
}));

type Reply = { data: unknown; error: { code?: string; message?: string } | null };

let rpcCodes: string[] = [];
let insertQueue: Reply[] = [];
let insertRows: Array<Record<string, unknown>> = [];
let itemInserts = 0;

const supabase = {
  rpc: async (name: string) => {
    if (name !== "next_purchase_order_code") throw new Error(`RPC inesperada: ${name}`);
    const code = `OC-${String(rpcCodes.length + 1).padStart(4, "0")}`;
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
    if (table === "purchase_orders") {
      return {
        insert: (row: Record<string, unknown>) => {
          insertRows.push(row);
          return {
            select: () => ({
              single: async () => insertQueue.shift() ?? { data: { id: "po-ok" }, error: null },
            }),
          };
        },
      };
    }
    if (table === "purchase_order_items") {
      return {
        insert: async () => {
          itemInserts += 1;
          return { error: null };
        },
      };
    }
    throw new Error(`tabla inesperada: ${table}`);
  },
};

vi.mock("@/lib/db/server", () => ({ createClient: async () => supabase }));

const { createPurchaseOrder } = await import("../actions");

const INPUT = {
  supplierName: "Proveedor Sintético",
  items: [{ description: "Cajas", qty: 2, unitCostUsd: 5 }],
};

beforeEach(() => {
  rpcCodes = [];
  insertRows = [];
  insertQueue = [];
  itemInserts = 0;
});

describe("SDD-0733 · createPurchaseOrder ante colisión de correlativo", () => {
  it("reintenta con el siguiente código cuando el insert choca por 23505 y crea los ítems una sola vez", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "duplicate key purchase_orders_tenant_id_purchase_order_code_key" } },
      { data: { id: "po-2" }, error: null },
    ];
    const res = await createPurchaseOrder(INPUT);
    expect(res).toEqual({ ok: true, purchaseOrderCode: "OC-0002" });
    expect(rpcCodes).toEqual(["OC-0001", "OC-0002"]);
    expect(insertRows.map((r) => r.purchase_order_code)).toEqual(["OC-0001", "OC-0002"]);
    expect(itemInserts).toBe(1);
  });

  it("tras 3 colisiones seguidas devuelve error explícito sin crear ítems", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "colisión 1" } },
      { data: null, error: { code: "23505", message: "colisión 2" } },
      { data: null, error: { code: "23505", message: "colisión 3" } },
    ];
    const res = await createPurchaseOrder(INPUT);
    expect(res).toEqual({ error: "No se pudo crear la orden de compra: colisión 3" });
    expect(rpcCodes).toEqual(["OC-0001", "OC-0002", "OC-0003"]);
    expect(itemInserts).toBe(0);
  });
});
