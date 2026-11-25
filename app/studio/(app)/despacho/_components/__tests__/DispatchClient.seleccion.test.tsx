import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EligiblePackage } from "@/lib/studio/dispatch-types";
import { DEFAULT_DISPATCH_RULES } from "@/lib/studio/dispatch-rules-types";

const h = vi.hoisted(() => ({
  url: "hub=valencia", create: vi.fn(), cancel: vi.fn(),
  router: { replace: vi.fn(), refresh: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => h.router, usePathname: () => "/studio/despacho",
  useSearchParams: () => new URLSearchParams(h.url),
}));
vi.mock("@/lib/studio/hooks/use-realtime-refresh", () => ({ useRealtimeRefresh: () => ({ status: "connected" }) }));
vi.mock("../../actions", () => ({ createDispatchOrderAction: h.create, cancelDispatchOrderAction: h.cancel }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key }));
import { DispatchClient } from "../DispatchClient";

type Props = Parameters<typeof DispatchClient>[0];
const fecha = "2026-11-20T10:00:00Z";
function paquete(id: string, cajas = 5): EligiblePackage {
  return { id, package_kind: "warehouse_receipt_cn", markbox: `FICT-${id}`, client_name: `Cliente ficticio ${id}`,
    city: "Valencia", pay: "pagado", description: null, boxes_total: cajas, weight_kg: 10, cbm: 1,
    hs_code: null, aes_code: null, received_at: fecha, days_in_warehouse: 2, score: 60 };
}
const comunes: Omit<Props, "queue" | "filters"> = {
  activeOds: [], tenantId: null,
  rules: { ...DEFAULT_DISPATCH_RULES, tenant_id: "ficticio", updated_by: null, updated_at: fecha },
  kpis: { packagesInQueue: 2, activeOds: 0, todayCreated: 0, todayCompleted: 0, avgCapacityUsagePct: 0, cancelledThisWeek: 0 },
  routes: [{ id: "ruta", tenant_id: "ficticio", route_code: "FICT-R", name: "Ruta ficticia", route_type: "directa",
    hub: "valencia", origin_city: "Valencia", destination_city: "Valencia", intermediate_cities: [], sla_hours: 1,
    active: true, notes: null, created_by: null, updated_by: null, created_at: fecha, updated_at: fecha, deleted_at: null }],
  availableTrucks: [{ id: "camion", tenant_id: "ficticio", plate: "FICT-1", brand: null, vehicle_type: null,
    hub_code: null, owned: true, capacity_cbm: 100, capacity_kg: 1000, driver_id: null, km: 0, fuel_type: null,
    consumption_km_l: null, next_service_at: null, status: "disponible", notes: null, deleted_at: null, created_at: fecha, updated_at: fecha }],
  availableDrivers: [{ id: "chofer", tenant_id: "ficticio", name: "Chofer ficticio", cedula: null, phone: null, email: null,
    license_class: null, license_expires: null, hub_code: null, exp_years: 0, rating: null, trips_30d: 0, last_trip: null,
    address: null, emergency_contact: null, safety_certified: false, status: "disponible", notes: null, deleted_at: null,
    created_at: fecha, updated_at: fecha }],
};
function vista(queue: EligiblePackage[]) { return <DispatchClient {...comunes} queue={queue} filters={{}} />; }
function casilla(id: string) { return within(screen.getByRole("row", { name: new RegExp(`FICT-${id}\\b`) })).getByRole("checkbox"); }
function cantidad(id: string) { return within(screen.getByRole("row", { name: new RegExp(`FICT-${id}\\b`) })).getByRole("spinbutton"); }
function payload() { return JSON.parse(String(new FormData(document.querySelector<HTMLFormElement>("#create-od-form")!).get("packages"))); }
async function configurar(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText("Ruta"), "ruta");
  await user.selectOptions(screen.getByLabelText("Camión"), "camion");
  await user.selectOptions(screen.getByLabelText("Chofer"), "chofer");
}
beforeEach(() => {
  vi.clearAllMocks(); h.url = "hub=valencia";
  h.router.replace.mockImplementation((url: string) => { h.url = url.split("?")[1] ?? ""; });
  h.create.mockResolvedValue({ error: "Denegación simulada en memoria" });
});
afterEach(cleanup);

