import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, statSync, readdirSync, } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);

const output=mkdtempSync(join(tmpdir(),'clientes-tabla-'));
const source='scripts/fixtures/clientes-tabla.tsx';
const sha256=data=>createHash('sha256').update(data).digest('hex');
const mocks={
 'server-only':'export {};',
 'next/link':`import {createElement} from 'react'; export default function Link({prefetch,scroll,...props}){return createElement('a',props)}`,
 'next/image':`import {createElement} from 'react'; export default function Image({fill,unoptimized,priority,...props}){return createElement('img',props)}`,
 'next/navigation':`import {useSyncExternalStore} from 'react'; export function useSearchParams(){return new URLSearchParams(useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);window.addEventListener('popstate',cb);return ()=>{window.removeEventListener('fixture-url',cb);window.removeEventListener('popstate',cb)}},()=>location.search,()=>''))}; export function usePathname(){return useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);window.addEventListener('popstate',cb);return ()=>{window.removeEventListener('fixture-url',cb);window.removeEventListener('popstate',cb)}},()=>location.pathname,()=>'/studio/clientes')}; const router={back(){history.back()},refresh(){},push(url){history.pushState({},'',url);dispatchEvent(new Event('fixture-url'))},replace(url){history.replaceState({},'',url);dispatchEvent(new Event('fixture-url'))}};export const useRouter=()=>router; export function notFound(){throw Error('notFound')}; export function redirect(){throw Error('redirect')};`,
 '@/app/studio/_components/ui/ToastProvider':`export const useToast=()=>({success(text,opts){window.__success??=[];window.__success.push(text);if(opts?.link){const a=document.createElement('a');a.textContent=opts.link.label;a.href=opts.link.href;document.getElementById('toast').replaceChildren(a)}},info(){},error(){},show(){}});`,

};
for(const [path,name] of [['embarques/_components/ShipmentDetailDrawer','ShipmentDetailDrawer'],['embarques/_components/AsistenteBorrado','AsistenteBorrado'],['embarques/_components/FacturarContenedor','FacturarContenedor']])mocks['@/app/studio/(app)/'+path]=`export const ${name}=()=>null;`;
mocks['@/app/studio/(app)/tracking/[id]/_components/ClienteDelEmbarque']=`export {esSinCliente} from '${(join(root,'app/studio/(app)/tracking/[id]/_components/cliente-identidad.ts')).replaceAll('\\','/')}';`;
// Acciones resueltas en memoria; sin acceso a DB ni servicios externos.
const entry=`import React from 'react';import {hydrateRoot} from 'react-dom/client';import {ListadosFixture} from '/${source}';const replace=history.replaceState.bind(history);history.replaceState=(...a)=>{replace(...a);dispatchEvent(new Event('fixture-url'))};hydrateRoot(document.getElementById('root'),React.createElement(ListadosFixture));`;
const esbuildDir=readdirSync(join(root,'node_modules/.pnpm')).find(n=>n.startsWith('esbuild@'));
const {build}=require(join(root,'node_modules/.pnpm',esbuildDir,'node_modules/esbuild'));
const resolveSource=p=>{for(const ext of ['','.ts','.tsx','.js','.jsx','/index.ts','/index.tsx'])if(existsSync(p+ext)&&statSync(p+ext).isFile())return p+ext;throw Error('Fuente ausente: '+p)};
console.log('Bundle focal');
const buildOptions={stdin:{contents:entry.replace("'/"+source+"'",JSON.stringify(join(root,source))),resolveDir:root,loader:'tsx'},bundle:true,write:false,format:'esm',platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"development"'},plugins:[{name:'fixture',setup(b){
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
if((process.argv.includes('--base')||process.argv.includes('--warning-base'))&&/(ClientsClient|ClientDrawer)\.tsx$/.test(args.path))text=execFileSync('git',['show',(process.argv.includes('--warning-base')?'d8f807b2f:':'dde7ed6a7:')+args.path.slice(root.length+1).replaceAll('\\','/')],{cwd:root,encoding:'utf8'});
if(/^['"]use server['"];?/m.test(text)){const names=[...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);text=names.map(n=>`export async function ${n}(...args){if(['createClientAction','updateClientAction'].includes('${n}')){window.__calls??=[];window.__calls.push({action:'${n}',name:args.at(-1)?.get('name')});await new Promise(r=>setTimeout(r,80));return window.__results?.length?window.__results.shift():{ok:true,createdMarkbox:'DTD-8001',...(window.__result||{})};}throw Error('Escritura bloqueada: ${n}')}`).join('\n')}
return {contents:text,loader:args.path.endsWith('tsx')?'tsx':'ts'};
});
}}]};const bundled=await build(buildOptions);
console.log('Bundle listo');
const {createServer: httpServer}=await import('node:http');
// Solo recursos concretos usados por este HTML; ninguna ruta HTTP resuelve archivos arbitrarios.
const publicResources = new Map([
 ['/app/studio/tokens.css', {file:join(root,'app/studio/tokens.css'),type:'text/css'}],
 ['/app/studio/studio.css', {file:join(root,'app/studio/studio.css'),type:'text/css'}],
 ['/app/studio/(app)/clientes/_components/clientes-tabla.css', {file:join(root,'app/studio/(app)/clientes/_components/clientes-tabla.css'),type:'text/css'}],
 ['/lib/font-files/nunito-sans-latin-wght.woff2', {file:join(root,'lib/font-files/nunito-sans-latin-wght.woff2'),type:'font/woff2'}],
 ['/lib/font-files/sora-latin-wght.woff2', {file:join(root,'lib/font-files/sora-latin-wght.woff2'),type:'font/woff2'}],
]);
const syntheticRoutes = new Set(['/', '/studio/clientes', '/studio/clientes/ficha/DTD-0000', '/studio/clientes/ficha/DTD-8002']);
const http=httpServer((req,res)=>{
 const route=(req.url??'').split('?')[0];
 if(req.method==='GET'){
  if(route==='/fixture-entry.tsx'){res.setHeader('Content-Type','text/javascript; charset=utf-8');return res.end(bundled.outputFiles[0].text)}
  const resource=publicResources.get(route);
  if(resource){res.setHeader('Content-Type',resource.type);return res.end(readFileSync(resource.file))}
  if(syntheticRoutes.has(route)){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(htmlPage)}
 }
 res.statusCode=404;res.end();
});
const ssr=await build({...buildOptions,stdin:{contents: `export {ListadosFixture} from ${JSON.stringify(join(root,source))}`,resolveDir:root,loader:'tsx'},platform:'node',packages:'external'});
const {symlinkSync}=await import('node:fs');symlinkSync(join(root,'node_modules'),join(output,'node_modules'),'junction');writeFileSync(join(output,'ssr.mjs'),ssr.outputFiles[0].text);const {pathToFileURL}=await import('node:url');const {ListadosFixture}=await import(pathToFileURL(join(output,'ssr.mjs')));const {renderToString}=await import('react-dom/server');const React=await import('react');const html=renderToString(React.createElement(ListadosFixture));
const htmlPage=`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css"><link rel="stylesheet" href="/app/studio/(app)/clientes/_components/clientes-tabla.css"><style>@font-face{font-family:FixtureNunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}@font-face{font-family:FixtureSora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}.studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}body{margin:0}</style></head><body class="studio-sys"><div id="root">${html}</div><div id="toast"></div><script type="module" src="/fixture-entry.tsx"></script></body></html>`;
await new Promise(r=>http.listen(0,'127.0.0.1',r));
const server={resolvedUrls:{local:[`http://127.0.0.1:${http.address().port}/`]},close:()=>{http.closeAllConnections();return new Promise(r=>http.close(r))}};
console.log(server.resolvedUrls.local[0]);
try{
 if(process.argv.includes('--http-check')){
  const {strict:assert}=await import('node:assert');const results=[];
  assert.equal(http.address().address,'127.0.0.1');
  const origin=server.resolvedUrls.local[0];
  for(const route of syntheticRoutes){const response=await fetch(new URL(route+'?q=ficticio',origin));assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/^text\/html/);assert.ok((await response.text()).includes('id="root"'));results.push({route,status:200})}
  for(const [route,resource] of publicResources){const response=await fetch(new URL(route,origin));assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),resource.type);const bytes=Buffer.from(await response.arrayBuffer());assert.deepEqual(bytes,readFileSync(resource.file));assert.ok(bytes.length>0);if(resource.type==='font/woff2')assert.equal(bytes.subarray(0,4).toString(),'wOF2');results.push({route,status:200,bytes:bytes.length,sha256:sha256(bytes)})}
  const bundle=await fetch(new URL('/fixture-entry.tsx',origin));assert.equal(bundle.status,200);assert.match(bundle.headers.get('content-type'),/^text\/javascript/);assert.equal(await bundle.text(),bundled.outputFiles[0].text);results.push({route:'/fixture-entry.tsx',status:200});
  for(const route of ['/recurso-ficticio-inocuo.txt','/scripts/fixtures/clientes-tabla.tsx','/studio/clientes/fixture-inexistente']){const response=await fetch(new URL(route,origin));assert.equal(response.status,404);assert.equal(await response.text(),'');results.push({route,status:404})}
  const report={base:'7a554ce9f',mode:'http-check',loopback:http.address().address,browserLaunched:false,results,runnerSha256:sha256(readFileSync(join(root,'scripts/clientes-tabla-fixture.mjs')))};
  writeFileSync(join(output,'http-report.json'),JSON.stringify(report,null,2));console.log('REPORT '+join(output,'http-report.json'));
 }else{
 const {chromium,expect}=await import('@playwright/test');const browser=await chromium.launch();
 const results=[],errors=[],blocked=[];const baseline=process.argv.includes('--base');
 const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{if(new URL(route.request().url()).hostname==='127.0.0.1')return route.continue();blocked.push(route.request().url());return route.abort()});
 await page.addInitScript(()=>document.addEventListener('click',e=>{const a=e.target.closest('a');if(!e.defaultPrevented&&a?.origin===location.origin){e.preventDefault();history.pushState({},'',a.href);dispatchEvent(new Event('fixture-url'))}}));
 const query='q=ficticio&tier=vip&pending=1&limite=200&rol=commercial';
 const origin=server.resolvedUrls.local[0];
 try{
 for(const viewport of [{width:1280,zoom:1},{width:390,zoom:1},{width:320,zoom:1},{width:1280,zoom:2}])for(const attachments of [true,false]){
  await page.setViewportSize({width:viewport.width,height:900});await page.goto(origin+'?'+query+(attachments?'':'&sin-adjuntos=1'));
  await expect(page.getByRole('table',{name:'Clientes',exact:true})).toBeVisible();await page.evaluate(zoom=>{document.body.style.zoom=String(zoom)},viewport.zoom);
  const table=page.getByRole('table',{name:'Clientes',exact:true});const row=table.getByRole('row').nth(1);
  const metrics=await table.evaluate(e=>{
   const frame=e.closest('[data-clientes-table-frame]')||e;const f=frame.getBoundingClientRect();
   return {tag:e.tagName,viewport:innerWidth,documentOverflow:document.documentElement.scrollWidth>innerWidth+1,frameWidth:f.width,scrollWidth:frame.scrollWidth,clientWidth:frame.clientWidth,overflowX:getComputedStyle(frame).overflowX,
    headers:[...e.querySelectorAll('[role=columnheader],th')].map(c=>c.textContent),
    cells:[...e.querySelectorAll('[role=row],tbody tr')][e.tagName==='TABLE'?0:1]?.querySelectorAll('[role=cell],td')?Array.from([...e.querySelectorAll('[role=row],tbody tr')][e.tagName==='TABLE'?0:1].querySelectorAll('[role=cell],td')).map(c=>{const r=c.getBoundingClientRect();return {text:c.textContent,left:r.left,right:r.right,width:r.width,visible:r.left>=f.left-1&&r.right<=f.right+1,clipped:c.scrollWidth>c.clientWidth+1}}):[]};
  });
  const identity=page.getByRole('link',{name:/Asignar cliente.*Shipping Mark DTD-0000/});await identity.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toHaveCount(1);await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(identity).toBeFocused();
  await expect(page).toHaveURL(new RegExp('q=ficticio&tier=vip&pending=1&limite=200&rol=commercial'));
  await expect(page.locator('#client-q')).toHaveValue('ficticio');await expect(page.locator('#client-tier')).toHaveValue('vip');
  const frame=baseline?table:page.locator('[data-clientes-table-frame]');await frame.focus().catch(()=>{});for(let key=0;key<40;key++)await page.keyboard.press('ArrowRight');await page.waitForTimeout(300);
  const last=row.getByRole('cell').last();const reached=await last.evaluate(e=>{const f=(e.closest('[data-clientes-table-frame]')||e.closest('[role=table]')).getBoundingClientRect();const r=e.getBoundingClientRect();return {left:r.left,right:r.right,frameLeft:f.left,frameRight:f.right,visible:r.left>=f.left-1&&r.right<=f.right+1}});
  if(!baseline){expect(metrics.documentOverflow).toBe(false);expect(metrics.tag).toBe('TABLE');await expect(table.getByRole('columnheader',{name:/Creado/})).toHaveAttribute('aria-sort','descending');expect(reached.visible).toBe(true);expect(metrics.cells.length).toBe(attachments?7:6);expect(metrics.cells.every(c=>c.width>0&&!c.clipped)).toBe(true);await expect(table).not.toContainText('NOTA_SINTETICA_SOLO_EN_FICHA');}
  await page.screenshot({path:join(output,`${baseline?'base':'resultado'}-${viewport.width}-zoom${viewport.zoom}-adjuntos${attachments}.png`),fullPage:true});results.push({...viewport,attachments,metrics,lastColumnAfterKeyboard:reached,identityFocusRestored:true});
 }
 for(const config of [{rol:'admin',allowed:true},{rol:'operations',allowed:true},{rol:'commercial',allowed:true},{rol:'support',allowed:false},{rol:'commercial',extra:'&sin-tracking=1',allowed:false},{rol:'commercial',extra:'&ocultar-nombres=1',allowed:false}]){
  await page.goto(origin+'?'+query.replace('rol=commercial','rol='+config.rol)+(config.extra??''));
  const link=page.getByRole('link',{name:/Shipping Mark DTD-0000/});await expect(link).toHaveCount(1);expect(await link.textContent()).toContain('DTD-0000');expect((await link.textContent()).includes('Asignar cliente')).toBe(config.allowed);await expect(link).toHaveAttribute('href',/\/studio\/clientes\/ficha\/DTD-0000\?/);if(config.allowed){await link.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toHaveCount(1);await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(link).toBeFocused();}results.push({permissionScenario:config,returnFocus:config.allowed?'verified':'not-applicable'});
 }
 await page.goto(origin+'?vacio=1');await expect(page.getByText('Catálogo vacío',{exact:true})).toBeVisible();await page.goto(origin+'?q=sin-coincidencias');await expect(page.getByText('Sin resultados',{exact:true})).toBeVisible();results.push({emptyStatesDistinct:true});
 expect(errors).toEqual([]);expect(blocked).toEqual([]);
 const files=[source,'scripts/clientes-tabla-fixture.mjs','app/studio/(app)/clientes/_components/ClientsClient.tsx','app/studio/_components/ui/DataTable.tsx','app/studio/studio.css','app/studio/(app)/clientes/_components/clientes-tabla.css'].filter(f=>existsSync(join(root,f)));
 writeFileSync(join(output,'report.json'),JSON.stringify({base:'dde7ed6a7',baseline,zoomMethod:'CSS zoom=2 a viewport 1280; emulación de reflow, no zoom nativo del navegador',results,errors,blocked,hashes:Object.fromEntries(files.map(f=>[f,sha256(baseline&&f.endsWith('/ClientsClient.tsx')?execFileSync('git',['show','dde7ed6a7:'+f]):readFileSync(join(root,f)))]))},null,2));console.log('REPORT '+join(output,'report.json'));
 }finally{await browser.close()}
}
}finally{await server.close()}
