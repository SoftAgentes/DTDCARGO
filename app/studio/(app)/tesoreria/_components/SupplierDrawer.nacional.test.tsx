import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Supplier } from "@/lib/studio/treasury/types";
import { SupplierDrawer } from "./SupplierDrawer";

const io = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: io.refresh }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn() }),
}));
vi.mock("../actions", () => ({ createSupplier: io.create, updateSupplier: io.update }));

const account = { id: "gasto-demo", code: "5.1", name: "Servicio ficticio" };
const existing: Supplier = {
  id: "prv-interno", tenant_id: "tenant-a", supplier_code: "PRV-0010",
  name: "Proveedor histórico", name_cn: null, type: "proveedor_cn", country: "VE",
  default_currency: "USD", payment_channel: null, contact_name: null, contact_phone: null,
  contact_email: null, tax_id: "J-100203", notes: "Nota histórica",
  default_expense_account_id: null, created_at: "2026-01-01", updated_at: "2026-01-01", deleted_at: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  io.create.mockResolvedValue({ ok: true, supplierCode: "PRV-0020" });
  io.update.mockResolvedValue({ ok: true });
});

describe("formulario de proveedor de Tesorería", () => {
  it("al pasar de China a Venezuela ofrece proveedor nacional y conserva las elecciones financieras", async () => {
    render(<SupplierDrawer expenseAccounts={[account]} onClose={vi.fn()} />);
    expect(screen.getByLabelText("Tipo")).toHaveValue("proveedor_cn");

    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Nacional ficticio" } });
    fireEvent.change(screen.getByLabelText("Moneda default"), { target: { value: "VES" } });
    fireEvent.change(screen.getByLabelText("Canal de pago sugerido"), { target: { value: "Transferencia" } });
    fireEvent.change(screen.getByLabelText(/Cuenta de gasto por defecto/), { target: { value: account.id } });
    fireEvent.change(screen.getByLabelText("País"), { target: { value: "VE" } });

    expect(screen.getByLabelText("Tipo")).toHaveValue("otro");
    expect(screen.getByRole("option", { name: "Proveedor nacional" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Proveedor CN" })).not.toBeInTheDocument();
    const rif = screen.getByLabelText(/^RIF/);
    expect(rif).not.toBeRequired();
    fireEvent.change(rif, { target: { value: "J-100203" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear proveedor" }));
    await waitFor(() => expect(io.create).toHaveBeenCalledWith(expect.objectContaining({
      country: "VE", type: "otro", taxId: "J-100203", defaultCurrency: "VES", paymentChannel: "Transferencia",
      defaultExpenseAccountId: account.id,
    })));
  });

  it("mantiene un tipo explícito y marca el campo RIF cuando la ficha ya existe", async () => {
    io.create.mockResolvedValueOnce({ fieldErrors: { taxId: "Este RIF ya corresponde a PRV-0030. Usa el proveedor existente." } });
    render(<SupplierDrawer expenseAccounts={[]} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "servicio" } });
    fireEvent.change(screen.getByLabelText("País"), { target: { value: "VE" } });
    expect(screen.getByLabelText("Tipo")).toHaveValue("servicio");

    const name = screen.getByLabelText("Nombre");
    const rif = screen.getByLabelText(/^RIF/);
    fireEvent.change(name, { target: { value: "Servicio ficticio" } });
    fireEvent.change(rif, { target: { value: "J-100203" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear proveedor" }));

    expect(await screen.findByText(/PRV-0030/)).toBeInTheDocument();
    expect(rif).toHaveAttribute("aria-invalid", "true");
    expect(rif).toHaveFocus();
    expect(name).toHaveValue("Servicio ficticio");
    expect(rif).toHaveValue("J-100203");
    fireEvent.change(rif, { target: { value: "J-100204" } });
    expect(screen.queryByText(/PRV-0030/)).not.toBeInTheDocument();
  });

  it("envía la clasificación histórica VE y omite las notas que el formulario no edita", async () => {
    render(<SupplierDrawer supplier={existing} expenseAccounts={[]} onClose={vi.fn()} />);
    expect(screen.getByRole("option", { name: "Proveedor CN (registrado)" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Detalle corregido" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(io.update).toHaveBeenCalledWith(existing.id, expect.objectContaining({
      name: "Detalle corregido", country: "VE", type: "proveedor_cn", taxId: existing.tax_id,
    })));
    expect(io.update.mock.calls[0][1]).not.toHaveProperty("notes");
  });
});
