/** Registros ficticios; Ficha y ambos consumidores reales, sin mock de presentación. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import type { Shipment } from "@/lib/studio/shipment-types";
vi.mock("../actions", () => ({ updateShipment: vi.fn(), updateShipmentPlan: vi.fn() }));
vi.mock("../datos-reservados-actions", () => ({ updateShipmentSinUbicacion: vi.fn() }));
vi.mock("../_components/ChangeDestinationModal", () => ({ ChangeDestinationModal: () => null }));
import { ShipmentDataPanel } from "../_components/ShipmentDataPanel";
import { ShipmentPlanPanel } from "../_components/ShipmentPlanPanel";

const ficticio = {
  id: "ficha-ficticia", status: "in_transit", shipment_service: "consolidado_lcl",
  client_name: "Nombre restringido ficticio", client_markbox: " DTD-0123 ",
  origin: "Origen ficticio", destination: "Destino ficticio", destination_gps: null,
  weight_kg: 0, volume_m3: null, vehicle_category: null, vehicle_model: null, notes: "Nota\ncon salto",
  planning_timezone: "America/Caracas", planning_version: 1,
  planned_departure_at: "2026-11-24T12:00:00Z", planned_arrival_at: null, planned_delivery_at: null,
} as unknown as Shipment;
afterEach(cleanup);

function lista(container: HTMLElement, nombre: string) {
  const listas = Array.from(container.querySelectorAll("dl"));
  const ficha = listas.find((n) => n.getAttribute("aria-label") === nombre);
  expect(ficha, `Lista con nombre ${nombre}`).toBeDefined();
  return ficha!;
}
function pares(ficha: Element) {
  return Array.from(ficha.children).map((par) => [par.querySelector("dt")?.textContent, par.querySelector("dd")?.textContent]);
}
function contrato(container: HTMLElement) {
  const ficha = lista(container, "Medidas del embarque");
  expect(pares(ficha)).toEqual([["Peso", "0,00 kg"], ["Volumen", "Sin dato"]]);
  expect(ficha.querySelector("input,button,select,textarea")).toBeNull();
}

describe("Ficha propuesta en Tracking", () => {
  it.each([false, true])("lectura sin edición; contenedor=%s y privacidad antes de pasar los pares", (enContenedor) => {
    const { container, rerender } = render(<ShipmentDataPanel shipment={ficticio} enContenedor={enContenedor} nombresOcultos />);
    contrato(container);
    expect(pares(lista(container, "Identidad del cliente"))).toEqual([["Shipping Mark", " DTD-0123 "]]);
    expect(container.textContent).not.toContain(ficticio.client_name);
    expect(container.querySelector("form,input,select,textarea,button")).toBeNull();
    expect(lista(container, "Datos del embarque")).toHaveTextContent("Nota con salto");
    rerender(<ShipmentDataPanel shipment={{ ...ficticio, weight_kg: 1234.5678, volume_m3: 0 }} />);
    expect(pares(lista(container, "Medidas del embarque"))).toEqual([["Peso", "1.234,5678 kg"], ["Volumen", "0 m³"]]);
    expect(pares(lista(container, "Identidad del cliente"))[0]).toEqual(["Cliente", ficticio.client_name]);
  });

  it.each([false, true])("edición en contenedor y permiso de corrección=%s", (puedeCorregir) => {
    const { container, rerender } = render(<ShipmentDataPanel shipment={ficticio} canEdit enContenedor puedeCorregir={puedeCorregir} />);
    contrato(container);
    expect(Boolean(within(container).queryByText(/se cambian con «Corregir medidas»/))).toBe(puedeCorregir);
    const form = container.querySelector("form")!;
    expect(new FormData(form).has("weight_kg")).toBe(false);
    expect(new FormData(form).has("volume_m3")).toBe(false);
    expect(new FormData(form).has("client_markbox")).toBe(false);
    fireEvent.change(within(container).getByLabelText("Notas"), { target: { value: "Nota nueva" } });
    expect(within(container).getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    rerender(<ShipmentDataPanel shipment={ficticio} canEdit />);
    expect(within(container).getByLabelText("Peso")).toBeEnabled();
    fireEvent.change(within(container).getByLabelText("Peso"), { target: { value: "12,3456" } });
    fireEvent.change(within(container).getByLabelText("Volumen"), { target: { value: "0,0012" } });
    const fd = new FormData(container.querySelector("form")!);
    expect(fd.get("weight_kg")).toBe("12.3456");
    expect(fd.get("volume_m3")).toBe("0.0012");
  });

  it("Plan conserva timezone, fecha y ausente; al editar conserva payload", () => {
    const { container, rerender } = render(<ShipmentPlanPanel shipment={ficticio} canEdit={false} />);
    const plan = lista(container, "Plan operativo");
    expect(pares(plan)).toEqual([
      ["Zona horaria", "Venezuela · America/Caracas"],
      ["Salida planificada", new Intl.DateTimeFormat("es-VE", { timeZone: "America/Caracas", dateStyle: "short", timeStyle: "short" }).format(new Date(ficticio.planned_departure_at!))],
      ["Llegada planificada", "Sin dato"], ["Entrega planificada", "Sin dato"],
    ]);
    expect(container.querySelector("form,input,select,textarea,button")).toBeNull();
    rerender(<ShipmentPlanPanel shipment={{ ...ficticio, planning_timezone: "Asia/Shanghai" }} canEdit={false} />);
    expect(pares(lista(container, "Plan operativo"))[0]).toEqual(["Zona horaria", "China · Asia/Shanghai"]);
    rerender(<ShipmentPlanPanel shipment={ficticio} canEdit />);
    const fd = new FormData(container.querySelector("form")!);
    expect(fd.get("planning_timezone")).toBe("America/Caracas");
    expect(fd.get("planned_departure_at")).toBe(new Date(ficticio.planned_departure_at!).toISOString());
    expect(within(container).getByLabelText("Salida planificada")).toBeEnabled();
  });

  it.each(["nombre", "etiqueta"])("control negativo detecta pérdida de %s en el consumidor real", (perdida) => {
    const { container } = render(<ShipmentDataPanel shipment={ficticio} />);
    contrato(container);
    const ficha = lista(container, "Medidas del embarque");
    if (perdida === "nombre") ficha.removeAttribute("aria-label");
    else ficha.querySelector("dt")!.textContent = "";
    expect(() => contrato(container)).toThrow();
  });
});
