import { readFileSync } from 'node:fs';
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
 new Function('require', 'module', 'exports', code)(require, loadedModule, loadedModule.exports);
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
