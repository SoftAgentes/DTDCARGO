// Banco DOM local: componente/helpers reales; navegación y transporte ficticios.
// Ejecutar solo tras el relevo físico, nunca contra servicios o datos reales.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const load = createRequire(import.meta.url);
load('tsx/cjs');
const { build, version: esbuildVersion } = createRequire(load.resolve('tsx/package.json'))('esbuild');
if (!process.argv.includes('--turn')) throw new Error('Falta --turn: requiere relevo físico de navegador.');
const output = path.resolve(process.env.F18_EVIDENCE ?? path.join(process.env.LOCALAPPDATA, 'DTD-rebrand-evidencia/task_f63dd934dd99/browser'));
fs.mkdirSync(output, { recursive: true });
const { invoicePageSynthetic, INVOICE_FIXTURE_DAY } = load('../../lib/studio/fixtures/invoice-page-synthetic.ts');
const { listInvoicePage, filterByTab, tabCounts, invoiceKpis } = load('../../lib/studio/invoice-queries.ts');
const { parseInvoiceListSearchParams } = load('../../lib/studio/invoice-list-page.ts');
const { buildFacturasCsv } = load('../../lib/studio/export/comercial-csv.ts');
const rows = invoicePageSynthetic();
const calls = [];
const db = { async rpc(name, args) {
  if (name !== 'studio_invoice_page') throw new Error('RPC fuera del banco');
  let filtered = rows.filter(row => !args.p_client || row.client_markbox === args.p_client);
  const q = (args.p_q ?? '').replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  filtered = filtered.filter(row => !q || ['invoice_code', 'client_name', 'client_markbox', 'shipment_code'].some(key => (row[key] ?? '').toLowerCase().includes(q)));
  const counts = tabCounts(filtered);
  const ordered = filterByTab(filtered, args.p_tab).slice().sort((a, b) => {
    const x = a[args.p_sort], y = b[args.p_sort];
    if (x == null || y == null) return x == null && y == null ? a.id.localeCompare(b.id) * (args.p_direction === 'asc' ? 1 : -1) : x == null ? 1 : -1;
    return ((x < y ? -1 : x > y ? 1 : 0) || a.id.localeCompare(b.id)) * (args.p_direction === 'asc' ? 1 : -1);
  });
  const page = Math.min(args.p_page, Math.max(1, Math.ceil(ordered.length / args.p_page_size)));
  const delivered = ordered.slice((page - 1) * args.p_page_size, page * args.p_page_size);
  calls.push({ name, args, returned: delivered.length, total: ordered.length });
  return { data: { rows: delivered, counts, page, pageSize: args.p_page_size, total: ordered.length }, error: null };
} };
const kpiDb = { from() {
  let selected = rows;
  const query = { select: () => query, is: () => query, order: () => query,
    range: (from, to) => { selected = rows.slice(from, to + 1); return query; },
    then: (resolve, reject) => Promise.resolve({ data: selected, error: null }).then(resolve, reject) };
  return query;
} };
const kpis = await invoiceKpis(kpiDb, true);
const navigation = `import {useSyncExternalStore} from 'react';
const subscribe = f => { window.addEventListener('popstate',f); return () => window.removeEventListener('popstate',f); };
const snapshot = () => location.search;
const move = (url,replace=false) => { history[replace?'replaceState':'pushState']({},'',url); window.dispatchEvent(new PopStateEvent('popstate')); };
export const useSearchParams = () => new URLSearchParams(useSyncExternalStore(subscribe,snapshot,snapshot));
export const usePathname = () => location.pathname;
export const useRouter = () => ({push: url => move(url),replace: url => move(url,true)});`;
const entry = `import React,{useEffect,useState} from 'react'; import {createRoot} from 'react-dom/client';
import {FacturacionClient} from './app/studio/(app)/facturacion/_components/FacturacionClient';
function App(){const [data,setData]=useState(null); const [error,setError]=useState('');
useEffect(()=>{const run=()=>{const query=location.search; fetch('/__f18_page'+query).then(r=>{if(!r.ok)throw Error('Error ficticio de transporte');return r.json()}).then(value=>{setData(value);setError('')}).catch(e=>setError(e.message));};
window.addEventListener('popstate',run);run();return()=>window.removeEventListener('popstate',run);},[]);
return <main style={{padding:24}}><p>Banco ficticio F18: componente real, sin servicios reales</p>{error?<p role="alert">{error}</p>:data?<FacturacionClient {...data}/>:<p role="status">Cargando fixture</p>}</main>;}
createRoot(document.getElementById('root')).render(<App/>);`;
const bundled = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true,
  write: false, format: 'iife', platform: 'browser', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
  plugins: [{ name: 'f18-fronteras-locales', setup(builder) {
    builder.onResolve({ filter: /^next\/(navigation|link)$/ }, args => ({ path: args.path, namespace: 'f18' }));
    builder.onResolve({ filter: /^\.\/InvoiceDrawer$/ }, () => ({ path: 'drawer', namespace: 'f18' }));
    builder.onLoad({ filter: /.*/, namespace: 'f18' }, args => ({ loader: 'jsx', contents: args.path === 'next/navigation' ? navigation
      : args.path === 'next/link' ? 'import React from "react";export default function Link({children,...props}){return <a {...props}>{children}</a>}'
        : 'export const InvoiceDrawer=()=>null;', resolveDir: process.cwd() }));
  } }], logLevel: 'warning' });
