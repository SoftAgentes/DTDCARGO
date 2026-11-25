// CSS real y datos inventados. Nunca sirve el documento interno ni ejecuta su JS.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { createRequire } = require('node:module'), { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..'), args = process.argv.slice(2);
const opt = key => args[args.indexOf(key) + 1];
const mode = opt('--mode'), out = args.includes('--out') ? path.resolve(opt('--out')) : null;
const deps = args.includes('--deps-root') ? path.resolve(opt('--deps-root')) : root;
if (!['build', 'serve', 'verify'].includes(mode) || !out) throw new Error('Use --mode build|serve|verify --out <directorio> [--deps-root <checkout frozen>]');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const lock = hash(fs.readFileSync(path.join(root, 'pnpm-lock.yaml')));
for (const file of ['pnpm-lock.yaml', 'node_modules/.pnpm/lock.yaml']) assert.equal(hash(fs.readFileSync(path.join(deps, file))), lock, 'Lock distinto');
const r = createRequire(path.join(deps, 'package.json'));
const htmlPath = 'app/admin/cbm-estudio/content.html', routePath = 'app/admin/cbm-estudio/route.ts';
const html = fs.readFileSync(path.join(root, htmlPath), 'utf8'), route = fs.readFileSync(path.join(root, routePath), 'utf8');
const css = text => text.match(/<style>([\s\S]*?)<\/style>/)[1];
const denied = text => text.match(/const ACCESS_DENIED_HTML = `([\s\S]*?)`;/)[1];
const base = file => execFileSync('git', ['show', `2dc010e08:${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1e6 });
const origin = 'http://127.0.0.1:8796';

function contracts() {
  const oldHtml = base(htmlPath), oldRoute = base(routePath);
  const strip = text => text.replace(/<style>[\s\S]*?<\/style>/, '<style/>').replaceAll('var(--wine-soft)', 'var(--ink)').replaceAll('var(--wine)', 'var(--ink)');
  assert.equal(strip(html), strip(oldHtml), 'Cambió contenido/atributo/JS no visual');
  assert.equal(route.replace(denied(route), ''), oldRoute.replace(denied(oldRoute), ''), 'Cambió handler/auth/headers/status');
  assert.equal(denied(route).replace(/<style>[\s\S]*?<\/style>/, ''), denied(oldRoute).replace(/<style>[\s\S]*?<\/style>/, ''), 'Cambió copy/enlace denied');
  const scripts = text => text.match(/<script>([\s\S]*?)<\/script>/)[1].replaceAll('color:var(--wine)', 'color:var(--ink)');
  assert.equal(scripts(html), scripts(oldHtml), 'Cambió JS fuera del literal de color');
  assert.equal(css(html).match(/\.sidebar-brand \.name span\{[^}]+\}/)[0], css(oldHtml).match(/\.sidebar-brand \.name span\{[^}]+\}/)[0]);
  assert.equal(css(denied(route)).match(/\.badge\{[^}]+\}/)[0], css(denied(oldRoute)).match(/\.badge\{[^}]+\}/)[0]);
  return { nonVisual: 'IGUAL', routeOutsideTemplate: 'IGUAL', deniedMarkup: 'IGUAL', scriptExceptColor: 'IGUAL', identity: 'IGUAL' };
}

function build() {
  const result = contracts();
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('Salida ocupada');
  fs.mkdirSync(out, { recursive: true });
  const fonts = `@font-face{font-family:Archivo;src:url(/fonts/archivo-latin-wght.woff2);font-weight:100 900}@font-face{font-family:'Archivo Black';src:url(/fonts/archivo-black-latin-400.woff2);font-weight:400}`;
  // Se extrae únicamente la declaración visual, jamás el template o cifras del estudio.
  const dynamicStyle = html.match(/style="(font-family:'Archivo Black';font-size:28px;color:var\(--ink\);margin-top:8px)"/)[1];
  const controlStyle = html.match(/style="(font-family:'Archivo Black';color:var\(--ink\);margin-top:4px)"/)[1];
  const fixture = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QA sintético</title><style>${fonts}${css(html)}</style><body><div class="app"><aside class="sidebar"><div class="sidebar-brand"><div class="name">DTD <span>Cargo</span></div></div><nav class="sidebar-nav"><a href="#ficticio" class="active">Destino ficticio A</a><a href="#otro">Destino ficticio B</a></nav></aside><main class="content"><section class="slide" id="ficticio"><div class="wrap"><span class="eyebrow">Muestra ficticia</span><h2>Comparación sintética</h2><p><a id="enlace" href="#otro">Abrir ejemplo</a></p><div class="decision"><div class="decision-header"><span class="num">1</span><span class="q">Decisión ficticia</span></div><div class="decision-body"><div class="decision-tabs"><button class="active chosen">Opción A</button><button>Opción B</button><button>Opción C</button></div><div class="decision-content active"><div class="calc"><div class="calc-inputs"><label>Cantidad ficticia<input id="cantidad" value="2" type="number"></label><label>Ajuste ficticio<input type="range" value="2" min="0" max="4"><span class="v" style="${controlStyle}">2×</span></label><label>Destino ficticio<select><option>Ejemplo A</option><option>Ejemplo B</option></select></label></div><div class="calc-result"><div class="calc-result-line calc-result-total"><span class="lbl">Total ficticio</span><span class="val">12,50</span></div></div><div id="insertado"></div></div></div></div></div><div class="note red">⚠ Error ficticio: revisa el ejemplo.</div><p class="audience-pill admin">Rol ficticio</p><div class="card card-ink"><a href="#otro" id="oscuro">Abrir ejemplo oscuro</a></div><p id="otro">Destino de prueba</p></div></section></main></div><script>document.querySelector('#insertado').innerHTML=${JSON.stringify('<div class="card"><div class="dynamic-total" style="'+dynamicStyle+'">25,00</div></div>')};document.querySelectorAll('.decision-tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.decision-tabs button').forEach(x=>x.classList.toggle('active',x===b))});</script></body></html>`;
  fs.writeFileSync(path.join(out, 'fixture.html'), fixture);
  const deniedCss = css(denied(route));
  fs.writeFileSync(path.join(out, 'denied.html'), `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QA sin acceso</title><style>${fonts}${deniedCss}</style><body><div class="card"><span class="badge">DTD Cargo · QA</span><h1>Estado <span>ficticio</span></h1><p>Mensaje de ejemplo sin contenido interno.</p><p><a href="#destino">Volver al ejemplo</a></p></div></body></html>`);
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ result, htmlSha256: hash(html), routeSha256: hash(route), cssSha256: hash(css(html)), deniedCssSha256: hash(deniedCss), lock, fixtures: ['fixture.html', 'denied.html'], limits: 'Solo CSS real y estilos de cifras; DOM, cifras y scripts sinteticos; no contenido ni JS de negocio' }, null, 2));
  console.log(JSON.stringify({ out, contracts: result }));
}

