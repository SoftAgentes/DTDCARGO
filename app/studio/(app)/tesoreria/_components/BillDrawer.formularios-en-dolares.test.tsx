/**
 * Formularios de Tesorería en dólares (Sam, 2026-12-01: «Solo dólares», modelo
 * QuickBooks). El documento se registra en su moneda (USD, VES, CNY o USDT) y,
 * fuera de USD/USDT, con tasa obligatoria puesta por quien registra:
 *  - el campo de monto lleva el símbolo real de la moneda, nunca «$» sobre
 *    bolívares o yuanes;
 *  - al lado se ve en vivo el equivalente en USD (conversor canónico);
 *  - sin tasa no se guarda y el error se explica en el campo;
 *  - «Registrar pago» hereda moneda y tasa de la CxP y dice «quedan $X» en USD
 *    con el monto original como referencia.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BillDrawer, NewBillDrawer } from "./BillDrawer";
import { buildPayable } from "@/lib/studio/treasury/bill-queries";
import type { Supplier, SupplierBill } from "@/lib/studio/treasury/types";

const io = vi.hoisted(() => ({
  createBill: vi.fn(),
  registerPayment: vi.fn(),
  getBillHistory: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }),
}));

vi.mock("../actions", () => ({
  createBill: (...a: unknown[]) => io.createBill(...a),
  registerPayment: (...a: unknown[]) => io.registerPayment(...a),
  getBillHistory: (...a: unknown[]) => io.getBillHistory(...a),
  voidBill: vi.fn(),
  voidPayment: vi.fn(),
  linkBillCost: vi.fn(),
}));

const TODAY = "2026-12-01";

function proveedor(moneda: Supplier["default_currency"]): Supplier {
  return {
    id: "s1",
    tenant_id: "t1",
    supplier_code: "PRV-0001",
    name: "Proveedor Demo",
    name_cn: null,
    type: "naviera",
    country: "VE",
    default_currency: moneda,
    payment_channel: null,
    contact_name: null,
    contact_phone: null,
    contact_email: null,
    tax_id: null,
    notes: null,
    default_expense_account_id: null,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    deleted_at: null,
  };
}

const CUENTAS = [{ id: "e1", code: "5.1", name: "Flete" }];

/** El símbolo que el campo pinta delante del monto (aria-hidden, junto al input). */
function simboloDelCampo(id: string): string {
  const input = document.getElementById(id) as HTMLInputElement;
  return input.parentElement?.querySelector("span[aria-hidden='true']")?.textContent ?? "";
}

function escribir(id: string, texto: string) {
  const input = document.getElementById(id) as HTMLInputElement;
  fireEvent.change(input, { target: { value: texto } });
  fireEvent.blur(input);
}

function enviarNuevaCxP() {
  fireEvent.change(document.getElementById("nb-due") as HTMLInputElement, {
    target: { value: "2026-12-31" },
  });
  fireEvent.submit(document.getElementById("new-bill-form") as HTMLFormElement);
}

beforeEach(() => {
  vi.clearAllMocks();
  io.createBill.mockResolvedValue({ ok: true, billCode: "CXP-2026-0100" });
  io.getBillHistory.mockResolvedValue({ payments: [] });
});

afterEach(cleanup);

