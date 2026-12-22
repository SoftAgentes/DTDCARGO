// @vitest-environment node
/**
 * SDD-0739 · La lista de Gastos selecciona expense_client_id también fuera de
 * container para que editar shipment/external conserve al cliente.
 */
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listTenantExpenses } from "../expense-queries";

function clientFor(scope: "shipment" | "external") {
  const selects: string[] = [];
  const row = {
    id: `gasto-${scope}`,
    tenant_id: "tenant-1",
    expense_code: "EXP-2026-0001",
    scope,
    expense_client_id: "client-1",
    expense_consolidation_id: "cont-1",
    deleted_at: null,
  };
  const filters: ((r: typeof row) => boolean)[] = [];
  const chain: Record<string, unknown> = {
    select(columns: string) {
      selects.push(columns);
      return chain;
    },
    is(key: string, value: unknown) {
      filters.push((r) => (r as Record<string, unknown>)[key] === value);
      return chain;
    },
    eq(key: string, value: unknown) {
      filters.push((r) => (r as Record<string, unknown>)[key] === value);
      return chain;
    },
    gte() { return chain; },
    lt() { return chain; },
    order() { return chain; },
    limit() { return chain; },
    then(resolve: (value: unknown) => unknown, reject?: (e: unknown) => unknown) {
      const data = filters.every((f) => f(row)) ? [row] : [];
      return Promise.resolve({ data, error: null }).then(resolve, reject);
    },
  };
  return {
    client: { from: () => chain } as unknown as SupabaseClient,
    selects,
  };
}

describe("SDD-0739 · listTenantExpenses conserva el cliente", () => {
  it.each(["shipment", "external"] as const)(
    "scope %s selecciona expense_client_id y devuelve el cliente",
    async (scope) => {
      const fake = clientFor(scope);
      const rows = await listTenantExpenses(fake.client, { scope });
      expect(fake.selects.some((cols) => cols.includes("expense_client_id"))).toBe(true);
      expect(rows[0]).toMatchObject({
        id: `gasto-${scope}`,
        expense_client_id: "client-1",
        expense_consolidation_id: "cont-1",
      });
    },
  );
});
