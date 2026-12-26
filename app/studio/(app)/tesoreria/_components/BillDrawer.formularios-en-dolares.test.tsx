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
import { tasaVigenteEn, type TasaDelCatalogo } from "./monto-en-usd";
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

/** Filas del catálogo como las lee `tasasRecientes` en el servidor. */
const fila = (validOn: string, rate: number, source: TasaDelCatalogo["source"] = "bcv"): TasaDelCatalogo => ({
  rate,
  validOn,
  source,
});
const VIGENTE_VES = { VES: [fila("2026-12-01", 36.5)] };

/** Escribe una fecha ISO en un <DateField> como la teclearía el operador (ddmmaaaa). */
function escribirFecha(id: string, iso: string) {
  const [year, month, day] = iso.split("-");
  fireEvent.change(document.getElementById(id) as HTMLInputElement, {
    target: { value: `${day}${month}${year}` },
  });
}

/** Fija la fecha de emisión del formulario (la regla elige la tasa con ella). */
function emision(fecha: string) {
  escribirFecha("nb-issue", fecha);
}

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
  escribirFecha("nb-due", "2026-12-31");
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
        tasasRecientes={VIGENTE_VES}
        onClose={vi.fn()}
      />,
    );
    emision("2026-12-01");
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
        tasasRecientes={VIGENTE_VES}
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

  it("no crea la CxP si la emisión o el vencimiento están incompletos o inválidos", async () => {
    render(<NewBillDrawer suppliers={[proveedor("USD")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    escribir("nb-total", "250");
    const crear = screen.getByRole("button", { name: "Crear CxP" }) as HTMLButtonElement;
    expect(crear.disabled).toBe(true);

    const vencimiento = document.getElementById("nb-due") as HTMLInputElement;
    fireEvent.change(vencimiento, { target: { value: "31122026" } });
    await waitFor(() => expect(crear.disabled).toBe(false));

    const emisionCampo = document.getElementById("nb-issue") as HTMLInputElement;
    fireEvent.change(emisionCampo, { target: { value: "31022026" } });
    expect(emisionCampo.value).toBe("31/02/2026");
    await waitFor(() => expect(crear.disabled).toBe(true));
    fireEvent.submit(document.getElementById("new-bill-form") as HTMLFormElement);
    await waitFor(() => expect(io.createBill).not.toHaveBeenCalled());
  });

  it("envía emisión y vencimiento en ISO al crear la CxP", async () => {
    render(<NewBillDrawer suppliers={[proveedor("USD")]} expenseAccounts={CUENTAS} onClose={vi.fn()} />);
    emision("2026-12-05");
    escribir("nb-total", "250");
    escribirFecha("nb-due", "2026-12-31");
    const crear = screen.getByRole("button", { name: "Crear CxP" }) as HTMLButtonElement;
    await waitFor(() => expect(crear.disabled).toBe(false));
    fireEvent.click(crear);
    await waitFor(() => expect(io.createBill).toHaveBeenCalledTimes(1));
    expect(io.createBill.mock.calls[0][0]).toMatchObject({
      issueDate: "2026-12-05",
      dueDate: "2026-12-31",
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
    const texto = document.getElementById("tes-pay-amount-error")?.textContent ?? "";
    expect(texto).toMatch(/anúlala y regístrala de nuevo con su tasa/);
    // No promete un camino que no existe: no hay forma de cargarle la tasa a una CxP.
    expect(texto).toMatch(/avisa a administración: hace falta corregir la tasa de la CxP y hoy no se puede desde el Studio/);
    expect(texto).not.toMatch(/le cargue la tasa/);
  });

  it("con la fecha a medio escribir o inválida bloquea el pago y no envía una fecha distinta", async () => {
    abrirPago(CXP_VES);
    const fecha = document.getElementById("tes-pay-date") as HTMLInputElement;
    const confirmar = screen.getByRole("button", { name: /Confirmar pago/ }) as HTMLButtonElement;
    await waitFor(() => expect(confirmar.disabled).toBe(false));

    fireEvent.change(fecha, { target: { value: "1802" } });
    await waitFor(() => expect(confirmar.disabled).toBe(true));
    fireEvent.click(confirmar);
    expect(io.registerPayment).not.toHaveBeenCalled();

    fireEvent.change(fecha, { target: { value: "31022026" } });
    expect(fecha.value).toBe("31/02/2026");
    await waitFor(() => expect(confirmar.disabled).toBe(true));
    fireEvent.click(confirmar);
    expect(io.registerPayment).not.toHaveBeenCalled();
  });

  it("envía la fecha del pago en ISO", async () => {
    io.registerPayment.mockResolvedValue({ ok: true, paymentCode: "OP-2026-0001", fullyPaid: false });
    abrirPago(CXP_VES);
    const fecha = document.getElementById("tes-pay-date") as HTMLInputElement;
    fireEvent.change(fecha, { target: { value: "15122026" } });
    expect(fecha.value).toBe("15/12/2026");
    const confirmar = screen.getByRole("button", { name: /Confirmar pago/ }) as HTMLButtonElement;
    await waitFor(() => expect(confirmar.disabled).toBe(false));
    fireEvent.click(confirmar);
    await waitFor(() => expect(io.registerPayment).toHaveBeenCalledTimes(1));
    expect(io.registerPayment).toHaveBeenCalledWith(
      CXP_VES.id,
      expect.objectContaining({ paidAt: "2026-12-15" }),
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

// ── La tasa vigente con la regla de fx_rate_on (0495) ──────────

describe("tasaVigenteEn · la misma elección que fx_rate_on", () => {
  it("toma la fecha más reciente <= emisión e ignora las posteriores (Fecha Valor del BCV)", () => {
    const filas = [fila("2026-12-02", 40), fila("2026-11-28", 36.5)];
    expect(tasaVigenteEn(filas, "2026-12-01")).toEqual(fila("2026-11-28", 36.5));
  });

  it("ese día, bcv > manual > operacion, sin importar el orden de llegada", () => {
    const filas = [fila("2026-11-30", 31, "operacion"), fila("2026-11-30", 30, "manual"), fila("2026-11-30", 29, "bcv")];
    expect(tasaVigenteEn(filas, "2026-12-01")?.source).toBe("bcv");
    expect(tasaVigenteEn(filas.slice(0, 2), "2026-12-01")?.source).toBe("manual");
  });

  it("fecha pasada: la de ese momento, no la última del catálogo", () => {
    const filas = [fila("2026-12-01", 40), fila("2026-11-14", 30, "manual"), fila("2026-11-10", 29)];
    expect(tasaVigenteEn(filas, "2026-11-15")).toEqual(fila("2026-11-14", 30, "manual"));
  });

  it("ninguna <= emisión: null", () => {
    expect(tasaVigenteEn([fila("2026-12-02", 40)], "2026-12-01")).toBeNull();
    expect(tasaVigenteEn(undefined, "2026-12-01")).toBeNull();
  });
});

describe("Costo de contenedor · rótulo visible", () => {
  it("el resumen y las opciones muestran DDP/FCL, nunca DTD-CONSOL ni UUID", () => {
    const uuid = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    render(
      <BillDrawer
        payable={buildPayable(CXP_VES, TODAY)}
        supplier={proveedor("VES")}
        cashAccounts={[{ id: "c1", code: "1.1.1", name: "Banco" }]}
        costLinks={{
          available: true,
          containers: [
            { id: "c64", ref: "DTD-CONSOL-0064", label: "DDP 64", status: "zarpado", containerType: null, shipments: [] },
            { id: "c63", ref: uuid, label: "FCL 63", status: "zarpado", containerType: null, shipments: [] },
          ],
          links: {
            [CXP_VES.id]: { consolidationId: "c64", shipmentId: null, costCategory: "freight" },
          },
        }}
        onClose={vi.fn()}
      />,
    );
    const section = screen.getByRole("region", { name: "Costo de contenedor" });
    expect(section.textContent).toContain("DDP 64");
    expect(section.textContent).not.toContain("DTD-CONSOL");
    expect(section.textContent).not.toContain(uuid);

    fireEvent.click(screen.getByRole("button", { name: "Cambiar" }));
    const selector = screen.getByLabelText("Contenedor") as HTMLSelectElement;
    expect([...selector.options].map((option) => option.textContent)).toEqual([
      "Sin contenedor",
      "DDP 64 · zarpado",
      "FCL 63 · zarpado",
    ]);
    expect(selector.textContent).not.toContain("DTD-CONSOL");
    expect(selector.textContent).not.toContain(uuid);
  });
});

describe("Nueva CxP · la tasa que se anuncia es la que congelará el servidor", () => {
  function abrir(filas: TasaDelCatalogo[]) {
    render(
      <NewBillDrawer
        suppliers={[proveedor("VES")]}
        expenseAccounts={CUENTAS}
        tasasRecientes={{ VES: filas }}
        onClose={vi.fn()}
      />,
    );
  }

  it("validOn anterior a la emisión: anuncia esa, con su fecha, y calcula con ella", () => {
    abrir([fila("2026-12-02", 40), fila("2026-11-28", 36.5)]);
    emision("2026-12-01");
    escribir("nb-total", "36500");
    expect(document.querySelector("[data-tasa-vigente]")?.textContent).toBe(
      "Se usará la tasa vigente: 36,5000 (BCV, 28/11/2026)",
    );
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $1.000,00");
  });

  it("fecha de emisión pasada: anuncia la de ese día, con la precedencia del día", () => {
    abrir([fila("2026-12-01", 40), fila("2026-11-14", 31, "operacion"), fila("2026-11-14", 30, "manual")]);
    emision("2026-11-15");
    escribir("nb-total", "3000");
    expect(document.querySelector("[data-tasa-vigente]")?.textContent).toBe(
      "Se usará la tasa vigente: 30,0000 (manual, 14/11/2026)",
    );
    expect(document.querySelector("[data-equivalente-usd]")?.textContent).toBe("≈ $100,00");
  });

  it("solo hay tasas posteriores a la emisión: sin cifra, la fija el servidor, y deja guardar", async () => {
    abrir([fila("2026-12-02", 40)]);
    emision("2026-12-01");
    escribir("nb-total", "36500");
    expect(document.querySelector("[data-tasa-vigente]")?.textContent).toBe("La tasa la fija el servidor al guardar.");
    expect(document.querySelector("[data-equivalente-usd]")).toBeNull();

    enviarNuevaCxP();
    await vi.waitFor(() => expect(io.createBill).toHaveBeenCalledTimes(1));
    expect(io.createBill.mock.calls[0][0]).toMatchObject({ fxRate: null, issueDate: "2026-12-01" });
  });
});
