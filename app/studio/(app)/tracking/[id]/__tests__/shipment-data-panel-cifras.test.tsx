/**
 * SDD-0687 (revisión de la #790, B2): peso y CBM del panel «Datos del envío».
 *
 * El formulario tenía `noValidate`: un texto que NumericInput rechaza (por
 * ejemplo «1,234.5») dejaba el campo oculto vacío y la acción escribía
 * weight_kg / volume_m3 = null. Sin `noValidate`, el campo inválido bloquea el
 * envío y la acción no corre.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Shipment } from "@/lib/studio/shipment-types";

const h = vi.hoisted(() => ({ update: vi.fn(async () => ({ ok: true })) }));

vi.mock("../actions", () => ({
  updateShipment: h.update,
  changeDestination: vi.fn(),
  lookupRateForNewDestination: vi.fn(),
}));
vi.mock("../datos-reservados-actions", () => ({
  updateShipmentSinUbicacion: vi.fn(async () => ({ ok: true })),
}));
vi.mock("../_components/ChangeDestinationModal", () => ({ ChangeDestinationModal: () => null }));

import { ShipmentDataPanel } from "../_components/ShipmentDataPanel";

afterEach(() => {
  cleanup();
  h.update.mockClear();
});

const shipment = {
  id: "s1",
  status: "in_transit",
  shipment_service: "consolidado_lcl",
  client_name: null,
  client_markbox: null,
  origin: "Yiwu",
  destination: "Valencia",
  destination_gps: null,
  weight_kg: 10,
  volume_m3: 1,
  vehicle_category: null,
  vehicle_model: null,
  notes: null,
} as unknown as Shipment;

function abrir() {
  const { container } = render(<ShipmentDataPanel canEdit shipment={shipment} />);editarSiDisponible();
  const form = container.querySelector("form") as HTMLFormElement;
  const peso = container.querySelector("#weight_kg") as HTMLInputElement;
  const cbm = container.querySelector("#volume_m3") as HTMLInputElement;
  const pesoOculto = container.querySelector('input[type="hidden"][name="weight_kg"]') as HTMLInputElement;
  return { form, peso, cbm, pesoOculto };
}

describe("ShipmentDataPanel · peso y CBM tecleados", () => {
  it("el formulario ya no es noValidate", () => {
    const { form } = abrir();
    expect(form.noValidate).toBe(false);
  });

  it.each(["1,234.5", "12,34567", "1.234.5"])(
    "«%s» en el peso deja el formulario inválido y no envía",
    (texto) => {
      const { form, peso } = abrir();
      fireEvent.change(peso, { target: { value: texto } });
      expect(peso.validity.valid).toBe(false);
      expect(validez(form)).toBe(false);

      act(() => form.requestSubmit());
      expect(h.update).not.toHaveBeenCalled();
    },
  );

  it("un CBM inválido también bloquea el envío", () => {
    const { form, cbm } = abrir();
    fireEvent.change(cbm, { target: { value: "0,12345" } });
    expect(validez(form)).toBe(false);
  });

  it("el peso humano rechaza miles y acepta el equivalente sin agrupación", () => {
    const { form, peso, pesoOculto } = abrir();
    fireEvent.change(peso, { target: { value: "2.500,5" } });
    expect(validez(form)).toBe(false);
    expect(pesoOculto.value).toBe("");
    expect(peso.validationMessage).toBe("Escribe el número sin puntos de miles");
    act(() => form.requestSubmit());
    expect(h.update).not.toHaveBeenCalled();
    fireEvent.change(peso, { target: { value: "2500,5" } });
    expect(validez(form)).toBe(true);
    expect(pesoOculto.value).toBe("2500.5");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("la trampa del peso venezolano: «2.500» es 2,5 kg, no 2.500 kg", () => {
    const { peso, pesoOculto } = abrir();
    fireEvent.change(peso, { target: { value: "2.500" } });
    expect(pesoOculto.value).toBe("2.5");
  });
});


describe("SDD-0688 F8 · medidas de lectura en contenedor (datos ficticios)", () => {
  it.each([true, false])("permiso de corrección %s: nombres, valores y cero payload", (puedeCorregir) => {
    const { container } = render(<ShipmentDataPanel canEdit shipment={{ ...shipment, weight_kg: 1234.5678, volume_m3: 0.0012 }} enContenedor puedeCorregir={puedeCorregir} />);editarSiDisponible();
    const ficha = container.querySelector<HTMLDListElement>('dl[aria-label="Medidas del embarque"]')!;
    expect(within(ficha).getAllByRole("term").map((n) => n.textContent)).toEqual(["Peso", "Volumen"]);
    expect(within(ficha).getAllByRole("definition").map((n) => n.textContent)).toEqual(["1.234,5678 kg", "0,0012 m³"]);
    expect(ficha.querySelector("input, button, select, textarea")).toBeNull();
    const form = container.querySelector("form")!;
    expect(form.querySelector('[name="weight_kg"], [name="volume_m3"], #weight_kg, #volume_m3')).toBeNull();
    const fd = new FormData(form);
    expect(fd.has("weight_kg")).toBe(false);
    expect(fd.has("volume_m3")).toBe(false);
    expect(Boolean(screen.queryByText(/se cambian con «Corregir medidas»/))).toBe(puedeCorregir);
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Notas"), { target: { value: "Nota ficticia" } });
    expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
  });

  it("actualiza datos y estado sin remonte: cero real, ausente y otro embarque", () => {
    const { container, rerender } = render(<ShipmentDataPanel canEdit shipment={{ ...shipment, weight_kg: 0, volume_m3: 0 }} enContenedor puedeCorregir />);editarSiDisponible();
    expect(container.querySelector('dl[aria-label="Medidas del embarque"]')).toHaveTextContent("0,00 kg");
    expect(container.querySelector('dl[aria-label="Medidas del embarque"]')).toHaveTextContent("0 m³");
    rerender(<ShipmentDataPanel canEdit shipment={{ ...shipment, id: "ficticio-2", status: "delivered", weight_kg: null, volume_m3: null }} enContenedor />);editarSiDisponible();
    expect(within(container.querySelector('dl[aria-label="Medidas del embarque"]')!).getAllByRole("definition").map((n) => n.textContent)).toEqual(["Sin dato", "Sin dato"]);
    expect(screen.queryByText(/Corregir medidas/)).not.toBeInTheDocument();
    rerender(<ShipmentDataPanel canEdit shipment={{ ...shipment, id: "ficticio-3", weight_kg: 2.5, volume_m3: 1.2345 }} enContenedor nombresOcultos />);editarSiDisponible();
    expect(container.querySelector('dl[aria-label="Medidas del embarque"]')).toHaveTextContent("2,50 kg");
    expect(container.querySelector('dl[aria-label="Medidas del embarque"]')).toHaveTextContent("1,2345 m³");
    expect(container.querySelector('[name="client_name"], [name="destination_gps"]')).toBeNull();
    rerender(<ShipmentDataPanel canEdit shipment={shipment} />);editarSiDisponible();
    expect(container.querySelector('dl[aria-label="Medidas del embarque"]')).toBeNull();
    const peso = screen.getByLabelText("Peso");
    const volumen = screen.getByLabelText("Volumen");
    expect(peso).toBeEnabled();
    expect(volumen).toBeEnabled();
    fireEvent.change(peso, { target: { value: "12,3456" } });
    fireEvent.change(volumen, { target: { value: "0,0023" } });
    const fd = new FormData(container.querySelector("form")!);
    expect(fd.get("weight_kg")).toBe("12.3456");
    expect(fd.get("volume_m3")).toBe("0.0023");
    rerender(<ShipmentDataPanel canEdit shipment={shipment} enContenedor />);editarSiDisponible();
    expect(new FormData(container.querySelector("form")!).has("weight_kg")).toBe(false);
    expect(new FormData(container.querySelector("form")!).has("volume_m3")).toBe(false);
  });
});


describe("ShipmentDataPanel - identidad de lectura (SDD-0688 F8)", () => {
  it.each([null, "", "   ", "DTD-0000", " DTD-0000 "])(
    "identifica sin cliente con marca %s aunque quede un nombre residual",
    (marca) => {
      const { container } = render(<ShipmentDataPanel canEdit shipment={{ ...shipment, client_name: "Nombre residual ficticio", client_markbox: marca }} />);editarSiDisponible();
      const identidad = container.querySelector('dl[aria-label="Identidad del cliente"]');
      expect(identidad?.textContent).toContain("Sin cliente asignado");
      expect(container.innerHTML).not.toContain("Nombre residual ficticio");
      expect(container.querySelector('[name="client_name"], [name="client_markbox"]')).toBeNull();
      const fd = new FormData(container.querySelector("form")!);
      expect(fd.has("client_name")).toBe(false);
      expect(fd.has("client_markbox")).toBe(false);
    },
  );

  it("conserva valores actuales al navegar a otra fila sin reutilizar defaultValue", () => {
    const { container, rerender } = render(<ShipmentDataPanel canEdit shipment={{ ...shipment, client_name: "Cliente Ficticio A", client_markbox: "DTD-1234" }} />);editarSiDisponible();
    const identidad = () => container.querySelector('dl[aria-label="Identidad del cliente"]')!;
    expect(identidad().textContent).toContain("Cliente Ficticio A");
    expect(identidad().textContent).toContain("DTD-1234");
    rerender(<ShipmentDataPanel canEdit shipment={{ ...shipment, id: "s2", client_name: "Cliente Ficticio B", client_markbox: "DTD-5678" }} />);editarSiDisponible();
    expect(identidad().textContent).toContain("Cliente Ficticio B");
    expect(identidad().textContent).toContain("DTD-5678");
    expect(container.innerHTML).not.toContain("Cliente Ficticio A");
    rerender(<ShipmentDataPanel canEdit shipment={{ ...shipment, id: "s3", client_name: "   ", client_markbox: "DTD-5678" }} />);editarSiDisponible();
    expect(identidad().textContent).toContain("Nombre no registrado");
  });

  it("no entrega el nombre reservado a texto, atributos ni controles al cambiar permisos", () => {
    const dato = { ...shipment, client_name: "Nombre secreto ficticio", client_markbox: "DTD-1234" };
    const { container, rerender } = render(<ShipmentDataPanel canEdit shipment={dato} />);editarSiDisponible();
    rerender(<ShipmentDataPanel canEdit shipment={dato} nombresOcultos enContenedor />);editarSiDisponible();
    expect(container.innerHTML).not.toContain(dato.client_name);
    expect(container.textContent).toContain("DTD-1234");
    const identidad = container.querySelector('dl[aria-label="Identidad del cliente"]')!;
    expect(within(identidad as HTMLElement).queryByText("Cliente")).toBeNull();
    expect(container.querySelector('[name="client_name"], [name="client_markbox"]')).toBeNull();
    const fd = new FormData(container.querySelector("form")!);
    expect(fd.has("client_name")).toBe(false);
    expect(fd.has("client_markbox")).toBe(false);
  });
});

function editarSiDisponible() { const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Editar datos' || el.textContent === 'Editar plan'); if (button) fireEvent.click(button); }

function validez(form: HTMLFormElement) { let valid = false; act(() => { valid = form.checkValidity(); }); return valid; }
