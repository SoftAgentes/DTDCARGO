// @vitest-environment node
/**
 * SDD-0727 · `cambiarActivoItem` solo acepta un id de ítem válido y un booleano.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  db: null as unknown,
  update: vi.fn(),
  eq: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => m.db }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditGate: async () => ({ ok: true, tenantId: "10000000-0000-4000-8000-000000000001", userId: "u1", role: "admin" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => m.revalidate(...a) }));

import { cambiarActivoItem } from "../actions";

const ID = "00000000-0000-4000-8000-000000000004";
const TENANT = "10000000-0000-4000-8000-000000000001";

beforeEach(() => {
  m.update.mockReset();
  m.eq.mockReset();
  m.revalidate.mockReset();
  const query: Record<string, unknown> = {
    update: (datos: unknown) => {
      m.update(datos);
      return query;
    },
    eq: (col: string, valor: unknown) => {
      m.eq(col, valor);
      return query;
    },
    then: (resolve: (v: { error: null }) => unknown) => Promise.resolve({ error: null }).then(resolve),
  };
  m.db = { from: () => query };
});

describe("cambiarActivoItem · SDD-0727", () => {
  it("rechaza ids inválidos y valores no booleanos sin tocar la base", async () => {
    expect(await cambiarActivoItem("", true)).toMatchObject({ ok: false });
    expect(await cambiarActivoItem("no-es-uuid", true)).toMatchObject({ ok: false });
    expect(await cambiarActivoItem(ID, "sí" as unknown as boolean)).toMatchObject({ ok: false });
    expect(m.update).not.toHaveBeenCalled();
  });

  it("desactiva y reactiva con el tenant de la sesión", async () => {
    expect(await cambiarActivoItem(ID, false)).toEqual({ ok: true, dato: null });
    expect(m.update).toHaveBeenCalledWith({ deactivated_at: expect.any(String) });
    expect(m.eq).toHaveBeenCalledWith("id", ID);
    expect(m.eq).toHaveBeenCalledWith("tenant_id", TENANT);
    expect(m.revalidate).toHaveBeenCalledWith("/studio/inventario/catalogo");

    m.update.mockReset();
    m.eq.mockReset();
    expect(await cambiarActivoItem(ID, true)).toEqual({ ok: true, dato: null });
    expect(m.update).toHaveBeenCalledWith({ deactivated_at: null });
  });
});
