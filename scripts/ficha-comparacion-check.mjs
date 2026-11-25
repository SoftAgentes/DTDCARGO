/** QA sobre muestra ficticia; Chromium y extensión temporales propios, sin escritorio/clipboard global. */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const req = createRequire(path.join(process.cwd(),"package.json"));
const { chromium } = req("@playwright/test");
const out = path.resolve(process.argv[2] ?? ".harness/progress/task_141fa7fa949d/muestra");
const ext = fs.mkdtempSync(path.join(os.tmpdir(),"ficha-extension-"));
fs.writeFileSync(path.join(ext,"manifest.json"),JSON.stringify({manifest_version:3,name:"Ficha zoom local",version:"1.0",permissions:["tabs"],background:{service_worker:"background.js"}}));
fs.writeFileSync(path.join(ext,"background.js"),"chrome.runtime.onInstalled.addListener(()=>{});");
const profile = fs.mkdtempSync(path.join(os.tmpdir(),"ficha-chromium-"));
const ctx = await chromium.launchPersistentContext(profile,{channel:"chromium",headless:true,viewport:null,args:["--load-extension="+ext,"--disable-extensions-except="+ext,"--window-size=1280,1000","--force-device-scale-factor=1"]});
const rows = [], errors = [], keyboard = [];
const equivalente = process.argv.includes("--equivalente");
const sufijo = equivalente ? "-equivalente" : "";
const url = pathToFileURL(path.join(out,"index.html")).href;
try {
  const page = ctx.pages()[0] ?? await ctx.newPage();
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>r.request().url().startsWith("file:")?r.continue():r.abort());
  await page.goto(url);
  const sw = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent("serviceworker",{timeout:15000});
  const zoomTo = async z => {
    const result = await sw.evaluate(async ({url,z}) => { const tab=(await chrome.tabs.query({})).find(t=>t.url===url); if(!tab) throw Error("Tab local ausente"); await chrome.tabs.setZoom(tab.id,z); return {tabId:tab.id,zoom:await chrome.tabs.getZoom(tab.id)}; },{url,z});
    assert.equal(result.zoom,z); return result;
  };
  const ready = async () => {
    await page.waitForFunction(()=>["antes","despues"].every(id=>{
      const doc=document.getElementById(id)?.contentDocument,c=doc?.defaultView?.fichaConfig;
      return doc?.querySelector("dl")&&c?.caso===document.querySelector("#caso").value&&c?.tema===document.querySelector("#tema").value&&c?.vista===document.querySelector("#vista").value;
    }));
    for(const frame of page.frames().slice(1)) await frame.evaluate(()=>document.fonts.ready);
  };
  const measure = async () => page.evaluate(()=>{
    const rgb=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
    const lum=c=>c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
    return ["antes","despues"].map(id=>{
      const doc=document.getElementById(id).contentDocument,win=doc.defaultView;
      const texts=[...doc.querySelectorAll("dl dt,dl dd")].map(e=>{const style=win.getComputedStyle(e);let p=e,bg="rgba(0, 0, 0, 0)";while(p&&bg==="rgba(0, 0, 0, 0)"){bg=win.getComputedStyle(p).backgroundColor;p=p.parentElement;}const a=lum(rgb(style.color)),b=lum(rgb(bg));const r=e.getBoundingClientRect();return {tag:e.tagName,text:e.textContent,color:style.color,bg,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),font:style.fontFamily,size:style.fontSize,select:style.userSelect,left:r.left,right:r.right,width:r.width,height:r.height};});
      return {id,width:win.innerWidth,scroll:doc.documentElement.scrollWidth,dpr:win.devicePixelRatio,fonts: ["Nunito Sans","Sora","JetBrains Mono"].map(f=>[f,doc.fonts.check('12px "'+f+'"')]),listas:[...doc.querySelectorAll("dl")].map(dl=>({nombre:dl.getAttribute("aria-label"),pares:[...dl.children].map(n=>[n.querySelector("dt")?.textContent,n.querySelector("dd")?.textContent])})),forms:[...doc.querySelectorAll("form")].map(f=>[...new FormData(f).entries()]),controls:[...doc.querySelectorAll("input,select,textarea,button")].map(e=>({id:e.id,name:e.name,disabled:e.disabled})),texts};
    });
  });
  for(const zoom of (equivalente ? [2] : [1,2])) for(const width of (equivalente ? [704,844,2624] : [320,390,1280])) for(const theme of ["light","dark"]) {
    console.log(JSON.stringify({etapa:"matriz",zoom,width,theme}));
    await page.setViewportSize({width,height:1000});
    const native=await zoomTo(zoom);
    for(const vista of ["normal","compact","ultra"]) for(const caso of ["lectura","privado","cero","ausente","contenedor","sinCorreccion","editable"]) {
      await page.selectOption("#tema",theme);await page.selectOption("#vista",vista);await page.selectOption("#caso",caso);await ready();
      const values=await measure();
      assert.deepEqual(values[0].listas,values[1].listas,"Contenido antes/después: "+caso);
      assert.deepEqual(values[0].forms,values[1].forms,"Payload antes/después: "+caso);
      assert.deepEqual(values[0].controls,values[1].controls,"Controles antes/después: "+caso);
      if(caso==="privado"||caso==="sinCorreccion") assert.ok(values.every(v=>!JSON.stringify(v.listas).includes("Nombre restringido ficticio")));
      const issues=values.flatMap(v=>v.texts.filter(t=>t.contrast<4.5||t.left<-.5||t.right>v.width+.5).map(t=>({lado:v.id,...t})));
      const overflow=values.filter(v=>v.scroll>v.width+1).map(v=>({lado:v.id,width:v.width,scroll:v.scroll}));
      rows.push({zoom:native.zoom,viewport:width,theme,vista,caso,values,issues,overflow});
      if(vista==="compact"&&["lectura","privado"].includes(caso)) await page.screenshot({path:path.join(out,`${zoom}-${width}-${theme}-${caso}.png`),fullPage:true});
    }
  }
  await page.setViewportSize({width:1280,height:1000});await zoomTo(1);await page.selectOption("#caso","lectura");await ready();
  for(const id of ["antes","despues"]) {
    const target=await page.locator('#'+id).elementHandle();const child=await target.contentFrame();
    await child.evaluate(()=>{
      const e=document.querySelector('dl[aria-label="Identidad del cliente"] dd');const range=document.createRange();range.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(range);
      document.addEventListener("copy",e=>{e.preventDefault();window.__copiaLocal=getSelection().toString();},{once:true});
      document.querySelector('#copia-local').addEventListener('keydown',e=>{if(e.ctrlKey&&e.key.toLowerCase()==='v'){e.preventDefault();e.currentTarget.value=window.__copiaLocal;}});
    });
    // Foco de frame sin cambiar selección ni tocar el portapapeles del sistema.
    await child.locator('body').evaluate(e=>{e.tabIndex=-1;e.focus();});
    await page.keyboard.press('Control+C');
    const copied=await child.evaluate(()=>window.__copiaLocal);
    assert.equal(copied,"Nombre restringido ficticio");
    await child.locator('#copia-local').focus();await page.keyboard.press('Control+V');
    assert.equal(await child.locator('#copia-local').inputValue(),copied);
    await child.locator('body').evaluate(e=>e.removeAttribute('tabindex'));
    keyboard.push({lado:id,copia:copied,metodo:"Ctrl+C real interceptado preventDefault; Ctrl+V en memoria, sin clipboard global"});
  }
  await page.selectOption('#caso','editable');await ready();
  for(const id of ['antes','despues']) {
    const child=await (await page.locator('#'+id).elementHandle()).contentFrame();
    await child.locator('#origin').focus();await page.keyboard.press('Tab');
    const next=await child.evaluate(()=>document.activeElement.id||document.activeElement.textContent);
    assert.equal(next,'Cambiar destino →');
    keyboard.push({lado:id,desde:'origin',tab:next});
  }
  assert.equal(errors.length,0,JSON.stringify(errors));
  fs.writeFileSync(path.join(out,"resultado-navegador"+sufijo+".json"),JSON.stringify({url,metodoZoom:"Chromium headless con perfil/extensión temporales; chrome.tabs.setZoom/getZoom, sin CSS zoom",rows,keyboard,errors,lectorManual:"NO EJECUTADO: no activar lector global ni interferir con Sam",limites:"Frame real y fuentes reales; acciones locales, sin shell Next ni datos reales; copia capturada en memoria sin clipboard del sistema"},null,2));
  console.log(JSON.stringify({cases:rows.length,issues:rows.filter(r=>r.issues.length||r.overflow.length).length,keyboard,errors}));
} finally { fs.writeFileSync(path.join(out,"progreso-navegador"+sufijo+".json"),JSON.stringify({casos:rows.length,errors},null,2)); await ctx.close(); }
