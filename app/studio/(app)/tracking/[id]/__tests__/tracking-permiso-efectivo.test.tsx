/** Fixtures ficticios; matriz y gates reales, solo fronteras de DB sustituidas. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { supabaseDouble } from "@/lib/studio/__tests__/user-tenants-double";
import type { RoleModuleOverrides, UserModuleGrants } from "@/lib/studio/rbac";
import { canEditModule } from "@/lib/studio/rbac";
import type { Shipment } from "@/lib/studio/shipment-types";
import type { StudioUserRole } from "@/lib/studio/user-types";

const h = vi.hoisted(() => ({
  overrides: {} as RoleModuleOverrides,
  grants: {} as UserModuleGrants,
  save: vi.fn(),
}));
vi.mock("@/lib/db/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/studio/platform-admin", () => ({ isPlatformAdmin: async () => false }));
vi.mock("@/lib/studio/role-module-overrides-queries", () => ({ getRoleModuleOverrides: async () => h.overrides }));
vi.mock("@/lib/studio/user-module-grants-queries", () => ({ getMyModuleGrants: async () => h.grants }));
vi.mock("../actions", () => ({ updateShipment: h.save, updateShipmentPlan: h.save }));
vi.mock("../datos-reservados-actions", () => ({ updateShipmentSinUbicacion: h.save }));
vi.mock("../_components/ChangeDestinationModal", () => ({ ChangeDestinationModal: () => null }));
import { moduleEditGate, moduleEditDenial } from "@/lib/studio/rbac-guard";
import { ShipmentDataPanel } from "../_components/ShipmentDataPanel";
import { ShipmentPlanPanel } from "../_components/ShipmentPlanPanel";

const fixture = {
  id: "envio-ficticio", status: "in_transit", shipment_service: "transporte_terrestre",
  client_name: "Cliente ficticio", client_markbox: "DTD-1234", origin: "Yiwu", destination: "Valencia",
  destination_gps: "10.1,-68.1", weight_kg: 12.5, volume_m3: 0.25,
  vehicle_category: "camion_chico", vehicle_model: "Modelo ficticio", notes: "Nota ficticia",
  planning_timezone: "America/Caracas", planning_version: 1,
  planned_departure_at: "2026-11-24T12:00:00Z", planned_arrival_at: null, planned_delivery_at: null,
} as unknown as Shipment;
const user = "11111111-1111-4111-8111-111111111111";
const tenant = "22222222-2222-4222-8222-222222222222";
function cliente(role: StudioUserRole, scope = "all", disabled_at: string | null = null) {
  return supabaseDouble({ userId: user, memberships: [{ user_id: user, tenant_id: tenant, role, warehouse_scope: scope, disabled_at }] }).client as unknown as Parameters<typeof moduleEditGate>[0];
}
afterEach(() => { cleanup(); h.overrides = {}; h.grants = {}; vi.clearAllMocks(); });

describe("Tracking: permiso efectivo y presentación", () => {
  it.each([false, true])("support solo lee, contenedor=%s", async (enContenedor) => {
    const db = cliente("support");
    const gate = await moduleEditGate(db, "tracking");
    expect(gate.ok).toBe(false);
    expect(await moduleEditDenial(db, "tracking")).not.toBeNull();
    const { container } = render(<><ShipmentDataPanel shipment={fixture} canEdit={gate.ok} enContenedor={enContenedor} puedeCorregir /><ShipmentPlanPanel shipment={fixture} canEdit={gate.ok} /></>);
    expect(container.querySelector("form, input, select, textarea, button")).toBeNull();
    for (const value of ["Yiwu", "Valencia", "Modelo ficticio", "Nota ficticia", "10.1,-68.1", "12,50 kg", "0,25 m³", "Zona horaria", "Salida planificada"]) {
      expect(container.textContent).toContain(value);
    }
    expect(container.textContent).not.toContain("Corregir medidas");
    expect(h.save).not.toHaveBeenCalled();
  });

  it("operations permitido conserva inputs/names y Plan editable", async () => {
    const gate = await moduleEditGate(cliente("operations"), "tracking");
    expect(gate.ok).toBe(true);
    const { container, rerender } = render(<ShipmentDataPanel shipment={fixture} canEdit={gate.ok} />);editarSiDisponible();
    const data = new FormData(container.querySelector("form")!);
    for (const name of ["origin", "destination", "destination_gps", "weight_kg", "volume_m3", "vehicle_category", "vehicle_model", "notes"]) expect(data.has(name)).toBe(true);
    rerender(<ShipmentDataPanel shipment={fixture} canEdit={gate.ok} enContenedor puedeCorregir />);editarSiDisponible();
    expect(container.querySelector('[name="weight_kg"], [name="volume_m3"]')).toBeNull();
    expect(container.textContent).toContain("Corregir medidas");
    rerender(<ShipmentPlanPanel shipment={fixture} canEdit={gate.ok} />);editarSiDisponible();
    expect(container.querySelector('button[type="submit"]')).not.toBeNull();
  });

  it("override efectivo deniega aunque el rol por defecto permita", async () => {
    expect(canEditModule("operations", "tracking")).toBe(true);
    h.overrides = { "operations:tracking": { view: true, edit: false } };
    const db = cliente("operations");
    const gate = await moduleEditGate(db, "tracking");
    expect(gate.ok).toBe(false);
    expect(await moduleEditDenial(db, "tracking")).not.toBeNull();
    const { container } = render(<><ShipmentDataPanel shipment={fixture} canEdit={gate.ok} /><ShipmentPlanPanel shipment={fixture} canEdit={gate.ok} /></>);
    expect(container.querySelector("form, input, select, textarea, button")).toBeNull();
  });

  it("grants suman edición y support sigue siendo de lectura", async () => {
    h.overrides = { "operations:tracking": { view: true, edit: false } };
    h.grants = { tracking: { view: true, edit: true } };
    expect((await moduleEditGate(cliente("operations"), "tracking")).ok).toBe(true);
    expect((await moduleEditGate(cliente("support"), "tracking")).ok).toBe(false);
  });

  it.each(["cn", "ve"])("scope %s no deniega Tracking: el helper no limita este módulo", async (scope) => {
    expect((await moduleEditGate(cliente("operations", scope), "tracking")).ok).toBe(true);
  });

  it("membership desactivada cierra el gate", async () => {
    expect((await moduleEditGate(cliente("operations", "all", "2026-11-24T00:00:00Z"), "tracking")).ok).toBe(false);
  });

  it("lectura oculta nombre y GPS en HTML completo, incluso con datos residuales", () => {
    const { container } = render(<ShipmentDataPanel shipment={fixture} canEdit={false} nombresOcultos />);editarSiDisponible();
    expect(container.innerHTML).not.toContain(fixture.client_name!);
    expect(container.innerHTML).not.toContain(fixture.destination_gps!);
    expect(container.innerHTML).toContain("DTD-1234");
    expect(container.querySelector("form, input, select, textarea, button")).toBeNull();
  });
});

function editarSiDisponible() { const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Editar datos' || el.textContent === 'Editar plan'); if (button) fireEvent.click(button); }
