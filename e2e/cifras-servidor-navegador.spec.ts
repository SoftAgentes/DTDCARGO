import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import ts from "typescript";
import * as cifras from "../lib/shared/cifras";
import { CASOS_SALIDA, revivirArgs, type FuncionSalida } from "../lib/shared/__tests__/cifras-salida.casos";

/**
 * SDD-0687 fase 3 · El servidor y el navegador escriben la misma cifra.
 *
 * El formateador único (`lib/shared/cifras.ts`) corre en el servidor (Node,
 * con su ICU) al renderizar y en el navegador (con el ICU del motor) al
 * hidratar. Si los dos dan textos distintos, React avisa de un desajuste de
 * hidratación y la persona ve la cifra cambiar. Esta prueba carga el mismo
 * módulo, sin empaquetar, en una página en blanco de cada proyecto (Chromium,
 * Chrome móvil y WebKit) y compara fila por fila con Node y con la tabla fija
 * (cero, negativo, miles, millones, compacto y NaN).
 *
 * No necesita el servidor de la app: la página es `about:blank` con el módulo
 * inyectado. Corre con `BASE_URL` apuntando a cualquier lado y sin `next dev`.
 */

type Formateador = (...args: unknown[]) => string;

function moduloParaNavegador(): string {
  const fuente = readFileSync(path.join(__dirname, "..", "lib", "shared", "cifras.ts"), "utf8");
  const { outputText } = ts.transpileModule(fuente, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  return `(function(){var exports={};var module={exports:exports};${outputText};window.__cifras=module.exports;})();`;
}

test.describe("SDD-0687 · cifras iguales en servidor y navegador", () => {
  test("la tabla fija da el mismo texto en Node y en el navegador", async ({ page }) => {
    await page.setContent("<!doctype html><html lang=\"es-VE\"><body></body></html>");
    await page.addScriptTag({ content: moduloParaNavegador() });

    const casos = CASOS_SALIDA.map((c) => ({ fn: c.fn, args: c.args }));
    const enNavegador = await page.evaluate((lista) => {
      const NAN = "__NaN__";
      const INFINITO = "__Infinity__";
      const mod = (window as unknown as { __cifras: Record<string, (...a: unknown[]) => string> }).__cifras;
      return lista.map(({ fn, args }) =>
        mod[fn](...args.map((a) => (a === NAN ? Number.NaN : a === INFINITO ? Number.POSITIVE_INFINITY : a))),
      );
    }, casos);

    const formateadores = cifras as unknown as Record<FuncionSalida, Formateador>;
    const filas = CASOS_SALIDA.map((caso, i) => ({
      que: caso.que,
      esperado: caso.esperado,
      servidor: formateadores[caso.fn](...revivirArgs(caso.args)),
      navegador: enNavegador[i],
    }));

    for (const fila of filas) {
      expect.soft(fila.navegador, `${fila.que}: navegador vs servidor`).toBe(fila.servidor);
      expect.soft(fila.navegador, `${fila.que}: navegador vs tabla`).toBe(fila.esperado);
    }
  });
});
