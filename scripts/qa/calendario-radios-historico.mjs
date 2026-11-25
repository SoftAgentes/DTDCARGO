// Reproducción histórica opt-in de task_c702259d2053 (0f5f3a617).
// Conserva el cotejo aceptado de 14c/e33da y su atribución, fuera del harness.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const inputFlag = process.argv.indexOf('--evidencia');
if (inputFlag === -1 || !process.argv[inputFlag + 1]) throw Error('Uso: node scripts/qa/calendario-radios-historico.mjs --evidencia <directorio histórico explícito>');
const input = path.resolve(process.argv[inputFlag + 1]);
const configRoot = process.env.F9_ESLINT_ROOT || root;
const deps = process.env.F9_NODE_MODULES || path.join(root, 'node_modules');
const resolve = createRequire(import.meta.url).resolve;
const files = fs.readdirSync(input).filter(f => fs.statSync(path.join(input, f)).isFile()).sort();
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const inputHashes = () => Object.fromEntries(files.map(f => [f, digest(fs.readFileSync(path.join(input, f)))]));
const before = inputHashes();
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'dtd-calendario-esm-'));
const receipt = { root, input, work, base: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), checks: {} };
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
function copy(name) {
  const dir = path.join(work, name); fs.mkdirSync(dir);
  for (const f of files) fs.copyFileSync(path.join(input, f), path.join(dir, f));
  return dir;
}
function run(script, output) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/qa', script), output], { cwd: root, env: process.env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  assert.ifError(result.error);
  return result;
}

test('ESLint canónico: config y entradas reales mjs, sin exclusiones', async () => {
  const { ESLint } = (await import(pathToFileURL(resolve('eslint', { paths: [configRoot] })).href)).default;
  assert.equal(ESLint.version, '9.39.5');
  const configPath = path.join(configRoot, 'eslint.config.mjs');
  assert.equal(digest(fs.readFileSync(configPath)), digest(fs.readFileSync(path.join(root, 'eslint.config.mjs'))));
  const eslint = new ESLint({ cwd: root, overrideConfigFile: configPath, cache: false });
  const paths = ['scripts/qa/calendario-radios-fixture.mjs', 'scripts/qa/calendario-radios-comparar.mjs'];
  const configs = [];
  for (const file of paths) {
    const absolute = path.join(root, file);
    assert.equal(await eslint.isPathIgnored(absolute), false);
    const config = await eslint.calculateConfigForFile(absolute);
    assert.equal(config.languageOptions.sourceType, 'module');
    assert.ok(config.plugins['react-hooks']);
    assert.ok(config.rules['react-hooks/set-state-in-effect']);
    configs.push({ file, sha256: digest(fs.readFileSync(absolute)), sourceType: config.languageOptions.sourceType, reactHooks: true });
  }
  const results = await eslint.lintFiles(paths);
  assert.equal(results.length, 2);
  receipt.checks.lint = { version: ESLint.version, configPath, configSha256: digest(fs.readFileSync(configPath)), configs, results: results.map(r => ({ file:r.filePath, errorCount:r.errorCount, warningCount:r.warningCount, messages:r.messages })) };
  for (const r of results) { assert.equal(r.errorCount, 0, JSON.stringify(r.messages)); assert.equal(r.warningCount, 0, JSON.stringify(r.messages)); }
});

