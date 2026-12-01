import { describe, expect, it } from "vitest";
import { etiquetaTasaFactura } from "../tasa-fuente";

describe("SDD-0687 §19 · etiqueta de la tasa de la factura", () => {
  it("solo la fuente BCV se llama BCV", () => {
    expect(etiquetaTasaFactura("bcv")).toBe("Tasa (BCV)");
    expect(etiquetaTasaFactura("manual")).toBe("Tasa (manual)");
    expect(etiquetaTasaFactura("operacion")).toBe("Tasa (de la operación)");
  });

  it("sin fuente conocida queda neutra", () => {
    expect(etiquetaTasaFactura(null)).toBe("Tasa aplicada");
    expect(etiquetaTasaFactura(undefined)).toBe("Tasa aplicada");
    expect(etiquetaTasaFactura("otra")).toBe("Tasa aplicada");
  });
});
