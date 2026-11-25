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
const child=spawn(process.execPath,[deps.resolve('next/dist/bin/next'),'dev',folder,'--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:folder,windowsHide:true,stdio:['ignore','pipe','pipe']});
let log='';for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{log+=data.toString();});
const results=[];let browser;
try{
  for(let tries=0;;tries++){
    if(child.exitCode!==null)throw Error(`Next terminó: ${log}`);
    try{const response=await fetch(base+'/studio/dashboard?delay=0');if(response.ok)break;}catch{/* arranque local */}
    if(tries>=60)throw Error('Next no inició');await new Promise(r=>setTimeout(r,500));
  }
  browser=await chromium.launch();
  for(const width of [390,1280]) for(const motion of process.env.F12_NATIVE_SCOPE==='fast'?['reduce','no-preference']:['reduce']){
    const page=await browser.newPage({viewport:{width,height:850},reducedMotion:motion});
    await page.addInitScript(()=>{
      window.statusSamples=[];
      const sample=()=>{const nodes=[...document.querySelectorAll('[role="status"]')].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');window.statusSamples.push({at:performance.now(),count:nodes.length,mounted:document.querySelectorAll('[data-loading-mounted]').length,shapes:[...document.querySelectorAll('[data-loading-shape]')].filter(n=>n.getClientRects().length).map(n=>n.dataset.loadingShape),activeTag:document.activeElement?.tagName});};
      new MutationObserver(sample).observe(document,{childList:true,subtree:true,attributes:true});
    });
    for(const route of process.env.F12_NATIVE_SCOPE?[]:['dashboard','embarques','tracking','clientes','cn','cobranzas','facturacion','crm','tracking/nuevo','tracking/DEMO','clientes/DTD-DEMO','facturacion/DEMO']){
      await page.goto(`${base}/studio/${route}?delay=900`,{waitUntil:'commit'});
      await page.locator('[data-loading-shape]:visible').first().waitFor({state:'visible'});
      assert.equal(await page.getByRole('status').count(),1);
      if(width===390 && ['dashboard','clientes','crm','tracking/DEMO','facturacion/DEMO'].includes(route))await page.screenshot({path:path.join(folder,`loading-${route.replaceAll('/','-')}-${width}.png`)});
      await page.locator('[data-native-content]').first().waitFor();
      assert.equal(await page.getByRole('status').count(),0);
      await page.locator('#native-shell').evaluate(el=>{el.dataset.preserved='yes';});
      const version=await page.locator('[data-version]').first().textContent();
      await page.getByRole('button',{name:'Recargar datos'}).click();
      assert.equal(await page.locator('[data-native-content]').first().isVisible(),true);
      assert.equal(await page.getByRole('status').count(),0);
      await page.waitForFunction(before=>document.querySelector('[data-version]')?.textContent!==before,version);
      assert.equal(await page.locator('#native-shell').getAttribute('data-preserved'),'yes');
      results.push({width,route,initial:'PASÓ',refresh:'PASÓ',maxStatus:await page.evaluate(()=>Math.max(0,...window.statusSamples.map(x=>x.count)))});
    }
    for(const modulo of process.env.F12_NATIVE_SCOPE&&process.env.F12_NATIVE_SCOPE!=='slots'?[]:['clientes','embarques']){
      await page.goto(`${base}/studio/${modulo}?delay=0`);
      await page.locator('[data-native-content]').first().waitFor();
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
      await page.locator('#native-shell').evaluate(el=>{el.dataset.preserved='yes';});
      await page.getByRole('link',{name:'Tracking',exact:true}).click();
      await page.waitForURL('**/studio/tracking?delay=900');
      await page.locator('[data-native-content="tracking"]').waitFor();
      assert.equal(await page.locator('#native-shell').getAttribute('data-preserved'),'yes');
      assert.equal(await page.getByRole('status').count(),0);
      results.push({width,navigation:'Link Next clientes → tracking',shellPreserved:true});
    }
    if(process.env.F12_NATIVE_SCOPE==='recovery'){
      await page.goto(base+'/studio/tracking?delay=80&error=1',{waitUntil:'commit'});
      await page.getByRole('alert').waitFor();
      assert.equal(await page.getByRole('status').count(),0);
      await page.getByRole('link',{name:'Volver a intentar'}).click();
      await page.locator('[data-native-content="tracking"]').waitFor();
      results.push({width,recovery:'error ficticio sustituye espera y enlace Next recupera contenido'});
    }
    await page.goto(base+'/studio');await page.waitForURL('**/studio/dashboard');
    await page.locator('[data-native-content="dashboard"]').waitFor();
    for(const delay of process.env.F12_NATIVE_SCOPE==='fast'?[0,80,240]:[0]){
    const cdp=await page.context().newCDPSession(page),paintFrames=[];
    await cdp.send('Page.enable');
    cdp.on('Page.screencastFrame',event=>{paintFrames.push({data:event.data,at:event.metadata.timestamp});void cdp.send('Page.screencastFrameAck',{sessionId:event.sessionId}).catch(()=>{});});
    await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
    const response=await page.goto(base+'/studio/tracking?delay='+delay,{waitUntil:'commit'});
    await page.locator('[data-native-content="tracking"]').waitFor();
    const html=await response.text();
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
      fs.writeFileSync(path.join(folder,`paint-${width}-${motion}-${delay}-${i}.png`),buffer);
      painted.push({at:captured.at*1000,visible});
    }
    const firstPaint=painted.find(sample=>sample.visible),firstAbsent=firstPaint?painted.find(sample=>sample.at>firstPaint.at&&!sample.visible):null;
    const fastLoadSamples=await page.evaluate(()=>window.statusSamples);
    results.push({width,motion,delay,ssrHiddenMount:/<div[^>]*hidden[^>]*data-loading-mounted/.test(html),fastLoadSamples,painted,duration:firstPaint&&firstAbsent?firstAbsent.at-firstPaint.at:null});
    if(firstPaint){assert.ok(firstAbsent,'Debe retirarse la espera pintada');assert.ok(firstAbsent.at-firstPaint.at>=180,'Desde el primer frame pintado hasta su retiro, al menos --dur');}
    await cdp.detach();
    }
    await page.screenshot({path:path.join(folder,`native-${width}.png`)});await page.close();
  }
}finally{
  await browser?.close();
  if(child.exitCode===null){if(process.platform==='win32')spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true});else child.kill('SIGTERM');}
  fs.writeFileSync(path.join(folder,'next.log'),log);
  fs.writeFileSync(path.join(folder,'native-results.json'),JSON.stringify({limitation:'Next real con páginas, gates, shell y panel ficticios; sin servicios ni autenticación.',results},null,2));
}
console.log(JSON.stringify({nativeCases:results.length,port,childPid:child.pid,stopped:true}));
