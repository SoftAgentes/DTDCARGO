// Banco serial, JSX real extraído por AST y rutas/acciones exclusivamente en memoria.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { extraerEncabezado } from './fixtures/nomina-tms-encabezados-source.ts';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv.includes('--base');
const output = mkdtempSync(join(tmpdir(), 'nomina-tms-encabezados-'));
const paths = ['nomina', 'tms'].map(name => `app/studio/(app)/${name}/page.tsx`);
if (process.argv.includes('--inventario')) {
  const directorPath = join(process.env.LOCALAPPDATA, 'DTD-rebrand-evidencia/0688-encabezados-inventario/13f460916.json');
  const original = JSON.parse(readFileSync(directorPath, 'utf8'));
  const inspected = execFileSync('git', ['ls-tree', '-r', '--name-only', '13f460916', 'app/studio'], { cwd: root, encoding: 'utf8' }).split('\n').filter(file => file.endsWith('.tsx') && !file.includes('__tests__') && !/\.(test|spec)\.tsx$/.test(file));
  const rows = [];
  for (const file of inspected) {
    const ast = ts.createSourceFile(file, readFileSync(join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const name = node.tagName.getText(ast);
        if (name === 'h1' || name === 'EncabezadoPagina') rows.push({ file, line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1, kind: name === 'h1' ? 'literal' : 'canonico' });
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  const after = { tsxInspected: inspected.length, literal: rows.filter(r => r.kind === 'literal').length, canonicalInstances: rows.filter(r => r.kind === 'canonico').length };
  const delta = { literal: after.literal - original.summary.literal, canonicalInstances: after.canonicalInstances - original.summary.canonicalInstances };
  if (after.tsxInspected !== original.summary.tsxInspected || delta.literal !== -2 || delta.canonicalInstances !== 2) throw Error(JSON.stringify({ after, delta }));
  const receipt = { baselineSummary: original.summary, baselineTargets: original.rows.filter(r => paths.includes(r.file)), after, delta, candidateTargets: rows.filter(r => paths.includes(r.file)), directorInventorySha256: createHash('sha256').update(readFileSync(directorPath)).digest('hex') };
  writeFileSync(join(output, 'inventario.json'), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ output, after, delta })); process.exit(0);
}
const source = file => base ? execFileSync('git', ['show', `13f460916:${file}`], { cwd: root, encoding: 'utf8' }) : readFileSync(join(root, file), 'utf8');
const headers = paths.map(file => extraerEncabezado(source(file), file).text);
const sha256 = text => createHash('sha256').update(text).digest('hex');
const files = [...paths, 'app/studio/_components/ui/EncabezadoPagina.tsx', 'app/studio/(app)/tms/_components/TmsHeaderActions.tsx', 'app/studio/studio.css', 'app/studio/tokens.css'];
const hashes = Object.fromEntries(files.map(file => [file, sha256(paths.includes(file) ? source(file) : readFileSync(join(root, file)))]));
const entry = `import {createRoot} from 'react-dom/client';
import {EncabezadoPagina} from '@/app/studio/_components/ui/EncabezadoPagina';
import {TmsHeaderActions} from '@/app/studio/(app)/tms/_components/TmsHeaderActions';
function Nomina(){return (${headers[0]})} function Tms(){return (${headers[1]})}
const nomina=location.pathname.includes('/nomina');
createRoot(document.getElementById('root')).render(<main style={{padding:'var(--s-4)',maxWidth:nomina?1280:1480}}>{nomina?<Nomina/>:<Tms/>}<button type="button" className="studio-btn studio-btn-secondary">Acción ficticia de lista</button></main>);`;
const navigation = `export const usePathname=()=>location.pathname;
export const useSearchParams=()=>new URLSearchParams(location.search);
export const useRouter=()=>({replace(url,options){window.__replace={url,options};window.__calls=(window.__calls??0)+1}});`;
const { build } = require(require.resolve('esbuild', { paths: [dirname(require.resolve('vite/package.json', { paths: [dirname(require.resolve('vitest/package.json'))] }))] }));
const bundle = await build({
  stdin: { contents: entry, resolveDir: root, loader: 'tsx' }, bundle: true, write: false,
  format: 'esm', platform: 'browser', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
  plugins: [{ name: 'sin-servicios', setup(b) {
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'navigation', namespace: 'fixture' }));
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: navigation, loader: 'js' }));
    b.onResolve({ filter: /^@\// }, args => {
      const path = join(root, args.path.slice(2));
      for (const ext of ['.tsx', '.ts', '/index.ts']) {
        try { readFileSync(path + ext); return { path: path + ext }; } catch { /* probar extensión siguiente */ }
      }
      throw Error(`Import no resuelto: ${args.path}`);
    });
  } }],
});
if (process.argv.includes('--prepare')) {
  console.log(JSON.stringify({ output, base, bundleBytes: bundle.outputFiles[0].contents.length, hashes }));
  process.exit(0);
}
const resources = new Map([
  ['/app/studio/tokens.css', 'app/studio/tokens.css'],
  ['/app/studio/studio.css', 'app/studio/studio.css'],
  ['/nunito.woff2', 'lib/font-files/nunito-sans-latin-wght.woff2'],
  ['/sora.woff2', 'lib/font-files/sora-latin-wght.woff2'],
]);
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>@font-face{font-family:FixtureNunito;src:url('/nunito.woff2');font-weight:200 1000}@font-face{font-family:FixtureSora;src:url('/sora.woff2');font-weight:100 800}.studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}body{margin:0;background:var(--bg-base)}</style></head><body class="studio-sys"><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  if (path === '/fixture.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(bundle.outputFiles[0].text); }
  if (resources.has(path)) {
    res.setHeader('Content-Type', path.endsWith('.css') ? 'text/css' : 'font/woff2');
    return res.end(readFileSync(join(root, resources.get(path))));
  }
  if (['/studio/nomina', '/studio/tms'].includes(path)) { res.setHeader('Content-Type', 'text/html'); return res.end(html); }
  res.statusCode = 404; res.end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const results = [], errors = [], blocked = [];
let browser;
try {
  const { chromium, expect } = await import('@playwright/test');
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    blocked.push(route.request().url()); return route.abort();
  });
  for (const width of [1280, 390, 320]) for (const theme of ['light', 'dark']) for (const density of ['comfortable', 'compact', 'ultra']) {
    for (const state of ['nomina', 'routes', 'fleet', 'drivers', 'incidents']) {
      const area = state === 'nomina' ? 'nomina' : 'tms';
      await page.setViewportSize({ width, height: 900 });
      const params = new URLSearchParams({ tab: state === 'nomina' ? 'empleados' : state, shipment: 'embarque-ficticio', q: 'carga ficticia', pagina: '2', view: 'detalle' });
      await page.goto(`${origin}/studio/${area}?${params}`);
      await page.evaluate(({ theme, density }) => { document.documentElement.dataset.theme = theme; document.documentElement.dataset.density = density; }, { theme, density });
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      const title = area === 'nomina' ? 'Nómina.' : 'TMS · Transporte interno VE';
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      const info = await page.locator('main').evaluate(main => {
        const heading = main.querySelector('h1'), paragraph = main.querySelector('p');
        const h = getComputedStyle(heading), p = getComputedStyle(paragraph);
        return { title: heading.textContent.trim(), subtitle: paragraph.textContent.replace(/\s+/g, ' ').trim(), headingFont: h.fontFamily, headingSize: h.fontSize, subtitleSize: p.fontSize, overflow: document.documentElement.scrollWidth > innerWidth, clipped: [...main.querySelectorAll('h1,p,button')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map(e => e.tagName) };
      });
      if (!base) { expect(info.overflow).toBe(false); expect(info.clipped).toEqual([]); }
      if (area === 'tms') {
        const labels = { routes: 'Crear ruta', fleet: 'Agregar camión', drivers: 'Agregar chofer', incidents: 'Registrar incidencia' };
        const button = page.getByRole('button', { name: labels[state], exact: true });
        if (state === 'incidents') {
          await expect(button).toBeDisabled();
          await expect(button).toHaveAttribute('title', 'Registro de incidencias llega en SDD-0019.x');
          await page.keyboard.press('Tab'); await expect(page.getByRole('button', { name: 'Acción ficticia de lista', exact: true })).toBeFocused();
          expect(await page.evaluate(() => window.__replace)).toBeUndefined();
        } else {
          await page.keyboard.press('Tab'); await expect(button).toBeFocused(); await page.keyboard.press('Enter');
          params.set('view', { routes: 'route', fleet: 'truck', drivers: 'driver' }[state]);
          expect(await page.evaluate(() => window.__replace)).toEqual({ url: `/studio/tms?${params}`, options: { scroll: false } });
          expect(await page.evaluate(() => window.__calls)).toBe(1);
        }
      }
      const name = `${state}-${width}-${theme}-${density}`;
      results.push({ name, module: area, state, width, theme, density, ...info });
      if ((width === 320 || width === 1280) && theme === 'dark' && density === 'compact' && ['nomina', 'incidents'].includes(state)) await page.screenshot({ path: join(output, `${name}.png`) });
    }
  }
  expect(results).toHaveLength(90); expect(errors).toEqual([]); expect(blocked).toEqual([]);
} finally {
  await browser?.close(); await new Promise(resolve => server.close(resolve));
  writeFileSync(join(output, 'report.json'), JSON.stringify({ base, head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), hashes, results, errors, blocked }, null, 2));
  console.log(JSON.stringify({ output, observations: results.length, errors, blocked, physicalClose: true }));
}
