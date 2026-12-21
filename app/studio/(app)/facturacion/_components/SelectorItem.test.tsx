import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DraftInvoiceLine } from "@/lib/studio/invoice-types";
import { SelectorItem } from "./SelectorItem";

const crear = vi.hoisted(() => vi.fn());
const leer = vi.hoisted(() => vi.fn());
vi.mock("../catalogo-actions", () => ({
  leerCatalogo: (...args: unknown[]) => leer(...args),
  cuentasDeVenta: async () => ({ ok: true, dato: [{ id: "00000000-0000-4000-8000-000000000010", code: "4.1", name: "Servicios" }] }),
  crearItemVenta: crear,
}));

afterEach(cleanup);
beforeEach(() => {
  crear.mockReset();
  leer.mockReset();
  leer.mockResolvedValue({ ok: true, dato: [] });
});

function Editor({ enviar, inicial }: { enviar: () => void; inicial?: DraftInvoiceLine }) {
  const [linea, cambiar] = useState<DraftInvoiceLine>(
    inicial ?? { desc: "", qty: "3.5", unitPrice: "", shipmentCode: "ENV-1" },
  );
  return <form onSubmit={e => { e.preventDefault(); enviar(); }}>
    <SelectorItem linea={linea} moneda="USD" etiqueta="Ítem" bloqueado={false} elegir={patch => cambiar({ ...linea, ...patch })} />
    <output>{JSON.stringify(linea)}</output>
  </form>;
}

it("crea desde la línea, protege el documento y conserva el embarque y la cantidad", async () => {
  const enviar = vi.fn();
  const user = userEvent.setup();
  crear.mockResolvedValueOnce({ ok: false, error: "Código repetido" })
    .mockImplementationOnce(async data => ({ ok: true, dato: { ...data, id: "00000000-0000-4000-8000-000000000009" } }));
  render(<Editor enviar={enviar} />);
  await user.click(screen.getByLabelText("Ítem"));
  await user.type(screen.getByLabelText("Buscar en el catálogo"), "Flete marítimo");
  await user.click(await screen.findByRole("button", { name: /Crear producto/ }));
  await user.selectOptions(screen.getByLabelText("Tipo"), "Flete");
  await user.type(screen.getByLabelText("Código del ítem"), "mar");
  await user.type(screen.getByLabelText("Precio del ítem"), "25");
  await user.click(screen.getByRole("button", { name: "+ Agregar tramo" }));
  await user.type(screen.getByLabelText("Desde m³ tramo 1"), "3");
  await user.type(screen.getByLabelText("Precio tramo 1"), "20");
  await user.click(screen.getByRole("button", { name: "+ Agregar tramo" }));
  await user.click(screen.getByRole("button", { name: "Quitar tramo 2" }));
  await user.selectOptions(screen.getByLabelText("Cuenta de ingresos"), "00000000-0000-4000-8000-000000000010");
  await user.click(screen.getByRole("button", { name: "Crear y usar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Código repetido");
  await user.type(screen.getByLabelText("Código del ítem"), "2");
  await user.click(screen.getByRole("button", { name: "Crear y usar" }));
  expect(crear).toHaveBeenLastCalledWith(expect.objectContaining({ code: "MAR2", price: 25, tramos: [{ desde: 3, precio: 20 }], kind: "Flete", unit: "m³", currency: "USD" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(JSON.parse(screen.getByRole("status").textContent!)).toMatchObject({
    desc: "Flete marítimo", itemId: "00000000-0000-4000-8000-000000000009", qty: "3.5",
    shipmentCode: "ENV-1", unitPrice: "25", unit: "m³",
  });
  expect(enviar).not.toHaveBeenCalled();
});

it("SDD-0727: el selector solo pide ítems vendibles/activos y enlaza a Administrar catálogo", async () => {
  const user = userEvent.setup();
  leer.mockResolvedValueOnce({ ok: true, dato: [{
    id: "00000000-0000-4000-8000-000000000001", code: "DDP", name: "Flete DDP", price: 100,
    currency: "USD", kind: "Flete", unit: "m³", tramos: [{ desde: 3, precio: 35 }],
  }] });
  render(<Editor enviar={vi.fn()} />);
  await user.click(screen.getByLabelText("Ítem"));
  expect(await screen.findByRole("button", { name: /DDP · Flete DDP/ })).toBeInTheDocument();
  // La lectura del selector no pide ids históricos: el servidor excluye inactivos/no vendibles.
  expect(leer).toHaveBeenCalledWith("USD");
  const enlace = screen.getByRole("link", { name: "Administrar catálogo" });
  expect(enlace).toHaveAttribute("href", "/studio/inventario/catalogo");
});

it("SDD-0726/0727: al elegir otro ítem reinicia precioManual y conserva tarifa y embarque", async () => {
  const user = userEvent.setup();
  leer.mockResolvedValueOnce({ ok: true, dato: [{
    id: "00000000-0000-4000-8000-000000000001", code: "DDP", name: "Flete DDP", price: 100,
    currency: "USD", kind: "Flete", unit: "m³", tramos: [{ desde: 3, precio: 35 }],
  }] });
  render(<Editor enviar={vi.fn()} inicial={{
    desc: "Ítem anterior", qty: "2", unitPrice: "99", precioManual: true,
    itemId: "00000000-0000-4000-8000-000000000009", unit: "m³", shipmentCode: "ENV-1",
  }} />);
  await user.click(screen.getByLabelText("Ítem"));
  await user.click(await screen.findByRole("button", { name: /DDP · Flete DDP/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(JSON.parse(screen.getByRole("status").textContent!)).toMatchObject({
    desc: "Flete DDP", itemId: "00000000-0000-4000-8000-000000000001", qty: "2", unit: "m³",
    unitPrice: "100", precioManual: false, shipmentCode: "ENV-1",
    tarifaVolumen: { base: 100, tramos: [{ desde: 3, precio: 35 }] },
  });
});
