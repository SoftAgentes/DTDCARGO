// @vitest-environment node
/**
 * SDD-0721 · La regla de producto es «cualquier empleado activo», no la matriz
 * de edición de Naviera. Estas pruebas defienden ese candado y su alcance.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STUDIO_USER_ROLES, type StudioUserRole } from "@/lib/studio/user-types";

const state = vi.hoisted(() => ({
  access: vi.fn(),
  from: vi.fn(),
  tenantFilter: vi.fn(),
  getTrackingPlan: vi.fn(),
  saveTrackingPlanRow: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({ from: state.from }),
}));
vi.mock("@/lib/studio/rbac-guard", () => ({
  getStudioAccess: state.access,
}));
vi.mock("@/lib/studio/tracking-manual-queries", () => ({
  getTrackingPlan: state.getTrackingPlan,
  saveTrackingPlanRow: state.saveTrackingPlanRow,
}));

import { saveConsolidationTrackingPlan } from "../tracking-plan-actions";

const PLAN = {
  departureDate: "2026-10-20",
  transitDays: 67,
  arrivalDate: "2026-12-25",
  customsDays: 10,
  warehouseDays: 2,
  deliveryDays: 2,
  published: true,
};

function empleado(role: StudioUserRole | null) {
  return { role, tenantId: role ? "tenant-1" : null, userId: "user-1" };
}

beforeEach(() => {
  vi.clearAllMocks();
  state.access.mockResolvedValue(empleado("support"));
  state.getTrackingPlan.mockResolvedValue(null);
  state.saveTrackingPlanRow.mockResolvedValue({
    ok: true,
    plan: { ...PLAN, updatedAt: "2026-12-21T00:00:00Z" },
  });
  state.from.mockImplementation((table: string) => {
    if (table !== "consolidations") throw new Error(`Tabla inesperada: ${table}`);
    return {
      select: () => ({
        eq: () => ({
          eq: (column: string, value: unknown) => {
            state.tenantFilter(column, value);
            return {
              is: () => ({
                maybeSingle: async () => ({ data: { id: "cont-1" }, error: null }),
              }),
            };
          },
        }),
      }),
    };
  });
});

describe("SDD-0721 · saveConsolidationTrackingPlan", () => {
  it.each([
    ["sin sesión de empleado", { role: null, tenantId: null, userId: null }],
    ["con sesión de cliente o membresía desactivada", empleado(null)],
  ])("%s no consulta ni guarda", async (_nombre, access) => {
    state.access.mockResolvedValue(access);

    const result = await saveConsolidationTrackingPlan("cont-1", PLAN);

    expect(result.error).toBe("Tu sesion no tiene acceso de empleado a este Studio.");
    expect(state.from).not.toHaveBeenCalled();
    expect(state.getTrackingPlan).not.toHaveBeenCalled();
    expect(state.saveTrackingPlanRow).not.toHaveBeenCalled();
  });

  it.each(STUDIO_USER_ROLES)("el rol activo %s guarda dentro de su tenant", async (role) => {
    state.access.mockResolvedValue(empleado(role));

    const result = await saveConsolidationTrackingPlan("cont-1", PLAN);

    expect(result.ok).toBe(true);
    expect(state.tenantFilter).toHaveBeenCalledWith("tenant_id", "tenant-1");
    expect(state.saveTrackingPlanRow).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: "tenant-1",
        consolidationId: "cont-1",
        userId: "user-1",
        plan: PLAN,
      }),
    );
  });
});