const bundle = bundled.outputFiles[0].contents;
const receipt = { mode: 'DOM real con transporte HTTP ficticio; SQL no repetido', pid: process.pid,
  node: process.version, esbuild: esbuildVersion, bundleSha256: createHash('sha256').update(bundle).digest('hex'), started: new Date().toISOString(), calls };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  try {
    if (url.pathname === '/__f18_close' && req.method === 'POST') {
      res.end('Cierre propio'); server.close(() => { receipt.closed = new Date().toISOString(); receipt.serverClosed = true;
        fs.writeFileSync(path.join(output, 'servidor.json'), JSON.stringify(receipt, null, 2)); }); return;
    }
    if (url.pathname === '/__f18_page' || url.pathname === '/api/studio/comercial/export') {
      if (url.searchParams.get('fixture-error') === '1') { res.writeHead(503); res.end('Fallo ficticio'); return; }
      const filters = parseInvoiceListSearchParams(url.searchParams);
      const page = await listInvoicePage(db, filters, INVOICE_FIXTURE_DAY);
      if (url.pathname.includes('/export')) {
        if (url.searchParams.get('vista') !== 'pagina') throw new Error('Solo export opt-in en este banco');
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'private, no-store' });
        res.end(buildFacturasCsv(page.invoices, page.today)); return;
      }
      res.setHeader('Content-Type', 'application/json');
      const pagination = { page: page.page, pageSize: page.pageSize, total: page.total, today: page.today };
      res.end(JSON.stringify({ invoices: page.invoices, filters, counts: page.counts, pagination, kpis, ivaOn: false })); return;
    }
    if (url.pathname === '/bundle.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle); return; }
    if (url.pathname === '/studio.css' || url.pathname === '/tokens.css') {
      res.setHeader('Content-Type', 'text/css'); res.end(fs.readFileSync(path.join('app/studio', url.pathname.slice(1)))); return;
    }
    if (url.pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'none'; connect-src 'self'");
    res.end('<!doctype html><html lang="es"><head><meta charset="utf-8"><title>F18 ficticio</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/studio.css"></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>');
  } catch (error) { res.writeHead(500); res.end(String(error)); }
});
server.on('error', error => { console.error(error); process.exitCode = 1; });
server.listen(3348, '127.0.0.1', () => {
  receipt.address = 'http://127.0.0.1:3348/studio/facturacion?client=DTD-FICTICIO&sort=invoice_code&dir=asc';
  fs.writeFileSync(path.join(output, 'servidor.json'), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ ready: true, ...receipt }));
});
