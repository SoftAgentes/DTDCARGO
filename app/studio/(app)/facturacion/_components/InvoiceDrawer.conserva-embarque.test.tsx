/**
 * SDD-0555 · El drawer montado conserva el embarque de cada línea.
 *
 * El defecto FAC-08 estaba también aquí: el drawer rearmaba las líneas solo con
 * descripción, cantidad y precio, y el input oculto `lines` (lo que recibe
 * `updateInvoice`) salía sin `shipmentCode`. Esta prueba monta el drawer real en
 * modo edición con un borrador del cargador de consolidados, cambia un precio
 * como lo haría el operador y lee el input oculto.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Invoice, InvoiceLine } from "@/lib/studio/invoice-types";

const acciones = vi.hoisted(() => ({ actualizar: vi.fn() }));

vi.mock("../catalogo-actions", () => {
  const activos = [
    { id: "00000000-0000-4000-8000-000000000003", code: "VOL", name: "Flete", price: 40, currency: "USD", kind: "Flete", unit: "m³",
      tramos: [{ desde: 3, precio: 35 }, { desde: 5, precio: 30 }] },
    { id: "00000000-0000-4000-8000-000000000002", code: "SEG", name: "Seguro", price: 12, currency: "USD", kind: "Servicio", unit: "servicio" },
  ];
  const historico = { id: "00000000-0000-4000-8000-000000000004", code: "HIST", name: "Flete histórico", price: 35,
    currency: "USD", kind: "Flete", unit: "m³", tramos: [{ desde: 3, precio: 35 }] };
  return {
    leerCatalogo: async (_moneda: string, incluirIds: string[] = []) => ({
      ok: true,
      dato: [...activos, ...(incluirIds.includes(historico.id) ? [historico] : [])],
    }),
  };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("../actions", () => ({
  createInvoice: vi.fn(async () => ({})),
  updateInvoice: (...args: unknown[]) => acciones.actualizar(...args),
  softDeleteInvoice: vi.fn(async () => ({})),
  lookupShipmentForInvoice: vi.fn(async () => ({ shipment: null })),
  lookupInvoiceBillingOptions: vi.fn(async () => null),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({
    show: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

import { InvoiceDrawer } from "./InvoiceDrawer";

/** Dos embarques y un exceso del primero, como los escribe el cargador. */
const LINEAS: InvoiceLine[] = [
  { desc: "Flete DDP · ENV-PRUEBA-01 · 1.5 m³ × $100", qty: 1.5, unitPrice: 100, shipmentCode: "ENV-PRUEBA-01" },
  { desc: "Flete DDP · ENV-PRUEBA-02 · 2 m³ × $100", qty: 2, unitPrice: 100, shipmentCode: "ENV-PRUEBA-02" },
  { desc: "Exceso de peso · ENV-PRUEBA-01 · cajas · 30 kg × $1", qty: 30, unitPrice: 1, shipmentCode: "ENV-PRUEBA-01" },
];

const BORRADOR: Invoice = {
  id: "inv-0555",
  tenant_id: "t1",
  invoice_code: "F-2026-0555",
  client_markbox: "DTD-1001",
  client_name: "Cliente de prueba",
  client_rif: null,
  client_doc_kind: null,
  shipment_id: null,
  shipment_code: "ENV-PRUEBA-01",
  currency: "USD",
  fx_rate: null,
  iva_rate: 0,
  iva_mode: null,
  base_amount: 380,
  iva_amount: 0,
  total_amount: 380,
  status: "borrador",
  issued_at: null,
  due_date: null,
  paid_amount: 0,
  last_payment_at: null,
  lines: LINEAS,
  notes: null,
  created_at: "2026-10-18T00:00:00Z",
  updated_at: "2026-10-18T00:00:00Z",
  deleted_at: null,
};

/** Lo que el form manda en `lines`, ya parseado. */
function lineasDelForm(): InvoiceLine[] {
  const input = document.querySelector<HTMLInputElement>('input[type="hidden"][name="lines"]');
  if (!input) throw new Error("no está el input oculto `lines`");
  return JSON.parse(input.value) as InvoiceLine[];
}

afterEach(() => cleanup());
beforeEach(() => {
  acciones.actualizar.mockReset();
  acciones.actualizar.mockResolvedValue({});
});

