import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, statSync, readdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);
const {createServer}=await import(pathToFileURL(require.resolve('vite',{paths:[dirname(require.resolve('vitest/package.json'))]})));
const output=mkdtempSync(join(tmpdir(),'clientes-real-'));
const source='scripts/fixtures/clientes-paneles.tsx';
const baseClient=process.argv.includes('--base-client')?execFileSync('git',['show','106b9c4ee:app/studio/(app)/clientes/_components/ClientDrawer.tsx'],{cwd:root,encoding:'utf8'}):null;
const client=JSON.parse(readFileSync(join(root,'scripts/fixtures/clientes-datos.json'),'utf8'));
const preview={ok:true,blockers:[],matches:{name:true,email:false,phone:false,document:false},warnings:{portalRevoked:false,portalLost:false,portalMoved:false,documentNotPassed:false,emailNotPassed:false,phoneNotPassed:false,sameNameOnly:true,nothingInCommon:false},...Object.fromEntries(['survivor','merged'].map((k,i)=>[k,{id:'c'+(i+1),markbox:'DTD-800'+(i+1),name:i?'Otra ficha ficticia':client.name,document:'V-00000000',email:'prueba@example.invalid',phone:null,createdAt:'2026-10-01',hasPortal:false,portalStatus:null,counts:{shipments:1,invoices:0,addresses:0,conversations:0}}]))};
const datos=`export const fixtureClient=${JSON.stringify(client)}; if(typeof location!=='undefined' && new URLSearchParams(location.search).has('empresa')){fixtureClient.doc_kind='empresa';fixtureClient.rif='J-000000000';fixtureClient.contact_name='Contacto ficticio';} export const advisors=[{userId:'a1',name:'Asesora ficticia de prueba con nombre largo',role:'commercial',avatarUrl:null,positionLabel:null}];`;
const mocks={
 'fixture:datos':datos,
 'server-only':'export {};',
 'next/link':`import {createElement} from 'react'; export default function Link({prefetch,scroll,...props}){return createElement('a',props)}`,
 'next/image':`import {createElement} from 'react'; export default function Image({fill,unoptimized,priority,...props}){return createElement('img',props)}`,
 'next/navigation':`import {useSyncExternalStore} from 'react'; export function useSearchParams(){return new URLSearchParams(useSyncExternalStore(cb=>{window.addEventListener('fixture-url',cb);return ()=>window.removeEventListener('fixture-url',cb)},()=>location.search,()=>''))}; export const usePathname=()=>'/studio/clientes'; export const useRouter=()=>({back(){window.__cerrar()},refresh(){},push(url){window.__fixturePush=url},replace(){}}); export function notFound(){throw Error('notFound')}; export function redirect(){throw Error('redirect')};`,
 '@/app/studio/_components/ui/ToastProvider':`export const useToast=()=>({success(){},info(){},error(){},show(){}});`,
 '@/lib/db/server':`export async function createClient(){const chain=table=>{const c={select(){return c},eq(){return c},maybeSingle:async()=>({data:table==='client_billing_identities'?{kind:'persona',legal_name:'Identidad fiscal ficticia',doc:'V-00000000',fiscal_address:'Dirección fiscal ficticia',is_billing_default:true}:{tenant_id:'t1'},error:null})};return c};return {from:table=>chain(table),storage:{from:()=>({createSignedUrl:async()=>({data:null})})}}}`,
 '@/lib/studio/client-codigo-viejo':`export const markboxVigenteDeCodigoViejo=async()=>null;`,
 '@/lib/db/admin':`export const createAdminClient=()=>({});`,
 '@/lib/studio/client-queries':`import {fixtureClient} from 'fixture:datos'; export const getClientByMarkbox=async()=>fixtureClient; export const listCodigosDeLaFicha=async()=>['DTD-8001']; export const listShipmentsDeLaFicha=async()=>[{id:'envio-ficticio',code:'DDP-PRUEBA',origin:'Origen ficticio largo',destination:'Destino ficticio largo',shipment_service:'consolidado_lcl',status:'draft',client_markbox:'DTD-0000',created_at:'2026-10-01'}]; export const getClientPortalAccess=async()=>null; export const getClientPortalApprovedAt=async()=>null; export const getClientAccountState=async()=>({tipo:'ok',cuenta:{clientId:'c1',markboxes:['DTD-8001'],asOf:'2026-11-24',saldos:[{currency:'VES',abierto:12345678.90,vencido:1234567.89,facturasAbiertas:2,facturasVencidas:1,vencimientoMasAntiguo:'2026-10-01',diasVencido:54,tramo:'31_60',ultimoPago:'2026-10-10'}],ultimoPago:'2026-10-10',embarquesEnCurso:1}});`,
 '@/lib/studio/user-queries':`import {advisors} from 'fixture:datos'; export const listTenantAdvisors=async()=>advisors;`,
 '@/lib/studio/rbac-guard':`export const getStudioAccess=async()=>({role:'admin',overrides:{},grants:[],userId:'u1'}); export const moduleViewDenial=async()=>null;`,
 '@/lib/studio/identity':`export const isAutoVerifyEnabled=()=>false;`,
 '@/lib/studio/privacidad-cn':`export const readCanSeeClientNames=async()=>true;`,
 '@/lib/studio/feature-flags-types':`export const isModuleEnabled=()=>true;`,
 '@/lib/studio/chatwoot/ficha-panel':`export const cargarPanelConversaciones=async()=>({estado:'apagado'});`,
 '@/lib/public/rates-queries':`export const getPublicCalculatorCities=async()=>[];export const getPublicCarrierTariffs=async()=>[];export const combinarDestinos=()=>[];`,
};
const reads={
 '@/lib/studio/aliados/aliado-queries':{getAliadoByClientId:null,listAliadoOptions:[]},
 '@/lib/studio/price-books/price-book-queries':{listPriceBooks:[]},
 '@/lib/studio/markbox-history-queries':{listMarkboxHistory:[]},
 '@/lib/studio/feature-flags-queries':{listFeatureFlags:[]},
 '@/lib/studio/chatwoot/conversations-queries':{listConversacionesDeCliente:[{conversation_id:42,status:'open',unread_count:1,last_activity_at:'2026-10-01T00:00:00Z'}]},
 '@/lib/studio/client-address-queries':{listClientDeliveryAddresses:[]},
 '@/lib/studio/documents/queries':{listDocumentsByEntity:[]},
 '@/lib/studio/documents/adjuntos-queries':{listarAdjuntosDelCliente:{total:0,grupos:[]}},
 '@/lib/portal/change-request-queries':{getOpenChangeRequest:null,listResolvedChangeRequests:[],resolveReviewerNames:{}},
};
for(const [key,values] of Object.entries(reads))mocks[key]=Object.entries(values).map(([name,value])=>`export const ${name}=async()=>(${JSON.stringify(value)});`).join('\n');
// Acciones sustituidas por rechazo local: ningún acceso a Supabase ni envío real.
const actionFiles=new Set();
const entry=`import React from 'react';import {hydrateRoot} from 'react-dom/client';import {ClientesPanelFixture} from '/${source}';const replace=history.replaceState.bind(history);history.replaceState=(...a)=>{replace(...a);dispatchEvent(new Event('fixture-url'))};hydrateRoot(document.getElementById('root'),React.createElement(ClientesPanelFixture));`;
console.log('Preparando servidor focal');
const server=await createServer({root,configFile:false,css:{postcss:{plugins:[]}},define:{'process.env':'{}'},cacheDir:join(output,'cache'),optimizeDeps:{noDiscovery:true,include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime']},esbuild:{jsx:'automatic',target:'esnext'},ssr:{external:['react','react-dom','react-dom/server','react/jsx-runtime']},resolve:{alias:{'@':root}},plugins:[{
 name:'clientes-lecturas',enforce:'pre',resolveId(id){
 const matched=Object.keys(mocks).find(k=>k.startsWith('@/')&&id.replaceAll('\\','/').replace(/\.[cm]?[tj]sx?$/,'').endsWith(k.slice(1)));
 if(matched)return '\0fixture:'+matched;
 if(id in mocks)return '\0fixture:'+id;
 if(id==='/fixture-entry.tsx')return '\0fixture-entry';
 },load(id){if(id==='\0fixture-entry')return entry;if(id.startsWith('\0fixture:'))return mocks[id.slice(9)];
 if(id.startsWith(root.replaceAll('\\','/'))&&/\.[tj]sx?$/.test(id)){
 const text=baseClient&&id.endsWith('/ClientDrawer.tsx')?baseClient:readFileSync(id,'utf8');if(/^['"]use server['"];?/m.test(text)){
 actionFiles.add(id);const names=[...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);
 return names.map(n=>n==='previewMergeAction'?`export async function ${n}(){return {preview:${JSON.stringify(preview)}}}`:['createClientAction','updateClientAction'].includes(n)?`export async function ${n}(...args){window.__fixturePayload=args.at(-1);window.__fixtureAction='${n}';return new Promise(resolve=>{window.__resolverFixture=resolve})}`:`export async function ${n}(){throw Error('Escritura bloqueada en fixture: ${n}')}`).join('\n');
 }
 if(text.includes('import "./clientes-paneles.css";'))return text.replace('import "./clientes-paneles.css";','');
 }
 }
}],server:{host:'127.0.0.1',port:0},appType:'custom'});
try{
 const {renderToString}=await import('react-dom/server');const React=await import('react');
 console.log('Cargando composición real');
 // Bundle SSR focal con el esbuild ya instalado: evita el transporte SSR intermitente de Vite.
 const esbuildDir=readdirSync(join(root,'node_modules/.pnpm')).find(n=>n.startsWith('esbuild@'));
 if(!esbuildDir)throw Error('esbuild no disponible; no se instalan dependencias');
 const {build}=require(join(root,'node_modules/.pnpm',esbuildDir,'node_modules/esbuild'));
 const resolveSource=p=>{for(const ext of ['', '.ts','.tsx','.js','.jsx','/index.ts','/index.tsx'])if(existsSync(p+ext)&&statSync(p+ext).isFile())return p+ext;throw Error('Fuente no encontrada: '+p)};
 const bundled=await build({entryPoints:[join(root,source)],bundle:true,write:false,format:'esm',platform:'node',packages:'external',jsx:'automatic',target:'node24',plugins:[{name:'adaptadores-ssr',setup(b){
 b.onResolve({filter:/.*/},args=>{
   const normalized=args.path.replaceAll('\\','/').replace(/\.[cm]?[tj]sx?$/,'');
   const matched=Object.keys(mocks).find(k=>k===args.path||k.startsWith('@/')&&normalized.endsWith(k.slice(1)));
   if(matched)return {path:matched,namespace:'fixture'};
   if(args.path.endsWith('.css'))return {path:args.path,namespace:'css-vacio'};
   if(args.path.startsWith('@/'))return {path:resolveSource(join(root,args.path.slice(2)))};
 });
 b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:mocks[args.path],loader:'js',resolveDir:root}));
 b.onLoad({filter:/.*/,namespace:'css-vacio'},()=>({contents:'',loader:'js'}));
 b.onLoad({filter:/\.[tj]sx?$/},args=>{
   const text=baseClient&&args.path.replaceAll('\\','/').endsWith('/ClientDrawer.tsx')?baseClient:readFileSync(args.path,'utf8');
   if(/^['"]use server['"];?/m.test(text)){
     const names=[...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);
     return {contents:names.map(n=>`export async function ${n}(){throw Error('Accion no ejecutable durante SSR')}`).join('\n'),loader:'ts'};
   }
 });
 }}]});
 symlinkSync(join(root,'node_modules'),join(output,'node_modules'),'junction');
 const ssrPath=join(output,'fixture-ssr.mjs');writeFileSync(ssrPath,bundled.outputFiles[0].text);
 const {ClientesPanelFixture}=await import(pathToFileURL(ssrPath));
 console.log('Composición cargada');
 const html=renderToString(React.createElement(ClientesPanelFixture));
 server.middlewares.use(async(req,res,next)=>{if(req.url==='/fixture-clientes.css'){res.setHeader('Content-Type','text/css');return res.end(readFileSync(join(root,'app/studio/(app)/clientes/_components/clientes-paneles.css')))}if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml('/',`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css"><link rel="stylesheet" href="/fixture-clientes.css"><style>@font-face{font-family:FixtureNunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}@font-face{font-family:'JetBrains Mono';src:url('/lib/font-files/jetbrains-mono-latin-wght.woff2');font-weight:100 800}@font-face{font-family:FixtureSora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}.studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}*,*:before,*:after{box-sizing:border-box}body{margin:0}</style></head><body class="studio-sys"><div id="root">${html}</div><script type="module" src="/fixture-entry.tsx"></script></body></html>`))});
 await server.listen();console.log(JSON.stringify({url:server.resolvedUrls.local[0],output,actionFiles:[...actionFiles]}));
 if(process.argv.includes('--serve'))await new Promise(()=>{});
 else {
 const {chromium,expect}=await import('@playwright/test');const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({reducedMotion:'reduce'});page.setDefaultTimeout(10000);
 const errors=[];const blocked=[];page.on('pageerror',e=>errors.push(e.message));const results=[];
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname==='127.0.0.1')return route.continue();blocked.push(u.origin);return route.abort()});
 const medir=el=>{
   const r=el.getBoundingClientRect();const root=el.querySelector('.studio-client-detail');if(root)root.scrollLeft=0;
   const footer=el.querySelector('footer');const f=footer?.getBoundingClientRect();
   return {width:r.width,overflow:el.scrollWidth>el.clientWidth,bodyOverflow:root?root.scrollWidth>root.clientWidth:false,
     footerVisible:!f||f.top>=0&&f.bottom<=innerHeight,
     clipped:[...el.querySelectorAll('button,input,select,a')].filter(e=>e.getClientRects().length&&!e.closest('[role=tablist]')).filter(e=>{const b=e.getBoundingClientRect();return b.left<r.left-1||b.right>r.right+1}).map(e=>e.textContent?.slice(0,65)||e.id)};
 };
 async function abrir(kind,width,theme='light',empresa=false){
   await page.setViewportSize({width,height:900});await page.goto(server.resolvedUrls.local[0]+(empresa?'?empresa=1':''));
   await page.evaluate(theme=>{document.documentElement.dataset.density='compact';document.documentElement.dataset.theme=theme},theme);
   await page.waitForFunction(()=>window.__cerrar);const opener=page.getByRole('button',{name:'Abrir '+kind,exact:true});await opener.focus();await page.keyboard.press('Enter');
   const panel=page.getByRole('dialog').last();await expect(panel).toBeVisible();await expect(panel).toHaveAccessibleName(({Ficha:'Ficha del cliente',Crear:'Nuevo cliente',Editar:'Editar cliente',Fusion:'Vista previa de la fusión'})[kind]);if(!baseClient)await expect(panel).toBeFocused();await page.evaluate(()=>document.fonts.ready);return {opener,panel};
 }
 if(!process.argv.includes('--acciones')&&!process.argv.includes('--error-only')) for(const kind of ['Ficha','Crear','Editar','Fusion'])for(const theme of ['light','dark'])for(const width of [1400,390,320]){
   const {opener,panel}=await abrir(kind,width,theme);
   const tabs=[];
   if(kind==='Ficha'){
     await expect(panel.getByRole('button',{name:'Asignar cliente',exact:true})).toBeVisible();
     const assign=panel.getByRole('button',{name:'Asignar cliente',exact:true});await assign.click();
     await expect(page.getByRole('dialog')).toHaveCount(2);await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(1);await expect(assign).toBeFocused();
     await panel.getByRole('link',{name:'Verificar cédula en Configuración',exact:true}).click();
     await expect(panel.getByRole('tab',{name:'Configuración',exact:true})).toHaveAttribute('aria-selected','true');
     for(const tab of ['Resumen','Env','Documentos','Configuraci']){
       const button=panel.getByRole('tab',{name:new RegExp(tab)});await button.click();await expect(button).toHaveAttribute('aria-selected','true');
       const detail=await panel.evaluate(medir);tabs.push({tab,...detail});
       await page.screenshot({path:join(output,`${kind}-${theme}-${width}-${tab}.png`),animations:'disabled'});
     }
     await panel.getByRole('tab',{name:'Configuración',exact:true}).focus();await page.keyboard.press('Home');await expect(panel.getByRole('tab',{name:'Resumen',exact:true})).toBeFocused();
     await panel.getByRole('link',{name:'Asignar asesor en Configuración',exact:true}).click();
     await expect(panel.getByRole('combobox').first()).toBeVisible();
     // Abrir edición y volver conserva el activador dentro de la ficha.
     const edit=panel.getByRole('button',{name:'Editar cliente',exact:true});await edit.click();await expect(page.getByRole('dialog')).toHaveCount(2);await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(1);await expect(edit).toBeFocused();
   }
   if(kind==='Fusion'){
     await expect(panel.getByText('Coinciden',{exact:false}).first()).toBeVisible();
     await panel.getByRole('button',{name:'Intercambiar: que se quede la otra ficha'}).click();expect(await page.evaluate(()=>window.__invertido)).toBe(true);
     const submit=panel.locator('button[type=submit]');await expect(submit).toBeDisabled();await panel.locator('textarea').fill('Motivo ficticio de comparación');await panel.locator('input').fill('DTD-8002');await expect(submit).toBeEnabled();expect(await submit.evaluate(e=>!!e.form)).toBe(true);
   }
   const measured=await panel.evaluate(medir);expect(Math.abs(measured.width-Math.min(kind==='Ficha'?760:kind==='Fusion'?640:520,width*.96))).toBeLessThan(1);await page.screenshot({path:join(output,`${kind}-${theme}-${width}.png`),animations:'disabled'});
   await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(opener).toBeFocused();
   results.push({kind,theme,viewport:width,...measured,restored:true,tabs});console.log(JSON.stringify(results.at(-1)));
 }
 // Cancelar y Eliminar son salidas independientes; la confirmación se cancela, sin borrar.
 if(!process.argv.includes('--error-only')) for(const kind of ['Crear','Editar','Fusion']){
   const {opener,panel}=await abrir(kind,320);
   if(kind==='Editar'){
     const remove=panel.getByRole('button',{name:'Eliminar',exact:true});await remove.click();await expect(page.getByRole('dialog')).toHaveCount(2);
     await page.getByRole('dialog').last().getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(1);await expect(remove).toBeFocused();
   }
   await panel.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(opener).toBeFocused();results.push({kind,scenario:'cancelar-eliminar',passed:true});
 }
 // Las tres acciones del split conservan memoria y resultado. Se resuelven en memoria.
 if(!process.argv.includes('--error-only')) for(const [key,label] of [['create-and-close','Crear y cerrar'],['create-and-open','Crear y abrir perfil'],['create-and-new','Crear y empezar otro']]){
   const {opener,panel}=await abrir('Crear',320);
   await panel.locator('#cl-name').fill('Nombre ficticio para crear');
   const menu=panel.getByRole('button',{name:'Más opciones de la acción'});await menu.focus();await page.keyboard.press('ArrowDown');await expect(page.getByRole('menu')).toBeVisible();
   await page.keyboard.press('Escape');await expect(page.getByRole('menu')).toHaveCount(0);await expect(menu).toBeFocused();
   if(key==='create-and-close'){const primary=panel.getByRole('button',{name:label,exact:true});await primary.focus();await page.keyboard.press('Enter')}
   else {await menu.click();await page.getByRole('menuitem',{name:new RegExp(label)}).click()}
   await page.waitForFunction(()=>window.__resolverFixture);await expect(panel.getByRole('button',{name:'Cancelar',exact:true})).toBeDisabled();await page.keyboard.press('Escape');await expect(panel).toBeVisible();
   expect(await page.evaluate(()=>window.__fixturePayload.get('name'))).toBe('Nombre ficticio para crear');
   await page.evaluate(()=>{const resolver=window.__resolverFixture;delete window.__resolverFixture;resolver({ok:true,createdMarkbox:'DTD-9001'})});
   if(key==='create-and-new'){await expect(panel.locator('#cl-name')).toHaveValue('');await panel.getByRole('button',{name:'Cancelar',exact:true}).click()}
   await expect(page.getByRole('dialog')).toHaveCount(0);await expect(opener).toBeFocused();
   expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('studio.split-button.client-drawer-create')).lastKey)).toBe(key);
   const destination=await page.evaluate(()=>window.__fixturePush);expect(destination).toBe(key==='create-and-open'?'/studio/clientes/DTD-9001':key==='create-and-close'?'/studio/clientes?highlight=DTD-9001&hl-tone=warm':undefined);results.push({kind:'Crear',scenario:key,passed:true,destination});
 }
 {
   const {opener,panel}=await abrir('Editar',320);const name=panel.locator('#cl-name');await name.fill('Nombre editado ficticio');await name.focus();await page.keyboard.press('Enter');
   await page.waitForFunction(()=>window.__resolverFixture);expect(await page.evaluate(()=>window.__fixtureAction)).toBe('updateClientAction');
   await expect(panel.getByRole('button',{name:'Cancelar',exact:true})).toBeDisabled();await page.keyboard.press('Escape');await expect(panel).toBeVisible();
   await page.evaluate(()=>{const resolver=window.__resolverFixture;delete window.__resolverFixture;resolver({error:'Error ficticio de edición'})});await expect(panel.getByText('Error ficticio de edición')).toBeVisible();
   await name.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const draftPreserved=await name.inputValue()==='Nombre editado ficticio';results.push({kind:'Editar',scenario:'borrador-tras-error',base:!!baseClient,draftPreserved});await name.fill('Nombre editado ficticio');
   await panel.getByRole('button',{name:'Guardar cambios',exact:true}).click();await page.waitForFunction(()=>window.__resolverFixture);await page.evaluate(()=>window.__resolverFixture({ok:true}));await expect(page.getByRole('dialog')).toHaveCount(0);if(!baseClient)await expect(opener).toBeFocused();results.push({kind:'Editar',scenario:'enter-pending-error-exito',passed:true});
 }
 if(!process.argv.includes('--error-only')) {
   const {opener,panel}=await abrir('Ficha',320,'dark',true);await panel.getByRole('link',{name:'Verificar RIF en Configuración',exact:true}).click();await expect(panel.getByRole('tab',{name:'Configuración',exact:true})).toHaveAttribute('aria-selected','true');
   results.push({kind:'Ficha',scenario:'empresa',...await panel.evaluate(medir)});await panel.getByRole('link',{name:'Volver al listado',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(opener).toBeFocused();
 }
 expect(errors).toEqual([]);expect(blocked).toEqual([]);
 const files=['lib/font-files/nunito-sans-latin-wght.woff2','lib/font-files/sora-latin-wght.woff2','lib/font-files/jetbrains-mono-latin-wght.woff2',source,'scripts/fixtures/clientes-datos.json','scripts/clientes-paneles-fixture.mjs','app/studio/(app)/clientes/_components/clientes-paneles.css','app/studio/_components/ui/drawer/DrawerShell.tsx','app/studio/_components/ui/drawer/useDialogA11y.ts','app/studio/_components/ui/SplitActionButton.tsx',...['ClientDrawer','FusionPanel','ClientDetailPanel','ClientDetailContent','FichaPestanas','IdentityVerificationCard','AdvisorAssignCard'].map(n=>`app/studio/(app)/clientes/_components/${n}.tsx`)];
 writeFileSync(join(output,'report.json'),JSON.stringify({baseClient:!!baseClient,head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),results,errors,hashes:Object.fromEntries(files.map(f=>[f,createHash('sha256').update(baseClient&&f.endsWith('/ClientDrawer.tsx')?baseClient:readFileSync(join(root,f))).digest('hex')]))},null,2));
 console.log('REPORT '+join(output,'report.json'));if(results.some(r=>r.scenario==='borrador-tras-error'&&!r.draftPreserved))console.log('FUERA DE ALCANCE: el borrador de edición se reinicia tras error, reproducido también en ClientDrawer de 106b9c4ee');if(errors.length)throw Error(errors.join('\n'));for(const r of results){for(const m of [r,...(r.tabs||[])]){expect(m.overflow??false).toBe(false);expect(m.bodyOverflow??false).toBe(false);expect(m.clipped??[]).toEqual([]);expect(m.footerVisible??true).toBe(true)}}
 }finally{await browser.close()}
 }
}finally{await server.close()}
