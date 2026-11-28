// Mide artefactos ya construidos; no ejecuta acciones, Next ni servicios reales.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict');
const { root, hash, dependencies } = require('./banco.cjs');
const out = path.resolve(process.argv[2]);
const expected = process.argv[3];
assert.ok(['pass', 'fail'].includes(expected), 'Indica pass o fail');
const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json')));
for (const [file, sha] of Object.entries(manifest.artifacts)) assert.equal(hash(path.join(out, file)), sha);
assert.ok(!fs.existsSync(path.join(out, 'panel.json')), 'No sobrescribir evidencia');
const { r } = dependencies(root), { chromium } = r('@playwright/test'), sharp = r('sharp');
const lum = rgb => rgb.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const file = url.pathname.startsWith('/fonts/') ? path.join(root, 'lib/font-files', path.basename(url.pathname)) : url.pathname.startsWith('/brand/') ? path.join(root, 'public/brand', path.basename(url.pathname)) : path.join(out, ['/bundle.js', '/style.css'].includes(url.pathname) ? url.pathname.slice(1) : 'index.html');
  fs.readFile(file, (error, data) => { res.writeHead(error ? 404 : 200, { 'Content-Type': file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.woff2') ? 'font/woff2' : file.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' }); res.end(error ? 'No disponible' : data); });
});
(async () => {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(8782, '127.0.0.1', resolve); });
  let browser;
  const records = [], requests = [], errors = [];
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => { const url = route.request().url(); requests.push(url); return url.startsWith('http://127.0.0.1:8782/') ? route.continue() : route.abort(); });
    for (const width of [320, 390, 1280]) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`http://127.0.0.1:8782/?theme=${theme}`);
      await page.waitForFunction(() => window.__BANK_READY__);
      await page.evaluate(() => document.fonts.ready);
      // El padre directo del h2 delimita exactamente el lateral, sin controles.
      const lateral = page.getByRole('heading', { name: 'Con confianza, en cada contenedor.' }).locator('..');
      await lateral.scrollIntoViewIfNeeded();
      await lateral.screenshot({ path: path.join(out, `panel-${theme}-${width}.png`) });
      const box = await lateral.boundingBox();
      const texts = await lateral.locator(':scope > span, :scope > h2, :scope > p, :scope > ul > li').evaluateAll(list => list.map(e => {
        const c = getComputedStyle(e), b = e.getBoundingClientRect(); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const ctx = canvas.getContext('2d'); ctx.fillStyle = c.color; ctx.fillRect(0, 0, 1, 1); const pixel = [...ctx.getImageData(0, 0, 1, 1).data];
        return { tag: e.tagName, text: e.textContent, className: e.className, style: e.getAttribute('style'), color: c.color, rgba: [...pixel.slice(0, 3), pixel[3] / 255], fontSize: c.fontSize, fontWeight: c.fontWeight, rect: { x: b.x, y: b.y, width: b.width, height: b.height } };
      }));
      assert.equal(texts.length, 6, 'Rotulo, titulo, parrafo y tres beneficios');
      const buffer = await lateral.screenshot({ path: path.join(out, `fondo-${theme}-${width}.png`), style: 'h2,h2 * ,h2~p,h2~ul,h2~ul *,h2~ul svg{color:transparent!important;-webkit-text-fill-color:transparent!important;stroke:transparent!important;text-shadow:none!important} div:has(> h2)>span{color:transparent!important}' });
      const { data, info } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      for (const text of texts) {
        const rgba = text.rgba, alpha = rgba[3];
        const large = parseFloat(text.fontSize) >= 24 || (parseFloat(text.fontSize) >= 18.66 && parseFloat(text.fontWeight) >= 700);
        let worst = { ratio: Infinity }, local = { ratio: Infinity };
        // Todos los pixeles interiores del panel: incluye el extremo mas adverso
        // del gradiente, no solo tres muestras favorables debajo de una palabra.
        for (let y = 16; y < info.height - 16; y++) for (let x = 16; x < info.width - 16; x++) {
          const i = (y * info.width + x) * info.channels, bg = [...data.slice(i, i + 3)];
          const foreground = rgba.slice(0, 3).map((c, n) => c * alpha + bg[n] * (1 - alpha));
          const value = ratio(foreground, bg), sample = { ratio: value, bg, foreground, x, y };
          if (value < worst.ratio) worst = sample;
          if (x >= text.rect.x - box.x && x < text.rect.x - box.x + text.rect.width && y >= text.rect.y - box.y && y < text.rect.y - box.y + text.rect.height && value < local.ratio) local = sample;
        }
        const threshold = large ? 3 : 4.5;
        records.push({ width, theme, ...text, threshold, local, worst, pass: worst.ratio >= threshold });
      }
    }
    assert.deepEqual(errors, []);
    const failures = records.filter(item => !item.pass);
    fs.writeFileSync(path.join(out, 'panel.json'), JSON.stringify({ manifestSha256: hash(path.join(out, 'manifest.json')), productSha256: manifest.inputs['app/entrar/EntrarForm.tsx'], expected, records, failures: failures.length, requests, errors, method: 'Fondo efectivo sin glifos; composicion alfa del color computado; minimo de cada rectangulo y de todos los pixeles interiores del panel. Fixtures CSR; no auth/SSR.' }, null, 2));
    assert.equal(failures.length === 0, expected === 'pass', `Fallos: ${failures.length}`);
    console.log(JSON.stringify({ expected, texts: records.length, failures: failures.length }));
  } finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
