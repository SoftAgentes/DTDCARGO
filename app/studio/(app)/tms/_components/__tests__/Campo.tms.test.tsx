/** Componentes reales con acciones en memoria y datos íntegramente sintéticos. */
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { validateRouteInput, type TmsActionState } from "@/lib/studio/tms-types";
import type { EligibleShipmentForRoute } from "@/lib/studio/tms-queries";
const h = vi.hoisted(() => ({ truck: vi.fn(), driver: vi.fn(), route: vi.fn() }));
vi.mock("../../actions", () => ({ createTruckAction: h.truck, createDriverAction: h.driver, createRouteAction: h.route }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key }));
import { FieldText, FieldSelect, TruckDrawer } from "../TruckDrawer";
import { DriverDrawer } from "../DriverDrawer";
import { RouteDrawer } from "../RouteDrawer";

afterEach(() => { cleanup(); vi.resetAllMocks(); });
const envio = { id: "envio-sintetico", code: "DTD-SINTETICO", client_name: "Cliente sintético", client_markbox: "DTD-0000", destination: "Origen sintético", delivery_address: "Destino sintético", arrived_destination_at: null } satisfies EligibleShipmentForRoute;
function Banco({ error }: { error?: string }) {
  const [texto, setTexto] = useState("Borrador sintético");
  const [numero, setNumero] = useState("");
  const [notas, setNotas] = useState("Nota\nsintética");
  const [tipo, setTipo] = useState("a");
  return <form>
    <FieldText label="Texto" name="texto" value={texto} onChange={setTexto} obligatorio ayuda="Ayuda de texto" error={error} />
    <FieldText label="Medida" name="medida" type="number" numericType="weight" value={numero} onChange={setNumero} ayuda="Ayuda de medida" error={error} />
    <FieldText label="Notas" name="notas" rows={3} value={notas} onChange={setNotas} ayuda="Ayuda de notas" error={error} />
    <FieldSelect label="Selección" name="tipo" value={tipo} onChange={setTipo} options={[{value:"a",label:"Opción A"},{value:"b",label:"Opción B"}]} ayuda="Ayuda de selección" error={error} />
  </form>;
}

describe("Campo propuesta · helpers reales TMS", () => {
  it.each(["12.5", "12,5"])("asocia ayuda/error al visible y conserva número %s al recibir error", (entrada) => {
    const { container, rerender } = render(<Banco />);
    const numero = screen.getByLabelText("Medida (opcional)");
    expect(screen.getByLabelText("Texto *")).toBeRequired();
    expect(numero).not.toBeRequired();
    fireEvent.change(numero, { target: { value: entrada } });
    fireEvent.change(screen.getByLabelText("Selección (opcional)"), { target: { value: "b" } });
    rerender(<Banco error="Error sintético del servidor" />);
    for(const [label,id] of [["Texto *","texto"],["Medida (opcional)","medida"],["Notas (opcional)","notas"],["Selección (opcional)","tipo"]]) {
      const visible=screen.getByLabelText(label);
      expect(visible).toHaveAttribute("id",`tms-${id}`);
      expect(visible).toHaveAttribute("aria-invalid","true");
      expect(visible.getAttribute("aria-describedby")).toContain(`tms-${id}-ayuda`);
      expect(visible.getAttribute("aria-describedby")).toContain(`tms-${id}-error`);
      expect(document.getElementById(`tms-${id}-error`)).toHaveTextContent("Error sintético del servidor");
    }
    expect(numero.getAttribute("aria-describedby")).toContain("tms-medida-preview");
    expect(numero).toHaveValue(entrada);
    expect(screen.getByLabelText("Texto *")).toHaveValue("Borrador sintético");
    expect(screen.getByLabelText("Notas (opcional)")).toHaveValue("Nota\nsintética");
    const fd=new FormData(container.querySelector("form")!);
    expect(fd.get("medida")).toBe("12.5");expect(fd.get("tipo")).toBe("b");
    expect(container.querySelector('input[type="hidden"][name="medida"]')).not.toHaveAttribute("aria-invalid");
    rerender(<Banco />);
    expect(numero).not.toHaveAttribute("aria-invalid","true");
    expect(numero.getAttribute("aria-describedby")).toContain("tms-medida-preview");
    expect(numero.getAttribute("aria-describedby")).not.toContain("-error");
  });

  it("no crea otra gramática ni envía miles agrupados", () => {
    const { container }=render(<Banco />);
    fireEvent.change(screen.getByLabelText("Medida (opcional)"),{target:{value:"1.234,5"}});
    expect(container.querySelector("form")!.checkValidity()).toBe(false);
    expect(new FormData(container.querySelector("form")!).get("medida")).toBe("");
  });
});

