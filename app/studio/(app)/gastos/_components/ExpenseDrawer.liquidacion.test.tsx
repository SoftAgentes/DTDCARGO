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
  PartyCombobox: ({
    onSelect,
    disabled,
  }: {
    onSelect: (hit: unknown) => void;
    disabled?: boolean;
  }) => (
    <>
      <button
        type="button"
        disabled={disabled}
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
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect({
          kind: "client",
          client: {
            id: "client-1", markbox: "DTD-CLI", name: "Cliente Uno",
            rif: "V-12345678", person_id: null,
          },
        })}
      >
        elegir-cliente
      </button>
    </>
  ),
}));

import { ExpenseDrawer } from "./ExpenseDrawer";
import type { Expense } from "@/lib/studio/expense-types";

const baseExpense: Expense = {
  id: "exp-1", tenant_id: "tenant-1", user_id: "user-1", expense_code: "EXP-2026-0001",
  amount: 25, currency: "USD", amount_usd: 25, fx_rate: 1, category: "aduana",
  scope: "shipment", method: "cash", shipment_id: "ship-1",
  expense_consolidation_id: "cont-1", expense_client_id: null, note: null, location: null,
  billable: false, receipt_path: null, receipt_document_id: null, account_id: "cost-1",
  occurred_at: "2026-12-22T14:00:00Z", created_at: "2026-12-22T14:00:00Z",
  updated_at: "2026-12-22T14:00:00Z", deleted_at: null,
  supplier_id: "sup-1", supplier_bill_id: "bill-1", billing_mode: "bill_linked",
  bank_account_id: null,
};

function mount(extra: Partial<React.ComponentProps<typeof ExpenseDrawer>> = {}) {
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
      {...extra}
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

  it("persiste el cliente en el hidden y lo limpia al elegir proveedor (exclusión mutua)", async () => {
    const user = mount();
    const form = document.getElementById("expense-drawer-form") as HTMLFormElement;
    const clientHidden = form.querySelector<HTMLInputElement>('input[name="expense_client_id"]')!;
    const supplierHidden = form.querySelector<HTMLInputElement>('input[name="supplier_id"]')!;
    const requestRef = form.querySelector<HTMLInputElement>('input[name="request_ref"]')!;
    expect(requestRef.value.length).toBeGreaterThan(8);

    await user.click(screen.getByRole("button", { name: "elegir-cliente" }));
    expect(clientHidden.value).toBe("client-1");
    expect(supplierHidden.value).toBe("");
    // Sin proveedor no se habilitan las opciones de CxP.
    const mode = screen.getByRole("combobox", { name: "Liquidación" });
    expect(mode).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "elegir-proveedor" }));
    expect(clientHidden.value).toBe("");
    expect(supplierHidden.value).toBe("sup-1");
    await waitFor(() => expect(mode).toBeEnabled());
  });

  it("al editar un gasto de embarque/external con cliente conserva el id en el hidden", () => {
    const clientExpense: Expense = {
      ...baseExpense,
      id: "exp-client", expense_code: "EXP-CLIENT", scope: "external",
      shipment_id: null, expense_consolidation_id: null,
      expense_client_id: "client-1", supplier_id: null, supplier_bill_id: null,
      billing_mode: "paid", bank_account_id: "bank-1",
    };
    mount({ expense: clientExpense, forceScope: "external", defaultScope: "external" });
    const form = document.getElementById("expense-drawer-form") as HTMLFormElement;
    const clientHidden = form.querySelector<HTMLInputElement>('input[name="expense_client_id"]')!;
    expect(clientHidden.value).toBe("client-1");
    expect(clientHidden.value).not.toBe("");
  });

  it("con CxP viva deshabilita embarque, contenedor y cliente", () => {
    mount({
      expense: baseExpense,
      shipments: [{ id: "ship-1", code: "DTD-1", status: "in_transit" }],
      containerPicker: {
        containers: [{ id: "cont-1", label: "Contenedor 1" }],
        containerByShipment: { "ship-1": "cont-1" },
        clientsByContainer: { "cont-1": [{ id: "client-1", markbox: "DTD-CLI" }] },
      },
      forceScope: undefined,
    });
    expect(screen.getByRole("combobox", { name: "Contenedor" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: /^Embarque/ })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Liquidación" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "elegir-proveedor" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "elegir-cliente" })).toBeDisabled();
    expect(screen.queryByRole("combobox", { name: /Cuenta de salida/ })).not.toBeInTheDocument();
  });
});
