// @vitest-environment node
/**
 * SDD-0735 · permisos: una acción que el menú oculta para el rol tampoco pasa
 * en el servidor, porque la server action de destino conserva su guard real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { supabaseDouble, type DoubleHandle } from "@/lib/studio/__tests__/user-tenants-double";

const db = vi.hoisted(() => ({ actual: null as DoubleHandle | null }));

vi.mock("@/lib/db/server", () => ({
  createClient: async () => db.actual!.client,
}));
vi.mock("@/lib/studio/role-module-overrides-queries", () => ({
  getRoleModuleOverrides: async () => ({}),
}));
vi.mock("@/lib/studio/user-module-grants-queries", () => ({
  getMyModuleGrants: async () => ({}),
}));

import { createExpenseAction } from "@/app/studio/(app)/gastos/actions";
import { accionesRapidasDisponibles } from "@/lib/studio/acciones-rapidas/acceso";
import { FEATURE_FLAG_DEFAULTS } from "@/lib/studio/feature-flags-types";
import type { StudioUserRole } from "@/lib/studio/user-types";

function sembrar(role: StudioUserRole | null) {
  db.actual = supabaseDouble({
    userId: role ? "usuario-prueba" : null,
    memberships: role
      ? [{ user_id: "usuario-prueba", tenant_id: "tenant-prueba", role, disabled_at: null, warehouse_scope: "all" }]
      : [],
  });
}

beforeEach(() => sembrar("commercial"));

describe("permisos de acciones rápidas · oculta en UI y bloqueada en servidor", () => {
  it("commercial no ve Nuevo gasto en el menú filtrado", () => {
    const r = accionesRapidasDisponibles({ role: "commercial", warehouseScope: "all" }, FEATURE_FLAG_DEFAULTS);
    expect(r.acciones.map((a) => a.id)).not.toContain("nuevo-gasto");
    expect(r.porDefecto).not.toContain("nuevo-gasto");
  });

  it("commercial que invoca createExpenseAction directo recibe la denegación sin escribir", async () => {
    const res = await createExpenseAction({}, new FormData());
    expect(res).toEqual({ error: "No tienes permiso para realizar esta acción." });
    expect(db.actual!.writes).toEqual([]);
    expect(db.actual!.reads).not.toContain("expenses");
  });

  it("sin membresía activa tampoco pasa el filtro ni la acción de gastos", async () => {
    sembrar(null);
    const r = accionesRapidasDisponibles({ role: null, warehouseScope: "all" }, FEATURE_FLAG_DEFAULTS);
    expect(r.acciones).toEqual([]);
    const res = await createExpenseAction({}, new FormData());
    expect(res).toEqual({ error: "No tienes permiso para realizar esta acción." });
    expect(db.actual!.writes).toEqual([]);
  });
});
