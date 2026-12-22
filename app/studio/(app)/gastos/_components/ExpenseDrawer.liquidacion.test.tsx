/**
 * SDD-0739 · Drawer de gasto: selector de banco/caja/tarjeta en grupos y
 * ocultamiento del banco en modos con CxP (bill_created / bill_linked).
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({
  createExpenseAction: vi.fn(),
  updateExpenseAction: vi.fn(),
}));
vi.mock("@/lib/studio/expense-bill-actions", () => ({
  listOpenSupplierBillsAction: vi.fn(async () => ({
    bills: [{
      id: "bill-1", bill_code: "CXP-2026-0001", issue_date: "2026-12-01",
      due_date: "2026-12-31", currency: "USD", total_amount: 100, paid_amount: 40, balance: 60,
    }],
  })),
}));
vi.mock("@/app/studio/_components/ui/PartyCombobox", () => ({
  PartyCombobox: ({ onSelect }: { onSelect: (hit: unknown) => void }) => (
    <button
      type="button"
      onClick={() => onSelect({
        kind: "supplier",
        supplier: {
          id: "sup-1", supplier_code: "PRV-0001", name: "Proveedor Uno",
          name_cn: null, type: "proveedor_cn", country: "CN",
        },
      })}
    >
      elegir-proveedor
    </button>
  ),
}));

import { ExpenseDrawer } from "./ExpenseDrawer";

function mount() {
  render(
    <ExpenseDrawer
      onClose={vi.fn()}
      onSaved={vi.fn()}
      shipments={[]}
      containerPicker={null}
      fxPrefill={{}}
      defaultScope="external"
      forceScope="external"
      attachmentsPilotEnabled={false}
      settlementAvailable
      canCreatePayables
      bankAccounts={[{ id: "bank-1", code: "1.1.1.2", name: "Banco Uno" }]}
      cardAccounts={[{ id: "card-1", code: "2.1.2", name: "Tarjeta Uno" }]}
    />,
  );
  return userEvent.setup();
}

afterEach(() => cleanup());

describe("ExpenseDrawer · liquidación con banco y CxP", () => {
  it("agrupa bancos/caja y tarjetas de crédito sin mostrar saldos", () => {
    mount();
    const bank = screen.getByRole("combobox", { name: /Cuenta de salida/ });
    const groups = bank.querySelectorAll("optgroup");
    expect([...groups].map((g) => g.getAttribute("label"))).toEqual([
      "Bancos y caja",
      "Tarjetas de crédito",
    ]);
    expect(screen.getByText("1.1.1.2 · Banco Uno")).toBeInTheDocument();
    expect(screen.getByText("2.1.2 · Tarjeta Uno")).toBeInTheDocument();
    expect(screen.queryByText(/saldo/i)).not.toBeInTheDocument();
  });

  it("oculta el banco al pasar a A crédito o Vincular CxP abierta", async () => {
    const user = mount();
    // Sin proveedor seleccionado, el modo queda solo en Pagado desde banco.
    const mode = screen.getByRole("combobox", { name: "Liquidación" });
    expect(mode).toBeDisabled();
    const bank = screen.getByRole("combobox", { name: /Cuenta de salida/ });
    expect(bank).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "elegir-proveedor" }));
    await waitFor(() => expect(mode).toBeEnabled());
    await user.selectOptions(mode, "bill_created");
    expect(screen.queryByRole("combobox", { name: /Cuenta de salida/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Fecha de vencimiento/)).toBeInTheDocument();

    await user.selectOptions(mode, "bill_linked");
    expect(screen.queryByRole("combobox", { name: /Cuenta de salida/ })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("option", { name: /CXP-2026-0001/ })).toBeInTheDocument());
  });
});