test('generador ESM: entrada real y salidas conservadas en directorio nuevo', () => {
  // Oráculo de migración: ejecutable inmutable de 14c con los mismos inputs del hijo.
  // Solo escribe una salida de control desechable; nunca los artefactos históricos.
  const referenceScript = path.join(work,'referencia-14c.cjs');
  const referenceSource = execFileSync('git',['show','14c921b9d:scripts/qa/calendario-radios-fixture.cjs'],{cwd:root,encoding:'utf8'});
  fs.writeFileSync(referenceScript,referenceSource);
  const referenceOut = path.join(work,'control-cjs');
  const referenceResult = spawnSync(process.execPath,[referenceScript,referenceOut],{cwd:root,env:process.env,encoding:'utf8'});
  assert.equal(referenceResult.status,0,referenceResult.stderr);
  const output = path.join(work, 'fixture');
  const result = run('calendario-radios-fixture.mjs', output);
  assert.equal(result.status, 0, result.stderr);
  const actual = read(path.join(output, 'manifest.json')), control = read(path.join(referenceOut, 'manifest.json'));
  assert.equal(actual.candidate, receipt.base);
  assert.deepEqual(actual,control);
  const preserved = ['base.html','candidata.html','fixture.css','nunito-sans-latin-wght.woff2','sora-latin-wght.woff2','jetbrains-mono-latin-wght.woff2'];
  for (const file of preserved) assert.equal(digest(fs.readFileSync(path.join(output,file))), before[file], file);
  // esbuild carga módulos en paralelo: el orden de claves sources no es estable.
  // El manifiesto completo ya se compara por contenido, incluidos todos sus hashes.
  for (const file of fs.readdirSync(output).filter(f=>f!=='manifest.json')) assert.equal(digest(fs.readFileSync(path.join(output,file))),digest(fs.readFileSync(path.join(referenceOut,file))),file);
  for (const variant of ['base','candidata']) assert.ok(fs.statSync(path.join(output,variant+'.js')).size > 100000);
  receipt.checks.fixture = { status:result.status, stdout:result.stdout.trim(), output, manifest:actual, preserved, referenceCodeSha256:digest(referenceSource), referenceOut, manifestContentEqual:true, otherOutputsByteEqual:true };
});

test('comparador ESM: evidencia real copiada y mismo recibo completo', () => {
  const output = copy('positivo');
  const result = run('calendario-radios-comparar.mjs', output);
  assert.equal(result.status, 0, result.stderr);
  const summary = read(path.join(output,'comparacion-final.json'));
  assert.deepEqual(summary, read(path.join(input,'comparacion-final.json')));
  assert.equal(summary.rows.length,12); assert.equal(summary.cornerValues,960);
  receipt.checks.positive = { status:result.status, output, summary };
});

test('negativos independientes: geometría DOM y un píxel PNG en copias', async () => {
  const domOut = copy('negativo-dom'), domFile = path.join(domOut,'candidata-light-normal-Mes.json');
  const dom = read(domFile); dom.elements[0].rect.width += 1;
  fs.writeFileSync(domFile,JSON.stringify(dom));
  const domResult = run('calendario-radios-comparar.mjs',domOut);
  assert.equal(domResult.status,1);
  const domSummary = read(path.join(domOut,'comparacion-final.json'));
  assert.equal(domSummary.verdict,'FALLO'); assert.equal(domSummary.rows[0].domEqual,false); assert.equal(domSummary.rows[0].differentPixels,0);
  const pngDir = fs.readdirSync(path.join(deps,'.pnpm')).find(n=>/^pngjs@/.test(n));
  const { PNG } = (await import(pathToFileURL(resolve('pngjs',{paths:[path.join(deps,'.pnpm',pngDir,'node_modules')]})).href)).default;
  const pngOut = copy('negativo-png'), pngFile=path.join(pngOut,'candidata-light-normal-Mes.png');
  const png = PNG.sync.read(fs.readFileSync(pngFile)); png.data[0] ^= 1;
  fs.writeFileSync(pngFile,PNG.sync.write(png));
  const pngResult=run('calendario-radios-comparar.mjs',pngOut);
  assert.equal(pngResult.status,1);
  const pngSummary=read(path.join(pngOut,'comparacion-final.json'));
  assert.equal(pngSummary.verdict,'FALLO'); assert.equal(pngSummary.rows[0].domEqual,true); assert.equal(pngSummary.rows[0].differentPixels,1);
  receipt.checks.negative = { dom:{status:domResult.status,output:domOut,row:domSummary.rows[0]}, png:{status:pngResult.status,output:pngOut,row:pngSummary.rows[0]} };
});

after(() => {
  assert.deepEqual(inputHashes(), before, 'La evidencia original debe quedar intacta');
  receipt.originalEvidenceHashes = before;
  receipt.originalEvidenceUnchanged = true;
  if (process.env.F9_ESM_RECEIPT) fs.writeFileSync(process.env.F9_ESM_RECEIPT,JSON.stringify(receipt,null,2)+'\n');
});
