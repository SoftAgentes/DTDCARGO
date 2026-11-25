// Banco SSR/hidratado sintético. Build, servidor y navegador son pasos separados.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../../../..');
const args = process.argv.slice(2), option = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const mode = option('--mode'), out = option('--out');
if (!['build', 'serve', 'verify'].includes(mode) || !out) throw new Error('Use --mode build|serve|verify --out <directorio> [--deps-root <checkout>]');
const deps = path.resolve(option('--deps-root') || root), r = createRequire(path.join(deps, 'package.json'));
const crypto = require('node:crypto'), hash = data => crypto.createHash('sha256').update(data).digest('hex');
for (const file of [path.join(deps, 'pnpm-lock.yaml'), path.join(deps, 'node_modules/.pnpm/lock.yaml')]) assert.equal(hash(fs.readFileSync(file)), hash(fs.readFileSync(path.join(root, 'pnpm-lock.yaml'))), 'Lock incompatible');
const source = 'app/portal/(app)/facturas/[code]/reportar/PaymentReportForm.tsx';
const host = 'http://127.0.0.1:8793';
const props = { invoiceCode: 'FAC-SINTETICA-0687', currency: 'USD', todayIso: '2026-11-25' };
const action = `import {validatePaymentReportInput} from '@/lib/portal/payment-report-types';
export async function reportPaymentAction(code,previous,data){
 const raw={amount:data.get('amount'),method:data.get('method'),paidAt:data.get('paid_at'),note:data.get('note')};
 const validated=validatePaymentReportInput(raw,{kind:'new',businessDay:'2026-11-25'});
 const prior=window.__DATA__;window.__DATA__=data;
 window.__CALLS__.push({code,raw,validated,requestId:data.get('request_id'),reportId:data.get('report_id'),proof:{name:data.get('proof').name,size:data.get('proof').size,type:data.get('proof').type},sameData:prior===data,sameProof:prior?.get('proof')===data.get('proof')});
 if(new URLSearchParams(location.search).has('retry')){if(window.__CALLS__.length===1)throw new Error('Respuesta perdida ficticia');return {ok:true,receipt:{requestId:data.get('request_id'),reportId:data.get('report_id'),status:'reportado',cancelled:false}}}
 return {error:'Respuesta sintética: no se registró un pago.'};
}`;

