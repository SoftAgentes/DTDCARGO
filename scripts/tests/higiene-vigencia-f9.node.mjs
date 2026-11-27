import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const comando = fileURLToPath(new URL('../qa/higiene-vigencia-f9.mjs', import.meta.url));
const css = 'app/globals.css';
const rutas = [
  css,
  'lib/font-files/jetbrains-mono-latin-wght.woff2',
  'lib/font-files/nunito-sans-latin-wght.woff2',
  'lib/font-files/sora-latin-wght.woff2',
  'lib/i18n/es-VE/chrome.ts',
  'lib/shared/cifras.ts',
  'lib/studio/global-search/classify.ts',
  'lib/studio/global-search/facets.ts',
  'lib/studio/modules.ts',
  'lib/studio/rbac.ts',
  'package.json',
  'pnpm-lock.yaml',
];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const token = ':root { --paso: 10px; }\n';
const contenido = rutas.map((ruta, i) => {
  if (ruta.endsWith('.woff2')) return Buffer.from([0, 255, 13, 10, i]);
  return ruta === css ? token : ruta + '\n';
});
const filas = rutas.map((ruta, i) => [ruta, hash(contenido[i])]);
const cuerpo = JSON.stringify(filas);
// Calculada por separado sobre el catálogo ficticio original. Nunca se renueva en los contrastes.
const sello = '721b71b7fec17c82cad38b1aee71a3b5e3f3c3d3de8f0f412924f9d5153fd265';
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' });
let repo, inicial;

function git(...args) {
  return execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', ...args],
    { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
}
function escribir(ruta, bytes) {
  const destino = path.join(repo, ruta);
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, bytes);
}
function commit() {
  git('commit', '-qm', 'Corte ficticio');
  return git('rev-parse', 'HEAD');
}
function ejecutar(args = [inicial, sello], input = cuerpo) {
  const salida = spawnSync(process.execPath, [comando, ...args], { cwd: repo, env, input, encoding: 'utf8' });
  assert.ifError(salida.error);
  return salida;
}
function rechaza(motivo, args, input) {
  const salida = ejecutar(args, input);
  assert.equal(salida.status, 1, salida.stdout);
  assert.equal(salida.stderr.trim(), 'F9 VIGENCIA: ' + motivo);
  assert.equal(salida.stdout, '');
}

beforeEach(() => {
  repo = mkdtempSync(path.join(tmpdir(), 'dtd-f9-vigencia-'));
  git('init', '-q', '--template=');
  git('config', 'core.autocrlf', 'false');
  rutas.forEach((ruta, i) => escribir(ruta, contenido[i]));
  escribir('inventario.json', '{"sitios":["app/studio/fixture.css"],"cantidad":1}\n');
  escribir('app/studio/fixture.css', '.banco { padding: var(--paso); }\n');
  git('add', '--', ...rutas, 'inventario.json', 'app/studio/fixture.css');
  inicial = commit();
});
afterEach(() => {
  assert.equal(path.dirname(repo), path.resolve(tmpdir()));
  rmSync(repo, { recursive: true, force: true });
});

test('acepta los 12 blobs, texto canónico y WOFF2 binarios en el checkout del SHA', () => {
  escribir(css, '\uFEFF' + token.replace('\n', '\r\n'));
  git('add', '--', css);
  const sha = commit();
  escribir(css, token); // Representación LF equivalente a los bytes del blob con BOM y CRLF.
  const salida = ejecutar([sha, sello]);
  assert.equal(salida.status, 0, salida.stderr);
  assert.deepEqual(JSON.parse(salida.stdout), { sha, identidadCatalogo: sello, runtime: 10, entorno: 2, creditosProductivos: 0 });
});

test('caduca el CSS externo con el mismo inventario y la misma fuente inventariada', () => {
  const cambio = token.replace('10px', '11px');
  escribir(css, cambio);
  git('add', '--', css);
  const sha = commit();
  assert.equal(git('diff', '--name-only', inicial, sha), css);
  for (const ruta of ['inventario.json', 'app/studio/fixture.css']) {
    assert.equal(git('rev-parse', sha + ':' + ruta), git('rev-parse', inicial + ':' + ruta));
  }
  rechaza('DEPENDENCIA_CADUCADA ' + css, [sha, sello]);
  const renovado = JSON.stringify([[css, hash(cambio)], ...filas.slice(1)]);
  rechaza('IDENTIDAD_CATALOGO_DISTINTA', [sha, sello], renovado);
  rechaza('IDENTIDAD_INDEPENDIENTE_REQUERIDA', [sha], renovado);
});

