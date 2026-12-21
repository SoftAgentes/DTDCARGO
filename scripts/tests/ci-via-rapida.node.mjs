import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { decidirVia, main } from "../ci-via-rapida.mjs";

function salidaRapida(archivos) {
  return JSON.stringify({
    version: 3,
    carril: "rapido",
    motivo: "ok",
    total: archivos.length,
    contenido: true,
    causantes: [],
    archivos: archivos.map(([ruta, regla]) => ({ ruta, carril: "rapido", regla, motivo: "ok" })),
    origen: "diff",
    head: "b".repeat(40),
    base: "a".repeat(40),
  });
}

test("vía rápida solo con clasificación verificada de docs, textos, estilos, pruebas o pantallas limpias", () => {
  const docs = decidirVia(0, salidaRapida([["docs/a.md", "documentos"]]));
  assert.equal(docs.modo, "rapido");
  assert.equal(docs.construir, false);
  const textos = decidirVia(0, salidaRapida([["lib/i18n/es-VE/bandeja.json", "textos"]]));
  assert.equal(textos.modo, "rapido");
  assert.equal(textos.construir, true);
  const tests = decidirVia(0, salidaRapida([["scripts/__tests__/a.test.mjs", "pruebas"]]));
  assert.equal(tests.modo, "rapido");
  assert.equal(tests.construir, false);
  const estilos = decidirVia(0, salidaRapida([["app/globals.css", "estilos"]]));
  assert.equal(estilos.modo, "rapido");
  assert.equal(estilos.construir, true);
  const pantalla = decidirVia(0, salidaRapida([["components/Footer.tsx", "pantallas"]]));
  assert.equal(pantalla.modo, "rapido");
  assert.equal(pantalla.construir, true);
  const mezcla = decidirVia(0, salidaRapida([["docs/a.md", "documentos"], ["lib/design-tokens.ts", "tokens-de-diseno"]]));
  assert.equal(mezcla.modo, "rapido");
  assert.equal(mezcla.construir, true);
});

test("cualquier ambigüedad, error o ruta sensible cae a suite completa fail-closed", () => {
  const bueno = JSON.parse(salidaRapida([["docs/a.md", "documentos"]]));
  const casos = [
    ["exit distinto de 0", 1, JSON.stringify(bueno)],
    ["exit 2", 2, JSON.stringify(bueno)],
    ["JSON roto", 0, "{no es json"],
    ["vacío", 0, ""],
    ["null", 0, "null"],
    ["array", 0, "[]"],
    ["error del clasificador", 0, JSON.stringify({ ...bueno, error: "git falló" })],
    ["versión desconocida", 0, JSON.stringify({ ...bueno, version: 4 })],
    ["origen no diff", 0, JSON.stringify({ ...bueno, origen: "pr" })],
    ["origen ausente", 0, JSON.stringify({ ...bueno, origen: undefined })],
    ["carril revision", 0, JSON.stringify({ ...bueno, carril: "revision" })],
    ["sin archivos", 0, JSON.stringify({ ...bueno, archivos: [], total: 0 })],
    ["archivos no array", 0, JSON.stringify({ ...bueno, archivos: {} })],
    ["causante presente", 0, JSON.stringify({ ...bueno, causantes: [{ ruta: "x" }] })],
    ["un archivo revision", 0, JSON.stringify({ ...bueno, archivos: [{ ruta: "app/api/x/route.ts", carril: "revision", regla: "rutas-api" }] })],
    ["regla desconocida", 0, JSON.stringify({ ...bueno, archivos: [{ ruta: "docs/a.md", carril: "rapido", regla: "otra" }] })],
    ["archivo sin ruta", 0, JSON.stringify({ ...bueno, archivos: [{ ruta: "", carril: "rapido", regla: "documentos" }] })],
    ["sin carril en archivo", 0, JSON.stringify({ ...bueno, archivos: [{ ruta: "docs/a.md", regla: "documentos" }] })],
  ];
  for (const [nombre, codigo, texto] of casos) {
    const decision = decidirVia(codigo, texto);
    assert.equal(decision.modo, "completo", nombre);
    assert.equal(decision.construir, true, nombre);
  }
});

test("el CLI siempre reporta modo y construir, y escribe GITHUB_OUTPUT", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "dtd-via-rapida-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const json = path.join(dir, "carril.json");
  const out = path.join(dir, "github-output.txt");
  writeFileSync(json, salidaRapida([["app/a.css", "estilos"]]));
  let impreso = "";
  const codigo = main(["--codigo", "0", "--json", json, "--github-output", out], { out: (s) => { impreso += s; } });
  assert.equal(codigo, 0);
  assert.equal(JSON.parse(impreso).modo, "rapido");
  assert.match(readFileSync(out, "utf8"), /modo=rapido\nconstruir=true\n/);
  // Archivo ausente o argumentos raros: falla cerrado a completo, sin romper el job de clasificación.
  const out2 = path.join(dir, "github-output-2.txt");
  impreso = "";
  assert.equal(main(["--codigo", "0", "--json", path.join(dir, "no-existe.json"), "--github-output", out2], { out: (s) => { impreso += s; } }), 0);
  assert.equal(JSON.parse(impreso).modo, "completo");
  assert.match(readFileSync(out2, "utf8"), /modo=completo\nconstruir=true\n/);
  const out3 = path.join(dir, "github-output-3.txt");
  impreso = "";
  assert.equal(main(["--github-output", out3], { out: (s) => { impreso += s; } }), 0);
  assert.equal(JSON.parse(impreso).modo, "completo");
  assert.match(readFileSync(out3, "utf8"), /modo=completo\nconstruir=true\n/);
});