async function build() {
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('Salida ocupada; no sobrescribir evidencia');
  fs.mkdirSync(out, { recursive: true });
  const esbuild = createRequire(r.resolve('tsx'))('esbuild');
  const old = execFileSync('git', ['show', `0f8f5f1ec:${source}`], { cwd: root, encoding: 'utf8' });
  for (const variant of ['antes', 'despues']) {
    for (const server of [true, false]) {
      const plugin = { name: 'solo-memoria', setup(b) {
        b.onResolve({ filter: /.*/ }, a => {
          if (a.path === './actions' && a.importer.endsWith('PaymentReportForm.tsx')) return { path: 'action', namespace: 'mock' };
          if (a.path === 'next/link') return { path: 'link', namespace: 'mock' };
          if (/^react(?:-dom)?($|\/)/.test(a.path)) return { path: r.resolve(a.path), external: server };
          if (a.path.startsWith('@/')) { const file = path.join(root, a.path.slice(2)); return { path: ['.tsx', '.ts', ''].map(x => file + x).find(fs.existsSync) }; }
        });
        b.onLoad({ filter: /.*/, namespace: 'mock' }, a => ({ contents: a.path === 'action' ? action : `import React from 'react';export default function Link(p){return <a {...p}/>}`, loader: 'tsx', resolveDir: root }));
        if (variant === 'antes') b.onLoad({ filter: /PaymentReportForm\.tsx$/ }, () => ({ contents: old, loader: 'tsx', resolveDir: path.dirname(path.join(root, source)) }));
      } };
      const ui = `import React from 'react';import {PaymentReportForm} from '@/${source.slice(0, -4)}';const props=${JSON.stringify(props)};`;
      const contents = server ? ui + `import {renderToString} from 'react-dom/server';module.exports=renderToString(<PaymentReportForm {...props}/>);`
        : ui + `import {hydrateRoot} from 'react-dom/client';window.__CALLS__=[];function App(){React.useEffect(()=>{window.__READY__=true},[]);return <PaymentReportForm {...props}/>};hydrateRoot(document.getElementById('root'),<App/>);`;
      await esbuild.build({ stdin: { contents, loader: 'tsx', resolveDir: root }, bundle: true, platform: server ? 'node' : 'browser', jsx: 'automatic', outfile: path.join(out, `${variant}${server ? '-ssr.cjs' : '.js'}`), plugins: [plugin], define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' } });
    }
    const html = require(path.resolve(out, variant + '-ssr.cjs'));
    fs.writeFileSync(path.join(out, variant + '.html'), `<!doctype html><html lang="es-VE"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Monto sintético</title><link rel="stylesheet" href="/style.css"><body class="portal-sys"><button id="clipboard" type="button">Copiar literal ficticio</button><main id="root">${html}</main><script src="/${variant}.js"></script></body></html>`);
  }
  const cr = createRequire(r.resolve('@tailwindcss/postcss')), nr = createRequire(cr.resolve('@tailwindcss/node'));
  const css = fs.readFileSync(path.join(root, 'app/globals.css'), 'utf8');
  const compiler = await cr('@tailwindcss/node').compile(css, { base: deps, onDependency() {} });
  const scan = new (nr('@tailwindcss/oxide').Scanner)({});
  const files = [source, 'app/portal/_components/PortalFieldError.tsx', 'components/StatusIcon.tsx', 'components/Icon.tsx'];
  const candidates = scan.scanFiles(files.map(file => ({ content: fs.readFileSync(path.join(root, file), 'utf8'), extension: 'tsx' })));
  fs.writeFileSync(path.join(out, 'style.css'), '@font-face{font-family:NunitoBank;src:url(/fonts/nunito-sans-latin-wght.woff2);font-weight:100 900}:root{--font-nunito-sans:NunitoBank}' + compiler.build(candidates));
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ base: '0f8f5f1ec', source, sourceHash: hash(fs.readFileSync(path.join(root, source))), cssHash: hash(Buffer.from(css)), candidates: candidates.length, dependencies: deps, lock: hash(fs.readFileSync(path.join(root, 'pnpm-lock.yaml'))), limits: 'SSR/hidratacion reales; accion memoria; nunca auth ni DB' }, null, 2));
  console.log(JSON.stringify({ out, mode, candidates: candidates.length }));
}