describe("Nueva CxP en otra moneda", () => {
  it("en bolívares el campo dice «Bs.», nunca «$», y muestra el equivalente en USD", () => {
    render(<NewBillDrawer suppliers={[proveedor("VES")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    expect(simboloDelCampo("nb-total")).toBe("Bs.");

    escribir("nb-total", "36500");
    escribir("nb-fx", "36,5");
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $1.000,00");
  });

  it("en yuanes el campo dice «¥» y el equivalente usa la tasa escrita", () => {
    render(<NewBillDrawer suppliers={[proveedor("CNY")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    expect(simboloDelCampo("nb-total")).toBe("¥");

    escribir("nb-total", "700");
    escribir("nb-fx", "7");
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $100,00");
  });

  it("en dólares el campo dice «$» y no hace falta equivalente", () => {
    render(<NewBillDrawer suppliers={[proveedor("USD")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    expect(simboloDelCampo("nb-total")).toBe("$");
    escribir("nb-total", "250");
    expect(document.querySelector("[data-equivalente-usd]")).toBeNull();
    expect(document.getElementById("nb-fx")).toBeNull();
  });

  it("sin tasa no se guarda: no llama al servidor y explica el error en el campo", () => {
    render(<NewBillDrawer suppliers={[proveedor("VES")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    escribir("nb-total", "36500");
    enviarNuevaCxP();

    expect(io.createBill).not.toHaveBeenCalled();
    const alerta = document.getElementById("nb-fx-error");
    expect(alerta?.textContent).toMatch(/Sin tasa no se guarda/);
    expect(document.getElementById("nb-fx")?.getAttribute("aria-invalid")).toBe("true");
  });

  it("con tasa se guarda en su moneda y con la tasa escrita (lo que se guarda no cambia)", async () => {
    render(<NewBillDrawer suppliers={[proveedor("VES")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    escribir("nb-total", "36500");
    escribir("nb-fx", "36,5");
    enviarNuevaCxP();

    await vi.waitFor(() => expect(io.createBill).toHaveBeenCalledTimes(1));
    expect(io.createBill.mock.calls[0][0]).toMatchObject({
      currency: "VES",
      fxRate: 36.5,
      totalAmount: 36500,
    });
  });

  it("si el servidor rechaza la tasa, el motivo va debajo del campo", async () => {
    io.createBill.mockResolvedValue({
      error: "La tasa debe ser mayor que 0.",
      fieldErrors: { fxRate: "La tasa debe ser mayor que 0." },
    });
    render(<NewBillDrawer suppliers={[proveedor("VES")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    escribir("nb-total", "36500");
    escribir("nb-fx", "36,5");
    enviarNuevaCxP();

    await vi.waitFor(() =>
      expect(document.getElementById("nb-fx-error")?.textContent).toBe("La tasa debe ser mayor que 0."),
    );
  });
});

// ── Registrar pago ─────────────────────────────────────────────

const CXP_VES: SupplierBill = {
  id: "b-ves",
  tenant_id: "t1",
  bill_code: "CXP-2026-0007",
  supplier_id: "s1",
  supplier_name: "Proveedor Demo",
  concept: "Flete",
  expense_account_id: "e1",
  currency: "VES",
  fx_rate: 36.5,
  total_amount: 36500,
  paid_amount: 3650,
  status: "parcial",
  bill_kind: "full",
  issue_date: "2026-11-01",
  due_date: "2026-12-15",
  reference: null,
  shipment_id: null,
  journal_entry_id: null,
  notes: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
  deleted_at: null,
};

function abrirPago(bill: SupplierBill) {
  render(
    <BillDrawer
      payable={buildPayable(bill, TODAY)}
      supplier={proveedor(bill.currency)}
      cashAccounts={[{ id: "c1", code: "1.1.1", name: "Banco" }]}
      onClose={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Registrar pago/ }));
}

describe("Registrar pago contra una CxP en bolívares", () => {
  it("el campo dice «Bs.», muestra el equivalente en USD y «quedan» en USD con el original", () => {
    abrirPago(CXP_VES);
    expect(simboloDelCampo("tes-pay-amount")).toBe("Bs.");
    // Precargado con el saldo: 32.850 Bs. = 900 USD.
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $900,00");

    escribir("tes-pay-amount", "29200");
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $800,00");
    expect(screen.getByText("Abono parcial · quedan $100,00 (Bs. 3.650,00) pendientes.")).toBeTruthy();
  });

  it("sin tasa guardada no deja registrar y lo explica en el campo", () => {
    abrirPago({ ...CXP_VES, id: "b-sin-tasa", bill_code: "CXP-2026-0008", fx_rate: null });

    const alerta = document.getElementById("tes-pay-amount-error");
    expect(alerta?.textContent).toMatch(/no tiene tasa guardada: sin tasa no se registra el pago/);
    expect(screen.getByRole("button", { name: /Confirmar pago/ })).toHaveProperty("disabled", true);
    expect(document.querySelector("[data-equivalente-usd]")).toBeNull();
    expect(io.registerPayment).not.toHaveBeenCalled();
  });
});
