/**
 * SDD-0733 · concurrencia del correlativo de presupuesto/estimado.
 *
 * createQuote pide next_estimate_code y luego inserta; ante 23505 por un alta
 * concurrente con el mismo quote_code reintenta con el siguiente correlativo
 * hasta 3 intentos (patrón SDD-0728).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditDenial: vi.fn(async () => null),
  moduleViewDenial: vi.fn(async () => null),
}));

type Reply = { data?: unknown; error: { code?: string; message?: string } | null };

let rpcCodes: string[] = [];
let insertQueue: Reply[] = [];
let insertRows: Array<Record<string, unknown>> = [];

const supabase = {
  rpc: async (name: string) => {
    if (name !== "next_estimate_code") throw new Error(`RPC inesperada: ${name}`);
    const code = `PR-${String(rpcCodes.length + 1).padStart(4, "0")}`;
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
    if (table === "quotes") {
      return {
        insert: async (row: Record<string, unknown>) => {
          insertRows.push(row);
          return insertQueue.shift() ?? { error: null };
        },
      };
    }
    throw new Error(`tabla inesperada: ${table}`);
  },
};

vi.mock("@/lib/db/server", () => ({ createClient: async () => supabase }));

const { createQuote } = await import("../actions");

function formData(): FormData {
  const f = new FormData();
  f.set("service", "consolidado_lcl");
  f.set("client_markbox", "DTD-9001");
  f.set("client_name", "Cliente Sintético");
  f.set("origin", "China");
  f.set("destination", "Caracas");
  f.set("cbm", "2");
  f.set("rate_per_cbm", "100");
  f.set("valid_until", "2026-12-31");
  return f;
}

beforeEach(() => {
  rpcCodes = [];
  insertQueue = [];
  insertRows = [];
});

describe("SDD-0733 · createQuote ante colisión de correlativo", () => {
  it("reintenta con el siguiente código cuando el insert choca por 23505", async () => {
    insertQueue = [
      { error: { code: "23505", message: "duplicate key quotes_tenant_id_quote_code_key" } },
      { error: null },
    ];
    const res = await createQuote({}, formData());
    expect(res).toEqual({ ok: true, createdCode: "PR-0002" });
    expect(rpcCodes).toEqual(["PR-0001", "PR-0002"]);
    expect(insertRows.map((r) => r.quote_code)).toEqual(["PR-0001", "PR-0002"]);
  });

  it("tras 3 colisiones seguidas devuelve error explícito", async () => {
    insertQueue = [
      { error: { code: "23505", message: "colisión 1" } },
      { error: { code: "23505", message: "colisión 2" } },
      { error: { code: "23505", message: "colisión 3" } },
    ];
    const res = await createQuote({}, formData());
    expect(res).toEqual({ error: "No se pudo crear el estimado: colisión 3" });
    expect(rpcCodes).toEqual(["PR-0001", "PR-0002", "PR-0003"]);
  });
});
