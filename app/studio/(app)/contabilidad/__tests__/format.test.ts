/**
 * SDD-0687 fase 4 · Los formateadores de Contabilidad salen del formateador
 * único (`1.234,50`) y conservan la convención contable: el negativo entre
 * paréntesis, con el `$` dentro. Una cifra que no es número se ve «—», nunca
 * `0,00` ni `$—`.
 */
import { describe, expect, it } from "vitest";
import { fmtAmount, fmtSigned, fmtUsdSigned } from "../_components/format";

describe("SDD-0687 · formateadores de Contabilidad", () => {
  it("fmtAmount: punto de miles, coma decimal y dos decimales fijos", () => {
    expect(fmtAmount(1234.5)).toBe("1.234,50");
    expect(fmtAmount(0)).toBe("0,00");
    expect(fmtAmount(1234567.891)).toBe("1.234.567,89");
    expect(fmtAmount("1234.50")).toBe("1.234,50");
    expect(fmtAmount(-1234.5)).toBe("-1.234,50");
  });

  it("fmtAmount: sin cifra válida, «—»", () => {
    expect(fmtAmount(Number.NaN)).toBe("—");
    expect(fmtAmount(Number.POSITIVE_INFINITY)).toBe("—");
  });

  it("fmtSigned: el negativo va entre paréntesis, sin guion", () => {
    expect(fmtSigned(-1234.5)).toBe("(1.234,50)");
    expect(fmtSigned(1234.5)).toBe("1.234,50");
    expect(fmtSigned("-1234.50")).toBe("(1.234,50)");
    expect(fmtSigned(Number.NaN)).toBe("—");
    expect(fmtSigned(null)).toBe("—");
  });

  it("fmtUsdSigned: el $ va dentro del paréntesis del negativo", () => {
    expect(fmtUsdSigned(-1234.5)).toBe("($1.234,50)");
    expect(fmtUsdSigned(1234.5)).toBe("$1.234,50");
    expect(fmtUsdSigned(0)).toBe("$0,00");
    expect(fmtUsdSigned("-1234567.89")).toBe("($1.234.567,89)");
    expect(fmtUsdSigned(-1234.5)).not.toContain("-");
  });

  it("fmtUsdSigned: sin cifra válida, «—» y no `$—`", () => {
    expect(fmtUsdSigned(Number.NaN)).toBe("—");
    expect(fmtUsdSigned(undefined)).toBe("—");
    expect(fmtUsdSigned("")).toBe("—");
  });
});
