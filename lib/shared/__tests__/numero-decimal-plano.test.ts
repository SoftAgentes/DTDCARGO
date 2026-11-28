// @vitest-environment node
import { describe, expect, it } from "vitest";
import { numeroDecimalPlano } from "../numero-decimal-plano";

describe("decimal plano: representación, sin redondeo", () => {
  it.each([
    [1e-8, "0.00000001"], [1e-7, "0.0000001"], [1e21, "1000000000000000000000"],
    [1.234e21, "1234000000000000000000"], [-1e-8, "-0.00000001"],
    [0, "0"], [-0, "0"], [1.0000000000000002, "1.0000000000000002"],
    [123456789.12345678, "123456789.12345678"], [999999999999.99, "999999999999.99"],
  ] as const)("%s conserva sus dígitos: %s", (n, esperado) => {
    expect(numeroDecimalPlano(n)).toBe(esperado);
    expect(Number(esperado)).toBe(n === 0 ? 0 : n);
  });
  it("roundtrip en extremos IEEE-754 y una muestra determinista de magnitudes", () => {
    const valores = [Number.MIN_VALUE, Number.MAX_VALUE, Number.EPSILON,
      Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER];
    for (let e = -300; e <= 300; e += 3) {
      valores.push(1.234567891234567 * 10 ** e, -9.87654321098765 * 10 ** e);
    }
    expect(valores.length).toBe(407);
    for (const n of valores) {
      const literal = numeroDecimalPlano(n);
      expect(literal).toMatch(/^-?\d+(?:\.\d+)?$/);
      expect(Number(literal)).toBe(n);
    }
  });
  it.each([NaN, Infinity, -Infinity])("el contrato finito rechaza %s", n => {
    expect(() => numeroDecimalPlano(n)).toThrow(RangeError);
  });
});
