import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({headless: true});
try {
 const page = await browser.newPage();
 for (const width of [1400, 375, 320]) {
  await page.setViewportSize({width, height: 800});
  await page.goto(pathToFileURL(join(tmpdir(), 'academia-panel-fixture.html')).href);
  await page.addStyleTag({content: ['nunito-sans', 'sora'].map((name, i) => `@font-face {font-family:fixture${i};src:url(data:font/woff2;base64,${readFileSync(`lib/font-files/${name}-latin-wght.woff2`).toString('base64')});font-weight:100 1000}`).join('') + '.studio-sys {--font-archivo:fixture0;--font-archivo-black:fixture1;font-family:fixture0}'});
  await page.evaluate(() => document.fonts.ready);
  const result = await page.evaluate(() => {
   const panel = document.querySelector('[role=dialog]');
   const bounds = panel.getBoundingClientRect();
   const clipped = [...panel.querySelectorAll('input, button, label, footer')].filter(el => {
    const r = el.getBoundingClientRect(); return r.left < bounds.left || r.right > bounds.right;
   }).map(el => el.tagName + ':' + (el.textContent || el.getAttribute('placeholder')));
   const footer = panel.querySelector('footer').getBoundingClientRect();
   return {width: bounds.width, overflow: panel.scrollWidth > panel.clientWidth, clipped, footerVisible: footer.bottom <= innerHeight};
  });
  console.log(JSON.stringify({viewport:width,...result}));
  if (Math.abs(result.width - Math.min(520, width * .96)) > 1 || result.overflow || result.clipped.length || !result.footerVisible) throw Error('Panel recortado');
  await page.screenshot({path:join(tmpdir(), `academia-panel-${width}.png`)});
 }
} finally { await browser.close(); }
