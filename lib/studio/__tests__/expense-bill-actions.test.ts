// @vitest-environment node
/**
 * SDD-0739 · Búsqueda de proveedores y lista de CxP abiertas (solo accounting/admin).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const io = vi.hoisted(() => ({
  client: null as unknown,
  role: "accounting" as string | null,
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => io.client }));
vi.mock("@/lib/studio/rbac-guard", () => ({ getStudioRole: async () => io.role }));

import { listOpenSupplierBillsAction } from "../expense-bill-actions";
import { searchSuppliersAction } from "../supplier-search-action";

function fakeClient(data: Record<string, unknown>[] | null = [], error: unknown = null) {
  const calls: { table: string; filters: [string, unknown][]; columns: string }[] = [];
  const client = {
    from(table: string) {
      const filters: [string, unknown][] = [];
      let columns = "";
      const chain: Record<string, unknown> = {
        select: (cols: string) => {
          columns = cols;
          return chain;
        },
        is: (key: string, value: unknown) => {
          filters.push([key, value]);
          return chain;
        },
        eq: (key: string, value: unknown) => {
          filters.push([key, value]);
          return chain;
        },
        in: (key: string, value: unknown) => {
          filters.push([key, value]);
          return chain;
        },
        or: (expr: string) => {
          filters.push(["or", expr]);
          return chain;
        },
        order: () => chain,
        limit: () => chain,
        then: (resolve: (value: unknown) => unknown) => {
          calls.push({ table, filters: [...filters], columns });
          return Promise.resolve({ data, error }).then(resolve);
        },
      };
      return chain;
    },
  };
  return { client, calls };
}

beforeEach(() => {
  io.role = "accounting";
});

describe("searchSuppliersAction", () => {
  it("devuelve solo los campos mínimos y busca por código/nombre", async () => {
    io.role = "operations";
    const fake = fakeClient([{
      id: "s-1", supplier_code: "PRV-0001", name: "Yiwu Trading", name_cn: "义乌",
      type: "proveedor_cn", country: "CN", extra: "no debe salir",
    }]);
    io.client = fake.client;
    const res = await searchSuppliersAction("yiwu");
    expect(res).toEqual({
      hits: [{
        id: "s-1", supplier_code: "PRV-0001", name: "Yiwu Trading", name_cn: "义乌",
        type: "proveedor_cn", country: "CN",
      }],
    });
    expect(fake.calls[0].table).toBe("suppliers");
    expect(fake.calls[0].filters).toContainEqual(["deleted_at", null]);
    expect(fake.calls[0].filters).toContainEqual([
      "or",
      expect.stringContaining("supplier_code.ilike.%yiwu%"),
    ]);
  });

  it("niega roles sin acceso a gastos/proveedores/tesorería", async () => {
    io.role = "marketing";
    const fake = fakeClient([]);
    io.client = fake.client;
    expect(await searchSuppliersAction("yi")).toMatchObject({
      hits: [], error: expect.stringMatching(/permiso/),
    });
    expect(fake.calls).toEqual([]);
  });
});

describe("listOpenSupplierBillsAction", () => {
  it("solo accounting/admin ve las CxP abiertas con su saldo", async () => {
    const fake = fakeClient([{
      id: "b-1", bill_code: "CXP-2026-0001", issue_date: "2026-12-01",
      due_date: "2026-12-31", currency: "USD", total_amount: "100.00", paid_amount: "40.00",
    }]);
    io.client = fake.client;
    const res = await listOpenSupplierBillsAction("s-1");
    expect(res).toEqual({
      bills: [{
        id: "b-1", bill_code: "CXP-2026-0001", issue_date: "2026-12-01",
        due_date: "2026-12-31", currency: "USD", total_amount: 100, paid_amount: 40,
        balance: 60,
      }],
    });
    expect(fake.calls[0].table).toBe("supplier_bills");
    expect(fake.calls[0].filters).toContainEqual(["status", ["pendiente", "parcial"]]);
    expect(fake.calls[0].filters).toContainEqual(["supplier_id", "s-1"]);
    expect(fake.calls[0].filters).toContainEqual(["deleted_at", null]);
  });

  it("a otros roles no les expone ni la lista ni saldos", async () => {
    for (const role of ["operations", "warehouse", "support", "commercial", "marketing", null]) {
      io.role = role;
      const fake = fakeClient([{
        id: "b-1", bill_code: "CXP-2026-0001", issue_date: "2026-12-01",
        due_date: "2026-12-31", currency: "USD", total_amount: 100, paid_amount: 0,
      }]);
      io.client = fake.client;
      const res = await listOpenSupplierBillsAction("s-1");
      expect(res.bills).toEqual([]);
      expect(res.error).toMatch(/contabilidad/);
      expect(fake.calls).toEqual([]);
    }
  });
});
