import { describe, expect, it } from "vitest";
import { fmtNumeroPantalla } from "../cifras";

describe("SDD-0687 · firma común de Reportes y cotizadores", () => {
  it.each([
    [1234.5678, "1.234,5678"], [2.5, "2,5"], [1234.5, "1.234,5"],
    [0.00000123, "0,00000123"], [1.23e-25, "0," + "0".repeat(24) + "123"],
    [Number.MIN_VALUE, "0," + "0".repeat(323) + "5"],
    [0.1 + 0.2, "0,30000000000000004"], [0, "0"],
  ])("sin opciones conserva %s", (n, esperado) => {
    expect(fmtNumeroPantalla(n)).toBe(esperado);
    expect(fmtNumeroPantalla(n, {})).toBe(esperado);
  });
  it("las fracciones explícitas no son anuladas por cifras significativas", () => {
    expect(fmtNumeroPantalla(1234.5, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe("1.234,50");
    expect(fmtNumeroPantalla(1234.5678, { maximumFractionDigits: 2 })).toBe("1.234,57");
    expect(fmtNumeroPantalla(1234.5678, { maximumFractionDigits: 0 })).toBe("1.235");
    expect(fmtNumeroPantalla(0.5, { minimumFractionDigits: 4 })).toBe("0,5000");
    expect(fmtNumeroPantalla(1e-25, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe("0,00");
  });
});
