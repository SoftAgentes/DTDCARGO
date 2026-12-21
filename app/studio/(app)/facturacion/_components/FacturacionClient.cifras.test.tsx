/**
 * SDD-0687 fase 4 · Facturación muestra las cifras con el formateador único:
 * punto de miles y coma decimal (`$1.234,50`), KPI enteros (`$1.234.568`) y
 * el negativo con el signo delante del símbolo. Montos inventados.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";
import type { InvoiceKpis } from "@/lib/studio/invoice-queries";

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

const SIN_TASA = { billedYtd: [], outstanding: [], overdue: [] };

function vista(invoices: Invoice[], kpis: InvoiceKpis = {
  billedYtd: 1234567.89,
  outstanding: 1000.25,
  overdue: 0,
  sinTasa: SIN_TASA,
}) {
  render(
    <FacturacionClient
      invoices={invoices}
      filters={{}}
      kpis={kpis}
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

  it("SDD-0687 §23 · una factura VES se ve en dólares con SU tasa, nunca en Bs ni con $ sobre los Bs", () => {
    // 5.220 Bs a 36,5 = $143,01; saldo 5.220 − 1.570 = 3.650 Bs = $100,00.
    vista([factura({ currency: "VES", fx_rate: 36.5, total_amount: 5220, paid_amount: 1570 })]);
    const fila = screen.getByRole("link", { name: /F-2026-0687/ });
    expect(within(fila).getByText("$143,01")).toBeInTheDocument();
    expect(within(fila).getByText("$100,00")).toBeInTheDocument();
    expect(within(fila).queryByText("VES 5.220,00")).toBeNull();
    expect(within(fila).queryByText("$5.220,00")).toBeNull();
  });

  it("SDD-0687 §23 · una factura VES sin tasa va en su moneda con «Sin tasa», nunca con $", () => {
    vista([factura({ currency: "VES", fx_rate: null, total_amount: 5220, paid_amount: 0 })]);
    const fila = screen.getByRole("link", { name: /F-2026-0687/ });
    expect(within(fila).getAllByText("Bs. 5.220,00 · Sin tasa")).toHaveLength(2);
    expect(within(fila).queryByText("$5.220,00")).toBeNull();
  });

  it("SDD-0687 §23 · lo sin tasa queda fuera de los KPI y se avisa en su moneda", () => {
    const sinTasa = [{ currency: "VES", amount: 5220, documentos: 1 }];
    vista([], {
      billedYtd: 1000,
      outstanding: 1000,
      overdue: 0,
      sinTasa: { billedYtd: sinTasa, outstanding: sinTasa, overdue: sinTasa },
    });
    expect(screen.getAllByText("$1.000")).toHaveLength(2);
    expect(screen.getByText("$0")).toBeInTheDocument();
    expect(screen.queryByText("$6.220")).toBeNull();
    expect(
      screen.getAllByText("Sin tasa, fuera del total: Bs. 5.220,00 (1 factura)"),
    ).toHaveLength(3);
    // Un vencido sin tasa también pide cobro.
    expect(screen.getByText("Requiere cobro")).toBeInTheDocument();
  });
});

describe("SDD-0728 · códigos visibles inmutables en el listado", () => {
  it("muestra el F-2026-0016 histórico y el NT-0017 nuevo tal cual, aunque cambie la config", () => {
    vista(
      [
        factura({ id: "inv-vieja", invoice_code: "F-2026-0016" }),
        factura({ id: "inv-nueva", invoice_code: "NT-0017" }),
      ],
      { billedYtd: 0, outstanding: 0, overdue: 0, sinTasa: SIN_TASA },
    );
    // El listado no deriva el histórico al prefijo/relleno vigente.
    expect(screen.getByRole("link", { name: /F-2026-0016/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /NT-0017/ })).toBeInTheDocument();
    expect(screen.queryByText("NT-0016")).toBeNull();
  });

  it("dos años con el mismo número se listan distintos", () => {
    vista(
      [
        factura({ id: "inv-2025", invoice_code: "F-2025-0007" }),
        factura({ id: "inv-2026", invoice_code: "F-2026-0007" }),
      ],
      { billedYtd: 0, outstanding: 0, overdue: 0, sinTasa: SIN_TASA },
    );
    expect(screen.getByRole("link", { name: /F-2025-0007/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /F-2026-0007/ })).toBeInTheDocument();
  });
});
