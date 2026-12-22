/**
 * SDD-0739 · PartyCombobox: dos columnas Clientes | Proveedores, badge de tipo,
 * búsqueda debounced, teclado/ARIA y selección excluyente.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

const clientsMock = vi.fn();
const suppliersMock = vi.fn();
vi.mock("@/lib/studio/client-search-action", () => ({
  searchClientsAction: (...args: unknown[]) => clientsMock(...args),
}));
vi.mock("@/lib/studio/supplier-search-action", () => ({
  searchSuppliersAction: (...args: unknown[]) => suppliersMock(...args),
}));

import { PartyCombobox, type PartyHit } from "./PartyCombobox";

const CLIENT = {
  id: "c-1", markbox: "DTD-0001", name: "Ana Pérez", rif: "V-12345678", person_id: "p-1",
};
const SUPPLIER = {
  id: "s-1", supplier_code: "PRV-0001", name: "Yiwu Trading", name_cn: "义乌贸易",
  type: "proveedor_cn", country: "CN",
};

function Harness({ onSelect }: { onSelect: (hit: PartyHit) => void }) {
  const [value, setValue] = useState("");
  return (
    <PartyCombobox
      id="party"
      value={value}
      onManualChange={setValue}
      onSelect={onSelect}
      ariaLabel="Cliente o proveedor"
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  clientsMock.mockResolvedValue({ hits: [CLIENT] });
  suppliersMock.mockResolvedValue({ hits: [SUPPLIER] });
});
afterEach(() => cleanup());

describe("PartyCombobox", () => {
  it("busca clientes y proveedores y pinta panel de 2 columnas con badge de tipo", async () => {
    const user = userEvent.setup();
    render(<Harness onSelect={() => {}} />);
    const input = screen.getByRole("combobox", { name: "Cliente o proveedor" });
    await user.type(input, "yi");
    await waitFor(() => expect(clientsMock).toHaveBeenCalledWith("yi"));
    expect(suppliersMock).toHaveBeenCalledWith("yi");
    expect(await screen.findByRole("listbox", { name: "Clientes y proveedores coincidentes" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Proveedores" })).toBeInTheDocument();
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText("Yiwu Trading · 义乌贸易")).toBeInTheDocument();
    expect(screen.getByText("Cliente")).toBeInTheDocument();
    expect(screen.getByText("Proveedor CN")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-controls");
  });

  it("navega con flechas entre ambas columnas y elige un proveedor con Enter", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    const input = screen.getByRole("combobox");
    await user.type(input, "yi");
    await screen.findByRole("listbox");
    await screen.findByText("Yiwu Trading · 义乌贸易");
    // active arranca en el primer cliente; ArrowDown pasa al proveedor.
    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      const options = screen.getAllByRole("option");
      expect(options[1]).toHaveAttribute("aria-selected", "true");
    });
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith({ kind: "supplier", supplier: SUPPLIER });
  });

  it("elegir un cliente devuelve solo el hit de cliente (exclusión mutua)", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    const input = screen.getByRole("combobox");
    await user.type(input, "ana");
    await screen.findByRole("listbox");
    await screen.findByText("Ana Pérez");
    const option = screen.getAllByRole("option")[0];
    fireEvent.mouseDown(option);
    expect(onSelect).toHaveBeenCalledWith({ kind: "client", client: CLIENT });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  });

  it("Esc cierra el dropdown y respeta aria-activedescendant", async () => {
    const user = userEvent.setup();
    render(<Harness onSelect={() => {}} />);
    const input = screen.getByRole("combobox");
    await user.type(input, "yi");
    await screen.findByRole("listbox");
    await waitFor(() => expect(input).toHaveAttribute("aria-activedescendant"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  });

  it("muestra sin coincidencias cuando ambas búsquedas vienen vacías", async () => {
    clientsMock.mockResolvedValue({ hits: [] });
    suppliersMock.mockResolvedValue({ hits: [] });
    const user = userEvent.setup();
    render(<Harness onSelect={() => {}} />);
    await user.type(screen.getByRole("combobox"), "zz");
    expect(await screen.findByText("Sin coincidencias.")).toBeInTheDocument();
  });
});
