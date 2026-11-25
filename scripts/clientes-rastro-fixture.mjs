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
const source='scripts/fixtures/clientes-rastro.tsx';
const sha256=data=>createHash('sha256').update(data).digest('hex');
const mocks={
 'server-only':'export {};',
 'next/link':`import {createElement} from 'react'; export default function Link({prefetch,scroll,...props}){return createElement('a',props)}`,
 'next/image':`import {createElement} from 'react'; export default function Image({fill,unoptimized,priority,...props}){return createElement('img',props)}`,
 'next/navigation':`import {useSyncExternalStore} from 'react'; export function useSearchParams(){return new URLSearchParams(useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);window.addEventListener('popstate',cb);return ()=>{window.removeEventListener('fixture-url',cb);window.removeEventListener('popstate',cb)}},()=>location.search,()=>''))}; export const usePathname=()=>'/studio/clientes'; const router={back(){history.back()},refresh(){},push(url){history.pushState({},'',url);dispatchEvent(new Event('fixture-url'))},replace(url){history.replaceState({},'',url);dispatchEvent(new Event('fixture-url'))}};export const useRouter=()=>router; export function notFound(){throw Error('notFound')}; export function redirect(){throw Error('redirect')};`,
 '@/app/studio/_components/ui/ToastProvider':`export const useToast=()=>({success(text,opts){if(opts?.link){const a=document.createElement('a');a.textContent=opts.link.label;a.href=opts.link.href;document.getElementById('toast').replaceChildren(a)}},info(){},error(){},show(){}});`,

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
if(process.argv.includes('--base')&&/(ClientsClient|ClientDrawer)\.tsx$/.test(args.path))text=execFileSync('git',['show','b8304de95:'+args.path.slice(root.length+1).replaceAll('\\','/')],{cwd:root,encoding:'utf8'});
if(/^['"]use server['"];?/m.test(text)){const names=[...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);text=names.map(n=>`export async function ${n}(){if(['createClientAction','updateClientAction'].includes('${n}'))return {ok:true,createdMarkbox:'DTD-8001',...(window.__result||{})};throw Error('Escritura bloqueada: ${n}')}`).join('\n')}
return {contents:text,loader:args.path.endsWith('tsx')?'tsx':'ts'};
});
}}]};const bundled=await build(buildOptions);
console.log('Bundle listo');
const {createServer: httpServer}=await import('node:http');
const http=httpServer((req,res)=>{if(req.url==='/fixture-entry.tsx'){res.setHeader('Content-Type','text/javascript');return res.end(bundled.outputFiles[0].text)}const rel=req.url.split('?')[0];if(rel!=='/'){const file=join(root,rel);if(existsSync(file)&&statSync(file).isFile()){res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':'text/plain');return res.end(readFileSync(file))}res.statusCode=404;return res.end()};res.setHeader('Content-Type','text/html');res.end(htmlPage)});
const ssr=await build({...buildOptions,stdin:{contents: `export {ListadosFixture} from ${JSON.stringify(join(root,source))}`,resolveDir:root,loader:'tsx'},platform:'node',packages:'external'});
const {symlinkSync}=await import('node:fs');symlinkSync(join(root,'node_modules'),join(output,'node_modules'),'junction');writeFileSync(join(output,'ssr.mjs'),ssr.outputFiles[0].text);const {pathToFileURL}=await import('node:url');const {ListadosFixture}=await import(pathToFileURL(join(output,'ssr.mjs')));const {renderToString}=await import('react-dom/server');const React=await import('react');const html=renderToString(React.createElement(ListadosFixture));
const htmlPage=`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>@font-face{font-family:FixtureNunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}@font-face{font-family:FixtureSora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}.studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}body{margin:0}</style></head><body class="studio-sys"><div id="root">${html}</div><div id="toast"></div><script type="module" src="/fixture-entry.tsx"></script></body></html>`;
await new Promise(r=>http.listen(0,'127.0.0.1',r));
const server={resolvedUrls:{local:[`http://127.0.0.1:${http.address().port}/`]},close:()=>new Promise(r=>http.close(r))};
console.log(server.resolvedUrls.local[0]);
try {
 const {chromium,expect}=await import('@playwright/test');const browser=await chromium.launch();
 const page=await browser.newPage();const errors=[];const blocked=[];const results=[];const base=process.argv.includes('--base');
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{if(new URL(route.request().url()).hostname==='127.0.0.1')return route.continue();blocked.push(route.request().url());return route.abort()});
 await page.addInitScript(()=>{document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&a.origin===location.origin){e.preventDefault();history.pushState({},'',a.href);dispatchEvent(new Event('fixture-url'))}})});
 async function open(){await page.evaluate(()=>localStorage.clear()).catch(()=>{});await page.goto(server.resolvedUrls.local[0]);const b=page.getByRole('button',{name:'+ Nuevo cliente',exact:true});await b.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toBeVisible();await page.locator('#cl-name').fill('Cliente de prueba');}
 try{
 await open();await page.getByRole('button',{name:'Crear y cerrar',exact:true}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page).toHaveURL(/highlight=DTD-8001/);
 const flash=page.locator('.studio-row-flash-warm');await expect(flash).toHaveCount(base?0:1);if(!base)await expect(flash).toHaveAttribute('data-row-id','DTD-8001');results.push({scenario:'crear-cerrar',highlighted:await flash.count()});
 if(!base){await expect(page).not.toHaveURL(/highlight=/,{timeout:6500});await expect(flash).toHaveCount(0);}
 await open();const menu=page.getByRole('button',{name:/opciones/i});await menu.focus();await page.keyboard.press('Enter');await page.getByRole('menuitem',{name:/Crear y empezar otro/}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('link',{name:'Ver en listado',exact:true}).focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/highlight=DTD-8001/);results.push({scenario:'crear-otro-enlace',url:page.url()});
 for(const result of [{error:'Error de prueba'},{warning:'Aviso de prueba pendiente'}]){await open();await page.evaluate(r=>{window.__result=r},result);await page.getByRole('button',{name:'Crear y cerrar',exact:true}).focus();await page.keyboard.press('Enter');if(base&&result.warning){results.push({scenario:'warning-baseline',closed:await page.getByRole('dialog').count()===0});}else{await expect(page.getByRole('dialog')).toBeVisible();await expect(page).not.toHaveURL(/highlight=/);} }
 await open();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByRole('button',{name:'+ Nuevo cliente',exact:true})).toBeFocused();
 if(!base)for(const motion of ['reduce','no-preference']){await page.emulateMedia({reducedMotion:motion});await page.goto(server.resolvedUrls.local[0]);await page.evaluate(()=>{history.pushState({},'','?limite=100&highlight=DTD-9999&hl-tone=warm');dispatchEvent(new Event('fixture-url'))});await expect(flash).toHaveCount(0);await expect(page).toHaveURL(/limite=100$/,{timeout:6500});await page.evaluate(()=>{history.pushState({},'','?limite=100&highlight=DTD-8002&hl-tone=warm');dispatchEvent(new Event('fixture-url'))});await expect(flash).toHaveAttribute('data-row-id','DTD-8002');results.push({scenario:'identidad-ausente-y-segunda',motion,animation:await flash.evaluate(e=>getComputedStyle(e).animationName)});await expect(page).not.toHaveURL(/highlight=/,{timeout:6500});await page.evaluate(()=>history.back());await page.waitForTimeout(100);await expect(flash).toHaveCount(0);}
 expect(errors).toEqual([]);expect(blocked).toEqual([]);
 await page.goto(server.resolvedUrls.local[0]);const edit=page.getByRole('button',{name:'Editar prueba',exact:true});await edit.focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Guardar cambios',exact:true}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(edit).toBeFocused();await expect(page).not.toHaveURL(/highlight=/);results.push({scenario:'editar-cierra-hacia-padre',focusRestored:true});
 if(!base){await page.getByRole('button',{name:'Vaciar resultado'}).click();await page.evaluate(()=>{history.pushState({},'','?limite=100&highlight=DTD-8001&hl-tone=warm');dispatchEvent(new Event('fixture-url'))});await expect(flash).toHaveCount(0);await expect(page).toHaveURL(/limite=100$/,{timeout:6500});results.push({scenario:'resultado-vacio-expira',highlighted:0});}
 const files=[source,'scripts/clientes-rastro-fixture.mjs','app/studio/(app)/clientes/_components/ClientsClient.tsx','app/studio/(app)/clientes/_components/ClientDrawer.tsx'];
 writeFileSync(join(output,'report.json'),JSON.stringify({base:'b8304de95',baseline:base,results,errors,blocked,hashes:Object.fromEntries(files.map(f=>[f,sha256(base&&/(ClientsClient|ClientDrawer)\.tsx$/.test(f)?execFileSync('git',['show','b8304de95:'+f]):readFileSync(join(root,f)))]))},null,2));console.log('REPORT '+join(output,'report.json'));
 }finally{await browser.close()}
}finally{await server.close()}

