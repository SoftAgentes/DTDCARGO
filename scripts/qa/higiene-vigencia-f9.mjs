import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

// Orden del catálogo v1. Las dos últimas entradas fijan el entorno del banco.
const runtime = [
  'app/globals.css',
  'lib/font-files/jetbrains-mono-latin-wght.woff2',
  'lib/font-files/nunito-sans-latin-wght.woff2',
  'lib/font-files/sora-latin-wght.woff2',
  'lib/i18n/es-VE/chrome.ts',
  'lib/shared/cifras.ts',
  'lib/studio/global-search/classify.ts',
  'lib/studio/global-search/facets.ts',
  'lib/studio/modules.ts',
  'lib/studio/rbac.ts',
];
const entorno = ['package.json', 'pnpm-lock.yaml'];
const rutas = [...runtime, ...entorno];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const identidad = /^[0-9a-f]{64}$/;

function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}

function textoCanonico(bytes, ruta) {
  let texto;
  try {
    // TextDecoder retira un único BOM inicial. fatal impide sustituir bytes inválidos.
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replaceAll('\r\n', '\n');
  } catch {
    throw new Error('UTF8_INVALIDO ' + ruta);
  }
  exigir(!/[\r\uFEFF]/u.test(texto), 'TEXTO_NO_CANONIZABLE ' + ruta);
  return texto;
}

function huella(bytes, ruta) {
  return sha256(ruta.endsWith('.woff2') ? bytes : textoCanonico(bytes, ruta));
}

function leerCatalogo(esperada) {
  // El revisor entrega el cuerpo por stdin y la autoridad por un canal separado.
  const texto = textoCanonico(readFileSync(0), 'catálogo');
  exigir(sha256(texto) === esperada, 'IDENTIDAD_CATALOGO_DISTINTA');
  const filas = JSON.parse(texto);
  exigir(Array.isArray(filas) && filas.length === rutas.length, 'LISTA_INCOMPLETA_O_EXTRA');
  return rutas.map((ruta, i) => {
    const fila = filas[i];
    exigir(Array.isArray(fila) && fila.length === 2 && fila[0] === ruta, 'FILA_INVALIDA ' + ruta);
    exigir(typeof fila[1] === 'string' && identidad.test(fila[1]), 'HUELLA_INVALIDA ' + ruta);
    return fila[1];
  });
}

// El repositorio y el índice se descubren desde el cwd, también en worktrees enlazados.
const entornoGit = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
function git(...args) {
  return execFileSync('git', ['--no-replace-objects', '--literal-pathspecs', ...args], {
    env: { ...entornoGit, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_NO_LAZY_FETCH: '1' },
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 16 * 1024 * 1024,
  });
}

function leerCheckout(raiz, ruta) {
  let actual = raiz;
  const partes = ruta.split('/');
  for (const [i, parte] of partes.entries()) {
    actual = path.join(actual, parte);
    const info = lstatSync(actual, { throwIfNoEntry: false });
    exigir(info, 'FALTA_EN_CHECKOUT ' + ruta);
    const regular = i === partes.length - 1 ? info.isFile() && info.nlink === 1 : info.isDirectory();
    exigir(regular && realpathSync.native(actual) === actual, 'ALIAS_O_TIPO_EN_CHECKOUT ' + ruta);
  }
  return readFileSync(actual);
}

function comprobar([sha, esperada, ...otros]) {
  exigir(otros.length === 0 && typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha), 'SHA_COMPLETO_REQUERIDO');
  exigir(typeof esperada === 'string' && identidad.test(esperada), 'IDENTIDAD_INDEPENDIENTE_REQUERIDA');
  const hashes = leerCatalogo(esperada);
  const raiz = realpathSync.native('.');
  exigir(git('rev-parse', '--show-prefix').toString().trim() === '' &&
    realpathSync.native(git('rev-parse', '--show-toplevel').toString().trimEnd()) === raiz, 'EJECUTAR_EN_RAIZ');
  exigir(git('rev-parse', '--verify', sha + '^{commit}').toString().trim() === sha, 'OBJETO_NO_ES_COMMIT');
  exigir(git('rev-parse', '--verify', 'HEAD').toString().trim() === sha, 'HEAD_DISTINTO');

  // ls-tree limita cada consulta a un nombre literal. cat-file recibe solo el OID del blob.
  for (const [i, ruta] of rutas.entries()) {
    const entrada = git('ls-tree', '-z', sha, '--', ruta).toString();
    exigir(entrada.length > 0, 'FALTA_EN_GIT ' + ruta);
    const blob = /^(100644|100755) blob ([0-9a-f]{40})\t([^\0]+)\0$/.exec(entrada);
    exigir(blob && blob[3] === ruta, 'TIPO_O_RUTA_GIT_INVALIDOS ' + ruta);
    exigir(huella(git('cat-file', 'blob', blob[2]), ruta) === hashes[i], 'DEPENDENCIA_CADUCADA ' + ruta);

    const indice = git('ls-files', '--stage', '-z', '--', ruta).toString();
    exigir(indice === blob[1] + ' ' + blob[2] + ' 0\t' + ruta + '\0', 'INDICE_DISTINTO ' + ruta);
    exigir(huella(leerCheckout(raiz, ruta), ruta) === hashes[i], 'CHECKOUT_DISTINTO ' + ruta);
  }
  return { sha, identidadCatalogo: esperada, runtime: runtime.length, entorno: entorno.length, creditosProductivos: 0 };
}

try {
  console.log(JSON.stringify(comprobar(process.argv.slice(2))));
} catch (error) {
  console.error('F9 VIGENCIA: ' + error.message);
  process.exitCode = 1;
}
