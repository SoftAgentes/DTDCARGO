/**
 * SDD-0744: la tabla de notas de entrega y los KPIs de Facturación no se
 * recortan en pantallas angostas. Datos sintéticos.
 */
import { cleanup, render, screen } from "@testing-library/react";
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

const SIN_TASA = { billedYtd: [], outstanding: [], overdue: [] };

const FACTURA: Invoice = {
  id: "inv-sintetica",
  tenant_id: "t-demo",
  invoice_code: "F-2026-9999",
  client_markbox: "DTD-9999",
  client_name: "Cliente sintético de prueba",
  client_rif: null,
  client_doc_kind: null,
  shipment_id: null,
  shipment_code: "DTDU-9999",
  currency: "USD",
  fx_rate: null,
  iva_rate: 0,
  iva_mode: null,
  base_amount: 1234.5,
  iva_amount: 0,
  total_amount: 1234.5,
  status: "emitida",
  issued_at: "2026-12-01",
  due_date: "2026-12-31",
  paid_amount: 0,
  last_payment_at: null,
  lines: [{ desc: "Flete sintético", qty: 1, unitPrice: 1234.5 }],
  notes: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  deleted_at: null,
};

const KPIS: InvoiceKpis = {
  billedYtd: 1234567.89,
  outstanding: 1000.25,
  overdue: 0,
  sinTasa: SIN_TASA,
};

afterEach(cleanup);

describe("SDD-0744 · Facturación en pantalla angosta", () => {
  it("la tabla es una región desplazable con ancho mínimo interior", () => {
    const { container } = render(
      <FacturacionClient
        invoices={[FACTURA]}
        filters={{}}
        kpis={KPIS}
        counts={{ all: 1, pending: 0, overdue: 0, paid: 0 }}
        ivaOn={false}
      />,
    );

    const region = screen.getByRole("region", { name: "Notas de entrega" });
    expect(region.tabIndex).toBe(0);
    expect(region.style.overflowX).toBe("auto");
    expect((region.firstElementChild as HTMLElement).style.minWidth).toBe("1020px");
    expect(container.querySelector(".studio-tracking-row")).not.toBeNull();
  });

  it("los KPIs usan columnas adaptativas y no tres columnas fijas", () => {
    render(
      <FacturacionClient
        invoices={[]}
        filters={{}}
        kpis={KPIS}
        counts={{ all: 0, pending: 0, overdue: 0, paid: 0 }}
        ivaOn={false}
      />,
    );

    const grid = screen.getByText("Facturado YTD").parentElement?.parentElement as HTMLElement;
    expect(grid.style.gridTemplateColumns).toBe(
      "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
    );
  });
});
