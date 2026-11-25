import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { BANCOS_ENTORNO, correrBanco } from "../qa/entorno-hijos.mjs";

async function conRegistro(probar) {
  const raiz = mkdtempSync(join(tmpdir(), "dtd-hijos-sinteticos-"));
  const archivo = join(raiz, "eventos.jsonl");
  const leer = () => readFileSync(archivo, "utf8").trim().split("\n").map(JSON.parse);
  try {
    await probar({ raiz, archivo, leer });
  } finally {
    assert.equal(dirname(resolve(raiz)), resolve(tmpdir()));
    assert.ok(basename(raiz).startsWith("dtd-hijos-sinteticos-"));
    rmSync(raiz, { recursive: true, force: true });
  }
}

const hijo = (banco, codigo, archivo, extras = []) => correrBanco({
  banco, ejecutable: process.execPath, argumentos: ["-e", codigo, ...extras], archivo,
});

test("verde: conserva salida, códigos y tres lanzamientos concurrentes", { timeout: 15_000 }, () => conRegistro(async ({ archivo, leer }) => {
  const texto = "RESULTADO: 3 PASÓ · 0 FALLÓ\n";
  const pendientes = BANCOS_ENTORNO.map(banco => hijo(banco, `process.stdout.write(${JSON.stringify(texto)})`, archivo));
  assert.deepEqual(leer().map(r => [r.banco, r.evento]), BANCOS_ENTORNO.map(b => [b, "inicio"]));
  const resultados = await Promise.all(pendientes);
  for (const r of resultados) {
    assert.deepEqual(r, { codigo: 0, salida: texto });
    assert.deepEqual(r.salida.split("\n").filter(l => l.startsWith("FALLÓ")), []);
    assert.match(r.salida, /RESULTADO: \d+ PASÓ · 0 FALLÓ/);
    assert.equal(r.codigo, 0);
  }
  for (const banco of BANCOS_ENTORNO) {
    const eventos = leer().filter(r => r.banco === banco);
    assert.deepEqual(eventos.map(r => r.evento), ["inicio", "arranque", "cierre"]);
    assert.ok(eventos[1].pidHijo > 0);
    assert.equal(eventos[2].pidHijo, eventos[1].pidHijo);
    assert.equal(eventos[2].codigo, 0);
    assert.equal(eventos[2].pidPadre, process.pid);
    assert.ok(Number.isFinite(Date.parse(eventos[2].utc)));
    assert.ok(eventos[2].transcurridoMs >= eventos[1].transcurridoMs);
  }
}));

test("un cierre no cero sigue siendo fallo y no vuelca salida ni argumentos", { timeout: 15_000 }, () => conRegistro(async ({ archivo, leer }) => {
  const secretoFicticio = "NO_VOLCAR_ARGUMENTO_NI_SALIDA";
  const r = await hijo(BANCOS_ENTORNO[0], `process.stderr.write(${JSON.stringify(secretoFicticio)});process.exitCode=7`, archivo, [secretoFicticio]);
  assert.equal(r.codigo, 7);
  assert.equal(r.salida, secretoFicticio);
  assert.equal(leer().at(-1).codigo, 7);
  assert.ok(!readFileSync(archivo, "utf8").includes(secretoFicticio));
  assert.ok(leer().every(r => Object.keys(r).every(k => ["banco", "evento", "pidPadre", "pidHijo", "utc", "transcurridoMs", "codigo", "signal", "errorCodigo"].includes(k))));
}));

test("fallo de arranque: ENOENT visible sin mensaje o ruta del ejecutable", { timeout: 15_000 }, (t) => conRegistro(async ({ raiz, archivo, leer }) => {
  const ejecutable = join(raiz, "NO_VOLCAR_EJECUTABLE_INEXISTENTE");
  const r = await correrBanco({ banco: BANCOS_ENTORNO[1], ejecutable, argumentos: [], archivo });
  assert.notEqual(r.codigo, 0);
  assert.deepEqual(leer().map(r => r.evento), ["inicio", "error-spawn", "cierre"]);
  assert.equal(leer()[1].errorCodigo, "ENOENT");
  assert.equal(leer()[1].pidHijo, null);
  assert.ok(!readFileSync(archivo, "utf8").includes(ejecutable));
  t.diagnostic(JSON.stringify({ caso: "fallo-arranque", eventos: leer() }));
}));

test("el diario identifica un hijo pendiente mientras los otros dos ya cerraron", { timeout: 15_000 }, (t) => conRegistro(async ({ raiz, archivo, leer }) => {
  const liberar = join(raiz, "liberar");
  const codigoPendiente = "const fs=require('node:fs');const limite=setTimeout(()=>process.exit(99),8000);const reloj=setInterval(()=>{if(fs.existsSync(process.argv[1])){clearInterval(reloj);clearTimeout(limite)}},20)";
  const promesas = [
    hijo(BANCOS_ENTORNO[0], "process.exitCode=0", archivo),
    hijo(BANCOS_ENTORNO[1], "process.exitCode=0", archivo),
    hijo(BANCOS_ENTORNO[2], codigoPendiente, archivo, [liberar]),
  ];
  let agregadoCerrado = false;
  const agregado = Promise.all(promesas).then(r => { agregadoCerrado = true; return r; });
  try {
    await Promise.all(promesas.slice(0, 2));
    const fotografia = leer(); // Lectura desde disco antes de que termine Promise.all.
    assert.equal(agregadoCerrado, false);
    assert.deepEqual(fotografia.filter(r => r.evento === "cierre").map(r => r.banco).sort(), BANCOS_ENTORNO.slice(0, 2).sort());
    const tercero = fotografia.filter(r => r.banco === BANCOS_ENTORNO[2]);
    assert.deepEqual(tercero.map(r => r.evento), ["inicio", "arranque"]);
    assert.ok(tercero[1].pidHijo > 0);
    t.diagnostic(JSON.stringify({ caso: "pendiente-antes-del-agregado", eventos: fotografia }));
  } finally {
    writeFileSync(liberar, "");
    const resultados = await agregado;
    assert.ok(resultados.every(r => r.codigo === 0));
  }
  assert.equal(leer().filter(r => r.evento === "cierre").length, 3);
}));
