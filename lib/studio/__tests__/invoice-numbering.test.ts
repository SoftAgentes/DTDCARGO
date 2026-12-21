import { describe, expect, it } from "vitest";
import {
  DEFAULT_INVOICE_NUMBERING,
  codigoNotaEntrega,
  formatearCodigoNotaEntrega,
  formatearNumeroNotaEntrega,
  normalizarConfiguracion,
  validateInvoiceNumberingInput,
} from "../invoice-numbering";

describe("SDD-0727 · numeración de nota de entrega", () => {
  it("el default es NT con 4 dígitos; no lleva año", () => {
    expect(DEFAULT_INVOICE_NUMBERING).toEqual({ prefix: "NT", padding: 4 });
    expect(formatearCodigoNotaEntrega(16)).toBe("NT-0016");
  });

  it("convierte el código histórico F-AAAA-NNNN al NT vigente", () => {
    expect(codigoNotaEntrega("F-2026-0016")).toBe("NT-0016");
    expect(codigoNotaEntrega("F-2026-0016", { prefix: "ND", padding: 4 })).toBe("ND-0016");
    expect(codigoNotaEntrega("F-2026-0016", { prefix: "NT", padding: 1 })).toBe("NT-16");
  });

  it("deja intacto un código nuevo (no reescribe un documento emitido)", () => {
    expect(codigoNotaEntrega("NT-0016", { prefix: "ND", padding: 1 })).toBe("NT-0016");
    expect(codigoNotaEntrega("ND-0017")).toBe("ND-0017");
  });

  it("el relleno no recorta números más largos que el padding", () => {
    expect(formatearNumeroNotaEntrega(10000, 4)).toBe("10000");
    expect(formatearNumeroNotaEntrega(7, 1)).toBe("7");
    expect(formatearNumeroNotaEntrega(7, 6)).toBe("000007");
  });

  it("normaliza configuraciones inválidas al default", () => {
    expect(normalizarConfiguracion({ prefix: "nt", padding: 2 })).toEqual({ prefix: "NT", padding: 2 });
    expect(normalizarConfiguracion({ prefix: "bad prefix", padding: 99 })).toEqual(DEFAULT_INVOICE_NUMBERING);
  });

  it("valida prefijo y relleno del formulario", () => {
    const fd = new FormData();
    fd.set("prefix", "nt");
    fd.set("padding", "3");
    expect(validateInvoiceNumberingInput(fd)).toEqual({ input: { prefix: "NT", padding: 3 } });

    const malPrefijo = new FormData();
    malPrefijo.set("prefix", "2NT");
    malPrefijo.set("padding", "4");
    expect(validateInvoiceNumberingInput(malPrefijo).error).toContain("prefijo");

    const malPadding = new FormData();
    malPadding.set("prefix", "NT");
    malPadding.set("padding", "9");
    expect(validateInvoiceNumberingInput(malPadding).error).toContain("relleno");
  });
});