describe("Campo en los tres drawers reales", () => {
  it.each(["12.5","12,5"])("Truck conserva borrador, payload y foco al primer error con %s", async (entrada) => {
    const retorno=Promise.withResolvers<TmsActionState>();h.truck.mockReturnValue(retorno.promise);
    const close=vi.fn();const {container}=render(<TruckDrawer onClose={close} />);
    const plate=screen.getByLabelText("Patente *");
    fireEvent.change(plate,{target:{value:"SINTETICA"}});
    fireEvent.change(screen.getByLabelText("Capacidad kg (opcional)"),{target:{value:entrada}});
    fireEvent.change(screen.getByLabelText("Tipo (opcional)"),{target:{value:"Gandola"}});
    const save=screen.getByRole("button",{name:"Agregar camión"});save.focus();fireEvent.click(save);
    await waitFor(()=>expect(h.truck).toHaveBeenCalledOnce());
    const fd=h.truck.mock.calls[0][1] as FormData;
    expect([...fd.keys()].sort()).toEqual(["plate","vehicle_type","brand","hub_code","owned","capacity_kg","capacity_cbm","km","fuel_type","consumption_km_l","next_service_at","notes"].sort());
    expect(fd.get("plate")).toBe("SINTETICA");expect(fd.get("capacity_kg")).toBe("12.5");expect(fd.get("vehicle_type")).toBe("Gandola");
    expect(save).toBeDisabled();
    await act(async()=>retorno.resolve({fieldErrors:{plate:"Patente sintética repetida",km:"Error secundario"}}));
    await waitFor(()=>expect(plate).toHaveFocus());
    expect(plate).toHaveValue("SINTETICA");expect(screen.getByLabelText("Capacidad kg (opcional)")).toHaveValue(entrada);
    expect(new FormData(container.querySelector("form")!).get("vehicle_type")).toBe("Gandola");expect(close).not.toHaveBeenCalled();
  });

  it("Driver conserva texto y número con error, sin cambiar campos ocultos", async () => {
    const retorno=Promise.withResolvers<TmsActionState>();h.driver.mockReturnValue(retorno.promise);
    const {container}=render(<DriverDrawer onClose={vi.fn()} />);
    const name=screen.getByLabelText("Nombre completo *");fireEvent.change(name,{target:{value:"Chofer sintético"}});
    fireEvent.change(screen.getByLabelText("Años de experiencia (opcional)"),{target:{value:"5"}});
    const save=screen.getByRole("button",{name:"Crear chofer"});save.focus();fireEvent.click(save);
    await waitFor(()=>expect(h.driver).toHaveBeenCalledOnce());
    await act(async()=>retorno.resolve({fieldErrors:{name:"Nombre sintético rechazado",exp_years:"Error secundario"}}));
    await waitFor(()=>expect(name).toHaveFocus());expect(name).toHaveValue("Chofer sintético");
    const fd=new FormData(container.querySelector("form")!);expect([...fd.keys()].sort()).toEqual(["safety_certified","name","cedula","phone","email","license_class","license_expires","hub_code","exp_years","address","emergency_contact","notes"].sort());expect(fd.get("exp_years")).toBe("5");expect(fd.get("safety_certified")).toBe("true");
  });

  it("Route conserva selección, ayuda y stops_json al error, enfocando el control visible", async () => {
    const retorno=Promise.withResolvers<TmsActionState>();h.route.mockReturnValue(retorno.promise);
    const {container}=render(<RouteDrawer onClose={vi.fn()} eligibleShipments={[envio]} availableTrucks={[]} availableDrivers={[]} />);
    const shipment=screen.getByLabelText("Embarque a entregar *");fireEvent.change(shipment,{target:{value:envio.id}});
    await waitFor(()=>expect(screen.getByLabelText("Parada 2")).toHaveValue("Destino sintético"));
    expect(shipment.getAttribute("aria-describedby")).toContain("tms-route-shipment-ayuda");
    fireEvent.change(screen.getByLabelText("Notas para el chofer (opcional)"),{target:{value:"Nota sintética"}});
    const save=screen.getByRole("button",{name:"Crear ruta"});save.focus();fireEvent.click(save);
    await waitFor(()=>expect(h.route).toHaveBeenCalledOnce());
    await act(async()=>retorno.resolve({fieldErrors:{shipment_id:"Selección sintética rechazada",stops:"Error de paradas sintético"}}));
    await waitFor(()=>expect(shipment).toHaveFocus());expect(shipment).toHaveValue(envio.id);
    expect(shipment).toHaveAccessibleDescription(/Selección sintética rechazada/);
    expect(screen.getByLabelText("Parada 1")).toHaveAccessibleDescription(/Completa al menos dos paradas.*Error de paradas sintético/);
    const fd=new FormData(container.querySelector("form")!);expect(fd.getAll("truck_id")).toEqual(["", ""]);expect(fd.getAll("driver_id")).toEqual(["", ""]);expect(fd.get("shipment_id")).toBe(envio.id);expect(fd.get("stops_json")).toBe(JSON.stringify([envio.destination,envio.delivery_address]));expect(fd.get("notes")).toBe("Nota sintética");
  });
  it("éxito conserva la vía de cierre existente", async () => {
    h.truck.mockResolvedValue({ok:true});const close=vi.fn();render(<TruckDrawer onClose={close} />);
    fireEvent.change(screen.getByLabelText("Patente *"),{target:{value:"SINTETICA"}});
    fireEvent.click(screen.getByRole("button",{name:"Agregar camión"}));
    await waitFor(()=>expect(close).toHaveBeenCalledOnce());
  });

});


