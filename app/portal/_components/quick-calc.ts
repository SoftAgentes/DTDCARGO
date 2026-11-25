import { interpretarLiteral } from "@/lib/shared/cifras";

type Rational = { n: bigint; d: bigint };
export type Calculation = { canonical: string; display: string; error: null } | { canonical: null; display: string; error: string };

/** Operaciones exactas; resultado a 8 decimales, empates hacia +infinito como Math.round anterior. */
export function calculate(input: string): Calculation {
  try {
    if (!input.trim()) return { canonical: null, display: "", error: "Escribe una operación." };
    if (!/^[\d.,+\-*/×÷%()\s]+$/.test(input)) throw Error("Revisa la operación.");
    const tokens = input.replaceAll("×", "*").replaceAll("÷", "/").match(/[\d.,]+|[^\s]/g) ?? [];
    let index = 0;
    function primary(): Rational {
      const token = tokens[index++];
      if (token === "+" || token === "-") {
        if (tokens[index] === "+" || tokens[index] === "-") throw Error("Revisa los signos de la operación.");
        const value = primary();
        return { n: token === "-" ? -value.n : value.n, d: value.d };
      }
      if (token === "(") {
        const value = expression();
        if (tokens[index++] !== ")") throw Error("Completa los paréntesis.");
        return value;
      }
      if (!token || !/^[\d.,]+$/.test(token)) throw Error("Completa la operación.");
      // La calculadora anterior limitaba la salida, no la precisión de cada operando.
      const parsed = interpretarLiteral(token, "tasa", { decimales: token.length });
      if (!parsed.ok) throw Error(parsed.mensaje);
      const [whole, fraction = ""] = parsed.canonico.split(".");
      return { n: BigInt(whole + fraction), d: 10n ** BigInt(fraction.length) };
    }
    function term(): Rational {
      let a = primary();
      while (["*", "/", "%"].includes(tokens[index])) {
        const op = tokens[index++], b = primary();
        if (op !== "*" && b.n === 0n) throw Error("No se puede dividir entre cero.");
        if (op === "*") a = { n: a.n * b.n, d: a.d * b.d };
        else if (op === "/") a = { n: a.n * b.d, d: a.d * b.n };
        else a = { n: (a.n * b.d) % (b.n * a.d), d: a.d * b.d };
      }
      return a;
    }
    function expression(): Rational {
      let a = term();
      while (["+", "-"].includes(tokens[index])) {
        const op = tokens[index++], b = term();
        a = { n: a.n * b.d + (op === "+" ? b.n : -b.n) * a.d, d: a.d * b.d };
      }
      return a;
    }
    const value = expression();
    if (index !== tokens.length) throw Error("Revisa la operación.");
    const negative = (value.n < 0n) !== (value.d < 0n);
    const n = (value.n < 0n ? -value.n : value.n) * 100000000n;
    const d = value.d < 0n ? -value.d : value.d;
    const remainder = n % d * 2n;
    const rounded = n / d + (remainder > d || (!negative && remainder === d) ? 1n : 0n);
    const digits = rounded.toString().padStart(9, "0");
    const whole = digits.slice(0, -8), fraction = digits.slice(-8).replace(/0+$/, "");
    const sign = negative && rounded !== 0n ? "-" : "";
    return {
      canonical: sign + whole + (fraction ? "." + fraction : ""),
      display: sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (fraction ? "," + fraction : ""),
      error: null,
    };
  } catch (error) {
    return { canonical: null, display: "", error: error instanceof Error ? error.message : "Revisa la operación." };
  }
}
