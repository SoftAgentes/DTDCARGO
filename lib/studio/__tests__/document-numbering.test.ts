import { describe, expect, it } from "vitest";
import {
  DEFAULT_DOCUMENT_NUMBERING,
  DOCUMENT_NUMBERING_CATALOG,
  DOCUMENT_NUMBERING_TYPES,
  codigoDocumentoEmitido,
  esPrefijoValido,
  esTipoDocumentoNumeracion,
  formatearCodigoDocumento,
  formatearNumeroDocumento,
  normalizarConfiguracionDocumento,
  validateDocumentNumberingInput,
} from "../document-numbering";
import {
  esCodigoReciboValido,
  esCodigoSinAnoValido,
} from "@/lib/shared/codigo-documento";

describe("SDD-0733 · mapa aprobado de siglas por tipo de documento", () => {
  it("cada tipo implementado tiene la sigla aprobada (DTD-AGT-010) y relleno 4", () => {
    expect(DEFAULT_DOCUMENT_NUMBERING).toEqual({
      quote: { prefix: "PR", padding: 4 },
      sales_order: { prefix: "OR", padding: 4 },
      dispatch_order: { prefix: "OD", padding: 4 },
      invoice: { prefix: "NT", padding: 4 },
      purchase_order: { prefix: "OC", padding: 4 },
      payment_receipt: { prefix: "RC", padding: 4 },
      supplier_payment: { prefix: "OP", padding: 4 },
    });
    expect(DOCUMENT_NUMBERING_CATALOG.map((c) => c.type)).toEqual([
      ...DOCUMENT_NUMBERING_TYPES,
    ]);
    expect(DOCUMENT_NUMBERING_CATALOG.map((c) => c.defaultConfig.prefix)).toEqual([
      "PR", "OR", "OD", "NT", "OC", "RC", "OP",
    ]);
  });

  it("formatea sin año y respeta sigla y relleno configurados", () => {
    expect(formatearCodigoDocumento("quote", 1)).toBe("PR-0001");
    expect(formatearCodigoDocumento("sales_order", 2)).toBe("OR-0002");
    expect(formatearCodigoDocumento("dispatch_order", 3)).toBe("OD-0003");
    expect(formatearCodigoDocumento("invoice", 7)).toBe("NT-0007");
    expect(formatearCodigoDocumento("purchase_order", 4)).toBe("OC-0004");
    expect(formatearCodigoDocumento("payment_receipt", 5)).toBe("RC-0005");
    expect(formatearCodigoDocumento("supplier_payment", 6)).toBe("OP-0006");
    expect(formatearCodigoDocumento("quote", 7, { prefix: "COT", padding: 2 })).toBe("COT-07");
    expect(formatearNumeroDocumento(7, 1)).toBe("7");
    expect(formatearNumeroDocumento(12345, 4)).toBe("12345");
  });

  it("el código emitido es inmutable: se devuelve tal cual, sin recalcular con la sigla vigente", () => {
    expect(codigoDocumentoEmitido("Q-2026-0001")).toBe("Q-2026-0001");
    expect(codigoDocumentoEmitido("EST-2026-0002")).toBe("EST-2026-0002");
    expect(codigoDocumentoEmitido("OV-2026-0004")).toBe("OV-2026-0004");
    expect(codigoDocumentoEmitido("CA0002")).toBe("CA0002");
    expect(codigoDocumentoEmitido("R-2026-0012")).toBe("R-2026-0012");
    expect(codigoDocumentoEmitido("F-2026-0016")).toBe("F-2026-0016");
    expect(codigoDocumentoEmitido("PR-0003")).toBe("PR-0003");
  });

  it("normaliza configuraciones inválidas al default del tipo", () => {
    expect(normalizarConfiguracionDocumento("quote", { prefix: "pr", padding: 2 })).toEqual({
      prefix: "PR",
      padding: 2,
    });
    expect(normalizarConfiguracionDocumento("quote", { prefix: "bad prefix", padding: 99 })).toEqual({
      prefix: "PR",
      padding: 4,
    });
    expect(esPrefijoValido("A1")).toBe(true);
    expect(esPrefijoValido("1A")).toBe(false);
    expect(esPrefijoValido("A12345678")).toBe(false);
  });

  it("valida tipo, prefijo y relleno del formulario", () => {
    const ok = new FormData();
    ok.set("docType", "sales_order");
    ok.set("prefix", "or");
    ok.set("padding", "2");
    expect(validateDocumentNumberingInput(ok)).toEqual({
      input: { docType: "sales_order", prefix: "OR", padding: 2 },
    });

    const sinTipo = new FormData();
    sinTipo.set("prefix", "nt");
    sinTipo.set("padding", "3");
    expect(validateDocumentNumberingInput(sinTipo)).toEqual({
      input: { docType: "invoice", prefix: "NT", padding: 3 },
    });

    const malTipo = new FormData();
    malTipo.set("docType", "factura");
    malTipo.set("prefix", "FA");
    malTipo.set("padding", "4");
    expect(validateDocumentNumberingInput(malTipo).error).toContain("Tipo de documento");

    const malPrefijo = new FormData();
    malPrefijo.set("docType", "quote");
    malPrefijo.set("prefix", "2PR");
    malPrefijo.set("padding", "4");
    expect(validateDocumentNumberingInput(malPrefijo).error).toContain("prefijo");

    const malPadding = new FormData();
    malPadding.set("docType", "quote");
    malPadding.set("prefix", "PR");
    malPadding.set("padding", "9");
    expect(validateDocumentNumberingInput(malPadding).error).toContain("relleno");

    expect(esTipoDocumentoNumeracion("invoice")).toBe(true);
    expect(esTipoDocumentoNumeracion("credit_note")).toBe(false);
  });

  it("reconoce el formato nuevo sin año y el histórico de recibo de cobro", () => {
    expect(esCodigoSinAnoValido("PR-0001")).toBe(true);
    expect(esCodigoSinAnoValido("Q-2026-0001")).toBe(false);
    expect(esCodigoReciboValido("RC-0001")).toBe(true);
    expect(esCodigoReciboValido("R-2026-0012")).toBe(true);
    expect(esCodigoReciboValido("R-2026-1")).toBe(false);
    expect(esCodigoReciboValido("INVALIDO")).toBe(false);
  });
});