describe("InvoiceDrawer · edición de un borrador de varios embarques", () => {
  it("SDD-0727: un borrador con ítem histórico inactivo m³ se puede guardar", async () => {
    const user = userEvent.setup();
    const linea = { desc: "Flete histórico", qty: 3, unitPrice: 35, unit: "m³", itemId: "00000000-0000-4000-8000-000000000004" };
    render(<InvoiceDrawer mode="edit" invoice={{ ...BORRADOR, lines: [linea] }} ivaOn={false} onClose={vi.fn()} />);
    await waitFor(() => expect(
      document.querySelector<HTMLButtonElement>('button[type="submit"][form="inv-drawer-form"]'),
    ).not.toBeDisabled());
    expect(screen.queryByText(/No se pudo comprobar la tarifa/)).toBeNull();
    expect(screen.queryByText(/Consultando tarifas/)).toBeNull();
    const guardar = document.querySelector<HTMLButtonElement>('button[type="submit"][form="inv-drawer-form"]');
    expect(lineasDelForm()).toEqual([linea]);
    await user.click(guardar!);
    await waitFor(() => expect(acciones.actualizar).toHaveBeenCalled());
  });

  it("bloquea el guardado si la referencia de volumen ya no está disponible", async () => {
    const linea = { desc: "Flete", qty: 3, unitPrice: 35, unit: "m³", itemId: "00000000-0000-4000-8000-000000000099" };
    render(<InvoiceDrawer mode="edit" invoice={{ ...BORRADOR, lines: [linea] }} ivaOn={false} onClose={vi.fn()} />);
    await screen.findByText(/No se pudo comprobar la tarifa/);
    expect(document.querySelector('button[type="submit"][form="inv-drawer-form"]')).toBeDisabled();
    expect(lineasDelForm()).toEqual([linea]);
  });

  it("recupera la tarifa al reabrir y actualiza el precio sin enviar los tramos", async () => {
    const user = userEvent.setup();
    const linea = { desc: "Flete", qty: 3, unitPrice: 35, unit: "m³", itemId: "00000000-0000-4000-8000-000000000003" };
    render(<InvoiceDrawer mode="edit" invoice={{ ...BORRADOR, lines: [linea] }} ivaOn={false} onClose={vi.fn()} />);
    await screen.findByText(/Desde 3 m³/);
    expect(lineasDelForm()).toEqual([linea]);
    const cantidad = screen.getByLabelText("Cantidad línea 1");
    await user.clear(cantidad);
    await user.type(cantidad, "5");
    expect(lineasDelForm()).toEqual([{ ...linea, qty: 5, unitPrice: 30 }]);
    expect(screen.getByLabelText("Precio unitario línea 1")).not.toBeDisabled();
  });

  it("SDD-0726: ajusta el precio del catálogo y no lo recalcula al cambiar la cantidad", async () => {
    const user = userEvent.setup();
    const linea = { desc: "Flete", qty: 3, unitPrice: 35, unit: "m³", itemId: "00000000-0000-4000-8000-000000000003" };
    render(<InvoiceDrawer mode="edit" invoice={{ ...BORRADOR, lines: [linea] }} ivaOn={false} onClose={vi.fn()} />);
    await screen.findByText(/Desde 3 m³/);
    const precio = screen.getByLabelText("Precio unitario línea 1");
    expect(precio).not.toBeDisabled();
    await user.clear(precio);
    await user.type(precio, "42");
    await user.clear(screen.getByLabelText("Cantidad línea 1"));
    await user.type(screen.getByLabelText("Cantidad línea 1"), "5");
    expect(precio).toHaveValue("42");
    expect(lineasDelForm()).toEqual([{ ...linea, qty: 5, unitPrice: 42, precioManual: true }]);
    expect(screen.getByText("Precio ajustado")).toBeInTheDocument();
  });

  it("el vencimiento viaja en ISO en el input oculto due_date", async () => {
    const user = userEvent.setup();
    render(<InvoiceDrawer mode="edit" invoice={BORRADOR} ivaOn={false} onClose={vi.fn()} />);
    const fecha = screen.getByLabelText("Vence (opcional)") as HTMLInputElement;
    await user.type(fecha, "15122026");
    expect(fecha).toHaveValue("15/12/2026");
    expect(document.querySelector<HTMLInputElement>('input[type="hidden"][name="due_date"]')?.value).toBe("2026-12-15");
  });

  it("una fecha de vencimiento inválida bloquea el guardado", async () => {
    const user = userEvent.setup();
    render(<InvoiceDrawer mode="edit" invoice={BORRADOR} ivaOn={false} onClose={vi.fn()} />);
    const fecha = screen.getByLabelText("Vence (opcional)") as HTMLInputElement;
    await user.type(fecha, "31022026");
    expect(fecha).toHaveValue("31/02/2026");
    expect(fecha.checkValidity()).toBe(false);
    expect(document.querySelector<HTMLInputElement>('input[type="hidden"][name="due_date"]')?.value).toBe("");
    await user.click(screen.getByRole("button", { name: /^Guardar/ }));
    expect(acciones.actualizar).not.toHaveBeenCalled();
  });

  it("al abrir, el input oculto `lines` ya lleva el código de cada línea", () => {
    render(<InvoiceDrawer mode="edit" invoice={BORRADOR} ivaOn={false} onClose={vi.fn()} />);
    expect(lineasDelForm().map((l) => l.shipmentCode)).toEqual([
      "ENV-PRUEBA-01",
      "ENV-PRUEBA-02",
      "ENV-PRUEBA-01",
    ]);
  });

  it("corregir un precio no suelta el código; una línea agregada nace sin él", async () => {
    const user = userEvent.setup();
    render(<InvoiceDrawer mode="edit" invoice={BORRADOR} ivaOn={false} onClose={vi.fn()} />);

    const precio = screen.getByLabelText("Precio unitario línea 2");
    await user.clear(precio);
    await user.type(precio, "95");

    await user.click(screen.getByRole("button", { name: "+ Agregar línea" }));
    await user.click(screen.getByLabelText("Descripción línea 4"));
    await user.click(await screen.findByRole("button", { name: /SEG · Seguro/ }));
    const precioNuevo = screen.getByLabelText("Precio unitario línea 4");
    expect(precioNuevo).not.toBeDisabled();

    await waitFor(() => expect(lineasDelForm()[1].unitPrice).toBe(95));
    const lines = lineasDelForm();
    expect(lines[1]).toEqual({
      desc: "Flete DDP · ENV-PRUEBA-02 · 2 m³ × $100",
      qty: 2,
      unitPrice: 95,
      precioManual: true,
      shipmentCode: "ENV-PRUEBA-02",
    });
    expect(lines.map((l) => l.shipmentCode)).toEqual([
      "ENV-PRUEBA-01",
      "ENV-PRUEBA-02",
      "ENV-PRUEBA-01",
      undefined,
    ]);
    expect(lines[3]).toEqual({ desc: "Seguro", qty: 1, unitPrice: 12, itemId: "00000000-0000-4000-8000-000000000002", unit: "servicio" });
    expect(lines[3]).not.toHaveProperty("shipmentCode");
  });
});
