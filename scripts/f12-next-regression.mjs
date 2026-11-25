import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import net from 'node:net';
const deps=createRequire(path.resolve(process.env.F12_DEPS_ROOT||'.','package.json'));
const {chromium}=deps('@playwright/test');
const folder=process.env.F12_NEXT_DIR||path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0688-f12-next');
const port=8793,base=`http://127.0.0.1:${port}`;
await new Promise((resolve,reject)=>{const probe=net.createServer();probe.once('error',reject);probe.listen(port,'127.0.0.1',()=>probe.close(resolve));});
const child=spawn(process.execPath,[deps.resolve('next/dist/bin/next'),'dev',folder,'--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:folder,env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'},windowsHide:true,stdio:['ignore','pipe','pipe']});
let log='';for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{log+=data.toString();});
const results=[],browserMessages=[],externalRequests=[];let browser;
try{
  for(let tries=0;;tries++){
    if(child.exitCode!==null)throw Error(`Next terminó: ${log}`);
    try{const response=await fetch(base+'/studio/dashboard?delay=0');if(response.ok)break;}catch{/* arranque local */}
    if(tries>=60)throw Error('Next no inició');await new Promise(r=>setTimeout(r,500));
  }
  browser=await chromium.launch();
  for(const width of [390,1280]) for(const motion of process.env.F12_NATIVE_SCOPE==='fast'?['reduce','no-preference']:['reduce']){
    const page=await browser.newPage({viewport:{width,height:850},reducedMotion:motion});
    page.on('pageerror',error=>browserMessages.push({width,motion,type:'pageerror',message:error.message}));
    page.on('console',message=>{if(message.type()==='error')browserMessages.push({width,motion,type:'console',message:message.text()});});
    await page.route('**/*',route=>{if(new URL(route.request().url()).origin!==base){externalRequests.push(route.request().url());return route.abort();}return route.continue();});
    await page.addInitScript(()=>{
      window.statusSamples=[];
      const sample=()=>{const nodes=[...document.querySelectorAll('[role="status"]')].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');window.statusSamples.push({at:performance.now(),count:nodes.length,mounted:document.querySelectorAll('[data-loading-mounted]').length,controller:document.querySelector('[data-loading-controller]')?.getAttribute('data-loading-controller'),contentVisible:[...document.querySelectorAll('[data-native-content]')].some(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'),shapes:[...document.querySelectorAll('[data-loading-shape]')].filter(n=>n.getClientRects().length).map(n=>n.dataset.loadingShape),activeTag:document.activeElement?.tagName});};
      new MutationObserver(sample).observe(document,{childList:true,subtree:true,attributes:true,characterData:true});
    });
    for(const route of process.env.F12_NATIVE_SCOPE==='refresh'?['tracking/DEMO','clientes','crm']:process.env.F12_NATIVE_SCOPE?[]:['dashboard','embarques','tracking','clientes','cn','cobranzas','facturacion','crm','tracking/nuevo','tracking/DEMO','clientes/DTD-DEMO','facturacion/DEMO']){
      const requestDelay=process.env.F12_NATIVE_SCOPE==='refresh'?150:900;
      await page.goto(`${base}/studio/${route}?delay=${requestDelay}`,{waitUntil:'commit'});
      if(process.env.F12_NATIVE_SCOPE!=='refresh'){
        await page.locator('[data-loading-shape]:visible').first().waitFor({state:'visible'});
        assert.equal(await page.getByRole('status').count(),1);
        if(width===390 && ['dashboard','clientes','crm','tracking/DEMO','facturacion/DEMO'].includes(route))await page.screenshot({path:path.join(folder,`loading-${route.replaceAll('/','-')}-${width}.png`)});
      }
      await page.locator('[data-native-content]').first().waitFor();
      assert.equal(await page.getByRole('status').count(),0);
      await page.waitForFunction(()=>window.__F12_CONTROLS_READY__);
      await page.evaluate(()=>{window.__F12_SHELL__=document.getElementById('native-shell');});
      const version=await page.locator('[data-version]').first().textContent();
      await page.evaluate(()=>{window.statusSamples=[];});
      await page.getByRole('button',{name:'Recargar datos'}).click();
      assert.equal(await page.locator('[data-native-content]').first().isVisible(),true);
      assert.equal(await page.getByRole('status').count(),0);
      await page.waitForFunction(before=>document.querySelector('[data-version]')?.textContent!==before,version);
      assert.equal(await page.evaluate(()=>window.__F12_SHELL__===document.getElementById('native-shell')),true);
      assert.equal(await page.getByRole('button',{name:'Recargar datos'}).evaluate(el=>el===document.activeElement&&el.getClientRects().length>0),true);
      const refreshSamples=await page.evaluate(()=>window.statusSamples);
      assert.ok(refreshSamples.length>0&&refreshSamples.every(sample=>sample.count===0&&sample.contentVisible),'Contenido anterior visible en cada mutación de recarga');
      results.push({width,route,requestDelay,initial:'PASÓ',refresh:'PASÓ',maxStatus:Math.max(0,...refreshSamples.map(x=>x.count)),refreshSamples});
    }
    for(const modulo of process.env.F12_NATIVE_SCOPE&&process.env.F12_NATIVE_SCOPE!=='slots'?[]:['clientes','embarques']){
      await page.goto(`${base}/studio/${modulo}?delay=0`);
      await page.locator('[data-native-content]').first().waitFor();
      await page.waitForFunction(()=>window.__F12_CONTROLS_READY__);
      await page.evaluate(()=>{window.statusSamples=[];});
      await page.locator('article a').first().click();
      await page.waitForFunction(()=>document.querySelector('.fixture-panel')||[...document.querySelectorAll('[role="status"]')].some(el=>el.getClientRects().length));
      const interimShapes=await page.locator('[data-loading-shape]:visible').evaluateAll(nodes=>nodes.map(el=>el.dataset.loadingShape));
      await page.screenshot({path:path.join(folder,`slot-${modulo}-${width}.png`)});
      await page.locator('.fixture-panel').waitFor();
      assert.equal(await page.locator(`[data-native-content="${modulo}"]`).isVisible(),true);
      const samples=await page.evaluate(()=>window.statusSamples);
      results.push({width,module:modulo,interception:'PASÓ',interimShapes,maxStatus:Math.max(0,...samples.map(x=>x.count)),samples});
      await page.reload();
      await page.locator('[data-native-content="clientes/[markbox]"]').waitFor();
      assert.equal(await page.locator('.fixture-panel').count(),0);
      results.push({width,module:modulo,hardReload:'destino directo con contenido, sin panel'});
    }
    if(process.env.F12_NATIVE_SCOPE==='navigation'){
      await page.goto(base+'/studio/clientes?delay=0');await page.locator('[data-native-content="clientes"]').waitFor();
      await page.waitForFunction(()=>window.__F12_CONTROLS_READY__);
      await page.evaluate(()=>{window.__F12_SHELL__=document.getElementById('native-shell');});
      await page.getByRole('link',{name:'Tracking',exact:true}).click();
      await page.waitForURL('**/studio/tracking?delay=900');
      await page.locator('[data-native-content="tracking"]').waitFor();
      assert.equal(await page.evaluate(()=>window.__F12_SHELL__===document.getElementById('native-shell')),true);
      assert.equal(await page.getByRole('status').count(),0);
      results.push({width,navigation:'Link Next clientes → tracking',shellPreserved:true});
    }
    if(process.env.F12_NATIVE_SCOPE==='recovery'){
      await page.goto(base+'/studio/tracking?delay=80&error=1',{waitUntil:'commit'});
      await page.locator('section[role="alert"]').waitFor();
      await page.waitForFunction(()=>window.__F12_CONTROLS_READY__);
      assert.equal(await page.getByRole('status').count(),0);
      await page.getByRole('link',{name:'Volver al inicio ficticio'}).click();
      await page.locator('[data-native-content="dashboard"]').waitFor();
      results.push({width,recovery:'error ficticio sustituye espera y enlace Next recupera el inicio'});
    }
    await page.goto(base+'/studio');await page.waitForURL('**/studio/dashboard');
    await page.locator('[data-native-content="dashboard"]').waitFor();
    const paintCases=(process.env.F12_NATIVE_SCOPE==='fast'?(process.env.F12_PAINT_DELAYS||'0,80,240,900').split(',').map(Number):[0]).map(delay=>({delay,phase:'ssr'}));
    if(process.env.F12_NATIVE_SCOPE==='fast')paintCases.push({delay:900,phase:'navigation'});
    for(const {delay,phase} of paintCases){
    if(phase==='navigation'){
      await page.goto(base+'/studio/dashboard?delay=0');await page.locator('[data-native-content="dashboard"]').waitFor();
      await page.waitForFunction(()=>document.querySelector('[data-loading-controller="ready"]'));
      await page.waitForFunction(()=>window.__F12_CONTROLS_READY__);
    }
    const frameIntervals=await page.evaluate(()=>new Promise(resolve=>{const intervals=[];let previous;function measure(time){if(previous!==undefined)intervals.push(time-previous);previous=time;if(intervals.length===8)resolve(intervals);else requestAnimationFrame(measure);}requestAnimationFrame(measure);}));
    const previousLoading=await page.locator('[data-loading-shape]:visible').count();
    if(previousLoading){
      fs.writeFileSync(path.join(folder,'overlap.html'),await page.content());
      fs.writeFileSync(path.join(folder,'overlap.json'),JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll('[data-loading-shape],[data-native-content]')].map(el=>({tag:el.tagName,shape:el.getAttribute('data-loading-shape'),content:el.getAttribute('data-native-content'),mounted:!!el.closest('[data-loading-mounted]'),visible:!!el.getClientRects().length,parent:el.parentElement?.outerHTML.slice(0,600)}))),null,2));
      await page.screenshot({path:path.join(folder,'overlap.png')});
    }
    assert.equal(previousLoading,0,'El destino previo ya no deja una espera visible');
    await page.screenshot();
    const cdp=await page.context().newCDPSession(page),paintFrames=[];
    await cdp.send('Page.enable');
    cdp.on('Page.screencastFrame',event=>{paintFrames.push({data:event.data,at:event.metadata.timestamp});void cdp.send('Page.screencastFrameAck',{sessionId:event.sessionId}).catch(()=>{});});
    await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
    let html='';
    if(phase==='navigation'){
      await page.evaluate(()=>{window.statusSamples=[];});
      await page.getByRole('link',{name:'Clientes',exact:true}).click();
      await page.locator('[data-native-content="clientes"]').waitFor();
    }else{
      const response=await page.goto(base+'/studio/tracking?delay='+delay,{waitUntil:'commit'});
      await page.locator('[data-native-content="tracking"]').waitFor();html=await response.text();
    }
    await page.waitForTimeout(220);
    await cdp.send('Page.stopScreencast');
    const painted=[];
    for(let i=0;i<paintFrames.length;i++){
      const captured=paintFrames[i],buffer=Buffer.from(captured.data,'base64');
      const pixels=await page.evaluate(async ({data,width})=>{
        const bytes=Uint8Array.from(atob(data),char=>char.charCodeAt(0));
        const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
        const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),context=canvas.getContext('2d');
        context.drawImage(bitmap,0,0);const pixel=[...context.getImageData(width-2,848,1,1).data];bitmap.close();return pixel;
      },{data:captured.data,width});
      const visible=pixels[0]>250&&pixels[1]<5&&pixels[2]>250;
      fs.writeFileSync(path.join(folder,`paint-${width}-${motion}-${phase}-${delay}-${i}.png`),buffer);
      painted.push({at:captured.at*1000,visible});
    }
    const firstPaint=painted.find(sample=>sample.visible),firstAbsent=firstPaint?painted.find(sample=>sample.at>firstPaint.at&&!sample.visible):null;
    const fastLoadSamples=await page.evaluate(()=>window.statusSamples);
    results.push({width,motion,delay,phase,frameIntervals,ssrHiddenMount:/<div[^>]*(?:visibility:hidden|hidden)[^>]*data-loading-mounted/.test(html),fastLoadSamples,painted,duration:firstPaint&&firstAbsent?firstAbsent.at-firstPaint.at:null});
    if(firstPaint){assert.ok(firstAbsent,'Debe retirarse la espera pintada');assert.ok(firstAbsent.at-firstPaint.at>=180,'Desde el primer frame pintado hasta su retiro, al menos --dur');}
    await cdp.detach();
    }
    await page.screenshot({path:path.join(folder,`native-${width}.png`)});await page.close();
  }
  if(process.env.F12_NATIVE_SCOPE==='fast'){
    for(const width of [390,1280])for(const motion of ['reduce','no-preference'])assert.ok(results.some(result=>result.width===width&&result.motion===motion&&result.phase==='navigation'&&result.duration>=180),'Piso de aparición pintada y retiro en navegación hidratada por ancho/movimiento');
  }
  assert.equal(externalRequests.length,0,'Sin red externa de navegador');
  assert.equal(browserMessages.filter(item=>item.type==='pageerror'&&!(process.env.F12_NATIVE_SCOPE==='recovery'&&item.message.includes('Fallo ficticio'))).length,0,'Sin errores de página inesperados');
  assert.equal(browserMessages.filter(item=>/hydration|hydrated|did not match/i.test(item.message)).length,0,'Sin errores de hidratación');
}finally{
  await browser?.close();
  if(child.exitCode===null){if(process.platform==='win32')spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true});else child.kill('SIGTERM');}
  fs.writeFileSync(path.join(folder,'next.log'),log);
  fs.writeFileSync(path.join(folder,'native-results.json'),JSON.stringify({limitation:'Next real con páginas, gates, shell y panel ficticios; sin servicios ni autenticación.',results,browserMessages,externalRequests},null,2));
}
console.log(JSON.stringify({nativeCases:results.length,port,childPid:child.pid,stopped:true}));
