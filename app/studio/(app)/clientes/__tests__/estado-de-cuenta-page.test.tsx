/**
 * SDD-0558 · La pantalla del estado de cuenta del Studio muestra las MISMAS
 * notas que el portal y el PDF: los pagos recibidos en facturas anuladas
 * (`notaPagosEnAnuladas`) y lo pagado de más (`notaSobrepagos`, en el libro).
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";

const state = vi.hoisted(() => ({ invoices: [] as Invoice[], allowed: true, clientFound: true,
  events: [] as string[], filters: [] as { clientMarkbox: string }[] }));

vi.mock("@/lib/db/server", () => ({ createClient: async () => { state.events.push("db"); return {}; } }));
vi.mock("@/lib/studio/rbac-guard", () => ({ requireModuleView: async (module: string) => {
  state.events.push(`guard:${module}`);
  if (!state.allowed) throw new Error("FORBIDDEN");
} }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("@/lib/studio/client-queries", () => ({
  getClientByMarkbox: async (_db: unknown, markbox: string) => {
    state.events.push(`client:${markbox}`);
    return state.clientFound ? { id: "c1", markbox, name: "Cliente sintético" } : null;
  },
}));
vi.mock("@/lib/studio/invoice-queries", () => ({
  listInvoices: async (_db: unknown, filter: { clientMarkbox: string }) => {
    state.events.push("invoices"); state.filters.push(filter); return state.invoices;
  },
}));

import EstadoDeCuentaPage from "../[markbox]/estado-de-cuenta/page";

afterEach(() => {
  cleanup(); state.invoices = []; state.allowed = true; state.clientFound = true;
  state.events = []; state.filters = [];
});

function inv(over: Partial<Invoice>): Invoice {
  return {
    id: "i1", invoice_code: "F-1", status: "emitida", currency: "USD",
    total_amount: 1000, paid_amount: 0, issued_at: "2026-08-01", due_date: "2026-08-31",
    tenant_id: "tenant-ficticio", client_markbox: "DTD-0001", client_name: "Cliente sintético",
    client_rif: null, client_doc_kind: null, shipment_id: null, shipment_code: null, fx_rate: null,
    iva_rate: 0, iva_mode: null, base_amount: 1000, iva_amount: 0, last_payment_at: null,
    lines: [], notes: null, created_at: "2026-08-01T12:00:00Z", updated_at: "2026-08-01T12:00:00Z",
    deleted_at: null, ...over,
  };
}

async function montar(markbox = "DTD-0001") {
  render(await EstadoDeCuentaPage({ params: Promise.resolve({ markbox: encodeURIComponent(markbox) }) }));
}

function total(label: string) {
  return screen.getByText(label, { selector: "div" }).parentElement as HTMLElement;
}

function movimiento(concepto: string) {
  const table = screen.getByRole("table", { name: /Movimientos/ });
  const row = within(table).getByText(concepto).closest("tr")!;
  return within(row).getAllByRole("cell");
}

describe("SDD-0687 · estado de cuenta real, seis lecturas por región", () => {
  it.each(["USD", "VES", "CNY", "USDT"] as const)("totales y movimientos conservan %s efectivo, miles y centavos", async (currency) => {
    const input = Object.freeze(inv({ currency, invoice_code: "F-DEMO-001", total_amount: 1234.5, paid_amount: 0.01 }));
    state.invoices = [input];
    await montar("DTD-1.234-X");
    expect(total("Facturado")).toHaveTextContent(`${currency} 1.234,50`);
    expect(total("Abonado")).toHaveTextContent(`${currency} 0,01`);
    expect(total("Saldo")).toHaveTextContent(`${currency} 1.234,49`);
    const cargo = movimiento("Factura F-DEMO-001");
    expect(cargo[3]).toHaveTextContent(`${currency} 1.234,50`);
    expect(cargo[4]).toBeEmptyDOMElement();
    expect(cargo[5]).toHaveTextContent(`${currency} 1.234,50`);
    const abono = movimiento("Abono · F-DEMO-001");
    expect(abono[3]).toBeEmptyDOMElement();
    expect(abono[4]).toHaveTextContent(`${currency} 0,01`);
    expect(abono[5]).toHaveTextContent(`${currency} 1.234,49`);
    expect(screen.getByRole("table").textContent).not.toMatch(/1,234\.50|1,234\.49|0\.01/);
    expect(input.total_amount).toBe(1234.5); expect(input.paid_amount).toBe(0.01);
    expect(state.filters).toEqual([{ clientMarkbox: "DTD-1.234-X" }]);
    expect(screen.getByRole("link", { name: /Volver a la ficha/ })).toHaveAttribute("href", "/studio/clientes/DTD-1.234-X");
    expect(screen.getByRole("link", { name: /PDF/ })).toHaveAttribute("href", "/studio/clientes/DTD-1.234-X/estado-de-cuenta/pdf");
  });

  it("sobrepago conserva saldo negativo en total, fila y nota sin cambiar el cálculo", async () => {
    state.invoices = [inv({ invoice_code: "F-DEMO-002", total_amount: 1234.5, paid_amount: 2469 })];
    await montar();
    expect(total("Saldo")).toHaveTextContent("USD -1.234,50");
    expect(movimiento("Abono · F-DEMO-002")[5]).toHaveTextContent("USD -1.234,50");
    expect(screen.getByText("Este saldo ya descuenta USD 1.234,50 pagados de más en facturas ya pagadas. Mientras no se apliquen, lo que falta pagar es USD 0,00: escríbele a tu asesor para aplicarlos a otra factura o pedir su devolución.")).toBeInTheDocument();
  });

  it("cero real conserva dos decimales en totales y movimiento", async () => {
    state.invoices = [inv({ invoice_code: "F-DEMO-003", total_amount: 0, paid_amount: 0 })];
    await montar();
    for (const label of ["Facturado", "Abonado", "Saldo"]) expect(total(label)).toHaveTextContent("USD 0,00");
    expect(movimiento("Factura F-DEMO-003")[3]).toHaveTextContent("USD 0,00");
    expect(movimiento("Factura F-DEMO-003")[5]).toHaveTextContent("USD 0,00");
  });

  it("moneda dominante excluye otra del saldo, pero la nota conserva cada código", async () => {
    state.invoices = [
      inv({ id: "a", invoice_code: "F-DEMO-004", currency: "CNY", total_amount: 2500.75 }),
      inv({ id: "b", invoice_code: "F-DEMO-005", currency: "USD", total_amount: 20 }),
      inv({ id: "c", invoice_code: "F-DEMO-006", currency: "VES", status: "anulada", paid_amount: 1234.5 }),
    ];
    await montar();
    expect(total("Facturado")).toHaveTextContent("CNY 2.500,75");
    expect(total("Saldo")).toHaveTextContent("CNY 2.500,75");
    expect(screen.getByText(/las de CNY; el resto queda fuera del saldo corrido/)).toBeInTheDocument();
    expect(screen.queryByText("Factura F-DEMO-005")).toBeNull();
    expect(movimiento("Factura F-DEMO-004")[3]).toHaveTextContent("CNY 2.500,75");
    expect(screen.getByText(/Recibimos VES 1.234,50 en pagos de facturas que después se anularon/)).toBeInTheDocument();
  });

  it("sin facturas conserva el estado vacío y cero conocido", async () => {
    await montar();
    expect(screen.getByText("Este cliente todavía no tiene facturas emitidas.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(total("Saldo")).toHaveTextContent("USD 0,00");
  });

  it("permiso denegado frena antes de DB, cliente y facturas", async () => {
    state.allowed = false;
    await expect(montar()).rejects.toThrow("FORBIDDEN");
    expect(state.events).toEqual(["guard:invoices"]);
    expect(state.filters).toEqual([]);
  });

  it("cliente inexistente conserva 404 y no consulta facturas", async () => {
    state.clientFound = false;
    await expect(montar()).rejects.toThrow("NOT_FOUND");
    expect(state.events).toEqual(["guard:invoices", "db", "client:DTD-0001"]);
    expect(state.filters).toEqual([]);
  });
});

describe("Estado de cuenta del Studio · notas del portal (SDD-0558)", () => {
  it("una anulada con abono aparece en el libro y su pago en la nota, sin descontarse", async () => {
    state.invoices = [
      inv({ id: "a", invoice_code: "F-1" }),
      inv({ id: "b", invoice_code: "F-2", status: "anulada", total_amount: 800, paid_amount: 300 }),
    ];
    await montar();
    expect(screen.getByText("Lo que el cliente ve en su portal y en el PDF")).toBeTruthy();
    expect(screen.getByText("Recibimos USD 300,00 en pagos de facturas que después se anularon (F-2). No se descuentan de tu saldo pendiente: escríbele a tu asesor para aplicarlos a otra factura o pedir su devolución.")).toBeTruthy();
    expect(screen.queryByText(/USD 300\.00/)).toBeNull();
    expect(screen.getByText("Factura F-2 · anulada")).toBeTruthy();
  });

  it("un sobrepago se explica con la nota del libro", async () => {
    state.invoices = [
      inv({ id: "a", invoice_code: "F-1", status: "pagada", total_amount: 100, paid_amount: 150 }),
      inv({ id: "b", invoice_code: "F-2", total_amount: 80 }),
    ];
    await montar();
    expect(screen.getByText("Este saldo ya descuenta USD 50,00 pagados de más en facturas ya pagadas. Mientras no se apliquen, lo que falta pagar es USD 80,00: escríbele a tu asesor para aplicarlos a otra factura o pedir su devolución.")).toBeTruthy();
    expect(screen.queryByText(/Recibimos/)).toBeNull();
  });

  it("sin anuladas con abono ni sobrepagos no hay nota", async () => {
    state.invoices = [inv({ id: "a", invoice_code: "F-1" })];
    await montar();
    expect(screen.queryByText("Lo que el cliente ve en su portal y en el PDF")).toBeNull();
  });
});
