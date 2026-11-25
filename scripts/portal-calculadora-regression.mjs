import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const deps = createRequire(path.resolve(process.env.PORTAL_DEPS_ROOT || '.', 'package.json'));
const { chromium } = deps('@playwright/test');
const folder = process.env.PORTAL_FIXTURE_DIR;
(async () => {
  const browser = await chromium.launch(); const results = [];
  try {
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      await page.route('**/*', route => {
        const name = new URL(route.request().url()).pathname;
        return route.fulfill({ path: path.join(folder, name === '/bundle.js' ? 'bundle.js' : name === '/style.css' ? 'style.css' : 'index.html') });
      });
      await page.goto('http://fixture.invalid/');
      await page.waitForFunction(() => window.__MENU_HIDRATADO__);
      await page.evaluate(() => window.dispatchEvent(new Event('portal:open-calc')));
      const input = page.getByRole('textbox', { name: 'Operación' });
      const output = page.locator('#quick-calc-result');
      for (const [text, expected] of [['12.5+0,5','13'], ['12323.50+1','12.324,5'], ['-12,5*2','-25'], ['1/3','0,33333333'], ['9007199254740993+1','9.007.199.254.740.994']]) {
        await input.fill(text); await input.press('Enter');
        assert.equal(await output.textContent(), '= ' + expected);
      }
      await input.fill('12323,5+1'); await input.press('=');
      assert.equal(await input.inputValue(), '12324,5');
      await page.getByRole('button', { name: '+', exact: true }).click();
      await page.getByRole('button', { name: '1', exact: true }).click();
      await page.getByRole('button', { name: '=', exact: true }).click();
      assert.equal(await output.textContent(), '= 12.325,5');
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copiedText = text; } } }));
      await page.getByRole('button', { name: 'Copiar resultado' }).click();
      assert.equal(await page.evaluate(() => window.copiedText), '12.325,5');
      await page.getByRole('button', { name: 'Copiado', exact: true }).waitFor();
      await input.fill('');
      await input.evaluate((el) => { const data = new DataTransfer(); data.setData('text/plain', window.copiedText); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); });
      assert.equal(await input.inputValue(), '12325,5');
      await input.press('End'); await input.pressSequentially('+0,5'); await input.press('Enter');
      assert.equal(await input.inputValue(), '12326');
      assert.equal(await output.textContent(), '= 12.326');
      await page.getByRole('button', { name: 'Copiar resultado' }).click();
      await input.fill('');
      await input.evaluate((el) => { const data = new DataTransfer(); data.setData('text/plain', window.copiedText); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); });
      assert.equal(await input.inputValue(), '12326');
      await input.fill('1+2');
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw Error('Denegado'); } } }));
      await page.getByRole('button', { name: 'Copiar resultado' }).click();
      assert.equal(await page.getByRole('button', { name: 'Copiado', exact: true }).count(), 0);
      // Pegado simulado: evento de portapapeles y edición nativa de texto, sin permisos reales.
      for (const text of ['1.234,5', '1,234,567', '12+', '++2']) {
        await input.fill('');
        await input.evaluate((el, text) => { const data = new DataTransfer(); data.setData('text/plain', text); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true })); }, text);
        await input.pressSequentially(text); await input.press('Enter');
        assert.equal(await input.getAttribute('aria-invalid'), 'true');
        assert.equal(await input.inputValue(), text);
        assert.ok(!(await output.textContent()).startsWith('='));
      }
      await input.fill('0,1+0.2'); await input.press('Enter');
      assert.equal(await input.inputValue(), '0,3');
      await input.fill('12323,5+1'); await input.press('Enter');
      assert.equal(await input.inputValue(), '12324,5');
      await page.screenshot({ path: path.join(folder, `calculadora-${width}.png`) });
      results.push({ width, result: 'PASÓ', clipboard: 'simulado', paste: 'evento y tecleo simulado' });
      await page.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(folder, 'regression.json'), JSON.stringify(results, null, 2)); console.log(results);
})().catch(error => { console.error(error); process.exitCode = 1; });
