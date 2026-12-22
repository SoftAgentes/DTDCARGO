/**
 * SDD-0733 · concurrencia del correlativo de Orden de venta.
 *
 * El RPC calcula max+1 sin lock entre llamadas; el unique
 * (tenant_id, sales_order_code) es la barrera. Si dos altas concurrentes piden
 * el mismo código, la segunda choca con 23505 y reintenta con el siguiente
 * (máximo 3 intentos), igual que las facturas de SDD-0728.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: vi.fn(async () => null) }));

type Reply = { data: unknown; error: { code?: string; message?: string } | null };

let rpcCodes: string[] = [];
let insertQueue: Reply[] = [];
let insertRows: Array<Record<string, unknown>> = [];

const supabase = {
  rpc: async (name: string) => {
    if (name !== "next_sales_order_code") throw new Error(`RPC inesperada: ${name}`);
    const code = `OR-${String(rpcCodes.length + 1).padStart(4, "0")}`;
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
    if (table === "sales_orders") {
      return {
        insert: (row: Record<string, unknown>) => {
          insertRows.push(row);
          return {
            select: () => ({
              single: async () => insertQueue.shift() ?? { data: { id: "so-ok" }, error: null },
            }),
          };
        },
      };
    }
    throw new Error(`tabla inesperada: ${table}`);
  },
};

vi.mock("@/lib/db/server", () => ({ createClient: async () => supabase }));

const { createSalesOrder } = await import("../actions");

const INPUT = {
  clientName: "Cliente Sintético",
  service: "consolidado_lcl" as const,
  origin: "China",
  destination: "Caracas",
  totalUsd: 120,
};

beforeEach(() => {
  rpcCodes = [];
  insertRows = [];
  insertQueue = [];
});

describe("SDD-0733 · createSalesOrder ante colisión de correlativo", () => {
  it("reintenta con el siguiente código cuando el insert choca por 23505", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "duplicate key sales_orders_tenant_id_sales_order_code_key" } },
      { data: { id: "so-2" }, error: null },
    ];
    const res = await createSalesOrder(INPUT);
    expect(res).toEqual({ ok: true, salesOrderCode: "OR-0002" });
    expect(rpcCodes).toEqual(["OR-0001", "OR-0002"]);
    expect(insertRows.map((r) => r.sales_order_code)).toEqual(["OR-0001", "OR-0002"]);
  });

  it("no reintenta ante un error ajeno al unique", async () => {
    insertQueue = [{ data: null, error: { code: "42501", message: "permission denied" } }];
    const res = await createSalesOrder(INPUT);
    expect(res).toEqual({ error: "No se pudo crear la orden de venta: permission denied" });
    expect(rpcCodes).toEqual(["OR-0001"]);
  });

  it("tras 3 colisiones seguidas devuelve error explícito sin duplicar", async () => {
    insertQueue = [
      { data: null, error: { code: "23505", message: "colisión 1" } },
      { data: null, error: { code: "23505", message: "colisión 2" } },
      { data: null, error: { code: "23505", message: "colisión 3" } },
    ];
    const res = await createSalesOrder(INPUT);
    expect(res).toEqual({ error: "No se pudo crear la orden de venta: colisión 3" });
    expect(rpcCodes).toEqual(["OR-0001", "OR-0002", "OR-0003"]);
  });
});
