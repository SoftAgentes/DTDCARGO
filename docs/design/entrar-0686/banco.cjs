// Opciones y dependencias del banco; no carga entorno ni servicios del producto.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../../..');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function options(argv, mode) {
  const result = { deps: root, out: null, buildOnly: false, resolveOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--deps-root' || arg === '--out') {
      const value = argv[++i];
      if (!value || value.startsWith('--')) throw new Error(`${arg} requiere una ruta`);
      result[arg === '--out' ? 'out' : 'deps'] = path.resolve(value);
    } else if (arg === '--resolve-only' && mode === 'verificar') result.resolveOnly = true;
    else if (arg === '--build-only' && mode === 'crear') result.buildOnly = true;
    else throw new Error(`Opción no admitida: ${arg}`);
  }
  if (mode === 'verificar' && !result.resolveOnly && !result.out) {
    throw new Error('verificar requiere --out con el banco servido; use --resolve-only sin Chromium');
  }
  return result;
}

function dependencies(deps) {
  const lockFile = path.join(root, 'pnpm-lock.yaml');
  const lock = fs.readFileSync(lockFile, 'utf8');
  const lockSha256 = hash(lockFile);
  for (const file of [path.join(deps, 'pnpm-lock.yaml'), path.join(deps, 'node_modules/.pnpm/lock.yaml')]) {
    if (hash(file) !== lockSha256) throw new Error(`Lock distinto del checkout: ${file}`);
  }
  if (!lock.startsWith("lockfileVersion: '9.0'")) throw new Error('Formato de lock no admitido');
  const dependencyRealRoot = fs.realpathSync(path.join(deps, 'node_modules'));
  const r = createRequire(path.join(deps, 'package.json'));
  const records = {};
  function checked(name, from = r, direct = false) {
    const entry = from.resolve(name);
    const relative = path.relative(dependencyRealRoot, fs.realpathSync(entry));
    if (relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error(`Dependencia fuera del node_modules elegido: ${name}`);
    let dir = path.dirname(entry), pkg;
    for (;;) {
      const file = path.join(dir, 'package.json');
      if (fs.existsSync(file)) {
        const candidate = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (candidate.name === name) { pkg = candidate; break; }
      }
      const parent = path.dirname(dir);
      if (parent === dir) throw new Error(`No se encontró package.json de ${name}`);
      dir = parent;
    }
    const key = `${escape(name)}@${escape(pkg.version)}`;
    if (!new RegExp(`^  '?${key}'?:$`, 'm').test(lock)) throw new Error(`${name}@${pkg.version} ausente del lock`);
    if (direct) {
      const importer = lock.split('\npackages:')[0];
      const version = importer.match(new RegExp(`^      '?${escape(name)}'?:\\r?\\n        specifier: [^\\n]+\\n        version: ([^\\r\\n]+)`, 'm'))?.[1];
      if (!version || version.split('(')[0] !== pkg.version) throw new Error(`Versión instalada distinta del importer: ${name}`);
    }
    records[name] = { version: pkg.version, entry, packageSha256: hash(path.join(dir, 'package.json')) };
    return { entry, require: createRequire(entry) };
  }
  const tsx = checked('tsx', r, true);
  const esbuild = checked('esbuild', tsx.require);
  const snapshot = lock.split('\nsnapshots:')[1]?.match(new RegExp(`^  '?tsx@${escape(records.tsx.version)}'?:\\r?\\n([\\s\\S]*?)(?=^  \\S|$(?![\\s\\S]))`, 'm'))?.[1];
  if (!snapshot?.includes(`      esbuild: ${records.esbuild.version}`)) throw new Error('esbuild no coincide con la dependencia congelada de tsx');
  const postcss = checked('@tailwindcss/postcss', r, true);
  const tailwindNode = checked('@tailwindcss/node', postcss.require);
  const oxide = checked('@tailwindcss/oxide', tailwindNode.require);
  checked('tailwindcss', r, true);
  for (const name of ['react', 'react-dom', '@playwright/test', 'sharp']) checked(name, r, true);
  return { r, esbuild: require(esbuild.entry), cr: postcss.require, nr: tailwindNode.require,
    report: { checkout: root, dependencyRoot: deps, dependencyRealRoot, lockSha256, packages: records } };
}

function output(requested) {
  if (!requested) return fs.mkdtempSync(path.join(os.tmpdir(), 'dtd-entrar-0686-'));
  if (fs.existsSync(requested) && fs.readdirSync(requested).length) throw new Error(`Salida no vacía; no se sobrescribe: ${requested}`);
  fs.mkdirSync(requested, { recursive: true });
  return requested;
}

module.exports = { root, hash, options, dependencies, output };
