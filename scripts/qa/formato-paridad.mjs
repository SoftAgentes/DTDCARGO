import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const load = createRequire(import.meta.url);
load('tsx/cjs');
const { vectorParidad } = load('./formato-paridad.ts');
export function reciboNode() {
  return { runtime: 'Node', node: process.version, icu: process.versions.icu,
    cldr: process.versions.cldr, unicode: process.versions.unicode,
    resolved: new Intl.NumberFormat('es-VE', { useGrouping: 'always' }).resolvedOptions(),
    vector: vectorParidad() };
}
export function prepararHtml(output) {
  // esbuild ya es dependencia de tsx; no se instala otro compilador.
  const { buildSync } = createRequire(load.resolve('tsx'))('esbuild');
  const entry = fileURLToPath(new URL('./formato-paridad.ts', import.meta.url));
  const built = buildSync({ entryPoints: [entry], bundle: true, write: false, format: 'iife',
    globalName: 'ParidadCifras', platform: 'browser', target: 'es2022' });
  const text = built.outputFiles[0].text;
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'node.json'), JSON.stringify(reciboNode(), null, 2));
  fs.writeFileSync(path.join(output, 'paridad.html'), '<!doctype html><meta charset="utf-8"><title>Paridad de cifras</title><pre id="resultado"></pre><script>' + text + '\n' +
    `globalThis.reciboCifras={runtime:'navegador',userAgent:navigator.userAgent,icu:null,icuMotivo:'La API web Intl no expone una version ICU',resolved:new Intl.NumberFormat('es-VE',{useGrouping:'always'}).resolvedOptions(),vector:ParidadCifras.vectorParidad()};document.getElementById('resultado').textContent=JSON.stringify(reciboCifras,null,2);` + '</script>');
  const sources = ['../../lib/money.ts', '../../lib/shared/cifras.ts', '../../lib/shared/cbm.ts'];
  const sha256 = data => createHash('sha256').update(data).digest('hex');
  fs.writeFileSync(path.join(output, 'fuentes.json'), JSON.stringify({
    sha256: Object.fromEntries(sources.map(file => [file.replace('../../', ''), sha256(fs.readFileSync(new URL(file, import.meta.url)))])),
    htmlSha256: sha256(fs.readFileSync(path.join(output, 'paridad.html'))),
  }, null, 2));
}
export function comprobarNavegador(browser) {
  const reference = JSON.parse(fs.readFileSync(new URL('./fixtures/formato-icu-referencia.json', import.meta.url), 'utf8'));
  const node = reciboNode();
  assert.equal(node.icu, reference.icu, 'La version ICU Node difiere de la referencia');
  assert.deepEqual(node.vector, reference.vector, 'Node difiere del texto de referencia');
  assert.equal(browser.runtime, 'navegador', 'No es un recibo de navegador');
  assert.ok(browser.userAgent, 'Falta la identificacion del navegador');
  assert.deepEqual(browser.vector, node.vector, 'Navegador y Node no producen el mismo texto');
  return { passed: true, cases: node.vector.length, texts: node.vector.reduce((n, row) => n + Object.keys(row.textos).length, 0),
    node: node.node, icuReference: reference.icu, browserIcu: browser.icu ?? null,
    browserIcuObservable: browser.icu != null, browser: browser.userAgent };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv[2] === '--comprobar') console.log(JSON.stringify(comprobarNavegador(JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))), null, 2));
  else if (process.argv[2]) prepararHtml(path.resolve(process.argv[2]));
  else console.log(JSON.stringify(reciboNode(), null, 2));
}
