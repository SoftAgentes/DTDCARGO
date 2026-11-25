import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = readFileSync(resolve(root, 'app/studio/_components/EstadoNoDisponible.tsx'), 'utf8');
// Contrato de fuente: no demuestra selección de límites, status ni DOM de Next.
function contrato(text) {
 assert.match(text, /href="\/studio"/);
 assert.doesNotMatch(text, /router\.back|history\.|useParams|useSearchParams|error\.(message|stack|digest)|dangerouslySetInnerHTML/);
 assert.doesNotMatch(text, /href="(?:\/entrar|\/|\/studio\/(?:clientes|embarques|admin))"/);
 assert.match(text, /Contenido no disponible/);
 assert.match(text, /aria-labelledby="studio-no-disponible-titulo"/);
}
test('pieza local ofrece salida interna fija sin recibir detalles del recurso', () => contrato(source));
test('el oráculo detecta mutante de salida pública, sin cambiar el oráculo', () => {
 assert.throws(() => contrato(source.replace('href="/studio"', 'href="/entrar"')));
});
import { createRequire } from 'node:module';
const require = createRequire(resolve(root, 'package.json'));
const ts = require('typescript');
function cargarRuta(text) {
 const code = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
 const loadedModule = { exports: {} };
 const localRequire = id => id.endsWith('/EstadoNoDisponible') ? { EstadoNoDisponible: cargarRuta(source.replace('export function EstadoNoDisponible', 'export default function EstadoNoDisponible')) } : id.endsWith('/EncabezadoPagina') ? { EncabezadoPagina: cargarRuta(readFileSync(resolve(root, 'app/studio/_components/ui/EncabezadoPagina.tsx'), 'utf8').replace('export function EncabezadoPagina', 'export default function EncabezadoPagina')) } : require(id);
 new Function('require', 'module', 'exports', code)(localRequire, loadedModule, loadedModule.exports);
 return loadedModule.exports.default;
}
const ruta = readFileSync(resolve(root, 'app/studio/(app)/[...rutaNoDisponible]/page.tsx'), 'utf8');
function exige404(text) {
 assert.throws(() => cargarRuta(text)(), error => error.digest === 'NEXT_HTTP_ERROR_FALLBACK;404');
}
test('ruta desconocida conserva la excepción 404 real de Next', () => exige404(ruta));
test('mutante que convierte el 404 en retorno exitoso es detectado', () => {
 assert.throws(() => exige404(ruta.replace('notFound();', 'return null;')));
});
test('la pieza ignora props hostiles y no representa identificadores ni errores', () => {
 const component = cargarRuta(source.replace('export function EstadoNoDisponible', 'export default function EstadoNoDisponible'));
 const {renderToStaticMarkup} = require('react-dom/server');
 const html = renderToStaticMarkup(require('react').createElement(component, { error: {message:'F15_SECRETO',stack:'F15_PII'}, id:'F15_ID' }));
 assert.match(html,/href="\/studio"/);assert.doesNotMatch(html,/F15_SECRETO|F15_PII|F15_ID/);
});
test('el límite padre no muestra message, stack ni digest y conserva reset', () => {
 const error = readFileSync(resolve(root, 'app/studio/error.tsx'), 'utf8');
 assert.doesNotMatch(error, /error\.(message|stack|digest)/);assert.match(error,/reset\(\)/);assert.match(error,/window\.location\.reload\(\)/);
});
import { execFileSync } from 'node:child_process';
const { JSDOM } = require('jsdom');
const { renderToStaticMarkup } = require('react-dom/server');
const React = require('react');
const normalizarTexto = text => text.replace(/\s+/g, ' ').trim();
for (const [file, id, title, subtitle, role] of [
 ['app/studio/_components/EstadoNoDisponible.tsx', 'studio-no-disponible-titulo', 'Contenido no disponible', 'No podemos mostrar este contenido. Puedes volver al inicio del Studio para continuar.', null],
 ['app/studio/error.tsx', 'studio-error-titulo', 'No pudimos cargar el Studio', 'Puedes volver a intentar o ir al inicio del Studio para continuar.', 'alert'],
]) test(`SSR real: h1 canónico, ID único y semántica conservada en ${file}`, () => {
 const candidate = readFileSync(resolve(root, file), 'utf8');
 const before = execFileSync('git', ['show', `f0c662802:${file}`], { cwd: root, encoding: 'utf8' });
 const compile = text => cargarRuta(text.replace('export function EstadoNoDisponible', 'export default function EstadoNoDisponible'));
 const render = text => new JSDOM(renderToStaticMarkup(React.createElement(compile(text), { reset() {}, error: new Error('F15_NO_MOSTRAR') }))).window.document;
 const doc = render(candidate), old = render(before), section = doc.querySelector('section');
 if (process.env.F15_EVIDENCIA) {
  mkdirSync(process.env.F15_EVIDENCIA, { recursive: true });
  const name = file.split('/').pop().replace('.tsx', '');
  for (const [label, html] of [['antes', old.documentElement.outerHTML], ['candidato', doc.documentElement.outerHTML]]) {
   writeFileSync(resolve(process.env.F15_EVIDENCIA, `${name}-${label}.html`), html);
  }
 }
 assert.equal(doc.querySelectorAll('h1').length, 1);
 assert.equal(doc.querySelectorAll('.studio-encabezado h1').length, 1);
 assert.equal(doc.querySelectorAll(`[id="${id}"]`).length, 1);
 assert.equal(section.getAttribute('aria-labelledby'), id);
 assert.ok(doc.querySelector('h1').contains(doc.getElementById(id)));
 assert.equal(normalizarTexto(doc.getElementById(id).textContent), title);
 assert.equal(normalizarTexto(doc.querySelector('p').textContent), subtitle);
 assert.equal(normalizarTexto(section.textContent), normalizarTexto(old.querySelector('section').textContent));
 assert.equal(section.getAttribute('role'), role);
 assert.equal(doc.querySelectorAll('[tabindex]').length, old.querySelectorAll('[tabindex]').length);
 const links = d => [...d.querySelectorAll('a')].map(e => [e.getAttribute('href'), e.textContent]);
 assert.deepEqual(links(doc), links(old));
 const clicks = text => {
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), found = [];
  const visit = n => { if (ts.isJsxAttribute(n) && n.name.getText(ast) === 'onClick') found.push(n.initializer.getText(ast)); ts.forEachChild(n, visit); }; visit(ast); return found;
 };
 assert.deepEqual(clicks(candidate), clicks(before));
 assert.doesNotMatch(doc.body.textContent, /F15_NO_MOSTRAR/);
});
for (const route of ['app/studio/not-found.tsx', 'app/studio/(app)/not-found.tsx']) test(`SSR auxiliar: ${route} conserva nombre y único título`, () => {
 const view = cargarRuta(readFileSync(resolve(root, route), 'utf8'));
 const doc = new JSDOM(renderToStaticMarkup(React.createElement(view))).window.document;
 assert.equal(doc.querySelectorAll('h1').length, 1);
 const section = doc.querySelector('section');
 assert.equal(doc.getElementById(section.getAttribute('aria-labelledby')).textContent, 'Contenido no disponible');
});
test('reintento real conserva reset y recarga, sin navegador', () => {
 const view = cargarRuta(readFileSync(resolve(root, 'app/studio/error.tsx'), 'utf8'));
 let resets = 0, reloads = 0;
 const tree = view({ reset: () => resets++, error: new Error('F15_NO_MOSTRAR') });
 const buttons = [];
 function visit(element) { if (!element || typeof element !== 'object') return; if (element.type === 'button') buttons.push(element); React.Children.forEach(element.props?.children, visit); }
 visit(tree); assert.equal(buttons.length, 1);
 const previous = globalThis.window;
 try { globalThis.window = { location: { reload: () => reloads++ } }; buttons[0].props.onClick(); }
 finally { if (previous === undefined) delete globalThis.window; else globalThis.window = previous; }
 assert.equal(resets, 1); assert.equal(reloads, 1);
});
