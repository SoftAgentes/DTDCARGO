// Fixture local hidratado: componentes reales, navegación adaptada; sin Next ni servicios.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const deps = createRequire(path.resolve(process.env.PORTAL_DEPS_ROOT || '.', 'package.json'));
const { chromium } = deps('@playwright/test');
const folder = process.env.PORTAL_FIXTURE_DIR;
if (!folder) throw new Error('Falta PORTAL_FIXTURE_DIR');
(async () => {
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const collapsed of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 850 } });
      await page.addInitScript(value => localStorage.setItem('dtd-portal-sidebar-collapsed', value ? '1' : '0'), collapsed);
      await page.route('**/*', route => {
        const name = new URL(route.request().url()).pathname;
        const file = name === '/bundle.js' ? 'bundle.js' : name === '/style.css' ? 'style.css' : name.startsWith('/portal') ? 'index.html' : null;
        return file ? route.fulfill({ path: path.join(folder, file) }) : route.abort();
      });
      await page.goto('http://local.invalid/portal/documentos');
      await page.waitForFunction(() => window.__MENU_HIDRATADO__);
      const sidebar = page.locator('#portal-navigation');
      const trigger = page.locator('[aria-controls="portal-navigation"]');
      const inSidebar = () => page.evaluate(() => document.querySelector('aside').contains(document.activeElement));
      for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); assert.equal(await inSidebar(), false); }
      for (let i = 0; i < 8; i++) { await page.keyboard.press('Shift+Tab'); assert.equal(await inSidebar(), false); }
      assert.equal(await sidebar.evaluate(el => getComputedStyle(el).visibility), 'hidden');
      assert.equal((await page.locator('body').ariaSnapshot()).includes('Navegación del portal'), false);
      for (const cancel of ['Escape', 'button', 'veil']) {
        await trigger.click();
        assert.equal(await inSidebar(), true);
        const controls = sidebar.locator('a,button');
        const visible = [];
        for (const el of await controls.all()) if (await el.isVisible()) visible.push(el);
        await visible[0].focus(); await page.keyboard.press('Shift+Tab');
        assert.equal(await visible.at(-1).evaluate(el => el === document.activeElement), true);
        await page.keyboard.press('Tab');
        assert.equal(await visible[0].evaluate(el => el === document.activeElement), true);
        await sidebar.locator('a[href="/portal/soporte"]').focus();
        if (cancel === 'Escape') await page.keyboard.press('Escape');
        else if (cancel === 'button') await sidebar.getByRole('button', { name: 'Cerrar el menú', exact: true }).click();
        else await page.locator('button.fixed.inset-0').click({ position: { x: 380, y: 400 } });
        await page.waitForFunction(() => document.activeElement?.getAttribute('aria-controls') === 'portal-navigation');
        assert.equal(await sidebar.isVisible(), false);
      }
      await trigger.click();
      await sidebar.locator('a[href="/portal/soporte"]').click({ modifiers: ['Control'] });
      assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
      assert.equal(new URL(page.url()).pathname, '/portal/documentos');
      await sidebar.locator('a[href="/portal/soporte"]').click();
      await page.waitForFunction(() => location.pathname === '/portal/soporte' && document.activeElement?.tagName === 'MAIN');
      assert.equal(await sidebar.isVisible(), false);
      await page.goBack();
      assert.equal(await sidebar.isVisible(), false);
      await page.goForward();
      assert.equal(await sidebar.isVisible(), false);
      await trigger.click(); await page.setViewportSize({ width: 1280, height: 850 });
      await page.waitForFunction(() => !document.querySelector('.portal-main').inert);
      assert.equal(await sidebar.isVisible(), true);
      await sidebar.locator('a').first().focus();
      fs.writeFileSync(path.join(folder, `breakpoint-before-${collapsed}.json`), JSON.stringify(await page.evaluate(() => ({width:innerWidth,active:document.activeElement?.outerHTML,inSidebar:document.querySelector('aside')?.contains(document.activeElement)})), null, 2));
      await page.setViewportSize({ width: 390, height: 850 });
      try {
        await page.waitForFunction(() => document.activeElement?.getAttribute('aria-controls') === 'portal-navigation');
      } catch (error) {
        fs.writeFileSync(path.join(folder, `breakpoint-failure-${collapsed}.json`), JSON.stringify(await page.evaluate(() => ({width:innerWidth,active:document.activeElement?.outerHTML,inSidebar:document.querySelector('aside')?.contains(document.activeElement),trigger:document.querySelector('[aria-controls="portal-navigation"]')?.outerHTML,mainInert:document.querySelector('.portal-main')?.inert})), null, 2));
        throw error;
      }
      assert.equal(await sidebar.isVisible(), false);
      await page.setViewportSize({ width: 1280, height: 850 });
      await sidebar.locator('a').first().focus();
      for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); assert.equal(await inSidebar(), true); }
      assert.equal(await page.evaluate(() => localStorage.getItem('dtd-portal-sidebar-collapsed')), collapsed ? '1' : '0');
      await page.screenshot({ path: path.join(folder, `desktop-${collapsed}.png`) });
      results.push({ collapsed, keyboard: 'PASÓ', cancellation: 'PASÓ', routeAdapter: 'PASÓ', breakpoint: 'PASÓ' });
      await page.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(folder, 'regression.json'), JSON.stringify({ limitation: 'Adaptadores de Link/usePathname y acciones; no es navegación Next real ni lector humano.', results }, null, 2));
  console.log(JSON.stringify(results));
})().catch(error => { console.error(error); process.exitCode = 1; });
