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
  it.each(["error", "éxito"] as const)("un único aviso conserva el lote tras cerrar con resultado %s", async (resultado) => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A")]));
    await user.click(casilla("A")); await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("A")])); await configurar(user);
    let resolver!: (valor: { error?: string; ok?: boolean }) => void;
    h.create.mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" }));
    const avisosDelEnvio = () => Array.from(document.querySelectorAll(".studio-aviso")).filter(el => el.textContent?.includes("FICT-A: 5 cajas"));
    expect(avisosDelEnvio()).toHaveLength(1);
    expect(avisosDelEnvio()[0]).toHaveAttribute("role", "status");
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "chrome.action.close" })).toBeDisabled();
    await act(async () => resolver(resultado === "error" ? { error: "RECHAZO_ORIGINAL" } : { ok: true }));
    expect(avisosDelEnvio()).toHaveLength(1);
    expect(avisosDelEnvio()[0]).toHaveAttribute("role", resultado === "error" ? "alert" : "status");
    if (screen.queryByRole("dialog")) {
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "chrome.action.close" }));
      rerender(vista([paquete("A")]));
    }
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(avisosDelEnvio()).toHaveLength(1);
    const refreshAlCerrar = h.router.refresh.mock.calls.length;
    rerender(vista([paquete("B")])); rerender(vista([paquete("B")]));
    expect(avisosDelEnvio()).toHaveLength(1);
    expect(avisosDelEnvio()[0]).not.toHaveTextContent("FICT-B");
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.router.refresh).toHaveBeenCalledTimes(refreshAlCerrar);
  });

  it("un payload retirado se rechaza antes de la acción y deja un aviso accesible", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("B")]));
    await user.click(casilla("B")); await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("B")])); await configurar(user);
    const input = document.querySelector<HTMLInputElement>('input[name="packages"]')!;
    input.value = JSON.stringify([{ package_id: "A", boxes_shipped: 5 }]);
    fireEvent.submit(document.querySelector<HTMLFormElement>("#create-od-form")!);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("La selección cambió"));
    expect(h.create).not.toHaveBeenCalled();
  });
  for (const parcial of [false, true]) {
    it.each(["error", "éxito"] as const)(`resultado %s conserva envío original durante pérdida ${parcial ? "parcial" : "total"} y no limpia B posterior`, async (resultado) => {
      const user = userEvent.setup();
      const inicial = parcial ? [paquete("A"), paquete("B")] : [paquete("A")];
      const { rerender } = render(vista(inicial));
      await user.click(casilla("A"));
      if (parcial) { await user.click(casilla("B")); fireEvent.change(cantidad("B"), { target: { value: "2" } }); }
      await user.click(screen.getByRole("button", { name: "Crear OD" })); rerender(vista(inicial));
      await configurar(user);
      if (parcial) await user.selectOptions(within(screen.getByRole("dialog")).getAllByRole("combobox").at(-1)!, "cliente_pidio_esperar");
      let resolver!: (valor: { error?: string; ok?: boolean }) => void;
      h.create.mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
      const original = payload();
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" }));
      expect(h.create).toHaveBeenCalledTimes(1);
      const actuales = parcial ? [paquete("B"), paquete("C")] : [paquete("B")];
      // Navegar fuera del panel también debe conservar al dueño de la acción.
      if (!parcial) h.url = "hub=maracaibo";
      rerender(vista(actuales));
      if (parcial) {
        expect(payload()).toEqual(original);
        expect(document.querySelector('button[form="create-od-form"][type="submit"]')).toBeDisabled();
      } else {
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.getAllByRole("status").find(el => el.textContent?.includes("Creando orden de despacho"))).toHaveTextContent("FICT-A: 5 cajas");
        await user.click(casilla("B"));
        expect(screen.getByRole("button", { name: "Crear OD" })).toBeDisabled();
      }
      await act(async () => resolver(resultado === "error" ? { error: "RECHAZO_ORIGINAL" } : { ok: true }));
      expect(casilla("B")).toBeChecked();
      if (parcial) expect(cantidad("B")).toHaveValue(2);
      const recibo = resultado === "error" ? screen.getByRole("alert") : screen.getAllByRole("status").find(el => el.textContent?.includes("Orden de despacho creada."))!;
      expect(recibo).toHaveTextContent("FICT-A: 5 cajas");
      if (parcial) expect(recibo).toHaveTextContent("FICT-B: 2 cajas");
      expect(h.router.refresh).toHaveBeenCalledTimes(resultado === "éxito" ? 1 : 0);
      rerender(vista(actuales)); rerender(vista(actuales));
      expect(h.router.refresh).toHaveBeenCalledTimes(resultado === "éxito" ? 1 : 0);
      expect(h.create).toHaveBeenCalledTimes(1);
      if (resultado === "error") {
        if (!parcial) {
          await user.click(screen.getByRole("button", { name: "Crear OD" })); rerender(vista(actuales));
          await configurar(user);
        }
        expect(payload().map((p: { package_id: string }) => p.package_id)).toEqual(["B"]);
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" }));
        await waitFor(() => expect(h.create).toHaveBeenCalledTimes(2));
        expect(JSON.parse(String(h.create.mock.calls[1][1].get("packages"))).map((p: { package_id: string }) => p.package_id)).toEqual(["B"]);
      }
    });
  }

  it.each(["error", "éxito"] as const)("pérdida total con la misma URL conserva %s sin rehabilitar A", async (resultado) => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A")]));
    await user.click(casilla("A")); await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("A")])); await configurar(user);
    let resolver!: (valor: { error?: string; ok?: boolean }) => void;
    h.create.mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("B")]));
    expect(screen.getByRole("dialog")).toHaveTextContent("FICT-A");
    expect(payload().map((p: { package_id: string }) => p.package_id)).toEqual(["A"]);
    await act(async () => resolver(resultado === "error" ? { error: "RECHAZO_ORIGINAL" } : { ok: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("#create-od-form")).toBeNull();
    expect(screen.queryByRole("button", { name: "Crear OD" })).toBeNull();
    const recibo = screen.getAllByRole(resultado === "error" ? "alert" : "status").find(el => el.textContent?.includes("FICT-A: 5 cajas"));
    expect(recibo).toBeDefined();
    expect(h.router.refresh).toHaveBeenCalledTimes(resultado === "éxito" ? 1 : 0);
    rerender(vista([paquete("A"), paquete("B")]));
    expect(casilla("A")).not.toBeChecked(); expect(h.create).toHaveBeenCalledTimes(1);
  });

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
    let resolver!: (valor: { error: string }) => void;
    h.create.mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" }));
    await waitFor(() => expect(h.create).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String(h.create.mock.calls[0][1].get("packages")))).toEqual(payload());
    expect(payload()[0]).toMatchObject({ package_id: "B", boxes_shipped: 2, split_reason: "cliente_pidio_esperar" });
    const panel = within(screen.getByRole("dialog"));
    await waitFor(() => {
      const pendiente = panel.getAllByRole("status").find(aviso => aviso.textContent?.includes("Creando orden de despacho…"));
      expect(pendiente).toHaveTextContent("FICT-B: 2 cajas");
    });
    expect(panel.getByRole("button", { name: "chrome.drawer.submitting" })).toBeDisabled();
    expect(panel.queryByRole("alert")).toBeNull();
    await act(async () => resolver({ error: "Denegación simulada en memoria" }));
    await waitFor(() => expect(panel.getByRole("alert")).toHaveTextContent("Denegación simulada en memoria"));
    expect(panel.getByRole("alert")).toHaveTextContent("FICT-B: 2 cajas");
    expect(casilla("B")).toBeChecked(); expect(cantidad("B")).toHaveValue(2);
    expect(payload()[0]).toMatchObject({ package_id: "B", boxes_shipped: 2, split_reason: "cliente_pidio_esperar" });
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.router.refresh).not.toHaveBeenCalled();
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

  it("tras un éxito, otra selección y su panel no muestran el resultado anterior", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A"), paquete("B")]));
    await user.click(casilla("A")); await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("A"), paquete("B")])); await configurar(user);
    h.create.mockResolvedValueOnce({ ok: true });
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Crear OD" }));
    await waitFor(() => expect(screen.getAllByRole("status").find(el => el.textContent?.includes("Orden de despacho creada."))).toHaveTextContent("FICT-A: 5 cajas"));
    rerender(vista([paquete("B")]));
    const avisoViejo = () => Array.from(document.querySelectorAll(".studio-aviso"))
      .filter(el => el.textContent?.includes("Orden de despacho creada.") || el.textContent?.includes("FICT-A: 5 cajas"));
    // Seguir viendo el éxito mientras nadie toca la selección.
    expect(avisoViejo()).toHaveLength(1);
    await user.click(casilla("B"));
    expect(avisoViejo()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Crear OD" })); rerender(vista([paquete("B")]));
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Orden de despacho creada.");
    expect(screen.getByRole("dialog")).not.toHaveTextContent("FICT-A: 5 cajas");
    expect(avisoViejo()).toHaveLength(0);
    expect(h.create).toHaveBeenCalledTimes(1);
  });

  it("un error de lectura de la selección dice que no se envió nada", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista([paquete("A")]));
    await user.click(casilla("A")); await user.click(screen.getByRole("button", { name: "Crear OD" }));
    rerender(vista([paquete("A")])); await configurar(user);
    document.querySelector<HTMLInputElement>('input[name="packages"]')!.value = "{no es JSON";
    fireEvent.submit(document.querySelector<HTMLFormElement>("#create-od-form")!);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No se pudo leer la selección; no se envió nada."));
    expect(h.create).not.toHaveBeenCalled();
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