function serve() {
  return require('node:http').createServer((req, res) => {
    const url = new URL(req.url, origin), name = path.basename(url.pathname);
    const file = url.pathname.startsWith('/fonts/') ? path.join(root, 'lib/font-files', name) : path.join(out, name === 'denied.html' ? name : 'fixture.html');
    fs.readFile(file, (err, data) => { res.writeHead(err ? 404 : 200, { 'Content-Type': file.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); res.end(err ? 'No disponible' : data); });
  }).listen(8796, '127.0.0.1', () => console.log(JSON.stringify({ origin, pid: process.pid })));
}

function luminance(rgb) { return rgb.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0); }
async function measure(locator) {
  return locator.evaluate(e => {
    const rgb = text => (text.match(/[\d.]+/g) || []).map(Number);
    const c = getComputedStyle(e); let parent = e, background;
    while (parent) { const value = rgb(getComputedStyle(parent).backgroundColor); if (value.length === 3 || value[3] === 1) { background = value.slice(0, 3); break; } parent = parent.parentElement; }
    return { color: c.color, foreground: rgb(c.color).slice(0, 3), background: background || [255, 255, 255], font: c.fontFamily, border: c.borderBottomColor, outline: c.outlineColor, outlineStyle: c.outlineStyle, outlineWidth: c.outlineWidth, focused: e.matches(':focus-visible') };
  }).then(v => { const l = [luminance(v.foreground), luminance(v.background)].sort((a, b) => a - b); return { ...v, ratio: (l[1] + .05) / (l[0] + .05) }; });
}

