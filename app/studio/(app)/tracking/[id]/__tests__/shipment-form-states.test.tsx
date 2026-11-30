/** SDD-0688 F8: un ejemplo orienta, nunca sustituye ni envía el dato. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Shipment } from "@/lib/studio/shipment-types";
const h = vi.hoisted(() => ({ save: vi.fn(async () => ({ ok: true })), plan: vi.fn(async () => ({ ok: true })) }));
vi.mock("../actions", () => ({ updateShipment: h.save, updateShipmentPlan: h.plan }));
vi.mock("../datos-reservados-actions", () => ({ updateShipmentSinUbicacion: h.save }));
vi.mock("../_components/ChangeDestinationModal", () => ({ ChangeDestinationModal: () => null }));
import { ShipmentDataPanel } from "../_components/ShipmentDataPanel";
import { ShipmentPlanPanel } from "../_components/ShipmentPlanPanel";
const fixture = { id: "demo", status: "in_transit", shipment_service: "transporte_terrestre", client_name: null, client_markbox: "DTD-0000", origin: "", destination: "", destination_gps: null, weight_kg: null, volume_m3: null, vehicle_category: "camion_chico", vehicle_model: null, notes: null, planning_timezone: "America/Caracas", planning_version: 1, planned_departure_at: null, planned_arrival_at: null, planned_delivery_at: null } as unknown as Shipment;
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("Ejemplos de Tracking", () => {
  it("vacío no envía el ejemplo y volver a vaciar restaura dirty sin tocar permisos", () => {
    const { container } = render(<ShipmentDataPanel canEdit shipment={fixture} />);editarSiDisponible();
    const model = screen.getByLabelText("Modelo vehículo (opcional)") as HTMLInputElement;
    const form = container.querySelector("form")!;
    const save = screen.getByRole("button", { name: "Guardar" });
    expect(model).toHaveAttribute("placeholder", "Ej. Ford 350");
    expect(model).toHaveValue("");
    expect(screen.getByPlaceholderText("Coordenadas o enlace de Maps")).toHaveAttribute("name", "destination_gps");
    expect(new FormData(form).get("vehicle_model")).toBe("");
    expect(save).toBeDisabled();
    fireEvent.change(model, { target: { value: "Modelo de prueba" } });
    expect(new FormData(form).get("vehicle_model")).toBe("Modelo de prueba");
    expect(save).toBeEnabled();
    fireEvent.change(model, { target: { value: "" } });
    expect(save).toBeDisabled();
    expect(model).toHaveAttribute("placeholder", "Ej. Ford 350");
    expect(container.querySelector("#client_markbox")).toBeNull();
    expect(container.querySelector('dl[aria-label="Identidad del cliente"]')).toHaveTextContent("Shipping MarkDTD-0000");
  });
  it.each(["", "Modelo guardado"])("guarda solo el dato escrito y reabre el valor inicial: %s", async (value) => {
    const shipment = { ...fixture, vehicle_model: value };
    render(<ShipmentDataPanel canEdit shipment={shipment} />);editarSiDisponible();
    expect(screen.getByLabelText("Modelo vehículo (opcional)")).toHaveValue(value);
    fireEvent.change(screen.getByLabelText("Origen"), { target: { value: "Origen de prueba" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(h.save).toHaveBeenCalledOnce());
    const data = h.save.mock.calls[0] as unknown as [string, unknown, FormData];
    expect(data[2].get("vehicle_model")).toBe(value);
    cleanup();
    render(<ShipmentDataPanel canEdit shipment={shipment} />);editarSiDisponible();
    expect(screen.getByLabelText("Modelo vehículo (opcional)")).toHaveValue(value);
  });
  it("conserva peso bloqueado en contenedor y editable fuera", () => {
    const { rerender, container } = render(<ShipmentDataPanel canEdit shipment={fixture} enContenedor puedeCorregirMedidas />);editarSiDisponible();
    expect(container.querySelector('dl[aria-label="Medidas del embarque"]')).toHaveTextContent("PesoSin datoVolumenSin dato");
    expect(container.querySelector("#weight_kg")).toBeNull();
    expect(container.querySelector("#volume_m3")).toBeNull();
    expect(new FormData(container.querySelector("form")!).has("volume_m3")).toBe(false);
    expect(new FormData(container.querySelector("form")!).has("weight_kg")).toBe(false);
    expect(screen.getByText(/se cambian con «Corregir medidas»/)).toBeInTheDocument();
    rerender(<ShipmentDataPanel canEdit shipment={fixture} />);editarSiDisponible();
    expect(screen.getByLabelText("Peso")).toBeEnabled();
    expect(new FormData(container.querySelector("form")!).has("weight_kg")).toBe(true);
  });
  it("motivo vacío no es valor y permisos/fechas se conservan", () => {
    const { rerender, container } = render(<ShipmentPlanPanel shipment={fixture} canEdit />);editarSiDisponible();
    expect(screen.getByLabelText("Motivo de planificación o cambio")).toHaveValue("");
    expect(screen.getByLabelText("Motivo de planificación o cambio")).toHaveAttribute("placeholder", "Ej. cambio de itinerario");
    expect(new FormData(container.querySelector("form")!).get("planning_reason")).toBe("");
    rerender(<ShipmentPlanPanel shipment={fixture} canEdit={false} />);editarSiDisponible();
    expect(screen.queryByLabelText("Motivo de planificación o cambio")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Salida planificada")).not.toBeInTheDocument();
    expect(container.querySelector("form, input, select, textarea, button")).toBeNull();
    expect(container.querySelector('dl[aria-label="Plan operativo"]')).toBeInTheDocument();
  });
});

function editarSiDisponible() { const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Editar datos' || el.textContent === 'Editar plan'); if (button) fireEvent.click(button); }
