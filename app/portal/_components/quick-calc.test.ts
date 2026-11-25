import { describe, expect, it } from "vitest";
import { calculate } from "./quick-calc";
describe("calculadora rápida", () => {
  it.each([
    ["12.5+0,5", "13"], ["12323,50+1", "12.324,5"],
    ["0.1+0.2", "0,3"], ["2*-3", "-6"], ["-(3+2)", "-5"],
    ["2+3*4", "14"], ["10%3", "1"], ["-10%3", "-1"],
    ["1/3", "0,33333333"], ["1/3*3", "1"], ["-1/6", "-0,16666667"],
    ["9007199254740993+1", "9.007.199.254.740.994"],
    ["1.234+0,001", "1,235"], ["0,00000001*0,5", "0,00000001"],
  ])("%s = %s", (input, output) => expect(calculate(input).display).toBe(output));
  it.each(["12,", "12+", "1.234,5", "1,234,567", "1.2.3", "2 3", "2(3)", "1/0", "1%0", "++2", "--2", "2**3", "alert(1)"])("rechaza %s sin resultado obsoleto", input => {
    expect(calculate(input).canonical).toBeNull();
    expect(calculate(input).display).toBe("");
  });
  it.each([
    ["-0.000000005", "0"], ["-0.0000000051", "-0.00000001"],
    ["-0.0000000049", "0"], ["0.000000005", "0.00000001"],
    ["-1.000000005", "-1"], ["-1.0000000051", "-1.00000001"],
    ["0.123456789+0.000000001", "0.12345679"],
    ["0." + "0".repeat(220) + "1*1", "0"],
  ])("precisión y empate anterior %s", (input, canonical) => expect(calculate(input).canonical).toBe(canonical));
  it("continúa con el canónico sin reinterpretar miles", () => {
    const result = calculate("12323.50+1");
    expect(calculate(result.canonical + "+0,5").display).toBe("12.325");
  });
});
