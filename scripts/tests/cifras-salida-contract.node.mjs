// SDD-0687: modelo fechas-contract, elevado de archivo a firma de sitio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analizar, inventario, diferencias, key } from '../qa/formato-salida-inventario.mjs';
import { reciboNode } from '../qa/formato-paridad.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const frozen = JSON.parse(fs.readFileSync(new URL('../qa/fixtures/formato-salida-base.json', import.meta.url), 'utf8'));
const reference = JSON.parse(fs.readFileSync(new URL('../qa/fixtures/formato-icu-referencia.json', import.meta.url), 'utf8'));

test('inventario real: ninguna introduccion ni baja oculta por un total global', () => {
  assert.deepEqual(diferencias(inventario(root), frozen.sites), { nuevos: [], retirados: [] });
  for (const entry of frozen.sites) {
    assert.ok(entry.classification && entry.reason && entry.count > 0);
    assert.ok(!entry.file.includes('.test.'));
  }
});
test('mutante en archivo real: quitar un sitio no compensa introducir otro', () => {
  const file = 'lib/money.ts';
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const original = analizar(file, source);
  const first = original.find(s => s.automatic === 'revisar');
  assert.ok(first);
  // Mutacion solo en memoria sobre la fuente real; nunca reescribe producto.
  const changed = source.replace('Math.round(abs).toLocaleString("en-US")', 'String(Math.round(abs))') + '\nexport const fugaNueva = (total) => total.toLocaleString("en-US");';
  assert.notEqual(changed, source);
  const delta = diferencias(analizar(file, changed), frozen.sites.filter(s => s.file === file));
  assert.equal(delta.nuevos.length, 1);
  assert.equal(original.filter(s => s.automatic === "revisar").length, analizar(file, changed).filter(s => s.automatic === "revisar").length);
  assert.equal(delta.retirados.length, 1);
  assert.equal(delta.retirados[0].id, key(first));
  assert.notEqual(delta.nuevos[0].id, delta.retirados[0].id);
  assert.throws(() => assert.deepEqual(delta, { nuevos: [], retirados: [] }), assert.AssertionError);
});
test('cambio mecanico en calculo real: toFixed no se confunde con locale visible', () => {
  const file = 'lib/shared/cbm.ts';
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const before = analizar(file, source);
  const after = analizar(file, source + '\nconst redondeoMecanico = (n) => Number(n.toFixed(4));');
  assert.equal(after.filter(s => s.method === 'toFixed').length, before.filter(s => s.method === 'toFixed').length + 1);
  assert.deepEqual(diferencias(after, frozen.sites.filter(s => s.file === file)), { nuevos: [], retirados: [] });
});
test('AST: comentarios y fechas directas no son numeros; variantes de llamada si', () => {
  assert.equal(analizar('app/ejemplo.ts', '// n.toLocaleString("en-US")').length, 0);
  assert.equal(analizar('app/ejemplo.ts', 'new Date().toLocaleString("en-US")')[0].automatic, 'fecha');
  assert.equal(analizar('app/ejemplo.test.ts', 'n.toLocaleString("en-US")')[0].automatic, 'prueba');
  for (const source of ['n?.toLocaleString("en-US")', 'n["toLocaleString"]("en-US")', 'Intl.NumberFormat("en-US")', 'new Intl.NumberFormat("en-US")', 'const locale="en-US"; n.toLocaleString(locale)', 'Intl["NumberFormat"]("en-US")', 'const NF=Intl.NumberFormat; new NF("en-US")']) {
    assert.equal(analizar('app/ejemplo.ts', source).filter(s => s.automatic === 'revisar').length, 1, source);
  }
  const a = analizar('app/ejemplo.ts', 'n.toLocaleString("en-US")')[0];
  const b = analizar('app/ejemplo.ts', '\n\n n . toLocaleString ( /* espacio */ "en-US" )')[0];
  assert.equal(a.signature, b.signature);
});
test('helpers reales y referencia ICU: texto por API, sin unificar NaN', () => {
  const actual = reciboNode();
  assert.equal(actual.icu, reference.icu, 'Cambio de ICU: revisar texto contra referencia antes de actualizarla');
  assert.deepEqual(actual.vector, reference.vector);
  const nan = actual.vector.find(r => r.caso === 'NaN').textos;
  assert.equal(nan.fmtUsd, '$0,00');
  assert.equal(nan.fmtAmountPantalla, '\u2014');
  assert.equal(nan.fmtNumeroPantalla, 'NaN');
});
test('regresion P2: parametro homonimo no hereda el locale constante exterior', () => {
  const source = "const l='es-VE'; function f(l){return n.toLocaleString(l)}; f('en-US');";
  const found = analizar('app/ejemplo.ts', source);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].locale, ['dinamico']);
  assert.equal(Function("const n=1234.5; const l='es-VE'; function f(l){return n.toLocaleString(l)}; return f('en-US');")(), '1,234.5');
  assert.equal(diferencias(found, []).nuevos.length, 1);
  assert.throws(() => assert.deepEqual(diferencias(found, []), { nuevos: [], retirados: [] }), assert.AssertionError);
});
test('bindings de funcion, bloque, catch y var mantienen el sombreado conservador', () => {
  for (const source of [
    "const l='es-VE'; const f=(l)=>n.toLocaleString(l); f('en-US');",
    "const l='es-VE'; function f(l='es-VE'){return n.toLocaleString(l)}; f('en-US');",
    "const l='es-VE'; function f({l}){return n.toLocaleString(l)}; f({l:'en-US'});",
    "const l='es-VE'; function f(){return n.toLocaleString(l); var l;}",
    "const l='es-VE'; try{}catch(l){n.toLocaleString(l)}",
    "const l='es-VE'; {let l=externo; n.toLocaleString(l)}",
    "const l='es-VE'; function f(l){const local=l; return n.toLocaleString(local)}",
  ]) {
    assert.deepEqual(analizar('app/ejemplo.ts', source)[0]?.locale, ['dinamico'], source);
  }
});
test('constantes locales reales y bloques hermanos no se mezclan', () => {
  for (const source of [
    "const l='en-US'; function f(){const l='es-VE';return n.toLocaleString(l)}",
    "const l='en-US'; {const l='es-VE'; n.toLocaleString(l)}",
    "{const l='en-US';} {const l='es-VE';n.toLocaleString(l)}",
    "function g(){const l='en-US';} function f(){const l='es-VE';return n.toLocaleString(l)}",
  ]) assert.deepEqual(analizar('app/ejemplo.ts', source), [], source);
  const source = "const l='es-VE'; {const l='en-US';n.toLocaleString(l)} n.toLocaleString(l);";
  const found = analizar('app/ejemplo.ts', source);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].locale, ['en-US']);
});
