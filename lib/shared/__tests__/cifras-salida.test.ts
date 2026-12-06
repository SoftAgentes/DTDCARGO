// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as cifras from "../cifras";
import { CASOS_SALIDA, revivirArgs, type FuncionSalida } from "./cifras-salida.casos";

/**
 * SDD-0687 fase 3 · El formateador único, del lado del servidor (Node).
 *
 * La misma tabla corre en el navegador (`e2e/cifras-servidor-navegador.spec.ts`);
 * si una fila cambia aquí, cambia allá. El contrato de ICU de abajo fija la
 * versión con la que se midió la tabla.
 */

type Formateador = (...args: unknown[]) => string;
const FORMATEADORES = cifras as unknown as Record<FuncionSalida, Formateador>;

describe("formateador único · tabla fija (servidor)", () => {
  it.each(CASOS_SALIDA.map((c) => [c.que, c] as const))("%s", (_que, caso) => {
    const fn = FORMATEADORES[caso.fn];
    expect(typeof fn).toBe("function");
    expect(fn(...revivirArgs(caso.args))).toBe(caso.esperado);
  });
});

/**
 * Contrato de la versión de ICU (§5.4). La tabla se midió el 2026-11-30 con
 * ICU 78.3, en Node 24.22.3 (el del CI) y en Node 26.13.1 (local). El helper
 * solo le pide a ICU los dígitos y los separadores, pero esos también cambian
 * entre versiones. Si esta prueba falla porque subió Node:
 *   1. corre la tabla en el ICU nuevo (esta misma suite) y en el navegador;
 *   2. si todo sigue verde, sube `ICU_BASE_MAYOR` aquí con la fecha;
 *   3. si algo cambió, decide con la spec antes de tocar las expectativas.
 */
const ICU_BASE_MAYOR = 78;

describe("contrato de ICU", () => {
  it(`Node corre con ICU ${ICU_BASE_MAYOR}, la versión con la que se midió la tabla`, () => {
    const icu = process.versions.icu ?? "";
    expect(icu, "Node sin ICU completo: las cifras no se pueden garantizar").not.toBe("");
    expect(Number(icu.split(".")[0])).toBe(ICU_BASE_MAYOR);
  });

  it("ICU con es-VE da punto de miles y coma decimal, también con cuatro cifras", () => {
    // El helper depende de esto; si ICU cambiara el locale, esta prueba lo dice
    // antes que una pantalla.
    const f = new Intl.NumberFormat("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: "always",
    });
    expect(f.format(1234.5)).toBe("1.234,50");
    expect(f.formatToParts(1234567.5).filter((p) => p.type === "group").map((p) => p.value)).toEqual([".", "."]);
    expect(f.formatToParts(1.5).find((p) => p.type === "decimal")?.value).toBe(",");
  });
});

describe("formateador único · propiedades", () => {
  const valores = [0, 0.004, 0.005, 1, 12.5, 999.995, 1234.5, -1234.5, 1e6, 98765432.1, -0.3];

  it("el dinero siempre lleva coma decimal con dos cifras y nunca coma de miles", () => {
    for (const v of valores) {
      const texto = cifras.fmtUsd(v);
      expect(texto, String(v)).toMatch(/^-?\$\d{1,3}(\.\d{3})*,\d{2}$/);
    }
  });

  it("el signo va delante del símbolo y es el guion ASCII", () => {
    for (const v of valores.filter((x) => x < 0)) {
      const texto = cifras.fmtUsd(v);
      expect(texto.startsWith("-$"), texto).toBe(true);
      expect(texto).not.toMatch(/[−  ]/);
    }
  });

  it("el número y el texto de máquina dan lo mismo", () => {
    for (const v of [0, 12.5, 1234.5, -2720.25, 1234567.89]) {
      expect(cifras.fmtUsd(String(v))).toBe(cifras.fmtUsd(v));
      expect(cifras.fmtNumero(String(v))).toBe(cifras.fmtNumero(v));
    }
  });

  it("respeta min y max de decimales", () => {
    expect(cifras.fmtNumero(1.5, { min: 2 })).toBe("1,50");
    expect(cifras.fmtNumero(1.23456, { max: 3 })).toBe("1,235");
    expect(cifras.fmtNumero(1.2, { min: 0, max: 0 })).toBe("1");
    expect(cifras.fmtMonto(1234.5, { max: 0 })).toBe("$1.235");
  });

  it("fmtMedida no rellena ceros y fmtTasa sí", () => {
    expect(cifras.fmtMedida(1.5, "m³")).toBe("1,5 m³");
    expect(cifras.fmtMedida(Number.NaN, "m³")).toBe("—");
    expect(cifras.fmtTasa(36)).toBe("36,0000");
  });
});
