import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const deps = createRequire(path.resolve(process.env.F12_DEPS_ROOT || '.', 'package.json'));
const {chromium} = deps('@playwright/test');
const folder = process.env.F12_FIXTURE_DIR || path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0688-f12');
const routes = JSON.parse(fs.readFileSync(path.join(folder,'routes.json'),'utf8'));
const probe=process.env.F12_PROBE==='motion';
const selection=probe?routes.filter((route,index)=>routes.findIndex(other=>other.shape===route.shape)===index):routes;
const browser = await chromium.launch();
const results=[];
try {
  for(const width of [390,1280]) for(const motion of ['reduce','no-preference']){
    const page=await browser.newPage({viewport:{width,height:850},reducedMotion:motion});
    await page.route('**/*',route=>{const pathname=new URL(route.request().url()).pathname;const file=pathname==='/style.css'?'style.css':pathname==='/bundle.js'?'bundle.js':'index.html';return route.fulfill({path:path.join(folder,file)});});
    await page.goto('http://f12.invalid/');await page.waitForFunction(()=>window.__F12__);
    for(const selected of selection){
      const id=routes.indexOf(selected);
      await page.evaluate(id=>window.fixtureNavigate(id,900),id);
      await page.locator(`[data-loading-shape="${routes[id].shape}"]:visible`).waitFor();
      assert.equal(await page.getByRole('status').count(),1);
      assert.equal(await page.locator('[data-loading-shape] a,[data-loading-shape] button,[data-loading-shape] input,[data-loading-shape] [tabindex]').count(),0);
      assert.equal(await page.locator('#shell').isVisible(),true);
      assert.equal(await page.locator('[data-loading-shape]:visible').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
      assert.equal(await page.locator('[data-loading-shape]:visible').evaluate(el=>[el,...el.querySelectorAll('*')].every(node=>getComputedStyle(node).animationName==='none'&&getComputedStyle(node).transitionDuration.split(',').every(value=>parseFloat(value)===0))),true);
      if(probe){results.push({route:routes[id].segment,width,motion,computedMotion:'none'});continue;}
      await page.locator(`[data-content="${id}"]`).waitFor();
      assert.equal(await page.locator('[data-loading-shape]').count(),0);
      await page.locator('article a').focus();
      await page.evaluate(id=>window.fixtureNavigate(id,150,true),id);
      assert.equal(await page.locator(`[data-content="${id}"]`).isVisible(),true);
      assert.equal(await page.locator('[data-loading-shape]').count(),0);
      assert.equal(await page.locator('article a').evaluate(el=>el===document.activeElement),true);
      await page.waitForTimeout(200);
      results.push({route:routes[id].segment,width,motion,appearance:'PASÓ',replacement:'PASÓ',refresh:'transición React, contenido previo conservado'});
    }
    await page.screenshot({path:path.join(folder,`final-${width}-${motion}.png`)});await page.close();
  }
}finally{await browser.close();}
fs.writeFileSync(path.join(folder,probe?'motion.json':'regression.json'),JSON.stringify({limitation:'Suspense/transiciones React; no prueba navegación, prefetch, caché o refresh de Next real.',results},null,2));
console.log(JSON.stringify({checks:results.length}));
