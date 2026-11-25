// Cotejo Git/AST en memoria. No ejecuta consultas, servicios ni pruebas de producto.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
const root = process.cwd();
const git = (args, options = {}) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024,
  env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, ...options });
const base = '1054ac6dadd1b79111cc447863e835efa01b10ce';
const f18 = '4289e6efe711c111cdeab2716073afe5d0333d01';
const pila = 'a8475a977c27708cbc9604a026a266211319d821';
const blob = (ref, file) => git(['rev-parse', `${ref}:${file}`]).trim();
const show = (ref, file) => git(['show', `${ref}:${file}`]);
const checked = [];
function unchanged(file, ref) {
  const actual = blob('HEAD', file), expected = blob(ref, file);
  assert.equal(actual, expected, `Blob alterado: ${file}`);
  checked.push({ file, reference: ref, blob: actual });
}
for (const file of ['scripts/qa/fixtures/formato-salida-base.json', 'lib/shared/numero-decimal-plano.ts',
  'app/studio/(app)/tms/_components/TmsHeaderActions.tsx', 'scripts/qa/encabezados.mts',
  'scripts/qa/encabezados-casos.mts', 'scripts/tests/encabezados.node.mjs']) unchanged(file, base);
for (const file of ['docs/specs/0688-rebrand-simetria-pantallas/encabezados-pendientes.json',
  'docs/specs/0688-rebrand-simetria-pantallas/encabezados-matriz.md',
  'docs/governance/generated/component-registry.json', 'app/studio/(app)/nomina/page.tsx', 'app/studio/(app)/tms/page.tsx',
  'app/studio/(app)/academia/_components/AcademiaClient.tsx', 'app/studio/(app)/academia/diplomas/_components/DiplomasClient.tsx']) unchanged(file, pila);
for (const file of ['app/studio/(app)/facturacion/_components/FacturacionClient.tsx',
  'lib/studio/invoice-queries.ts', 'lib/studio/invoice-list-page.ts', 'app/api/studio/comercial/export/route.ts',
  'supabase/migrations/0573_facturacion_pagina_y_conteos.sql', 'supabase/tests/0573_facturacion_pagina_y_conteos.test.sql']) unchanged(file, f18);
const registry = JSON.parse(fs.readFileSync('docs/governance/generated/component-registry.json', 'utf8'));
assert.equal(registry.components.length, 13);
for (const entry of registry.components) {
  unchanged(`docs/governance/components/${entry.id}.json`, pila);
  unchanged(entry.implementation.path, pila);
}
const pending = JSON.parse(fs.readFileSync('docs/specs/0688-rebrand-simetria-pantallas/encabezados-pendientes.json', 'utf8'));
const format = JSON.parse(fs.readFileSync('scripts/qa/fixtures/formato-salida-base.json', 'utf8'));
assert.equal(pending.pending.length, 90); assert.equal(format.sites.length, 65);
const csvFile = 'lib/studio/export/comercial-csv.ts';
const csv = fs.readFileSync(csvFile, 'utf8');
function ast(text) { return ts.createSourceFile(csvFile, text, ts.ScriptTarget.Latest, true); }
function declaration(text, name) {
  const source = ast(text);
  return source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)?.getText(source).replaceAll('\r\n', '\n');
}
assert.equal(declaration(csv, 'tasaOVacio'), declaration(show(base, csvFile), 'tasaOVacio'));
const expectedBuilder = declaration(show(base, csvFile), 'buildFacturasCsv')
  .replace('invoices: readonly Invoice[]', 'invoices: readonly Invoice[], today?: string')
  .replace('isOverdue(i)', 'isOverdue(i, today)');