test('un byte de WOFF2 y un cambio en el lock invalidan su propia dependencia', () => {
  const fuente = rutas[1];
  escribir(fuente, Buffer.from([0, 254, 13, 10, 1]));
  git('add', '--', fuente);
  rechaza('DEPENDENCIA_CADUCADA ' + fuente, [commit(), sello]);
  escribir(fuente, contenido[1]);
  escribir('pnpm-lock.yaml', 'otra resolución\n');
  git('add', '--', fuente, 'pnpm-lock.yaml');
  rechaza('DEPENDENCIA_CADUCADA pnpm-lock.yaml', [commit(), sello]);
});

test('exige SHA completo del commit en HEAD y descarta reemplazos de Git', () => {
  for (const referencia of ['HEAD', inicial.slice(0, 9), inicial + ':app/globals.css']) {
    rechaza('SHA_COMPLETO_REQUERIDO', [referencia, sello]);
  }
  escribir(css, 'otro CSS\n');
  git('add', '--', css);
  const otro = commit();
  rechaza('HEAD_DISTINTO', [inicial, sello]);
  git('replace', otro, inicial);
  rechaza('DEPENDENCIA_CADUCADA ' + css, [otro, sello]);
});

test('rechaza cambios del índice y del checkout por separado', () => {
  escribir(css, 'otro CSS\n');
  rechaza('CHECKOUT_DISTINTO ' + css);
  git('add', '--', css);
  escribir(css, token);
  rechaza('INDICE_DISTINTO ' + css);
});

test('rechaza un ancestro local enlazado aunque sus bytes coincidan', () => {
  const app = path.join(repo, 'app');
  const destino = path.join(repo, 'otro-app');
  renameSync(app, destino);
  symlinkSync(destino, app, 'junction');
  rechaza('ALIAS_O_TIPO_EN_CHECKOUT ' + css);
});

test('rechaza ausencia, symlink y submódulo en el árbol Git', () => {
  const oid = git('rev-parse', inicial + ':' + css);
  git('rm', '--cached', '--', css);
  rechaza('FALTA_EN_GIT ' + css, [commit(), sello]);
  for (const [modo, objeto] of [['120000', oid], ['160000', inicial]]) {
    git('update-index', '--add', '--cacheinfo', [modo, objeto, css].join(','));
    rechaza('TIPO_O_RUTA_GIT_INVALIDOS ' + css, [commit(), sello]);
  }
});

test('rechaza rutas no literales, duplicados y esquemas alterados incluso con identidad coincidente', () => {
  for (const ruta of [rutas[1], '../globals.css', '/app/globals.css', 'app\\globals.css', 'app/\0globals.css', 'app/*.css']) {
    const texto = JSON.stringify([[ruta, filas[0][1]], ...filas.slice(1)]);
    rechaza('FILA_INVALIDA ' + css, [inicial, hash(texto)], texto);
  }
  for (const filasMalas of [filas.slice(1), [...filas, filas[0]]]) {
    const texto = JSON.stringify(filasMalas);
    rechaza('LISTA_INCOMPLETA_O_EXTRA', [inicial, hash(texto)], texto);
  }
  const extra = JSON.stringify([[...filas[0], 'extra'], ...filas.slice(1)]);
  rechaza('FILA_INVALIDA ' + css, [inicial, hash(extra)], extra);
});

test('rechaza UTF-8 inválido, CR suelto y BOM interno en Git', () => {
  for (const [bytes, motivo] of [[Buffer.from([255]), 'UTF8_INVALIDO'], ['x\ry', 'TEXTO_NO_CANONIZABLE'], ['x\uFEFF', 'TEXTO_NO_CANONIZABLE']]) {
    escribir(css, bytes);
    git('add', '--', css);
    rechaza(motivo + ' ' + css, [commit(), sello]);
  }
});
