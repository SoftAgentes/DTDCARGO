import { describe, expect, it } from "vitest";
import {
  DEFAULT_INVOICE_NUMBERING,
  codigoNotaEntrega,
  formatearCodigoNotaEntrega,
  formatearNumeroNotaEntrega,
  normalizarConfiguracion,
  validateInvoiceNumberingInput,
} from "../invoice-numbering";

describe("SDD-0728 · numeración de nota de entrega", () => {
  it("el default es NT con 4 dígitos; no lleva año", () => {
    expect(DEFAULT_INVOICE_NUMBERING).toEqual({ prefix: "NT", padding: 4 });
    expect(formatearCodigoNotaEntrega(16)).toBe("NT-0016");
  });

  it("el código emitido es inmutable: el histórico conserva su F-AAAA-NNNN", () => {
    expect(codigoNotaEntrega("F-2026-0016")).toBe("F-2026-0016");
    expect(codigoNotaEntrega("NT-0017")).toBe("NT-0017");
  });

  it("no hay colisión multianual: F-2025-0007 y F-2026-0007 siguen distintos", () => {
    const a = codigoNotaEntrega("F-2025-0007");
    const b = codigoNotaEntrega("F-2026-0007");
    expect(a).toBe("F-2025-0007");
    expect(b).toBe("F-2026-0007");
    expect(a).not.toBe(b);
  });

  it("cambiar prefijo/relleno no reescribe un código ya emitido", () => {
    // La función visible no recibe configuración: solo devuelve el código guardado.
    const config = { prefix: "ZZ", padding: 2 };
    expect(formatearCodigoNotaEntrega(17, config)).toBe("ZZ-17");
    expect(codigoNotaEntrega("NT-0017")).toBe("NT-0017");
    expect(codigoNotaEntrega("F-2026-0016")).toBe("F-2026-0016");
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
