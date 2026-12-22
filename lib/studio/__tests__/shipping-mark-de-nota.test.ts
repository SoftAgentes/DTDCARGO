import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dobleSupabase } from "./privacidad-cn-double";
import { markboxCoincide, shippingMarkDeNota } from "../markbox-history-queries";

describe("SDD-0728 · Shipping Mark de la nota de entrega", () => {
  it("resuelve el cliente por el código de la caja y trae su historial", async () => {
    const { client } = dobleSupabase({
      tablas: {
        client_markbox_history: [
          { id: "h1", client_id: "c1", markbox: "DTD-8221", reason: "Migración", retired_at: "2026-10-02T00:00:00Z" },
          { id: "h2", client_id: "c1", markbox: "DTD-8000", reason: null, retired_at: "2026-09-01T00:00:00Z" },
        ],
      },
      rpc: {
        resolve_markbox: {
          data: [{ client_id: "c1", canonical_markbox: "DTD-9001", was_redirected: true }],
          error: null,
        },
      },
    });
    const r = await shippingMarkDeNota(client as SupabaseClient, "t1", "DTD-8221");
    expect(r.caja).toBe("DTD-8221");
    expect(r.actual).toBe("DTD-9001");
    expect(r.anteriores.map((h) => h.markbox)).toEqual(["DTD-8221", "DTD-8000"]);
  });

  it("si falla la resolución devuelve solo la caja, sin romper la nota", async () => {
    const { client } = dobleSupabase({
      rpc: { resolve_markbox: { data: null, error: { message: "sin RPC" } } },
    });
    const r = await shippingMarkDeNota(client as SupabaseClient, "t1", "DTD-8221");
    expect(r).toEqual({ caja: "DTD-8221", actual: null, anteriores: [] });
  });

  it("compara Shipping Marks sin espacios ni mayúsculas", () => {
    expect(markboxCoincide(" dtd-9001 ", "DTD-9001")).toBe(true);
    expect(markboxCoincide("DTD-8221", "DTD-9001")).toBe(false);
  });
});
