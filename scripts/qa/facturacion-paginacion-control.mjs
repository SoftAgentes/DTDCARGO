// Control ligero de contrato TS/transporte en memoria. NO ejecuta SQL ni suite.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
const root = process.cwd();
const sources = {};
const cache = new Map();
const syntax = ['lib/studio/invoice-list-page.ts', 'lib/studio/invoice-queries.ts', 'lib/studio/fixtures/invoice-page-synthetic.ts',
  'lib/studio/__tests__/invoice-list-page.test.ts', 'app/studio/(app)/facturacion/page.tsx',
  'app/studio/(app)/facturacion/_components/FacturacionClient.tsx', 'app/studio/(app)/facturacion/_components/FacturacionClient.paginacion.test.tsx',
  'app/api/studio/comercial/export/route.ts', 'app/api/studio/comercial/export/route.paginacion.test.ts',
  'lib/studio/export/comercial-csv.ts', 'lib/studio/export/__tests__/comercial-csv.test.ts'];
for (const file of syntax) assert.equal(ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true).parseDiagnostics.length, 0, 'Error sintáctico: ' + file);
const proposal = fs.readFileSync('docs/specs/0688-rebrand-simetria-pantallas/qa/f18-facturacion-paginacion.md', 'utf8');
assert.ok(proposal.includes('pesta\u00f1a') && !proposal.includes('pesta?a') && !proposal.includes('\uFFFD'), 'UTF-8 de propuesta incorrecto');
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  sources[file] = createHash('sha256').update(text).digest('hex');
  const compiled = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, reportDiagnostics: true });
  assert.equal(compiled.diagnostics?.length ?? 0, 0, file);
  const exported = {};
  cache.set(file, exported);
  vm.runInNewContext(compiled.outputText, { exports: exported, Intl, Date, URLSearchParams,
    require(id) {
      assert.ok(id.startsWith('@/') || id.startsWith('.'), 'Dependencia externa no permitida: ' + id);
      const target = id.startsWith('@/') ? id.slice(2) : path.posix.join(path.posix.dirname(file), id);
      return load(target + '.ts');
    },
  }, { filename: file });
  return exported;
}
const { listInvoicePage, invoiceKpis } = load('lib/studio/invoice-queries.ts');
const { parseInvoiceListState, parseInvoiceListSearchParams, invoiceListHref, invoiceListExportHref } = load('lib/studio/invoice-list-page.ts');
const { buildFacturasCsv } = load('lib/studio/export/comercial-csv.ts');
const { invoicePageSynthetic, INVOICE_FIXTURE_DAY } = load('lib/studio/fixtures/invoice-page-synthetic.ts');
const measurements = [];
for (const paidIndex of [200, 0]) {
  const rows = invoicePageSynthetic(201, paidIndex);
  const calls = [];
  const db = { rpc(name, args) {
    calls.push({ name, args });
    assert.equal(name, 'studio_invoice_page'); assert.equal(args.p_page_size, 50);
    return Promise.resolve({ data: { rows: rows.slice(0, 50), page: 1, pageSize: 50, total: 201,
      counts: { all: 201, pending: 200, overdue: 0, paid: 1 } }, error: null });
  } };
  const result = await listInvoicePage(db, parseInvoiceListState({}), INVOICE_FIXTURE_DAY);
  assert.equal(result.invoices.length, 50); assert.equal(result.counts.paid, 1); assert.equal(calls.length, 1);
  measurements.push({ paidIndex, deliveredRows: result.invoices.length, paidCount: result.counts.paid,
    paidVisible: result.invoices.filter(r => r.status === 'pagada').length, calls });
}
const rows = invoicePageSynthetic();
const kpiDb = { from(table) {
  assert.equal(table, 'invoices');
  let projected = rows;
  const q = { select(columns) { projected = rows.map(row => Object.fromEntries(columns.split(',').map(key => [key.trim(), row[key.trim()]]))); return q; },
    is() { return q; }, order() { return q; }, range(from, to) { projected = projected.slice(from, to + 1); return q; },
    then(resolve, reject) { return Promise.resolve({ data: projected, error: null }).then(resolve, reject); } };
  return q;
} };
const kpis = await invoiceKpis(kpiDb, true);
assert.equal(kpis.billedYtd, 20100); assert.equal(kpis.outstanding, 20000); assert.equal(kpis.overdue, 0);
const restored = invoiceListHref('q=Cliente&client=DTD-FICTICIO&tab=paid&sort=invoice_code&dir=asc&page=5&origen=ficticio', { tab: 'overdue' }, true);
assert.ok(restored.includes('client=DTD-FICTICIO') && restored.includes('sort=invoice_code') && restored.includes('origen=ficticio') && !restored.includes('page='));
const pendingSearch = invoiceListHref('q=Anterior&page=1', { q: 'Nuevo', page: 2 });
const pendingState = parseInvoiceListSearchParams(new URL(pendingSearch, 'http://ficticio.invalid').searchParams);
assert.equal(pendingState.page, 1); assert.equal(pendingState.q, 'Nuevo');
const priorNavigation = execFileSync('git', ['show', '62b01c266:lib/studio/invoice-list-page.ts'], { encoding: 'utf8' });
const priorExports = {};
vm.runInNewContext(ts.transpileModule(priorNavigation, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
  { exports: priorExports, URLSearchParams });
const priorPendingSearch = priorExports.invoiceListHref('q=Anterior&page=1', { q: 'Nuevo', page: 2 });
assert.equal(new URL(priorPendingSearch, 'http://ficticio.invalid').searchParams.get('page'), '2', 'El control previo ya no reproduce el diagnóstico');
const confirmedExport = invoiceListExportHref('q=Confirmado&tab=paid&page=5&sort=invoice_code&dir=asc');
const exportParams = new URL(confirmedExport, 'http://ficticio.invalid').searchParams;
assert.equal(exportParams.get('vista'), 'pagina'); assert.equal(parseInvoiceListSearchParams(exportParams).page, 5);
assert.ok(buildFacturasCsv(rows.slice(200), INVOICE_FIXTURE_DAY).includes('F-FICTICIO-000201'));
await assert.rejects(listInvoicePage({ rpc: async () => ({ data: null, error: { code: 'PGRST202' } }) }, parseInvoiceListState({})));
const before = execFileSync('git', ['show', '60d2a7a14:lib/studio/invoice-queries.ts'], { encoding: 'utf8' });
const after = fs.readFileSync('lib/studio/invoice-queries.ts', 'utf8');
const sql = fs.readFileSync('supabase/migrations/0573_facturacion_pagina_y_conteos.sql', 'utf8');
const columns = after.match(/const INVOICE_COLUMNS =\s*"([^"]+)"/)?.[1].split(',').map(s => s.trim());
const projected = [...sql.matchAll(/'([a-z_]+)', s\.([a-z_]+)/g)].map(m => { assert.equal(m[1], m[2]); return m[1]; });
assert.deepEqual(projected.sort(), columns?.sort(), 'La RPC cambia la proyección de factura');
assert.match(sql, /stable security invoker/);
sources['supabase/migrations/0573_facturacion_pagina_y_conteos.sql'] = createHash('sha256').update(sql).digest('hex');
function body(text, name) {
  const source = ts.createSourceFile('queries.ts', text, ts.ScriptTarget.Latest, true);
  return source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)?.getText(source);
}
for (const name of ['coerce', 'listInvoices', 'filterByTab', 'tabCounts', 'invoiceKpis', 'resumenesFacturacion']) assert.equal(body(after, name), body(before, name), 'Cambio de contrato legado: ' + name);
const receipt = { base: '60d2a7a14925731f7df15b242b6d98fda4b8ceb1', mode: 'Contrato TS real y transporte ficticio; SQL NO EJECUTADO',
  measurements, kpis: { billedYtd: kpis.billedYtd, outstanding: kpis.outstanding, overdue: kpis.overdue }, restored, pendingSearch, priorPendingSearch, confirmedExport,
  csvBuilderExecuted: true, legacyUnchanged: true, projectionExplicit: true,
  syntax, typecheckExecuted: false, sqlExecuted: false, utf8Proposal: true, sources };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(receipt, null, 2));
console.log(JSON.stringify(receipt, null, 2));
