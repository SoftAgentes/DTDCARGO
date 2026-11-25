import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {dirname,join} from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';
const root=process.cwd(),require=createRequire(import.meta.url),out=join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia','task_49043aaf80f5');mkdirSync(out,{recursive:true});
const measured=['scripts/fixtures/proveedores-paneles.tsx','scripts/proveedores-paneles-fixture.mjs','app/studio/(app)/proveedores/_components/PanelesProveedor.module.css',...['OrderSignalDrawer','PackingListDrawer','ProviderLinkDrawer','ScorecardTab','ServiceRequestDrawer','SupplierClaimDrawer','SupplierDrawer'].map(n=>`app/studio/(app)/proveedores/_components/${n}.tsx`),'app/studio/_components/ui/drawer/DrawerShell.tsx','app/studio/_components/ui/drawer/useDialogA11y.ts','app/studio/tokens.css','app/studio/studio.css',...['nunito-sans','sora','jetbrains-mono'].map(n=>`lib/font-files/${n}-latin-wght.woff2`)];
const hashes=Object.fromEntries(measured.map(f=>[f,createHash('sha256').update(readFileSync(join(root,f))).digest('hex')]));
if(process.argv.includes('--types-only')){
 const ts=require('typescript');const config=ts.readConfigFile(join(root,'tsconfig.json'),ts.sys.readFile);const parsed=ts.parseJsonConfigFileContent(config.config,ts.sys,root);
 const files=measured.filter(f=>f.endsWith('.tsx'));const program=ts.createProgram([...files,require.resolve("next/types/global.d.ts")],{...parsed.options,noEmit:true,incremental:false});
 const diagnostics=files.flatMap(f=>{const sf=program.getSourceFile(join(root,f));return [...program.getSyntacticDiagnostics(sf),...program.getSemanticDiagnostics(sf)];});
 console.log(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCurrentDirectory:()=>root,getCanonicalFileName:f=>f,getNewLine:()=>"\n"}));
 writeFileSync(join(out,'typescript.json'),JSON.stringify({sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),hashes,files,diagnostics:diagnostics.length},null,2));process.exit(diagnostics.length?1:0);
}
const base=process.argv.includes('--base');const {createServer}=await import(pathToFileURL(require.resolve('vite',{paths:[dirname(require.resolve('vitest/package.json'))]})));
const mock=`export const useSearchParams=()=>new URLSearchParams(location.search);export const usePathname=()=>"/studio/proveedores";export const useRouter=()=>({refresh(){},push(){}}); export const useToast=()=>({success(){},error(){}});`;
const server=await createServer({root,configFile:false,appType:"custom",define:{"process.env":"{}"},optimizeDeps:{noDiscovery:true,include:["react","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime"]},css:{postcss:{plugins:[]}},resolve:{alias:{'@':root}},esbuild:{jsx:'automatic'},plugins:[{name:'ficticio',enforce:'pre',resolveId(id){if(id==='next/navigation'||id.replaceAll('\\','/').endsWith('/app/studio/_components/ui/ToastProvider'))return '\0mock';},load(id){if(id==='\0mock')return mock;if(id.startsWith(root.replaceAll('\\','/'))&&/\.[tj]sx?$/.test(id)){let s=readFileSync(id,'utf8');if(s.includes('"use server"')||s.includes("'use server'")){return [...s.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)].map(m=>`export async function ${m[1]}(...args){window.__calls=(window.__calls||0)+1;window.__payload=args;return await new Promise(resolve=>window.__resolve=resolve)}`).join('\n');}if(base&&id.includes('/proveedores/_components/')){try{s=execFileSync('git',['show','c69217d38:'+id.slice(root.length+1)],{encoding:'utf8'});}catch{}}return s;}}}],server:{host:'127.0.0.1',port:0}});
try{await server.listen();const url=server.resolvedUrls.local[0];server.middlewares.use((req,res,next)=>{if(req.url.startsWith('/banco')){res.setHeader('Content-Type','text/html');res.end('<html><head><style>:root{--font-archivo:"Nunito Sans";--font-archivo-black:Sora}body{margin:0}*,*:before,*:after{box-sizing:border-box}@font-face{font-family:"Nunito Sans";src:url(/lib/font-files/nunito-sans-latin-wght.woff2)}@font-face{font-family:Sora;src:url(/lib/font-files/sora-latin-wght.woff2)}@font-face{font-family:"JetBrains Mono";src:url(/lib/font-files/jetbrains-mono-latin-wght.woff2)}</style></head><body class="studio-sys studio"><div id="root"></div><script type="module" src="/scripts/fixtures/proveedores-paneles.tsx"></script></body></html>');}else next()});
const {chromium,expect}=require('@playwright/test'),browser=await chromium.launch(),results=[],errors=[];try{const page=await browser.newPage({hasTouch:true});page.on('console',m=>{if(m.type()==='error')console.log(m.text())});page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
for(const width of [320,390,1280])for(const theme of ['light','dark'])for(const kind of ['Packing','Signal','Link','Supplier','Claim','Service','Score']){
await page.setViewportSize({width,height:800});await page.goto(url+'banco?kind='+kind);await page.locator('#abrir').click();await page.locator('body').evaluate((e,t)=>e.dataset.theme=t,theme);if(kind==='Score')await page.getByRole('button',{name:/Proveedor ficticio/}).click();const panel=page.getByRole('dialog').last();await expect(panel).toBeVisible();await page.evaluate(()=>document.fonts.ready);
console.log('Medido',base?'base':'candidato',kind,width,theme);const measure=await panel.evaluate(e=>({width:e.getBoundingClientRect().width,overflow:e.scrollWidth>e.clientWidth,inputs:[...e.querySelectorAll('input:not([type=hidden]),select,textarea,footer button')].filter(n=>n.getBoundingClientRect().width&&n.getBoundingClientRect().right>e.getBoundingClientRect().right+1).map(n=>n.id||n.textContent)}));
if(kind==='Packing'&&!base) {
 const region=panel.getByRole('region'),table=region.getByRole('table'),rows=table.getByRole('row');
 await expect(table.getByRole('columnheader')).toHaveText(['Art\u00edculo','Cajas','Uds','Precio','Monto','Kg','CBM']);
 // Or\u00e1culo independiente: dos filas de 3 unidades a 5, 1,25 kg y 0,321 m\u00b3.
 await expect(rows.nth(1).getByRole('cell')).toHaveText([/Art\u00edculo ficticio/, '1','3','$5,00','$15,00','1,25','0,321']);
 await expect(rows.nth(2).getByRole('cell')).toHaveText([/Art\u00edculo ficticio/, '1','3','$5,00','$15,00','1,25','0,321']);
 await expect(rows.last().getByRole('cell')).toHaveText(['2','6','','$30,00','2,50','0,642']);
 const visibleColumn=async(index)=>region.evaluate((e,i)=>{const box=e.getBoundingClientRect();return [...e.querySelectorAll('[role=row]')].every(row=>{const cell=row.children[i];if(!cell)return false;const r=cell.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(cell);return r.left>=box.left-1&&r.right<=box.right+1&&[...range.getClientRects()].every(t=>t.left>=box.left-1&&t.right<=box.right+1)});},index);
 await expect.poll(()=>visibleColumn(0)).toBe(true);
 await page.screenshot({path:join(out,`primera-${width}-${theme}.png`)});
 await region.focus();for(let i=0;i<35;i++)await page.keyboard.press('ArrowRight');
 await expect.poll(()=>visibleColumn(6)).toBe(true);await expect(region).toBeFocused();
 await page.screenshot({path:join(out,`ultima-${width}-${theme}.png`)});
 await region.evaluate(e=>e.scrollLeft=0);await region.hover();await page.mouse.wheel(1400,0);
 await expect.poll(()=>visibleColumn(6)).toBe(true);
 if(width<640){
  await region.evaluate(e=>e.scrollLeft=0);
  const cdp=await page.context().newCDPSession(page);const box=await region.boundingBox();
  const x=box.x+box.width-15,y=box.y+65;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*18,y}]});await new Promise(r=>setTimeout(r,20));}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(()=>region.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
  // Segundo gesto si la tabla requiere m\u00e1s de una pasada.
  for(let pass=0;pass<3&&!await visibleColumn(6);pass++){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*18,y}]});await new Promise(r=>setTimeout(r,20));}
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await expect.poll(()=>visibleColumn(6)).toBe(true);await cdp.detach();measure.touch='CDP touchStart/move/end, sin scroll program\u00e1tico durante gesto';
 }
 measure.firstColumn=true;measure.lastColumn=true;measure.totals={amount:30,weight:2.5,cbm:.642};
}
if(kind==='Score'){await panel.getByRole('button',{name:/Registrar recepción/}).click();await expect(page.getByRole('dialog')).toHaveCount(2);await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(1);measure.capture=true;}
await page.keyboard.press('Tab');measure.focusInside=await panel.evaluate(e=>e.contains(document.activeElement));await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);measure.escape=true;results.push({kind,viewport:width,theme,...measure});}
for(const query of ['Packing&empty=1','Link&empty=1','Link&inactive=1']){await page.goto(url+'banco?kind='+query);await page.locator('#abrir').click();await expect(page.getByRole('dialog')).toBeVisible();if(query==='Packing&empty=1'){const rows=page.getByRole('table').getByRole('row');await expect(rows.nth(1)).toContainText('El proveedor no');await expect(rows.last().getByRole('cell')).toHaveText(['0','0','','$0,00','0,00','0,000']);}results.push({state:query,visible:true});}
if(!base)for(const kind of ['Signal','Link']){await page.goto(url+'banco?kind='+kind);await page.locator('#abrir').click();const panel=page.getByRole('dialog');const submit=panel.locator('footer button[type=submit]');await submit.click();await page.waitForFunction(()=>window.__resolve);await expect(submit).toBeDisabled();await page.keyboard.press('Escape');await expect(panel).toBeVisible();await page.evaluate(()=>window.__resolve({error:'Error ficticio'}));await expect(panel.getByText('Error ficticio')).toBeVisible();await submit.click();await page.waitForFunction(()=>window.__calls===2);await page.evaluate(()=>window.__resolve({ok:true,active:false}));if(kind==='Signal')await expect(panel).toHaveCount(0);else await expect(panel.getByRole('button',{name:'Reactivar link'})).toBeVisible();results.push({kind,scenario:'pending-error-exito',passed:true});}
if(!base){expect(results.filter(r=>r.overflow||r.inputs?.length||r.lastColumn===false)).toEqual([]);}
writeFileSync(join(out,base?'baseline.json':'candidato.json'),JSON.stringify({sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),hashes,base,results,errors},null,2));console.log(JSON.stringify({out,count:results.length,errors,recortes:results.filter(r=>r.overflow||r.inputs?.length||r.lastColumn===false)}));expect(errors).toEqual([]);
}finally{await browser.close()}}finally{await server.close()}
