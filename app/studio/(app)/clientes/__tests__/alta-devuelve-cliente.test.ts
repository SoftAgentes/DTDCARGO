/**
 * SDD-0725 · el alta canónica devuelve lo mínimo del cliente creado para que
 * «Asignar cliente» lo seleccione sin otra búsqueda. Sin email no dispara
 * bienvenida ni invitación al Portal.
 *
 * Supabase se mockea — sin red ni DB real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rpcCalls: [] as string[],
  welcomeCalls: [] as unknown[],
}));

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/studio/welcome-email", () => ({
  sendWelcomeEmail: async (...args: unknown[]) => {
    h.welcomeCalls.push(args);
    return { ok: true };
  },
}));

function makeSupabase() {
  return {
    auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
    from(table: string) {
      const chain: Record<string, unknown> = {
        select() {
          return chain;
        },
        eq() {
          return chain;
        },
        is() {
          return chain;
        },
        limit() {
          return chain;
        },
        maybeSingle: async () => {
          if (table === "user_tenants") {
            return { data: { tenant_id: "tenant-1", role: "admin" }, error: null };
          }
          return { data: null, error: null };
        },
        insert() {
          return {
            select() {
              return {
                single: async () => ({
                  data: { id: "c-nuevo", person_id: "p-nuevo" },
                  error: null,
                }),
              };
            },
          };
        },
      };
      return chain;
    },
    rpc: async (name: string) => {
      h.rpcCalls.push(name);
      if (name === "next_markbox") return { data: "DTD-9059", error: null };
      return { data: null, error: null };
    },
  };
}

vi.mock("@/lib/db/server", () => ({ createClient: async () => makeSupabase() }));

import { createClientAction } from "../actions";

function form(): FormData {
  const f = new FormData();
  f.set("doc_kind", "persona");
  f.set("name", "Alejandro Pérez");
  f.set("tier", "regular");
  f.set("rif", "V-12345678");
  return f;
}

beforeEach(() => {
  h.rpcCalls = [];
  h.welcomeCalls = [];
});

describe("createClientAction · devuelve el cliente creado (SDD-0725)", () => {
  it("incluye id, Shipping Mark, nombre y documento para encadenar la asignación", async () => {
    const res = await createClientAction({}, form());
    expect(res.ok).toBe(true);
    expect(res.createdMarkbox).toBe("DTD-9059");
    expect(res.createdClient).toEqual({
      id: "c-nuevo",
      markbox: "DTD-9059",
      name: "Alejandro Pérez",
      rif: "V-12345678",
      person_id: "p-nuevo",
    });
  });

  it("sin email no dispara bienvenida ni invitación al Portal", async () => {
    await createClientAction({}, form());
    expect(h.rpcCalls).toContain("next_markbox");
    expect(h.rpcCalls).not.toContain("portal_invite_client");
    expect(h.welcomeCalls).toHaveLength(0);
  });
});
