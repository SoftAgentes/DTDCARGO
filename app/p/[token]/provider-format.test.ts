import { describe, expect, it } from "vitest";
import { formatCbm } from "@/lib/shared/cbm";
import { formatProviderNumber, providerIntlLocale } from "./provider-format";

// SDD-0687, decisión 10 A: el enlace de proveedores conserva el idioma del
// proveedor. La tabla del packing list (cantidad, monto, peso, CBM) lo sigue.
describe("formato del enlace de proveedores", () => {
  it("elige el idioma del proveedor", () => {
    expect(providerIntlLocale("zh")).toBe("zh-CN");
    expect(providerIntlLocale("es")).toBe("es-ES");
    expect(providerIntlLocale("en")).toBe("en-US");
  });

  it("monto, peso y cantidad siguen el idioma", () => {
    expect(formatProviderNumber(1234.5, "en", 2, 2)).toBe("1,234.50");
    expect(formatProviderNumber(1234.5, "zh", 2, 2)).toBe("1,234.50");
    expect(formatProviderNumber(12345.5, "es", 2, 2)).toBe("12.345,50");
    // es-ES no agrupa 4 cifras: el proveedor en español ve 1234,50 (decisión 10 A).
    expect(formatProviderNumber(1234.5, "es", 2, 2)).toBe("1234,50");
    expect(formatProviderNumber(0.5, "es", 3, 2)).toBe("0,50");
  });

  it("el CBM sigue el idioma con el redondeo de 4 decimales", () => {
    expect(formatCbm(0.0125, { locale: providerIntlLocale("es") })).toBe("0,0125");
    expect(formatCbm(0.0125, { locale: providerIntlLocale("en") })).toBe("0.0125");
  });
});
