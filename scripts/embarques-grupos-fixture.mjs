import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, statSync, readdirSync, } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);

const output=mkdtempSync(join(tmpdir(),'embarques-grupos-'));
const source='scripts/fixtures/embarques-grupos.tsx';
const sha256=data=>createHash('sha256').update(data).digest('hex');
const mocks={
 'server-only':'export {};',
 'next/link':`import {createElement} from 'react'; export default function Link({prefetch,scroll,...props}){return createElement('a',props)}`,
 'next/image':`import {createElement} from 'react'; export default function Image({fill,unoptimized,priority,...props}){return createElement('img',props)}`,
 'next/navigation':`import {useSyncExternalStore} from 'react'; export function useSearchParams(){return new URLSearchParams(useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);window.addEventListener('popstate',cb);return ()=>{window.removeEventListener('fixture-url',cb);window.removeEventListener('popstate',cb)}},()=>location.search,()=>''))}; export function usePathname(){return useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);window.addEventListener('popstate',cb);return ()=>{window.removeEventListener('fixture-url',cb);window.removeEventListener('popstate',cb)}},()=>location.pathname,()=>'/studio/embarques')}; const router={back(){history.back()},refresh(){},push(url){history.pushState({},'',url);dispatchEvent(new Event('fixture-url'))},replace(url){history.replaceState({},'',url);dispatchEvent(new Event('fixture-url'))}};export const useRouter=()=>router; export function notFound(){throw Error('notFound')}; export function redirect(){throw Error('redirect')};`,
 '@/app/studio/_components/ui/ToastProvider':`export const useToast=()=>({success(text,opts){window.__success??=[];window.__success.push(text);if(opts?.link){const a=document.createElement('a');a.textContent=opts.link.label;a.href=opts.link.href;document.getElementById('toast').replaceChildren(a)}},info(){},error(){},show(){}});`,

};
for(const [path,name] of [['embarques/_components/ShipmentDetailDrawer','ShipmentDetailDrawer'],['embarques/_components/AsistenteBorrado','AsistenteBorrado']])mocks['@/app/studio/(app)/'+path]=`export const ${name}=()=>null;`;
mocks['@/app/studio/(app)/tracking/[id]/_components/ClienteDelEmbarque']=`export {esSinCliente} from '${(join(root,'app/studio/(app)/tracking/[id]/_components/cliente-identidad.ts')).replaceAll('\\','/')}';`;
mocks['@/app/studio/(app)/embarques/_components/ShipmentDetailDrawer']=`import {createElement} from 'react';import {DrawerShell} from '@/app/studio/_components/ui/drawer/DrawerShell';export function ShipmentDetailDrawer({shipment,onClose}){return createElement(DrawerShell,{title:'Detalle ficticio '+shipment.code,onClose,pending:false},shipment.code)}`;
// Todas las acciones de negocio se rechazan: ninguna escritura de negocio.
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
if((process.argv.includes('--base'))&&/(EmbarquesClient)\.tsx$/.test(args.path))text=execFileSync('git',['show','9d4a48a8c:'+args.path.slice(root.length+1).replaceAll('\\','/')],{cwd:root,encoding:'utf8'});
if(/^['"]use server['"];?/m.test(text)){const names=[...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);text=names.map(n=>`export async function ${n}(){throw Error('Accion de negocio bloqueada: ${n}')}`).join('\n')}
return {contents:text,loader:args.path.endsWith('tsx')?'tsx':'ts'};
});
}}]};const bundled=await build(buildOptions);
console.log('Bundle listo');
const {createServer: httpServer}=await import('node:http');
// Solo recursos concretos usados por este HTML; ninguna ruta HTTP resuelve archivos arbitrarios.
const publicResources = new Map([
 ['/app/studio/tokens.css', {file:join(root,'app/studio/tokens.css'),type:'text/css'}],
 ['/app/studio/studio.css', {file:join(root,'app/studio/studio.css'),type:'text/css'}],
 ['/lib/font-files/nunito-sans-latin-wght.woff2', {file:join(root,'lib/font-files/nunito-sans-latin-wght.woff2'),type:'font/woff2'}],
 ['/lib/font-files/sora-latin-wght.woff2', {file:join(root,'lib/font-files/sora-latin-wght.woff2'),type:'font/woff2'}],
]);
if(!process.argv.includes('--base'))publicResources.set('/app/studio/(app)/embarques/_components/embarques-grupos.css',{file:join(root,'app/studio/(app)/embarques/_components/embarques-grupos.css'),type:'text/css'});
const syntheticRoutes = new Set(['/', '/studio/embarques', '/studio/embarques/ficha-cliente/DTD-8001', '/studio/embarques/ficha-cliente/DTD-0000']);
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
const htmlPage=`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css">${process.argv.includes('--base')?'':'<link rel="stylesheet" href="/app/studio/(app)/embarques/_components/embarques-grupos.css">'}<style>@font-face{font-family:FixtureNunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}@font-face{font-family:FixtureSora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}.studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}body{margin:0}</style></head><body class="studio-sys"><div id="root">${html}</div><div id="toast"></div><script type="module" src="/fixture-entry.tsx"></script></body></html>`;
await new Promise(r=>http.listen(0,'127.0.0.1',r));
const server={resolvedUrls:{local:[`http://127.0.0.1:${http.address().port}/`]},close:()=>{http.closeAllConnections();return new Promise(r=>http.close(r))}};
console.log(server.resolvedUrls.local[0]);
try{
 const {chromium,expect}=await import('@playwright/test');const browser=await chromium.launch();
 const page=await browser.newPage();const results=[],errors=[],blocked=[];const baseline=process.argv.includes('--base');
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{if(new URL(r.request().url()).hostname==='127.0.0.1')return r.continue();blocked.push(r.request().url());return r.abort()});
 const origin=server.resolvedUrls.local[0];
 try{
 for(const variante of ['contenedores','fallback','solo-sin-contenedor'])for(const width of [1280,390,320])for(const adjuntos of [true,false]){
  await page.setViewportSize({width,height:900});await page.goto(origin+'?variante='+variante+(adjuntos?'':'&sin-adjuntos=1'));
  await page.getByRole('button',{name:'Expandir todo',exact:true}).click();
  const group=page.locator('.emb-group-header').filter({hasText:'Cliente Alfa'}).first();await expect(group).toBeVisible();
  const section=group.locator('..');
  const frame=baseline?section.locator('div').filter({has:page.locator('[data-fila-datos]')}).last():section.locator('[data-embarques-group-frame]');
  const row=page.locator('[data-row-id="FICTICIO-A1"]');await expect(row).toBeVisible();
  const metrics=await row.evaluate(e=>({tag:e.tagName,width:e.getBoundingClientRect().width,viewport:innerWidth,bodyOverflow:document.documentElement.scrollWidth>innerWidth+1,cellCount:e.querySelectorAll('td').length,headerAssociation:e.closest('table')?.querySelectorAll('th[scope="col"]').length??0,first:e.firstElementChild.getBoundingClientRect().toJSON(),last:(e.querySelector('[data-fila-datos]')?.lastElementChild??e.lastElementChild).getBoundingClientRect().toJSON()}));
  if(!baseline){await expect(group).toHaveAttribute('aria-expanded','true');const controls=await group.getAttribute('aria-controls');expect(await page.locator('[id='+JSON.stringify(controls)+']').count()).toBe(1);await group.focus();await page.keyboard.press('Enter');await expect(row).toHaveCount(0);await expect(group).toHaveAttribute('aria-expanded','false');await page.keyboard.press('Enter');await expect(row).toBeVisible();}
  const code=page.getByRole('button',{name:'Abrir embarque FICTICIO-A1',exact:true});await code.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(code).toBeFocused();
  const checkbox=page.getByRole('checkbox',{name:'Seleccionar FICTICIO-A1',exact:true});await checkbox.focus();await page.keyboard.press('Space');await expect(checkbox).toBeChecked();await page.getByRole('button',{name:'Cancelar selección',exact:true}).click();
  const groupCheck=section.getByRole('checkbox',{name:/Seleccionar los embarques/}).first();await groupCheck.focus();await page.keyboard.press('Space');await expect(checkbox).toBeChecked();await expect(page.getByRole('checkbox',{name:'Seleccionar FICTICIO-A2',exact:true})).not.toBeChecked();await page.getByRole('button',{name:'Cancelar selección',exact:true}).click();
  let lastVisible=false;
  if(!baseline){await frame.focus();for(let i=0;i<42;i++)await page.keyboard.press('ArrowRight');await page.waitForTimeout(250);lastVisible=await row.locator('td').last().evaluate(e=>{const r=e.getBoundingClientRect(),f=e.closest('[data-embarques-group-frame]').getBoundingClientRect();return r.left>=f.left-1&&r.right<=f.right+1});expect(lastVisible).toBe(true);expect(metrics.bodyOverflow).toBe(false);expect(metrics.headerAssociation).toBe(adjuntos?9:8);await expect(row.locator('td')).toHaveCount(adjuntos?9:8);expect(await row.locator('..').locator('..').locator('[aria-sort]').count()).toBe(0);await checkbox.focus();await expect(checkbox).toBeInViewport();}
  const rastrear=page.getByRole('link',{name:'Rastrear embarque FICTICIO-A1',exact:true});await rastrear.focus();await expect(rastrear).toBeInViewport();
  await page.screenshot({path:join(output,`${baseline?'base':'candidata'}-${variante}-${width}-adj${adjuntos}.png`),fullPage:true});results.push({variante,width,adjuntos,metrics,lastVisible,selection:true,groupSelectionExcludesLocked:true,detailFocusRestored:true});
 }
 for(const query of ['sin-seleccion=1','bloqueos-no-disponibles=1','facturar=1','facturar-no-disponible=1']){
  await page.goto(origin+'?'+query);await page.getByRole('button',{name:'Expandir todo',exact:true}).click();
  if(query.startsWith('sin-seleccion')||query.startsWith('bloqueos'))await expect(page.getByRole('checkbox')).toHaveCount(0);
  if(query==='facturar=1')expect(await page.getByRole('button',{name:'Facturar',exact:true}).count()).toBeGreaterThan(0);
  if(query==='facturar-no-disponible=1')await expect(page.getByRole('button',{name:'Facturar',exact:true})).toHaveCount(0);
  results.push({condition:query,passed:true});
 }
 await page.goto(origin+'?variante=fallback');await page.getByRole('button',{name:'Expandir todo',exact:true}).click();
 await page.locator('#emb-q').fill('FICTICIO-A1');await expect(page.getByRole('button',{name:'Abrir embarque FICTICIO-A1',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Abrir embarque FICTICIO-A2',exact:true})).toHaveCount(0);
 await page.locator('#emb-q').fill('ninguna-coincidencia');await expect(page.getByText('Sin resultados',{exact:true})).toBeVisible();
 await page.goto(origin+'?vacio=1');await expect(page.getByText('Catálogo vacío',{exact:true})).toBeVisible();
 await page.goto(origin+'?variante=solo-sin-contenedor');await page.getByRole('button',{name:'Expandir todo',exact:true}).click();
 await expect(page.getByRole('link',{name:'Asignar cliente del embarque FICTICIO-S1',exact:true})).toHaveAttribute('href','/studio/embarques/ficha-cliente/DTD-0000?embarque=S1');
 const unlinked=page.getByRole('link',{name:'Asignar cliente del embarque FICTICIO-N1 en Tracking (otra pestaña)',exact:true});await expect(unlinked).toHaveAttribute('target','_blank');await expect(unlinked).toHaveAttribute('href','/studio/tracking/N1');
 results.push({filtersAndEmpty:true,assignmentLinksPreserved:true});
 expect(errors).toEqual([]);expect(blocked).toEqual([]);
 const files=[source,'scripts/embarques-grupos-fixture.mjs','app/studio/(app)/embarques/_components/EmbarquesClient.tsx',...(!baseline?['app/studio/(app)/embarques/_components/embarques-grupos.css']:[])];
 writeFileSync(join(output,'report.json'),JSON.stringify({base:'9d4a48a8c',baseline,results,errors,blocked,hashes:Object.fromEntries(files.map(f=>[f,sha256(baseline&&f.endsWith('/EmbarquesClient.tsx')?execFileSync('git',['show','9d4a48a8c:'+f]):readFileSync(join(root,f)))]))},null,2));console.log('REPORT '+join(output,'report.json'));
 }finally{await browser.close()}
}finally{await server.close()}
