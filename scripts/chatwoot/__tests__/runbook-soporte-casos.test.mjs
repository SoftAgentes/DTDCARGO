// @vitest-environment node
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { expect, it } from "vitest";

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), "utf8");
const guion = leer("../../../docs/runbooks/chatwoot-portal-encendido.md");
const migracion = leer("../../../supabase/migrations/0576_soporte_casos_puente.sql");

it("la lectura auxiliar enumera cada firma previa de la 0576 con su huella exacta", () => {
  const previas = [...migracion.matchAll(/\('([^']+)',\s*'\d{4}',\s*'([a-f0-9]{32})'\)/g)];
  const auxiliares = [...guion.matchAll(/\('0576',\s*'([^']+)',\s*'([a-f0-9]{32})'\)/g)];
  const pares = (filas) => filas.map(([, firma, md5]) => [firma, md5]).sort();
  expect(previas).toHaveLength(6);
  expect(pares(auxiliares)).toEqual(pares(previas));
});

it("la macro, Resolver y el segundo cierre usan el veredicto de la aceptación 10", () => {
  const smokes = guion.slice(guion.indexOf("| # | Pantalla y rol |"));
  for (const numero of [10, 11, 13]) {
    const fila = smokes.split("\n").find((linea) => linea.startsWith(`| ${numero} |`));
    expect(fila).toContain("](#veredicto-de-cierre)");
  }
});

// Se lee el veredicto de la tabla que usa el operador. Los números son ficticios y los
// cierres corresponden solo a los mensajes nuevos del sistema en el hilo de esa transición.
const tabla = guion.split("| Mensajes nuevos de cierre en el hilo | Portal cerrado | Portal abierto |")[1]?.trimStart().split(/\r?\n\r?\n/)[0] ?? "";
const decisiones = new Map(
  [...tabla.matchAll(/^\| ([^|\n]+) \| (PASÓ|FALLÓ) \| (PASÓ|FALLÓ) \|\r?$/gm)]
    .map(([, evidencia, cerrado, abierto]) => [evidencia, { cerrado, abierto }]),
);
const caso = "RC-2099-001";
const otro = "RC-2099-002";

it.each([
  ["cerrado sin mensaje", "cerrado", [], "FALLÓ"],
  ["cerrado con el número correcto", "cerrado", [caso], "PASÓ"],
  ["cerrado con el número de otro caso", "cerrado", [otro], "FALLÓ"],
  ["cerrado con el número ausente", "cerrado", [""], "FALLÓ"],
  ["cerrado con el mensaje duplicado", "cerrado", [caso, caso], "FALLÓ"],
  ["abierto tras intentar resolver con un envío pendiente", "abierto", [], "FALLÓ"],
  ["abierto aunque aparece un mensaje", "abierto", [caso], "FALLÓ"],
])("aceptación 10 · %s", (_nombre, estado, cierres, esperado) => {
  let evidencia = "Ninguno";
  if (cierres.length === 1) {
    evidencia = cierres[0] === caso ? "Uno con el número del caso" : "Uno con número distinto o ausente";
  } else if (cierres.length > 1) {
    evidencia = "Dos o más";
  }
  expect(decisiones.get(evidencia)?.[estado]).toBe(esperado);
});

// Respuestas parciales del cron que debe distinguir el operador antes de encender.
// Un 200 con ok global puede ocultar una purga omitida o una operación fallida.
const tablaPurga = guion.split("| Respuesta parcial del cron | Decisión |")[1]?.split(/\r?\n\r?\n/)[0] ?? "";
const muestras = [...tablaPurga.matchAll(/^\| `([^\n`]+)` \| (PASÓ|ESPERAR|ALTO) \|/gm)]
  .map(([, json, decision]) => [JSON.parse(json), decision]);

it.each([
  ["sin pendientes", { ok: true, purgaSoporte: { vacios: 0, vencidos: 0, barridos: 0, fallidos: 0 } }, "PASÓ"],
  ["limpieza efectiva", { ok: true, purgaSoporte: { vacios: 1, vencidos: 2, barridos: 3, fallidos: 0 } }, "PASÓ"],
  ["corrida anterior en curso", { ok: true, omitido: "en_curso" }, "ESPERAR"],
  ["purga omitida", { ok: true, purgaSoporte: { omitido: true } }, "ALTO"],
  ["error de purga", { ok: true, purgaSoporte: { omitido: "error" } }, "ALTO"],
  ["fallo parcial", { ok: true, purgaSoporte: { vacios: 2, vencidos: 0, barridos: 1, fallidos: 1 } }, "ALTO"],
])("paso 5 · veredicto de purga con %s", (_nombre, respuesta, esperado) => {
  const filas = muestras.filter(([ejemplo]) => isDeepStrictEqual(ejemplo, respuesta));
  expect(filas.map(([, decision]) => decision)).toEqual([esperado]);
});
