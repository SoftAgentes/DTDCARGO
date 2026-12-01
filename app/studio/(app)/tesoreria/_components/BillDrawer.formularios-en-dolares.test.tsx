/**
 * Formularios de Tesorería en dólares (Sam, 2026-12-01: «Solo dólares», modelo
 * QuickBooks). El documento se registra en su moneda (USD, VES, CNY o USDT) y,
 * fuera de USD/USDT, con tasa obligatoria puesta por quien registra:
 *  - el campo de monto lleva el símbolo real de la moneda, nunca «$» sobre
 *    bolívares o yuanes;
 *  - al lado se ve en vivo el equivalente en USD (conversor canónico);
 *  - tasa vacía con tasa vigente en el catálogo: se dice cuál se usará y va
 *    `fxRate: null` (el servidor congela la vigente, regla de la 0569);
 *  - sin tasa escrita ni vigente no se guarda: el error va en el campo, con el
 *    foco, y un Aviso junto al botón lo anuncia;
 *  - «Registrar pago» hereda moneda y tasa de la CxP y dice «quedan $X» en USD
 *    con el monto original como referencia.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

/** La tasa vigente del catálogo, como la lee `ultimaTasa` en el servidor. */
const VIGENTE_VES = { VES: { rate: 36.5, validOn: "2026-12-01", source: "bcv" as const } };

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

  it("placeholders con coma decimal", () => {
    render(<NewBillDrawer suppliers={[proveedor("VES")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    expect(document.getElementById("nb-total")?.getAttribute("placeholder")).toBe("0,00");
    expect(document.getElementById("nb-fx")?.getAttribute("placeholder")).toBe("ej. 36,50");
  });

  it("sin tasa escrita ni vigente no se guarda: error en el campo, foco y aviso junto al botón", async () => {
    render(<NewBillDrawer suppliers={[proveedor("VES")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    escribir("nb-total", "36500");
    enviarNuevaCxP();

    expect(io.createBill).not.toHaveBeenCalled();
    const campo = document.getElementById("nb-fx") as HTMLInputElement;
    const alerta = document.getElementById("nb-fx-error");
    expect(alerta?.textContent).toMatch(/Sin tasa no se guarda: no hay tasa vigente de bolívares/);
    expect(campo.getAttribute("aria-invalid")).toBe("true");
    expect(campo.getAttribute("aria-describedby")?.split(" ")).toContain("nb-fx-error");
    await waitFor(() => expect(document.activeElement).toBe(campo));
    // El Aviso de error (role alert) junto al botón lo anuncia.
    const aviso = screen.getByRole("alert");
    expect(aviso.textContent).toMatch(/No se guardó la CxP: revisa la tasa \(Bs\. por USD\)/);
  });

  it("tasa vacía con vigente en el catálogo: dice cuál se usará, calcula con ella y la deja al servidor", async () => {
    render(
      <NewBillDrawer
        suppliers={[proveedor("VES")]}
        expenseAccounts={CUENTAS}
        tasasVigentes={VIGENTE_VES}
        onClose={vi.fn()}
      />,
    );
    escribir("nb-total", "36500");
    expect(document.querySelector("[data-tasa-vigente]")?.textContent).toBe(
      "Se usará la tasa vigente: 36,5000 (BCV, 01/12/2026)",
    );
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $1.000,00");

    enviarNuevaCxP();
    await vi.waitFor(() => expect(io.createBill).toHaveBeenCalledTimes(1));
    // No se envía como escrita: el servidor congela la vigente con su fuente (0569).
    expect(io.createBill.mock.calls[0][0]).toMatchObject({ currency: "VES", fxRate: null, totalAmount: 36500 });
  });

  it("si se escribe la tasa, manda la escrita aunque haya vigente y ya no dice la vigente", async () => {
    render(
      <NewBillDrawer
        suppliers={[proveedor("VES")]}
        expenseAccounts={CUENTAS}
        tasasVigentes={VIGENTE_VES}
        onClose={vi.fn()}
      />,
    );
    escribir("nb-total", "36500");
    escribir("nb-fx", "40");
    expect(document.querySelector("[data-tasa-vigente]")).toBeNull();
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $912,50");
    enviarNuevaCxP();
    await vi.waitFor(() => expect(io.createBill).toHaveBeenCalledTimes(1));
    expect(io.createBill.mock.calls[0][0]).toMatchObject({ fxRate: 40 });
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
    // No se repite el mismo texto arriba: solo el aviso que apunta al campo.
    expect(screen.getAllByText("La tasa debe ser mayor que 0.")).toHaveLength(1);
    await waitFor(() => expect(document.activeElement).toBe(document.getElementById("nb-fx")));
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

  it("sin tasa guardada: el campo apunta a su explicación, que dice qué hacer", () => {
    abrirPago({ ...CXP_VES, id: "b-sin-tasa", bill_code: "CXP-2026-0008", fx_rate: null });
    const campo = document.getElementById("tes-pay-amount") as HTMLInputElement;
    expect(campo.getAttribute("aria-invalid")).toBe("true");
    expect(campo.getAttribute("aria-describedby")?.split(" ")).toContain("tes-pay-amount-error");
    expect(document.getElementById("tes-pay-amount-error")?.textContent).toMatch(
      /anúlala y regístrala de nuevo con su tasa/,
    );
  });

  it("si el servidor rechaza el monto: detalle en el campo con foco, sin repetirlo arriba", async () => {
    const detalle = "La CxP CXP-2026-0007 está en bolívares y no tiene tasa guardada.";
    io.registerPayment.mockResolvedValue({ error: detalle, fieldErrors: { amount: detalle } });
    abrirPago(CXP_VES);
    fireEvent.click(screen.getByRole("button", { name: /Confirmar pago/ }));

    const campo = document.getElementById("tes-pay-amount") as HTMLInputElement;
    await waitFor(() => expect(document.getElementById("tes-pay-amount-error")?.textContent).toBe(detalle));
    expect(campo.getAttribute("aria-describedby")?.split(" ")).toContain("tes-pay-amount-error");
    await waitFor(() => expect(document.activeElement).toBe(campo));
    expect(screen.getAllByText(detalle)).toHaveLength(1);
    await waitFor(() => expect(screen.getByText(/No se registró el pago: revisa el monto/)).toBeTruthy());
  });
});