describe("Route: mínimo de dos paradas a nivel de grupo", () => {
  it.each([
    { valores: ["Origen sintético", "Destino sintético"], habilitado: true },
    { valores: ["Origen sintético", "Intermedia sintética", "Destino sintético"], habilitado: true },
    { valores: ["Origen sintético", "", "Destino sintético"], habilitado: true },
    { valores: ["", "Intermedia sintética", "Destino sintético"], habilitado: true },
    { valores: ["Origen sintético", "Intermedia sintética", ""], habilitado: true },
    { valores: ["Origen sintético", ""], habilitado: false },
    { valores: ["Origen sintético", "", ""], habilitado: false },
    { valores: ["", "   ", "Destino sintético"], habilitado: false },
  ])("$valores conserva contrato, borrador y payload (Guardar=$habilitado)", async ({valores, habilitado}) => {
    const {container}=render(<RouteDrawer onClose={vi.fn()} eligibleShipments={[{...envio,destination:null,delivery_address:null}]} availableTrucks={[]} availableDrivers={[]} />);
    fireEvent.change(screen.getByLabelText("Embarque a entregar *"),{target:{value:envio.id}});
    if(valores.length===3) fireEvent.click(screen.getByRole("button",{name:"Agregar parada intermedia"}));
    valores.forEach((valor,i)=>fireEvent.change(screen.getByLabelText(`Parada ${i+1}`),{target:{value:valor}}));
    const grupo=screen.getByRole("group",{name:"Paradas de la ruta"});
    expect(grupo).toHaveAccessibleDescription("Completa al menos dos paradas. Las posiciones vacías no se incluyen en la ruta.");
    expect(grupo).not.toHaveAttribute("aria-required");
    valores.forEach((valor,i)=>{
      const input=screen.getByLabelText(`Parada ${i+1}`);
      expect(input).toHaveValue(valor);
      expect(input).not.toBeRequired();
      expect(input).not.toHaveAttribute("aria-required");
      expect(input).toHaveAccessibleDescription("Completa al menos dos paradas. Las posiciones vacías no se incluyen en la ruta.");
    });
    expect(!validateRouteInput({shipment_id:envio.id,stops:valores}).fieldErrors).toBe(habilitado);
    const guardar=screen.getByRole("button",{name:"Crear ruta"});
    if(habilitado) expect(guardar).toBeEnabled();else expect(guardar).toBeDisabled();
    const fd=new FormData(container.querySelector("form")!);
    expect(fd.get("stops_json")).toBe(JSON.stringify(valores.map(v=>v.trim()).filter(Boolean)));
    expect(fd.get("shipment_id")).toBe(envio.id);
    expect(h.route).not.toHaveBeenCalled();
    expect(h.truck).not.toHaveBeenCalled();
    expect(h.driver).not.toHaveBeenCalled();
  });
});