describe("SDD-0688 · Despacho con tabla y panel reales", () => {
  it.each(["refresh", "hub"])("A→B por %s: no abre un panel de cero paquetes", async (cambio) => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A")]));
    await user.click(casilla("A"));
    if (cambio === "hub") h.url = "hub=maracaibo";
    rerender(vista([paquete("B")])); expect(casilla("B")).not.toBeChecked();
    const antigua = screen.queryByRole("button", { name: "Crear OD" });
    if (antigua) { await user.click(antigua); rerender(vista([paquete("B")])); }
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Crear OD" })).toBeNull();
    expect(h.create).not.toHaveBeenCalled();
    rerender(vista([paquete("A"), paquete("B")])); expect(casilla("A")).not.toBeChecked();
  });

  it("A+B→B conserva cantidad parcial legítima por ID y limita el formulario a B", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A"), paquete("B")]));
    await user.click(casilla("A")); await user.click(casilla("B"));
    fireEvent.change(cantidad("A"), { target: { value: "3" } });
    fireEvent.change(cantidad("B"), { target: { value: "2" } });
    h.url = "hub=maracaibo"; rerender(vista([paquete("B"), paquete("C")]));
    expect(casilla("B")).toBeChecked(); expect(cantidad("B")).toHaveValue(2); expect(casilla("C")).not.toBeChecked();
    expect(screen.getByText("1 paquete seleccionados")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("B"), paquete("C")]));
    expect(payload()).toEqual([{ package_kind: "warehouse_receipt_cn", package_id: "B", boxes_shipped: 2, split_reason: null, split_reason_text: null }]);
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" })).toBeDisabled();
    await configurar(user);
    await user.selectOptions(within(screen.getByRole("dialog")).getAllByRole("combobox").at(-1)!, "cliente_pidio_esperar");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" }));
    await waitFor(() => expect(h.create).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String(h.create.mock.calls[0][1].get("packages")))).toEqual(payload());
    expect(payload()[0]).toMatchObject({ package_id: "B", boxes_shipped: 2, split_reason: "cliente_pidio_esperar" });
    expect(screen.getByRole("alert")).toHaveTextContent("Denegación simulada en memoria");
  });

  it("panel abierto A+B→B actualiza resumen, cantidades y motivos; A no resucita al volver", async () => {
    const user = userEvent.setup(); const inicial = [paquete("A"), paquete("B")];
    const { rerender } = render(vista(inicial));
    await user.click(casilla("A")); await user.click(casilla("B"));
    fireEvent.change(cantidad("A"), { target: { value: "1" } });
    fireEvent.change(cantidad("B"), { target: { value: "2" } });
    await user.click(screen.getByRole("button", { name: "Crear OD" })); rerender(vista(inicial));
    const razones = within(screen.getByRole("dialog")).getAllByRole("combobox").slice(-2);
    await user.selectOptions(razones[0], "dano_caja"); await user.selectOptions(razones[1], "cliente_pidio_esperar");
    rerender(vista([paquete("B")]));
    expect(screen.getByRole("dialog")).toHaveTextContent("1 paquete seleccionados");
    expect(payload().map((p: { package_id: string }) => p.package_id)).toEqual(["B"]);
    expect(payload()[0]).toMatchObject({ boxes_shipped: 2, split_reason: "cliente_pidio_esperar" });
    rerender(vista([paquete("B", 2)]));
    expect(payload()[0]).toMatchObject({ package_id: "B", boxes_shipped: 2, split_reason: null });
    rerender(vista([paquete("B", 5)]));
    expect(payload()[0]).toMatchObject({ package_id: "B", boxes_shipped: 2, split_reason: null });
    rerender(vista(inicial)); expect(casilla("A")).not.toBeChecked();
    await user.keyboard("{Escape}"); rerender(vista(inicial));
    await user.click(casilla("A")); expect(cantidad("A")).toHaveValue(5);
    await user.click(screen.getByRole("button", { name: "Crear OD" })); rerender(vista(inicial));
    expect(payload().find((p: { package_id: string }) => p.package_id === "A")).toMatchObject({ boxes_shipped: 5, split_reason: null });
  });

  it("panel abierto pierde todo, limpia view y no reaparece al volver la fila", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A")]));
    await user.click(casilla("A")); await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("A")])); expect(screen.getByRole("dialog")).toBeInTheDocument();
    rerender(vista([paquete("B")])); expect(screen.queryByRole("dialog")).toBeNull();
    expect(h.url).not.toContain("view=create-od");
    rerender(vista([paquete("A"), paquete("B")])); expect(casilla("A")).not.toBeChecked(); expect(screen.queryByRole("dialog")).toBeNull();
    expect(h.create).not.toHaveBeenCalled();
  });

  it("al reducir disponibles recorta el exceso, conserva parciales válidas y no envía motivos de filas completas", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A"), paquete("B")]));
    await user.click(casilla("A")); await user.click(casilla("B"));
    fireEvent.change(cantidad("A"), { target: { value: "4" } }); fireEvent.change(cantidad("B"), { target: { value: "2" } });
    rerender(vista([paquete("A", 3), paquete("B", 4)]));
    expect(cantidad("A")).toHaveValue(3); expect(cantidad("B")).toHaveValue(2);
    fireEvent.change(cantidad("A"), { target: { value: "99" } }); expect(cantidad("A")).toHaveValue(3);
    await user.click(screen.getByRole("button", { name: "Limpiar" }));
    expect(casilla("A")).not.toBeChecked(); expect(screen.queryByRole("spinbutton")).toBeNull();
    await user.click(casilla("B")); expect(cantidad("B")).toHaveValue(4);
  });

  it("pending del panel real bloquea repetir y el error de memoria conserva selección", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A")]));
    await user.click(casilla("A")); await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("A")])); await configurar(user);
    let resolver!: (valor: { error: string }) => void;
    h.create.mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
    const enviar = within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" });
    await user.click(enviar); expect(enviar).toBeDisabled(); await user.click(enviar);
    expect(h.create).toHaveBeenCalledTimes(1);
    await act(async () => resolver({ error: "Sin permiso (control ficticio)" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Sin permiso (control ficticio)"); expect(casilla("A")).toBeChecked();
  });
});
