/**
 * SDD-0687 fase 4 · Facturación muestra las cifras con el formateador único:
 * punto de miles y coma decimal (`$1.234,50`), KPI enteros (`$1.234.568`) y
 * el negativo con el signo delante del símbolo. Montos inventados.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/studio/facturacion",
}));
vi.mock("./InvoiceDrawer", () => ({ InvoiceDrawer: () => null }));

import { FacturacionClient } from "./FacturacionClient";

function factura(parcial: Partial<Invoice>): Invoice {
  return {
    id: "inv-0687",
    tenant_id: "t1",
    invoice_code: "F-2026-0687",
    client_markbox: "DTD-1001",
    client_name: "Cliente de prueba",
    client_rif: null,
    client_doc_kind: null,
    shipment_id: null,
    shipment_code: null,
    currency: "USD",
    fx_rate: null,
    iva_rate: 0,
    iva_mode: null,
    base_amount: 1234.5,
    iva_amount: 0,
    total_amount: 1234.5,
    status: "parcial",
    issued_at: "2026-10-01",
    due_date: null,
    paid_amount: 234.25,
    last_payment_at: null,
    lines: [{ desc: "Flete", qty: 1, unitPrice: 1234.5 }],
    notes: null,
    created_at: "2026-10-01T00:00:00Z",
    updated_at: "2026-10-01T00:00:00Z",
    deleted_at: null,
    ...parcial,
  };
}

function vista(invoices: Invoice[]) {
  render(
    <FacturacionClient
      invoices={invoices}
      filters={{}}
      kpis={{ billedYtd: 1234567.89, outstanding: 1000.25, overdue: 0 }}
      counts={{ all: invoices.length, pending: 0, overdue: 0, paid: 0 }}
      ivaOn={false}
    />,
  );
}

afterEach(() => cleanup());

describe("SDD-0687 · cifras de Facturación", () => {
  it("KPI enteros con punto de miles, sin el formato en-US", () => {
    vista([]);
    expect(screen.getByText("$1.234.568")).toBeInTheDocument();
    expect(screen.getByText("$1.000")).toBeInTheDocument();
    expect(screen.queryByText("$1,234,568")).toBeNull();
  });

  it("la fila: total y saldo con coma decimal", () => {
    vista([factura({})]);
    const fila = screen.getByRole("link", { name: /F-2026-0687/ });
    expect(within(fila).getByText("$1.234,50")).toBeInTheDocument();
    expect(within(fila).getByText("$1.000,25")).toBeInTheDocument();
    expect(within(fila).queryByText("$1,234.50")).toBeNull();
  });

  it("un sobrepago se ve con el signo delante del símbolo", () => {
    vista([factura({ total_amount: 100, paid_amount: 180.5, status: "pagada" })]);
    const fila = screen.getByRole("link", { name: /F-2026-0687/ });
    expect(within(fila).getByText("-$80,50")).toBeInTheDocument();
    expect(within(fila).queryByText("$-80,50")).toBeNull();
  });
});
