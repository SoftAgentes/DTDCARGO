import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, statSync, readdirSync, } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);

const output=mkdtempSync(join(tmpdir(),'clientes-real-'));
const source='scripts/fixtures/listados-encabezados.tsx';
const sha256=data=>createHash('sha256').update(data).digest('hex');
// Ratificar evidencia anterior sin modificar el reporte ni las capturas originales.
if(process.argv.includes('--ratify')){
 const directory=resolve(process.argv[process.argv.indexOf('--ratify')+1]);
 const reportPath=join(directory,'report.json');const original=readFileSync(reportPath);
 const report=JSON.parse(original);const expected=[];
 for(const viewportWidth of [1280,390,320])for(const theme of ['light','dark'])for(const density of ['comfortable','compact','ultra'])for(const listado of ['clientes','embarques'])expected.push({viewportWidth,theme,density,listado});
 if(report.results.length!==expected.length)throw Error('Se requieren los 36 registros originales');
 const results=expected.map((scenario,index)=>{
  const row=report.results[index];
  for(const key of ['theme','density','listado'])if(row[key]!==scenario[key])throw Error(`Orden inesperado: ${index}/${key}`);
  const capture=`${scenario.listado}-${scenario.viewportWidth}-${scenario.theme}-${scenario.density}.png`;
  const png=readFileSync(join(directory,capture));
  if(png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||png.subarray(12,16).toString()!=='IHDR')throw Error(`PNG inválido: ${capture}`);
  const pngWidth=png.readUInt32BE(16),pngHeight=png.readUInt32BE(20);
  if(pngWidth<scenario.viewportWidth||pngHeight<900)throw Error(`Dimensiones inesperadas: ${capture}: ${pngWidth}x${pngHeight}`);
  const {width:headingWidth,height:headingHeight,...metrics}=row;
  return {...scenario,...metrics,headingWidth,headingHeight,capture,capturePath:join(directory,capture),pngWidth,pngHeight,pngSha256:sha256(png),originalRecordIndex:index,fullPageExceedsConfiguredViewport:pngWidth>scenario.viewportWidth};
 });
 const ratification={sourceReport:reportPath,sourceReportSha256:sha256(original),sourceHead:report.head,sourceHashes:report.hashes,base:report.base,ratificationHead:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),provenance:'Orden del runner original + nombre de captura + dimensiones PNG IHDR; window.innerWidth no fue registrado originalmente',results};
 const destination=join(output,'ratification.json');writeFileSync(destination,JSON.stringify(ratification,null,2));
 if(sha256(readFileSync(reportPath))!==ratification.sourceReportSha256)throw Error('El original cambió');
 console.log('RATIFICATION '+destination);process.exit(0);
}
const mocks={
 'server-only':'export {};',
 'next/link':`import {createElement} from 'react'; export default function Link({prefetch,scroll,...props}){return createElement('a',props)}`,
 'next/image':`import {createElement} from 'react'; export default function Image({fill,unoptimized,priority,...props}){return createElement('img',props)}`,
 'next/navigation':`import {useSyncExternalStore} from 'react'; export function useSearchParams(){return new URLSearchParams(useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);return ()=>window.removeEventListener('fixture-url',cb)},()=>location.search,()=>''))}; export const usePathname=()=>'/studio/clientes'; export const useRouter=()=>({back(){window.__cerrar()},refresh(){},push(url){window.__fixturePush=url},replace(){}}); export function notFound(){throw Error('notFound')}; export function redirect(){throw Error('redirect')};`,
 '@/app/studio/_components/ui/ToastProvider':`export const useToast=()=>({success(){},info(){},error(){},show(){}});`,

};
for(const [path,name] of [['clientes/_components/ClientDrawer','ClientDrawer'],['embarques/_components/ShipmentDetailDrawer','ShipmentDetailDrawer'],['embarques/_components/AsistenteBorrado','AsistenteBorrado'],['embarques/_components/FacturarContenedor','FacturarContenedor']])mocks['@/app/studio/(app)/'+path]=`export const ${name}=()=>null;`;
mocks['@/app/studio/(app)/tracking/[id]/_components/ClienteDelEmbarque']=`export {esSinCliente} from '${(join(root,'app/studio/(app)/tracking/[id]/_components/cliente-identidad.ts')).replaceAll('\\','/')}';`;
// Acciones sustituidas por rechazo local: ningún acceso a Supabase ni envío real.
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import {ListadosFixture} from '/${source}';const replace=history.replaceState.bind(history);history.replaceState=(...a)=>{replace(...a);dispatchEvent(new Event('fixture-url'))};createRoot(document.getElementById('root')).render(React.createElement(ListadosFixture));`;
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
if(process.argv.includes('--base')&&/(ClientsClient|EmbarquesClient)\.tsx$/.test(args.path))text=execFileSync('git',['show','e4a9e8168:'+args.path.slice(root.length+1).replaceAll('\\','/')],{cwd:root,encoding:'utf8'});
if(/^['"]use server['"];?/m.test(text)){const names=[...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);text=names.map(n=>`export async function ${n}(){throw Error('Escritura bloqueada: ${n}')}`).join('\n')}
return {contents:text,loader:args.path.endsWith('tsx')?'tsx':'ts'};
});
}}]});
console.log('Bundle listo');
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
 page.on('pageerror',e=>errors.push(e.message));
 const focalWidth=process.argv.includes('--viewport')?Number(process.argv[process.argv.indexOf('--viewport')+1]):1280;
 if(![1280,390,320].includes(focalWidth))throw Error('Viewport focal inválido');
 for(const viewportWidth of (process.argv.includes('--focal')?[focalWidth]:[1280,390,320]))for(const theme of (process.argv.includes('--focal')?['light']:['light','dark']))for(const density of (process.argv.includes('--focal')?['comfortable']:['comfortable','compact','ultra']))for(const listado of (process.argv.includes('--focal')?['clientes']:['clientes','embarques'])){
 await page.setViewportSize({width:viewportWidth,height:900});await page.goto(server.resolvedUrls.local[0]+'?listado='+listado);
 const actualViewport=await page.evaluate(()=>({innerWidth:window.innerWidth,innerHeight:window.innerHeight,devicePixelRatio:window.devicePixelRatio}));
 expect(actualViewport.innerWidth).toBe(viewportWidth);
 await page.evaluate(({theme,density})=>{document.body.dataset.theme=theme;document.body.dataset.density=density}, {theme,density});
 await page.waitForTimeout(200);await page.evaluate(()=>document.fonts.ready);
 const h=page.locator('h1');await expect(h).toHaveCount(1);
 await expect(h).toHaveText(listado==='clientes'?'Clientes.':'Embarques.');
 const metrics=await h.evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {title:e.textContent.trim(),size:s.fontSize,line:s.lineHeight,headingWidth:r.width,headingHeight:r.height,clipped:e.scrollWidth>e.clientWidth+1}});
 expect(metrics.size).toBe(process.argv.includes('--base')||density==='comfortable'?'30px':density==='compact'?'26px':'24px');
 const layout=await h.evaluate(e=>{const p=e.parentElement.querySelector('p'),r=p.getBoundingClientRect();return {subtitle:p.textContent.trim().replace(/\s+/g,' '),subtitleHeight:r.height,subtitleWidth:r.width,subtitleClipped:p.scrollWidth>p.clientWidth+1,headerOverflow:(e.closest('header')||e.parentElement.parentElement).getBoundingClientRect().right>innerWidth+1}});
 const seen=new Set();await page.locator('body').click({position:{x:1,y:1}});
 for(let i=0;i<45;i++){await page.keyboard.press('Tab');const label=await page.evaluate(()=>{const e=document.activeElement;return e?.matches('button,a[href]')?(e.getAttribute('aria-label')||e.textContent.trim()):null});if(label)seen.add(label)}
 const keyboard=[...seen];
 if(listado==='clientes'){expect(keyboard).toContain('+ Nuevo cliente');expect(keyboard).toContain('Exportar');expect(keyboard).toContain('Mantenimiento')}
 const capture=`${listado}-${viewportWidth}-${theme}-${density}.png`;
 const captureBytes=await page.screenshot({path:join(output,capture),fullPage:true});
 results.push({viewportWidth,...actualViewport,theme,density,listado,...metrics,...layout,keyboard,capture,pngWidth:captureBytes.readUInt32BE(16),pngHeight:captureBytes.readUInt32BE(20),pngSha256:sha256(captureBytes)});
 }
 writeFileSync(join(output,'report.json'),JSON.stringify({hashes:Object.fromEntries([source,'scripts/listados-encabezados-fixture.mjs','app/studio/tokens.css','app/studio/studio.css',...['clientes/_components/ClientsClient.tsx','embarques/_components/EmbarquesClient.tsx'].map(p=>'app/studio/(app)/'+p)].map(f=>[f,createHash('sha256').update(process.argv.includes('--base')&&/(ClientsClient|EmbarquesClient)\.tsx$/.test(f)?execFileSync('git',['show','e4a9e8168:'+f]):readFileSync(join(root,f))).digest('hex')])),base:process.argv.includes('--base'),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),results,errors},null,2));console.log('REPORT '+join(output,'report.json'));expect(errors).toEqual([]);expect(results.every(r=>!r.clipped&&!r.subtitleClipped)).toBe(true);if(!process.argv.includes('--base'))expect(results.every(r=>!r.headerOverflow)).toBe(true);
 }finally{await browser.close()}
}finally{await server.close()}
