/** SDD-0687 · Consumidores reales con datos ficticios y expectativas independientes. */
import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { InvoiceCurrency, PortalEstimateRow, PortalInvoiceRow } from "@/lib/portal/portal-types";
import { notaPagosEnAnuladas, notaSobrepagos } from "@/lib/portal/saldo-de-cuenta";
import { InvoiceRow } from "../InvoiceRow";
import { CotizacionRow } from "../CotizacionRow";
import { EstimateRow } from "../EstimateRow";

// No se importa ni ejecuta una acción de avance al probar lectores.
vi.mock("../AdvanceToCotizacionButton", () => ({ AdvanceToCotizacionButton: () => null }));
afterEach(cleanup);

const factura = (currency: InvoiceCurrency, total: number): PortalInvoiceRow => ({
  id: "fixture-1", code: "F-DEMO-001", currency, total, paid: 0, status: "emitida",
  issuedAt: "2026-11-24", dueDate: "2099-12-31", shipmentCode: null,
});
const estimado = (totalUsd: number): PortalEstimateRow => ({
  id: "fixture-2", code: "Q-DEMO-001", status: "draft", source: "web", service: "puerta_a_puerta_DDP",
  origin: null, destination: null, totalUsd, nota: null, convertedToShipmentId: null,
  convertedToShipmentCode: null, createdAt: "2026-11-24T12:00:00Z", updatedAt: "2026-11-24T12:00:00Z",
});

describe("lectura ISO en filas reales del Portal", () => {
  it.each(["USD", "VES", "CNY", "USDT"] as const)("factura %s conserva código y dos decimales sin símbolo espurio", (currency) => {
    const input = Object.freeze(factura(currency, 1234.5));
    render(<InvoiceRow invoice={input} />);
    expect(screen.getAllByText(`${currency} 1.234,50`)).toHaveLength(2); // total y saldo
    expect(screen.getByRole("link")).toHaveAttribute("href", "/portal/facturas/F-DEMO-001");
    expect(screen.getByRole("link").textContent).not.toContain("$");
    expect(input.total).toBe(1234.5);
  });

  it.each([
    [0, "USD 0,00"], [-1234.5, "USD -1.234,50"], [0.01, "USD 0,01"],
    [1234567890.12, "USD 1.234.567.890,12"],
  ])("factura con total %s conserva su lectura y su dato", (total, visible) => {
    render(<InvoiceRow invoice={factura("USD", total)} />);
    expect(screen.getAllByText(visible).length).toBeGreaterThan(0);
  });

  it("estimado y cotización con precio usan el mismo formato en SSR real", () => {
    const input = Object.freeze(estimado(1234.5));
    const html = renderToStaticMarkup(<><EstimateRow estimate={input} /><CotizacionRow cotizacion={input} /></>);
    expect(html.match(/USD 1\.234,50/g)).toHaveLength(2);
    expect(html).not.toContain("USD 1,234.50");
    expect(input.totalUsd).toBe(1234.5);
  });

  it.each([0, null, undefined, NaN])("cotización sin precio %s conserva su guarda, no inventa precio", (value) => {
    render(<CotizacionRow cotizacion={estimado(value as number)} />);
    expect(screen.getByText("Pendiente de cotizar")).toBeInTheDocument();
    expect(screen.queryByText(/^USD /)).toBeNull();
  });

  it.each([0, null, undefined, NaN])("estimado %s conserva el fallback histórico de esta ruta", (value) => {
    render(<EstimateRow estimate={estimado(value as number)} />);
    expect(screen.getByText("USD 0,00")).toBeInTheDocument();
  });

  it("notas por defecto conservan monedas y números canónicos, sin cambiar el acumulado", () => {
    const pagos = [
      { code: "F-DEMO-001", reference: null, amount: 1234.5, currency: "USD" as const },
      { code: "F-DEMO-002", reference: null, amount: 2500.75, currency: "CNY" as const },
    ];
    const copia = structuredClone(pagos);
    expect(notaPagosEnAnuladas(pagos)).toContain("USD 1.234,50 y CNY 2.500,75");
    expect(notaSobrepagos(1234.5, "USDT", { donde: "libro", porPagar: 2500.75 })).toContain("USDT 2.500,75");
    expect(pagos).toEqual(copia);
    expect(notaPagosEnAnuladas([])).toBeNull();
    expect(notaSobrepagos(0, "USD", { donde: "kpis" })).toBeNull();
  });
});