function serve() {
  const http = require('node:http');
  return http.createServer((req, res) => {
    const url = new URL(req.url, host), name = path.basename(url.pathname);
    const file = url.pathname.startsWith('/fonts/') ? path.join(root, 'lib/font-files', name) : path.join(out, ['antes.js', 'despues.js', 'style.css'].includes(name) ? name : url.searchParams.get('variant') === 'antes' ? 'antes.html' : 'despues.html');
    fs.readFile(file, (error, data) => { res.writeHead(error ? 404 : 200, { 'Content-Type': file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); res.end(error ? 'No disponible' : data); });
  }).listen(8793, '127.0.0.1', () => console.log(JSON.stringify({ server: host, pid: process.pid })));
}

async function verify() {
  const { chromium, webkit, expect } = r('@playwright/test');
  if (fs.existsSync(path.join(out, 'navegador.json'))) throw new Error('Recibo existente');
  const rows = [], recovery = [], metadata = [], external = [], errors = [];
  for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await type.launch({ headless: true });
    try {
      const context = await browser.newContext({ locale: 'es-VE', viewport: { width: 390, height: 844 } });
      await context.route('**/*', route => { if (new URL(route.request().url()).origin === host) return route.continue(); external.push(route.request().url()); return route.abort(); });
      const page = await context.newPage(); page.on('pageerror', error => errors.push({ engine, message: error.message }));
      metadata.push({ engine, version: browser.version(), platform: process.platform, os: require('node:os').release(), localeRequested: 'es-VE' });
      async function open(variant, retry = false) {
        await page.goto(`${host}/?variant=${variant}${retry ? '&retry=1' : ''}`); await page.waitForFunction(() => window.__READY__);
        await page.locator('#method').selectOption('transferencia'); await page.locator('#paid_at').fill('2026-11-24');
        await page.locator('#proof').setInputFiles({ name: 'prueba-ficticia.png', mimeType: 'image/png', buffer: Buffer.from('archivo ficticio sin datos reales') });
        await page.locator('#note').fill('Referencia sintética');
      }
      async function enter(literal, gesture) {
        if (gesture === 'teclas') { await page.locator('#amount').focus(); await page.keyboard.type(literal); }
        else {
          // Portapapeles virtual exclusivo del documento. insertText usa la
          // edición del motor, sin asignar value ni leer/escribir clipboard OS.
          // Es una simulación de pegado; no prueba permisos/atajos del sistema.
          await page.evaluate(text => { window.__CLIPBOARD__ = text; }, literal);
          await page.locator('#amount').focus();
          await page.keyboard.insertText(await page.evaluate(() => window.__CLIPBOARD__));
        }
      }
      const cases = [['12.50', 12.5], ['12,50', 12.5], ['0,50', 0.5], ['9999999,99', 9999999.99], ['12e2', null], ['1.234,50', null], ['1,234.50', null], ['1.234.567', null], ['1,234,567', null], ['1.234', null], ['12,500', null], ['', null], ['0', null], ['-0,50', null], ['10000000', null], ['12,', null]];
      for (const variant of ['antes', 'despues']) for (const gesture of ['teclas', 'pegado']) for (const [literal, expected] of variant === 'antes' ? cases.filter(([x]) => ['12.50', '12,50', '0,50', '12e2'].includes(x)) : cases) {
        await open(variant); await enter(literal, gesture);
        const input = page.locator('#amount');
        // Tab sale del campo; submit sigue siendo el de React y FormData nativo.
        await page.keyboard.press('Tab');
        const before = await input.evaluate(e => ({ literal: e.value, data: new FormData(e.form).get('amount'), type: e.type, mode: e.inputMode, locale: navigator.language, ua: navigator.userAgent }));
        await page.getByRole('button', { name: 'Reportar pago', exact: true }).click();
        if (variant === 'despues') {
          assert.equal(before.literal, literal); assert.equal(before.data, literal);
          if (expected === null) { await expect(input).toHaveAttribute('aria-invalid', 'true'); await expect(input).toBeFocused(); assert.equal(await page.evaluate(() => window.__CALLS__.length), 0); }
          else { await page.waitForFunction(() => window.__CALLS__.length === 1); assert.equal(await page.evaluate(() => window.__CALLS__[0].validated.input.amount), expected); }
        }
        rows.push({ engine, variant, gesture, entered: literal, expected, ...before, error: await page.evaluate(() => document.querySelector('#amount-error')?.textContent ?? null), calls: await page.evaluate(() => window.__CALLS__) });
        if (variant === 'despues' && literal === '12,50') await page.screenshot({ path: path.join(out, `${engine}-${gesture}.png`), fullPage: true });
      }
      await open('despues', true); await enter('12,50', 'pegado'); await page.getByRole('button', { name: 'Reportar pago', exact: true }).click();
      await expect(page.locator('#amount')).toBeDisabled(); await expect(page.locator('#amount')).toHaveValue('12,50');
      await page.getByRole('button', { name: 'Reintentar el mismo envío', exact: true }).click(); await expect(page.getByRole('status')).toContainText('Reporte registrado.');
      const calls = await page.evaluate(() => window.__CALLS__); assert.equal(calls.length, 2); assert.equal(calls[1].sameData, true); assert.equal(calls[1].sameProof, true); assert.deepEqual({ ...calls[1], sameData: false, sameProof: false }, calls[0]); recovery.push({ engine, calls });
      await context.close();
    } finally {
      await browser.close();
      fs.writeFileSync(path.join(out, 'navegador-parcial.json'), JSON.stringify({ rows, recovery, metadata, external, errors, limits: 'Recibo parcial de cierre; no implica que la matriz completa paso' }, null, 2));
    }
  }
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(out, 'navegador.json'), JSON.stringify({ rows, recovery, metadata, external, errors, clipboard: 'Documento aislado window.__CLIPBOARD__ + Playwright keyboard.insertText: simulacion de pegado en el motor; sin Clipboard API ni portapapeles OS', limits: 'Windows headless es-VE; teclas reales de protocolo e insercion de texto; no atajo/permiso de pegado del SO, teclado virtual ni incidencia productiva' }, null, 2));
  console.log(JSON.stringify({ rows: rows.length, recovery: recovery.length, out }));
}
Promise.resolve(mode === 'build' ? build() : mode === 'serve' ? serve() : verify()).catch(error => { console.error(error); process.exitCode = 1; });
