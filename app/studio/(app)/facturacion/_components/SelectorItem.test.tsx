import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { DraftInvoiceLine } from "@/lib/studio/invoice-types";
import { SelectorItem } from "./SelectorItem";

const crear = vi.hoisted(() => vi.fn());
vi.mock("../catalogo-actions", () => ({
  leerCatalogo: async () => ({ ok: true, dato: [] }),
  cuentasDeVenta: async () => ({ ok: true, dato: [{ id: "00000000-0000-4000-8000-000000000010", code: "4.1", name: "Servicios" }] }),
  crearItemVenta: crear,
}));

afterEach(cleanup);

function Editor({ enviar }: { enviar: () => void }) {
  const [linea, cambiar] = useState<DraftInvoiceLine>({ desc: "", qty: "3.5", unitPrice: "", shipmentCode: "ENV-1" });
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
