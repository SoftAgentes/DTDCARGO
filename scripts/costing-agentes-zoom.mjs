/** Zoom nativo focal; ejecutar --run solo tras relevo fisico del Director. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const req=createRequire(path.join(root,'package.json'));
const out=path.resolve(process.argv.find(a=>a.startsWith('--out='))?.slice(6)??path.join(os.tmpdir(),'dtd-costing-zoom-task_f3a20a5ea0ba'));
const cases=[['costing-negative','Ranking de embarques'],['costing-negative','Margen por ruta'],['costing-negative','Contenedores'],['costing-negative','Templates por ruta'],['costing-negative','Forecast pipeline'],['costing-negative','editor'],['agents-large','fila-modal']];
if(!process.argv.includes('--run')){
 console.log(JSON.stringify({status:'PREPARADO_NO_EJECUTADO',out,cases,themes:['light','dark'],physicalWidths:[640,780,2880],zoom:[1,2],method:'chrome.tabs.setZoom/getZoom exact URL, ephemeral extension/profile; measure CSS viewport',browserStarted:false,serverStarted:false},null,2));
 process.exit(0);
}
fs.mkdirSync(out,{recursive:true});
const {chromium,expect}=req('@playwright/test');
const extension=fs.mkdtempSync(path.join(os.tmpdir(),'dtd-costing-zoom-extension-'));
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dtd-costing-zoom-profile-'));
fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify({manifest_version:3,name:'Zoom Costing sintetico',version:'1.0',permissions:['tabs'],background:{service_worker:'background.js'}}));
fs.writeFileSync(path.join(extension,'background.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
const rows=[],errors=[],cleanup={};let context,server;
const save=()=>fs.writeFileSync(path.join(out,'resultado.json'),JSON.stringify({base:'992615c02',method:'Chromium headless; chrome.tabs.setZoom/getZoom sobre URL exacta; no CSS zoom',rows,errors,cleanup,limits:'Fixture sintetico sin sesion autenticada, shell Next, fuentes metricas ni persistencia reales; CSS/tokens/fuentes y componentes reales. PNG solo viewport, no prueba de todo el scroll.'},null,2));
const controls=async page=>page.locator('button,input,select,textarea,[role=tab],tr[tabindex]').evaluateAll(es=>es.map(e=>({tag:e.tagName,role:e.getAttribute('role'),label:e.getAttribute('aria-label'),text:e.tagName==='SELECT'?'':(e.textContent??'').trim(),disabled:!!e.disabled,type:e.getAttribute('type')})));
const controlGeometry=async page=>page.locator('button,input:not([type=hidden]),select,textarea,[role=tab],tr[tabindex]').evaluateAll(es=>es.map(e=>{const b=e.getBoundingClientRect(),c=getComputedStyle(e);return {tag:e.tagName,label:e.getAttribute('aria-label'),text:e.tagName==='SELECT'?'':e.textContent?.trim(),rendered:!!b.width&&!!b.height&&c.visibility!=='hidden'&&c.display!=='none',inViewport:b.right>0&&b.left<innerWidth&&b.bottom>0&&b.top<innerHeight,rect:{left:b.left,right:b.right,top:b.top,bottom:b.bottom}}}));
const geometry=async page=>page.evaluate(()=>{
 const r=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}};
 const active=document.activeElement;
 const dialog=document.querySelector('[role=dialog]');
 return {innerWidth,innerHeight,dpr:devicePixelRatio,documentWidth:document.documentElement.scrollWidth,visualViewport:{width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale},dialog:dialog?r(dialog):null,active:{tag:active.tagName,label:active.getAttribute('aria-label'),text:active.textContent?.slice(0,90)},measurement:window.fixtureMeasure()};
});
const scrollTables=async page=>page.evaluate(()=>[...document.querySelectorAll('main *')].filter(e=>(e.matches('[role=region]')||e.querySelector('table'))&&/auto|scroll/.test(getComputedStyle(e).overflowX)).map(e=>{
 e.focus();const before=e.scrollLeft;e.scrollLeft=e.scrollWidth;
 const last=e.querySelector('tbody tr:last-child td:last-child')??e.querySelector('tr:last-child > :last-child')??e.firstElementChild?.lastElementChild?.lastElementChild;const a=e.getBoundingClientRect(),b=last?.getBoundingClientRect();
 return {role:e.getAttribute('role'),label:e.getAttribute('aria-label'),tab:e.tabIndex,focused:document.activeElement===e,before,left:e.scrollLeft,client:e.clientWidth,scroll:e.scrollWidth,last:last?.textContent,reachable:!!b&&b.right<=a.right+2&&b.left>=a.left-2};
}));
try{
 let occupied=false;try{await fetch('http://127.0.0.1:3091/_fixture');occupied=true;}catch{}assert.equal(occupied,false,'puerto3091 debe estar libre, no consumir servidor ajeno');
 server=spawn(process.execPath,['scripts/costing-agentes-visual.mjs','--serve'],{cwd:root,stdio:['ignore','pipe','pipe'],windowsHide:true});
 const log=fs.createWriteStream(path.join(out,'servidor.log'));server.stdout.pipe(log);server.stderr.pipe(log);server.once('error',e=>errors.push('server '+e.message));
 let ready=false;for(let n=0;n<100;n++){try{if((await fetch('http://127.0.0.1:3091/_fixture')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100));}assert.ok(ready,'servidor local listo');
 context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,viewport:null,args:['--load-extension='+extension,'--disable-extensions-except='+extension,'--window-size=1280,1000','--force-device-scale-factor=1']});
 const page=context.pages()[0]??await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:3091'?r.continue():r.abort());
 const sw=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:15000});
 for(const theme of ['light','dark'])for(const width of [640,780,2880])for(const [scenario,view] of cases.filter(([,v])=>!process.argv.includes('--regions-only')||!['editor','fila-modal'].includes(v))){
  const url=`http://127.0.0.1:3091/_fixture?scenario=${scenario}&theme=${theme}&rate=36.45123456`;
  await page.setViewportSize({width,height:1600});await page.goto(url);await page.waitForFunction(()=>window.fixtureReady===true);await page.evaluate(()=>document.fonts.ready);
  const zoom=async z=>{const result=await sw.evaluate(async({url,z})=>{const tab=(await chrome.tabs.query({})).find(t=>t.url===url);if(!tab)throw Error('URL exacta ausente');await chrome.tabs.setZoom(tab.id,z);return {url:tab.url,zoom:await chrome.tabs.getZoom(tab.id)}},{url,z});assert.equal(result.zoom,z);await page.waitForTimeout(80);return result;};
  await zoom(1);
  if(scenario.startsWith('costing')&&view!=='editor')await page.getByRole('tab',{name:view,exact:true}).click();
  let opener;
  if(view==='editor'){opener=page.getByRole('button',{name:'Editar costos',exact:true});await opener.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toBeVisible();await expect(opener).toBeEnabled();}
  if(view==='fila-modal'){opener=page.locator('tr[tabindex]').first();await opener.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toBeVisible();}
  const input=await page.evaluate(()=>JSON.stringify(window.fixtureInputs));const beforeControls=await controls(page),before=await geometry(page),beforeControlGeometry=await controlGeometry(page);
  const native=await zoom(2);const afterControls=await controls(page),after=await geometry(page),afterControlGeometry=await controlGeometry(page);
  assert.deepEqual(afterControls,beforeControls,'inventario de controles '+view);assert.equal(after.measurement.text,before.measurement.text,'texto principal');assert.equal(after.measurement.dialogText,before.measurement.dialogText,'texto dialogo');
  const item={theme,physicalViewport:{width,height:1600},scenario,view,native,before,after,controlsUnchanged:true,controlsBefore:beforeControls,controlsAfter:afterControls,beforeControlGeometry,afterControlGeometry};
  if(view==='editor'||view==='fila-modal'){
   const dialog=page.getByRole('dialog');await page.keyboard.press('Tab');item.tabInside=await dialog.evaluate(e=>e.contains(document.activeElement));await page.keyboard.press('Shift+Tab');item.shiftTabInside=await dialog.evaluate(e=>e.contains(document.activeElement));
   item.dialogFields=await dialog.locator('input:not([type=hidden]),select,textarea,button').evaluateAll(es=>es.map(e=>({tag:e.tagName,label:e.getAttribute('aria-label'),text:e.textContent,client:e.clientWidth,scroll:e.scrollWidth,rect:{left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right},viewport:innerWidth})));
   const footer=dialog.locator('button').last();await footer.scrollIntoViewIfNeeded();await footer.focus();item.footerFocused=await footer.evaluate(e=>e===document.activeElement);item.footerGeometry=await geometry(page);
   await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused();item.focusRestored=true;
  }
  item.tables=await scrollTables(page);
  for(const table of item.tables){assert.ok(table.reachable,'ultima columna '+view);if(table.tab>=0)assert.ok(table.focused,'region enfocable');}
  const scroller=page.locator('[role=region][tabindex="0"]').first();if(await scroller.count()){await scroller.evaluate(e=>{e.scrollLeft=0});await scroller.focus();for(let i=0;i<5;i++)await page.keyboard.press('ArrowRight');await page.waitForTimeout(120);item.regionKeyboard=await scroller.evaluate(e=>({focused:e===document.activeElement,left:e.scrollLeft}));}
  item.propsUnchanged=input===await page.evaluate(()=>JSON.stringify(window.fixtureInputs));assert.ok(item.propsUnchanged);
  rows.push(item);save();
  if(['editor','fila-modal','Ranking de embarques'].includes(view)){if(view==='editor'||view==='fila-modal'){await opener.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toBeVisible();}await page.screenshot({path:path.join(out,`${theme}-${width}-${view==='editor'?'editor':view==='fila-modal'?'agentes':'ranking'}-zoom2.png`),fullPage:false});}
  console.log(JSON.stringify({theme,width,view,cssWidth:after.innerWidth,documentWidth:after.documentWidth,zoom:native.zoom}));
 }
 assert.equal(rows.length,process.argv.includes('--regions-only')?30:42);if(process.argv.includes('--regions-only'))assert.equal(rows.reduce((n,x)=>n+x.tables.length,0),30);assert.deepEqual(errors,[]);
} catch(e){errors.push(e.stack??String(e));process.exitCode=1;throw e;}
finally{
 if(context){await context.close();cleanup.browserClosed=true;}
 if(server){if(server.exitCode===null){server.kill();await new Promise(resolve=>server.once('exit',resolve));}cleanup.serverClosed=true;cleanup.serverPid=server.pid;}
 for(const p of [profile,extension]){const full=path.resolve(p);assert.equal(path.dirname(full),path.resolve(os.tmpdir()));assert.ok(path.basename(full).startsWith('dtd-costing-zoom-'));fs.rmSync(full,{recursive:true,force:true});}
 cleanup.profileRemoved=!fs.existsSync(profile);cleanup.extensionRemoved=!fs.existsSync(extension);save();
}
