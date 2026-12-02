// @vitest-environment node
import { describe, expect, it } from "vitest";
import { montoFacturaOv } from "../monto-factura-ov";

/**
 * SDD-0687 (addendum OV, 0575) · Una factura de la OV en dólares con su tasa;
 * sin tasa, en su moneda y «Sin tasa». Nunca `$` para una factura que no es USD.
 */
describe("montoFacturaOv", () => {
  it("USD: el monto con $ y sin línea de detalle", () => {
    expect(montoFacturaOv({ total_amount: 1234.5, currency: "USD", fx_rate: null })).toEqual({
      principal: "$1.234,50",
      detalle: null,
      sinTasa: false,
    });
  });

  it("VES con tasa: el monto en USD y debajo el original con su tasa", () => {
    expect(montoFacturaOv({ total_amount: 3650, currency: "VES", fx_rate: 36.5 })).toEqual({
      principal: "$100,00",
      detalle: "VES 3.650,00 · tasa 36,5000",
      sinTasa: false,
    });
  });

  it("CNY con tasa: también pasa a USD con su tasa", () => {
    expect(montoFacturaOv({ total_amount: 710, currency: "CNY", fx_rate: 7.1 })).toEqual({
      principal: "$100,00",
      detalle: "CNY 710,00 · tasa 7,1000",
      sinTasa: false,
    });
  });

  it("VES sin tasa: el monto en bolívares con «Sin tasa», nunca con $", () => {
    const m = montoFacturaOv({ total_amount: 5220, currency: "VES", fx_rate: null });
    expect(m).toEqual({ principal: "VES 5.220,00", detalle: "Sin tasa", sinTasa: true });
    expect(m.principal).not.toContain("$");
  });

  it("USDT va 1:1 sin tasa y dice su moneda debajo", () => {
    expect(montoFacturaOv({ total_amount: 250, currency: "USDT", fx_rate: null })).toEqual({
      principal: "$250,00",
      detalle: "USDT 250,00",
      sinTasa: false,
    });
  });

  it("antes de la 0575 (sin moneda): se ve como USD, igual que hasta hoy", () => {
    expect(montoFacturaOv({ total_amount: 80, currency: null, fx_rate: null })).toEqual({
      principal: "$80,00",
      detalle: null,
      sinTasa: false,
    });
  });
});
