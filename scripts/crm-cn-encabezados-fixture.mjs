import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, statSync, readdirSync, } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);

const output=mkdtempSync(join(tmpdir(),'crm-cn-real-'));
const source='scripts/fixtures/crm-cn-encabezados.tsx';
const sha256=data=>createHash('sha256').update(data).digest('hex');
if(process.argv.includes('--compare')){
 const index=process.argv.indexOf('--compare');
 const paths=process.argv.slice(index+1,index+3).map(p=>join(resolve(p),'report.json'));
 const reports=paths.map(p=>JSON.parse(readFileSync(p,'utf8')));
 if(reports[0].results.length!==reports[1].results.length)throw Error('Cantidad de casos diferente');
 const differences=[],fullPageOverflow=[];
 reports[0].results.forEach((before,i)=>{
  const after=reports[1].results[i];
  for(const key of ['scenario','locale','acciones','extra','bandeja','viewportWidth','theme','density','cssZoom','title','subtitle','controls','keyboard'])if(JSON.stringify(before[key])!==JSON.stringify(after[key]))differences.push({case:after.capture,key});
  if(after.chinese)for(const key of ['font','color','platformFonts'])if(JSON.stringify(before.chinese[key])!==JSON.stringify(after.chinese[key]))differences.push({case:after.capture,key});
  if(after.clipped||after.subtitleClipped)differences.push({case:after.capture,key:'clipping'});
  const png=readFileSync(join(dirname(paths[1]),after.capture));
  if(sha256(png)!==after.pngSha256)differences.push({case:after.capture,key:'pngSha256'});
  if(png.readUInt32BE(16)!==after.viewportWidth)fullPageOverflow.push({case:after.capture,viewportWidth:after.viewportWidth,pngWidth:png.readUInt32BE(16),sameAsBase:before.pngWidth===after.pngWidth});
 });
 const comparison={sources:paths.map(path=>({path,sha256:sha256(readFileSync(path))})),casesEach:reports[0].results.length,differences,fullPageOverflow};
 const destination=join(output,'comparison.json');writeFileSync(destination,JSON.stringify(comparison,null,2));console.log('COMPARISON '+destination);
 if(differences.length)throw Error(JSON.stringify(differences));process.exit(0);
}
const mocks={
 'server-only':'export {};',
 'next/link':`import {createElement} from 'react'; export default function Link({prefetch,scroll,...props}){return createElement('a',props)}`,
 'next/image':`import {createElement} from 'react'; export default function Image({fill,unoptimized,priority,...props}){return createElement('img',props)}`,
 'next/navigation':`import {useSyncExternalStore} from 'react'; export function useSearchParams(){return new URLSearchParams(useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);return ()=>window.removeEventListener('fixture-url',cb)},()=>location.search,()=>''))}; export const usePathname=()=>new URLSearchParams(location.search).get('scenario')==='cn'?'/studio/cn':'/studio/crm'; export const useRouter=()=>({back(){window.__cerrar()},refresh(){},push(url){window.__fixturePush=url},replace(url){window.__fixtureReplace=url}}); export function notFound(){throw Error('notFound')}; export function redirect(){throw Error('redirect')};`,
 '@/app/studio/_components/ui/ToastProvider':`export const useToast=()=>({success(){},info(){},error(){},show(){}});`,

};
// Paneles fuera del escenario: los encabezados y sus consumidores se mantienen reales.
for(const name of ['ConvertLeadDrawer','LeadActionsButton','StageControl'])mocks['@/app/studio/(app)/crm/_components/'+name]=`export const ${name}=()=>null;`;
mocks['@/app/studio/(app)/bandeja/_components/pedidos']=`export async function pedirEnlaceSso(){throw Error('SSO bloqueado en fixture')};export async function reconciliarBandeja(){throw Error('Reconciliacion bloqueada')};`;
// Acciones sustituidas por rechazo local: ningún acceso a Supabase ni envío real.
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import {CrmCnFixture} from '/${source}';const replace=history.replaceState.bind(history);history.replaceState=(...a)=>{replace(...a);dispatchEvent(new Event('fixture-url'))};createRoot(document.getElementById('root')).render(React.createElement(CrmCnFixture));`;
const esbuildDir=readdirSync(join(root,'node_modules/.pnpm')).find(n=>n.startsWith('esbuild@'));
const {build}=require(join(root,'node_modules/.pnpm',esbuildDir,'node_modules/esbuild'));
const resolveSource=p=>{for(const ext of ['','.ts','.tsx','.js','.jsx','/index.ts','/index.tsx'])if(existsSync(p+ext)&&statSync(p+ext).isFile())return p+ext;throw Error('Fuente ausente: '+p)};
console.log('Bundle focal');
const bundled=await build({stdin:{contents:entry.replace("'/"+source+"'",JSON.stringify(join(root,source))),resolveDir:root,loader:'tsx'},bundle:true,write:false,format:'esm',platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"development"'},plugins:[{name:'fixture',setup(b){
b.onResolve({filter:/.*/},args=>{
const abs=args.path.startsWith('.')?resolve(args.resolveDir,args.path):args.path;
const normalized=abs.replaceAll('\\','/').replace(/\.[cm]?[tj]sx?$/,'');
const matched=Object.keys(mocks).find(k=>k===args.path||k.startsWith('@/')&&normalized.endsWith(k.slice(1)));
if(matched)return {path:matched,namespace:'fixture'};
if(args.path.endsWith('.css'))return {path:args.path,namespace:'css-vacio'};
if(args.path.startsWith('@/'))return {path:resolveSource(join(root,args.path.slice(2)))};
});
b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:mocks[a.path],loader:'js',resolveDir:root}));
b.onLoad({filter:/.*/,namespace:'css-vacio'},()=>({contents:'',loader:'js'}));
b.onLoad({filter:/\.[tj]sx?$/},args=>{
let text=readFileSync(args.path,'utf8');
if(process.argv.includes('--base')&&/(CrmPestanas|EncabezadoCn)\.tsx$/.test(args.path))text=execFileSync('git',['show','c9067214c:'+args.path.slice(root.length+1).replaceAll('\\','/')],{cwd:root,encoding:'utf8'});
if(/^['"]use server['"];?/m.test(text)){const names=[...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);text=names.map(n=>`export async function ${n}(){throw Error('Escritura bloqueada: ${n}')}`).join('\n')}
return {contents:text,loader:args.path.endsWith('tsx')?'tsx':'ts'};
});
}}]});
console.log('Bundle listo');if(process.argv.includes('--prepare')){writeFileSync(join(output,'prepare.json'),JSON.stringify({head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),bundleSha256:sha256(bundled.outputFiles[0].contents),bytes:bundled.outputFiles[0].contents.length,source,base:process.argv.includes('--base')},null,2));console.log('PREPARE '+join(output,'prepare.json'));process.exit(0)}
const {createServer: httpServer}=await import('node:http');
const http=httpServer((req,res)=>{if(req.url==='/fixture-entry.tsx'){res.setHeader('Content-Type','text/javascript');return res.end(bundled.outputFiles[0].text)}const rel=req.url.split('?')[0];if(rel!=='/'){const file=join(root,rel);if(existsSync(file)&&statSync(file).isFile()){res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':'text/plain');return res.end(readFileSync(file))}res.statusCode=404;return res.end()};res.setHeader('Content-Type','text/html');res.end(htmlPage)});
const htmlPage=`<!doctype html><html><head><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>@font-face{font-family:FixtureNunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}@font-face{font-family:FixtureSora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}.studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}body{margin:0}</style></head><body class="studio-sys"><div id="root"></div><script type="module" src="/fixture-entry.tsx"></script></body></html>`;
await new Promise(r=>http.listen(0,'127.0.0.1',r));
const server={resolvedUrls:{local:[`http://127.0.0.1:${http.address().port}/`]},close:()=>new Promise(r=>http.close(r))};
console.log(server.resolvedUrls.local[0]);
try{
 const {chromium,expect}=await import('@playwright/test');const browser=await chromium.launch({headless:true});
 try {
 const page=await browser.newPage();const results=[];const errors=[];await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(server.resolvedUrls.local[0]).origin?route.continue():route.abort());
 const cdp=await page.context().newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');
 page.on('pageerror',e=>errors.push(e.message));
 const scenarios=[{scenario:'embudos'},{scenario:'embudos',extra:'true'},{scenario:'embudos',bandeja:'false'},{scenario:'bandeja'},{scenario:'slot'},...['es-VE','zh-CN'].flatMap(locale=>['true','false'].map(acciones=>({scenario:'cn',locale,acciones})))];
 const cases=[];
 for(const viewportWidth of (process.argv.includes('--focal')?[320]:[1280,390,320]))for(const theme of (process.argv.includes('--focal')?['light']:['light','dark']))for(const density of (process.argv.includes('--focal')?['compact']:['comfortable','compact','ultra'])){
   if(process.argv.includes('--remaining')&&viewportWidth===320&&theme==='light'&&density==='compact')continue;
   cases.push({viewportWidth,theme,density,cssZoom:1});
 }
 if(process.argv.includes('--remaining'))for(const theme of ['light','dark'])cases.push({viewportWidth:1280,theme,density:'compact',cssZoom:2});
 for(const {viewportWidth,theme,density,cssZoom} of cases)for(const scenario of scenarios){
 const query=new URLSearchParams(scenario);query.set('fixture','preservado');
 await page.setViewportSize({width:viewportWidth,height:900});await page.goto(server.resolvedUrls.local[0]+'?'+query);
 await page.evaluate(({theme,density,cssZoom})=>{document.body.dataset.theme=theme;document.body.dataset.density=density;document.body.style.zoom=String(cssZoom)}, {theme,density,cssZoom});
 await page.evaluate(()=>document.fonts.ready);
 const actualViewport=await page.evaluate(()=>({innerWidth,innerHeight,devicePixelRatio,visualViewportWidth:visualViewport.width,visualViewportScale:visualViewport.scale,bodyLayoutWidth:document.body.clientWidth}));expect(actualViewport.innerWidth).toBe(viewportWidth);
 const h=page.locator('h1');await expect(h).toHaveCount(1);
 await page.evaluate(()=>document.fonts.ready);
 const metrics=await h.evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {title:e.textContent.trim(),size:s.fontSize,headingWidth:r.width,headingHeight:r.height,clipped:e.scrollWidth>e.clientWidth+1}});
 if(scenario.scenario!=='bandeja')expect(metrics.size).toBe(process.argv.includes('--base')||density==='comfortable'?'30px':density==='compact'?'26px':'24px');
 const expectedTitle=scenario.scenario==='bandeja'?'CRM':scenario.scenario==='cn'?null:'CRM.';if(expectedTitle)await expect(h).toHaveText(expectedTitle);
 let chinese=null;
 if(scenario.scenario==='cn'){
   const suffix=h.locator('span');await expect(suffix).toHaveText('中国');
   chinese=await suffix.evaluate(e=>{const probe=document.createElement('span');probe.style.color='var(--ink-soft)';document.body.appendChild(probe);const expectedColor=getComputedStyle(probe).color;probe.remove();return {font:getComputedStyle(e).fontFamily,color:getComputedStyle(e).color,expectedColor}});expect(chinese.font).toContain('Noto Sans SC');expect(chinese.color).toBe(chinese.expectedColor);
   const {root:documentNode}=await cdp.send('DOM.getDocument');const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:documentNode.nodeId,selector:'h1 span'});
   chinese.platformFonts=(await cdp.send('CSS.getPlatformFontsForNode',{nodeId})).fonts;
   expect(chinese.platformFonts.some(f=>f.familyName==='Noto Sans SC'&&f.glyphCount>=2)).toBe(true);
   const buttons=page.getByRole('button');expect(await buttons.count()).toBe(scenario.acciones==='true'?4:3);
   await buttons.nth(1).click();expect(await page.evaluate(()=>window.__fixtureReplace)).toContain('lang=cn');expect(await page.evaluate(()=>window.__fixtureReplace)).toContain('fixture=preservado');
   if(scenario.acciones==='true'){await buttons.last().click();expect(await page.evaluate(()=>window.__fixtureReplace)).toContain('view=create')}
 }else{
   const tabs=page.getByRole('tab');expect(await tabs.count()).toBe(scenario.bandeja==='false'?1:2);
   if(scenario.bandeja!=='false'){await tabs.nth(scenario.scenario==='bandeja'?0:1).click();expect(await page.evaluate(()=>window.__fixturePush)).toBe(scenario.scenario==='bandeja'?'/studio/crm':'/studio/bandeja')}
   if(scenario.extra==='true'){await expect(page.getByText('Conectado',{exact:true})).toBeVisible();await expect(page.getByText(/Último sync:/)).toBeVisible()}
   if(scenario.scenario==='slot'){await expect(page.locator('strong')).toHaveText('enfasis conservado');await page.getByRole('button',{name:'Accion ficticia'}).click();expect(await page.locator('body').getAttribute('data-callback')).toBe('ejecutado')}
 }
 const headerText=await h.evaluate(e=>e.closest('header')?.textContent??e.parentElement.textContent);
 const layout=await h.evaluate(e=>{const header=e.closest('header')??e.parentElement.parentElement,p=e.parentElement.querySelector('p');return {subtitle:p?.textContent??null,subtitleHeight:p?.getBoundingClientRect().height??null,subtitleClipped:p?p.scrollWidth>p.clientWidth+1:false,headerRight:header.getBoundingClientRect().right}});
 const controls=await page.locator('button,a[href]').evaluateAll(nodes=>nodes.map(e=>({text:e.textContent.trim(),role:e.getAttribute('role'),href:e.getAttribute('href')})));
 const keyboard=[];await page.locator('body').click({position:{x:1,y:1}});
 const expectedButtons=await page.getByRole('button').count();
 for(let i=0;i<Math.max(12,expectedButtons*2+3);i++){await page.keyboard.press('Tab');const label=await page.evaluate(()=>document.activeElement?.matches('button,a[href]')?document.activeElement.textContent.trim():null);if(label&&!keyboard.includes(label))keyboard.push(label)}
 if(scenario.scenario==='cn')for(const control of controls)expect(keyboard).toContain(control.text);
 await page.evaluate(()=>scrollTo(0,0));
 const capture=`${scenario.scenario}-${scenario.extra??'sin-extra'}-${scenario.bandeja??'ambas'}-${scenario.locale??'es-VE'}-${scenario.acciones??'na'}-${viewportWidth}-${theme}-${density}-csszoom${cssZoom}.png`;
 const bytes=await page.screenshot({path:join(output,capture),fullPage:true});
 results.push({viewportWidth,...actualViewport,theme,density,cssZoom,zoomTechnique:'CSS body.style.zoom; no es zoom nativo del navegador',...scenario,...metrics,...layout,chinese,headerText,controls,keyboard,capture,pngWidth:bytes.readUInt32BE(16),pngHeight:bytes.readUInt32BE(20),pngSha256:sha256(bytes)});
 }
 writeFileSync(join(output,'report.json'),JSON.stringify({head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),hashes:Object.fromEntries([source,'scripts/crm-cn-encabezados-fixture.mjs',...['crm/_components/CrmPestanas.tsx','cn/_components/EncabezadoCn.tsx','crm/_components/KommoClient.tsx','bandeja/_components/BandejaClient.tsx'].map(p=>'app/studio/(app)/'+p)].map(f=>[f,sha256(process.argv.includes('--base')&&/(CrmPestanas|EncabezadoCn)\.tsx$/.test(f)?execFileSync('git',['show','c9067214c:'+f],{cwd:root}):readFileSync(join(root,f)))])),base:process.argv.includes('--base'),results,errors},null,2));console.log('REPORT '+join(output,'report.json'));expect(errors).toEqual([]);expect(results.every(r=>!r.clipped)).toBe(true);

 }finally{await browser.close()}
}finally{await server.close()}