async function verify() {
  const { chromium, expect } = r('@playwright/test');
  if (fs.existsSync(path.join(out, 'runtime.json'))) throw new Error('Recibo existente');
  const browser = await chromium.launch({ headless: true }); const rows = [], errors = [], external = [];
  try {
    const context = await browser.newContext({ locale: 'es-VE', deviceScaleFactor: 1 });
    await context.route('**/*', req => { if (new URL(req.request().url()).origin === origin) return req.continue(); external.push(req.request().url()); return req.abort(); });
    const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 }); await page.goto(origin); await page.evaluate(() => document.fonts.ready);
      const selectors = ['#enlace', 'nav a.active', '.decision-tabs button.active', '.calc-result-total .val', '.dynamic-total', '.calc-inputs .v', '.note.red', '#oscuro'];
      const samples = {};
      for (const selector of selectors) { samples[selector] = await measure(page.locator(selector)); assert.ok(samples[selector].ratio >= 4.5, JSON.stringify({ width, selector, sample: samples[selector] })); }
      await page.keyboard.press('Tab'); const navFocus = await measure(page.locator('nav a.active')); assert.equal(navFocus.focused, true); assert.equal(navFocus.outlineStyle, 'solid');
      // Tab real alcanza enlace y pestañas, sin enfocar por API.
      for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
      const tabFocus = await measure(page.locator('.decision-tabs button').first()); assert.equal(tabFocus.focused, true);
      await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await expect(page.locator('.decision-tabs button').nth(1)).toHaveClass('active');
      await page.locator('#enlace').hover(); const hover = await measure(page.locator('#enlace')); assert.ok(hover.ratio >= 4.5);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); assert.equal(overflow, false, `Reflujo ${width}`);
      await page.screenshot({ path: path.join(out, `fixture-${width}.png`), fullPage: true });
      await page.emulateMedia({ media: 'print' }); const print = await measure(page.locator('#enlace')); assert.equal(print.color, 'rgb(15, 30, 61)'); await expect(page.locator('aside')).toBeHidden(); await expect(page.locator('.decision-tabs')).toBeHidden(); await page.emulateMedia({ media: 'screen' });
      rows.push({ width, samples, navFocus, tabFocus, hover, overflow, print });
      await page.goto(origin + '/denied.html'); await page.keyboard.press('Tab'); const deniedSample = await measure(page.locator('a')); assert.ok(deniedSample.ratio >= 4.5); assert.equal(deniedSample.focused, true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); await page.screenshot({ path: path.join(out, `denied-${width}.png`), fullPage: true }); rows.push({ width, denied: deniedSample });
    }
    assert.deepEqual(errors, []); assert.deepEqual(external, []);
    fs.writeFileSync(path.join(out, 'runtime.json'), JSON.stringify({ rows, errors, external, engine: browser.version(), platform: process.platform, locale: 'es-VE', limits: 'Fixture de estructuras y estilos reales con datos inventados; colores solidos computados; no JS de negocio/router/auth/CSP/endpoint ni impresion fisica' }, null, 2));
    console.log(JSON.stringify({ status: 'PASO', rows: rows.length })); await context.close();
  } finally { await browser.close(); }
}
Promise.resolve(mode === 'build' ? build() : mode === 'serve' ? serve() : verify()).catch(e => { console.error(e); process.exitCode = 1; });
