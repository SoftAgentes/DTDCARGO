import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Expense } from "@/lib/studio/expense-types";
import { ExpenseDrawer } from "./ExpenseDrawer";

vi.mock("../actions", () => ({
  createExpenseAction: vi.fn(),
  updateExpenseAction: vi.fn(),
}));

const shipments = [
  { id: "shipment-a", code: "DTD-A116-01", status: "in_transit" },
  { id: "shipment-b", code: "DTD-B202-03", status: "in_transit" },
  { id: "shipment-loose", code: "DTD-X301-01", status: "in_transit" },
];
const containerPicker = {
  containers: [
    { id: "c64", label: "Contenedor 64" },
    { id: "c60", label: "Contenedor 60" },
  ],
  containerByShipment: { "shipment-a": "c64", "shipment-b": "c60" },
};
const historicalExpense: Expense = {
  id: "expense-a", tenant_id: "tenant-a", user_id: "actor-a", expense_code: "G-A",
  amount: 15, currency: "USD", amount_usd: 15, fx_rate: 1, category: "otro",
  scope: "shipment", method: "cash", shipment_id: "shipment-a", note: null, location: null,
  billable: false, receipt_path: null, receipt_document_id: null, account_id: null,
  occurred_at: "2026-12-07T12:00:00Z", created_at: "2026-12-07T12:00:00Z",
  updated_at: "2026-12-07T12:00:00Z", deleted_at: null,
};

function mount(extra: Partial<React.ComponentProps<typeof ExpenseDrawer>> = {}) {
  render(<ExpenseDrawer
    onClose={vi.fn()}
    onSaved={vi.fn()}
    shipments={shipments}
    containerPicker={containerPicker}
    fxPrefill={{}}
    defaultScope="shipment"
    forceScope="shipment"
    attachmentsPilotEnabled={false}
    {...extra}
  />);
  return userEvent.setup();
}

function options(select: HTMLElement) {
  return within(select).getAllByRole("option").map((option) => option.textContent);
}

describe("destino del gasto de embarque", () => {
  it("lista contenedores reales primero y borra el embarque al cambiar de contenedor", async () => {
    const user = mount();
    const container = screen.getByRole("combobox", { name: "Contenedor" });
    expect(options(container)).toEqual(["Elige el contenedor…", "Contenedor 64", "Contenedor 60"]);
    expect(screen.queryByRole("combobox", { name: /^Embarque/ })).not.toBeInTheDocument();
    await user.selectOptions(container, "c64");
    const shipment = screen.getByRole("combobox", { name: /^Embarque/ });
    expect(options(shipment)).toEqual(["Elige el embarque…", "DTD-A116-01"]);
    await user.selectOptions(shipment, "shipment-a");
    await user.selectOptions(container, "c60");
    expect(options(shipment)).toEqual(["Elige el embarque…", "DTD-B202-03"]);
    expect(shipment).toHaveValue("");
  });

  it("ofrece los embarques sin contenedor en una acción separada", async () => {
    const user = mount();
    await user.click(screen.getByRole("button", { name: "Embarque sin contenedor" }));
    expect(options(screen.getByRole("combobox", { name: /^Embarque/ }))).toEqual([
      "Elige el embarque…", "DTD-X301-01",
    ]);
  });

  it("respeta el embarque precargado por el enlace de alerta de China", () => {
    mount({ defaultShipmentId: "shipment-b" });
    expect(screen.getByRole("combobox", { name: "Contenedor" })).toHaveValue("c60");
    expect(screen.getByRole("combobox", { name: /^Embarque/ })).toHaveValue("shipment-b");
  });

  it("conserva la selección de una edición con datos previos", () => {
    mount({ expense: historicalExpense });
    expect(screen.getByRole("combobox", { name: "Contenedor" })).toHaveValue("c64");
    expect(screen.getByRole("combobox", { name: /^Embarque/ })).toHaveValue("shipment-a");
  });

  it("distingue una consulta no disponible de un embarque suelto", () => {
    mount({ expense: historicalExpense, containerPicker: null });
    expect(screen.queryByRole("button", { name: "Embarque sin contenedor" })).not.toBeInTheDocument();
    expect(screen.getByText("Se conserva el embarque registrado en este gasto.")).toBeInTheDocument();
  });
});

describe("destino general de contenedor", () => {
  it("permite un gasto general aunque no haya embarques ni clientes para consultar", async () => {
    const user = mount({
      forceScope: "container",
      shipments: [],
      containerPicker: {
        containers: [{ id: "c64", label: "Contenedor 64" }],
        containerByShipment: {},
        shipmentAssignmentsAvailable: false,
      },
    });
    await user.selectOptions(screen.getByRole("combobox", { name: "Contenedor" }), "c64");
    expect(screen.queryByRole("combobox", { name: /Cliente para atribución/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /^Embarque/ })).not.toBeInTheDocument();
  });

  it("muestra solo contenedores en el destino y limita la atribución al elegido", async () => {
    const user = mount({
      forceScope: undefined,
      generalAvailable: true,
      containerPicker: {
        ...containerPicker,
        clientsByContainer: {
          c64: [{ id: "cliente-a", markbox: "DTD-A116" }],
          c60: [{ id: "cliente-b", markbox: "DTD-B202" }],
        },
      },
    });
    await user.click(screen.getByRole("button", { name: /Gasto general de contenedor/ }));
    const container = screen.getByRole("combobox", { name: "Contenedor" });
    expect(options(container)).toEqual(["Elige el contenedor…", "Contenedor 64", "Contenedor 60"]);
    expect(screen.queryByRole("combobox", { name: /Cliente para atribución/ })).not.toBeInTheDocument();
    await user.selectOptions(container, "c64");
    const client = screen.getByRole("combobox", { name: /Cliente para atribución/ });
    expect(options(client)).toEqual(["Sin atribuir a un cliente", "DTD-A116"]);
    await user.selectOptions(client, "cliente-a");
    await user.selectOptions(container, "c60");
    expect(options(client)).toEqual(["Sin atribuir a un cliente", "DTD-B202"]);
    expect(client).toHaveValue("");
    expect(screen.queryByRole("combobox", { name: /^Embarque/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Cobrable al cliente" })).not.toBeInTheDocument();
  });
});