assert.equal(declaration(csv, 'buildFacturasCsv'), expectedBuilder, 'Se perdió tasa, proyección o fecha al combinar CSV');
function headers(text) {
  const source = ast(text); let result;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'FACTURAS_CSV_HEADERS') {
      const value = ts.isAsExpression(node.initializer) ? node.initializer.expression : node.initializer;
      assert.ok(ts.isArrayLiteralExpression(value)); result = value.elements.map(e => e.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source); return result;
}
assert.equal(headers(csv).length, 18);
assert.deepEqual(headers(csv), headers(show(base, csvFile)));
assert.deepEqual(headers(csv), headers(show(f18, csvFile)));
const specFile = 'docs/specs/0688-rebrand-simetria-pantallas/spec.md';
const spec = fs.readFileSync(specFile, 'utf8').replaceAll('\r\n', '\n');
for (const ref of [base, f18, pila]) {
  const text = show(ref, specFile).replaceAll('\r\n', '\n');
  const lastHeading = [...text.matchAll(/^### /gm)].at(-1).index;
  assert.ok(spec.includes(text.slice(lastHeading).trim()), `Apéndice perdido: ${ref}`);
}
// Todas las puntas de ramas/remotas se fijan por SHA antes del cotejo. Batch evita
// lanzar un Git por cada ref; los árboles de migraciones se leen una sola vez.
const refs = git(['for-each-ref', '--format=%(refname)\t%(objectname)', 'refs/heads', 'refs/remotes']).trim().split('\n')
  .map(line => { const [ref, sha] = line.trim().split('\t'); return { ref, sha }; });
const batch = git(['cat-file', '--batch-check=%(objectname) %(objecttype)'], {
  input: refs.map(ref => `${ref.sha}:supabase/migrations`).join('\n') + '\n',
}).trimEnd().split('\n');
const trees = new Map();
batch.forEach((line, index) => {
  const match = line.match(/^([0-9a-f]{40}) tree$/);
  if (match) { const sha = match[1]; if (!trees.has(sha)) trees.set(sha, []); trees.get(sha).push(refs[index]); }
});
const visibleBranches = [];
for (const [tree, treeRefs] of trees) {
  for (const line of git(['ls-tree', tree]).trim().split('\n')) {
    const [meta, name] = line.split('\t');
    if (name?.startsWith('0573')) visibleBranches.push({ name, blob: meta.split(' ')[2], refs: treeRefs });
  }
}
const worktrees = git(['worktree', 'list', '--porcelain', '-z']).split('\0').filter(s => s.startsWith('worktree ')).map(s => s.slice(9));
const visibleWorktrees = [], inaccessibleWorktrees = [];
for (const worktree of worktrees) {
  const dir = path.join(worktree, 'supabase/migrations');
  try {
    if (!fs.existsSync(worktree)) { inaccessibleWorktrees.push({ worktree, reason: 'Ruta ausente' }); continue; }
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.name.startsWith('0573') && e.isFile())) {
      const full = path.join(dir, file.name);
      visibleWorktrees.push({ worktree, name: file.name, bytes: fs.statSync(full).size,
        blob: git(['hash-object', full]).trim(),
        status: git(['-C', worktree, 'status', '--porcelain', '--untracked-files=all', '--', `supabase/migrations/${file.name}`]).trim() });
    }
  } catch (error) { inaccessibleWorktrees.push({ worktree, reason: String(error) }); }
}
const names = [...new Set([...visibleBranches, ...visibleWorktrees].map(row => row.name))];
const report = { head: git(['rev-parse', 'HEAD']).trim(), tree: git(['rev-parse', 'HEAD^{tree}']).trim(),
  base, f18, pila, checked, pending: pending.pending.length, formatIdentities: format.sites.length,
  componentSources: registry.components.length, csvHeaders: headers(csv), csvCombined: true, appendicesPreserved: true,
  migration: { refs: refs.length, uniqueTrees: trees.size, worktrees: worktrees.length, names, visibleBranches, visibleWorktrees,
    inaccessibleWorktrees, differentNames: names.filter(name => name !== '0573_facturacion_pagina_y_conteos.sql'), applied: false } };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(report, null, 2));
console.log(JSON.stringify({ head: report.head, tree: report.tree, checked: checked.length, pending: report.pending,
  formatIdentities: report.formatIdentities, componentSources: report.componentSources, headers: report.csvHeaders.length,
  refs: refs.length, worktrees: worktrees.length, names, inaccessibleWorktrees: inaccessibleWorktrees.length }));
