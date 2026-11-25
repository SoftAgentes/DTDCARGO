import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=process.cwd(), require=createRequire(import.meta.url), base=process.argv.includes('--base');
const paths=['app/studio/(app)/dashboard/_components/DashboardEditorDrawer.tsx',...['LeadDrawer','ConvertLeadDrawer','TarjetaFichaDrawer'].map(n=>`app/studio/(app)/crm/_components/${n}.tsx`)];
const out=mkdtempSync(join(tmpdir(),'dashboard-crm-'));
if(process.argv.includes('--types-only')) {
 const ts=require('typescript'),config=ts.readConfigFile('tsconfig.json',ts.sys.readFile),parsed=ts.parseJsonConfigFileContent(config.config,ts.sys,root);
 const files=[...paths,'scripts/fixtures/dashboard-crm-paneles.tsx'];
 const program=ts.createProgram([...files,require.resolve('next/types/global.d.ts')],{...parsed.options,noEmit:true,incremental:false});
 const diagnostics=files.flatMap(file=>{const sf=program.getSourceFile(file);return [...program.getSyntacticDiagnostics(sf),...program.getSemanticDiagnostics(sf)];});
 console.log(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCurrentDirectory:()=>root,getCanonicalFileName:f=>f,getNewLine:()=> '\n'}));process.exit(diagnostics.length?1:0);
}
const {createServer}=await import(pathToFileURL(require.resolve('vite',{paths:[dirname(require.resolve('vitest/package.json'))]})));
const crm=['addLeadNoteAction','addLeadTaskAction','reassignLeadOwnerAction','retryStaleWritebackAction','setLeadTagsAction','convertLeadToClientAction'];
const ficha=['agregarNotaTarjetaAction','agregarTareaTarjetaAction','cambiarDuenoTarjetaAction','completarTareaTarjetaAction'];
const adapter=`async function action(name,args){window.__payload={name,args};return new Promise(resolve=>{window.__resolve=resolve})} ${[...crm,...ficha].map(name=>`export const ${name}=(...args)=>action('${name}',args);`).join(' ')}
 export async function searchKommoContactsAction(){return {contacts:[{id:7,name:new URLSearchParams(location.search).has('long')?'Contacto ficticio largo '.repeat(6):'Contacto ficticio',phone:'000-000',email:'prueba@example.invalid'}]}}
 export async function cargarFichaTarjetaAction(){if(window.__loadError)return {error:'Carga ficticia fallida'};const long=new URLSearchParams(location.search).has('long');const text=long?'Contenido ficticio extenso '.repeat(10):'Ficticio';return {ficha:{id:'ficticia',nombre:text,shippingMark:null,conFicha:false,etapaLeads:'nuevo',etapaClientes:'activo',motivoPerdida:null,fuente:'manual',fuenteDetalle:text,utm:{source:null,medium:null,campaign:text,content:null,term:null},creadaAt:'2026-11-01T12:00:00Z',ultimaActividadAt:'2026-11-01T12:00:00Z',dueno:{id:null,nombre:null},asesores:[{userId:'asesor',nombre:text}],chat:null,historial:[],tareas:[],notas:[{id:'nota',texto:text,autor:'Prueba',creadaAt:'2026-11-01T12:00:00Z'}]}}}`;
const mocks={
 'next/navigation':`export const useRouter=()=>({refresh(){}});export const useSearchParams=()=>new URLSearchParams(location.search);export const usePathname=()=>'/studio/crm';`,
 'next/link':`import {createElement} from 'react';export default function Link(props){return createElement('a',props)}`,
 '/CrmTableroKanban':`export const rutaChatTarjeta=()=>'/ficticio';`,
};
const server=await createServer({root,configFile:false,cacheDir:join(out,'vite'),appType:'custom',define:{'process.env':'{}'},css:{postcss:{plugins:[]}},resolve:{alias:{'@':root}},optimizeDeps:{noDiscovery:true,include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime']},esbuild:{jsx:'automatic'},server:{host:'127.0.0.1',port:0},plugins:[{name:'aislado',enforce:'pre',resolveId(id,importer){if(id in mocks)return '\0'+id;if(id.endsWith('/CrmTableroKanban')||id==='./CrmTableroKanban')return '\0/CrmTableroKanban';if((id==='../actions'||id==='../tarjeta-actions')&&importer?.includes('/crm/'))return '\0actions';},load(id){if(id==='\0actions')return adapter;if(id.startsWith('\0')&&id.slice(1) in mocks)return mocks[id.slice(1)];const clean=id.replaceAll('\\','/');if(base){const file=paths.find(p=>clean.endsWith('/'+p));if(file)return execFileSync('git',['show','c9067214c:'+file],{encoding:'utf8'});}}}]});
let browser;const results=[],errors=[];
try {
 server.middlewares.use((req,res,next)=>{if(!req.url.startsWith('/banco'))return next();res.setHeader('Content-Type','text/html');res.end(`<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:Nunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}@font-face{font-family:Sora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}.studio-sys{--font-archivo:Nunito;--font-archivo-black:Sora;font-family:Nunito}body{margin:0}</style></head><body class="studio-sys"><div id="root"></div><script type="module" src="/scripts/fixtures/dashboard-crm-paneles.tsx"></script></body></html>`)});
 await server.listen();const url=server.resolvedUrls.local[0];const {chromium,expect}=require('@playwright/test');browser=await chromium.launch();const page=await browser.newPage();page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(60000);page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')console.error(m.text())});await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 for(const kind of ['Dashboard','Lead','Convert','Tarjeta']) for(const long of [false,true]) for(const viewport of [{width:1400,height:900},{width:375,height:800},{width:700,height:450}]) {
  await page.setViewportSize(viewport);await page.goto(url+'banco?'+(long?'long&':''));await page.evaluate(()=>{document.documentElement.dataset.theme='dark';document.documentElement.dataset.density='compact'});
  const opener=page.getByRole('button',{name:'Abrir '+kind,exact:true});await opener.focus();await page.keyboard.press('Enter');const panel=page.getByRole('dialog');await expect(panel).toBeVisible();await page.evaluate(()=>document.fonts.ready);await panel.focus();await page.keyboard.press('Shift+Tab');expect(await panel.evaluate(el=>el.contains(document.activeElement))).toBe(true);await page.keyboard.press('Tab');await expect(panel.getByRole('button',{name:'Cerrar',exact:true})).toBeFocused();
  if(kind==='Convert')await expect(panel.locator('.kommo-contact-pick')).toHaveCount(1);
  if(kind==='Tarjeta')await expect(panel.getByLabel('Nueva nota')).toBeVisible();
  async function measure(state){const m=await panel.evaluate(panel=>{const b=panel.getBoundingClientRect();return {width:b.width,overflow:panel.scrollWidth>panel.clientWidth,clipped:[...panel.querySelectorAll('button,input,select,textarea')].filter(el=>{const r=el.getBoundingClientRect();return r.width && (r.left<b.left-1||r.right>b.right+1)}).map(el=>el.textContent?.slice(0,40)||el.tagName),footer:panel.querySelector('footer')?panel.querySelector('footer').getBoundingClientRect().bottom<=innerHeight:null}});results.push({kind,long,viewport,state,...m});return m;}
  await measure('abierto');await page.screenshot({path:join(out,`${kind}-${long?'largo':'corto'}-${viewport.width}.png`)});
  if(kind==='Dashboard') {
   await panel.getByRole('button',{name:'Restaurar defaults',exact:true}).click();await measure('confirmacion');await panel.getByRole('button',{name:'No',exact:true}).click();
   await panel.getByRole('button',{name:/Widgets/}).click();await panel.getByRole('switch').first().click();await expect(page.locator('output')).toHaveText('Cambio automático aplicado');
   await panel.getByRole('button',{name:'Restaurar defaults',exact:true}).click();await panel.getByRole('button',{name:'Sí, restaurar',exact:true}).click();await expect(page.locator('output')).toHaveText('Restaurado');
   await panel.getByRole('button',{name:'Listo',exact:true}).focus();await page.keyboard.press('Tab');await expect(panel.getByRole('button',{name:'Cerrar',exact:true})).toBeFocused();await panel.getByRole('button',{name:'Listo',exact:true}).click();
  } else {
   let button;
   if(kind==='Lead'){await panel.getByRole('tab',{name:'Nota',exact:true}).click();await panel.locator('textarea').fill('Nota de prueba');button=panel.locator('button[type=submit]');expect(await button.evaluate(el=>el.form?.id)).toBe('crm-lead-verbo');}
   if(kind==='Convert'){await panel.locator('.kommo-contact-pick').click();button=panel.locator('footer .studio-btn-primary');}
   if(kind==='Tarjeta'){await panel.getByLabel('Nueva nota').fill('Nota de prueba');button=panel.getByLabel('Nueva nota').locator('..').locator('button').first();}
   await button.click();await expect(button).toBeDisabled();await measure('pendiente');
   if(kind!=='Tarjeta'){const locked=await panel.getByRole('button',{name:'Cancelar',exact:true}).isDisabled();results.push({kind,long,viewport,state:'bloqueo',locked});if(!base||locked){await page.keyboard.press('Escape');await expect(panel).toBeVisible();await expect(panel.getByRole('button',{name:'Cancelar',exact:true})).toBeDisabled();}}
   await page.evaluate(()=>window.__resolve({error:'Error ficticio para reintentar'}));await expect(button).toBeEnabled();
   if(kind!=='Lead')await expect(panel).toContainText('Error ficticio');else await expect(page.locator('output')).toHaveText('Error ficticio para reintentar');
   await measure('error');
   await button.click();await expect(button).toBeDisabled();await page.evaluate(()=>window.__resolve({ok:true,markbox:'DTD-PRUEBA',created:true}));
   if(kind==='Tarjeta'){await expect(page.locator('output')).toHaveText('Ficha actualizada');await page.keyboard.press('Escape');}
  }
  await expect(panel).toHaveCount(0);const restored=await opener.evaluate(el=>document.activeElement===el);results.push({kind,long,viewport,state:'cerrado',restored});
  await opener.focus();await page.keyboard.press('Enter');await expect(panel).toBeVisible();await page.keyboard.press('Escape');await expect(panel).toHaveCount(0);results.push({kind,long,viewport,state:'escape',restored:await opener.evaluate(el=>document.activeElement===el)});
 }
 // Acciones alternativas: todos los verbos y cada pie, sin backend.
 for(const verb of ['Asesor','Etiquetas','Tarea']) {
  await page.goto(url+'banco');await page.getByRole('button',{name:'Abrir Lead',exact:true}).click();const p=page.getByRole('dialog');
  await p.getByRole('tab',{name:verb,exact:true}).click();
  if(verb==='Asesor')await p.locator('select').first().selectOption('2');
  if(verb==='Etiquetas'){await p.locator('input').first().fill('Etiqueta ficticia');await p.locator('input').first().press('Enter');}
  if(verb==='Tarea')await p.locator('input[type=text]').fill('Tarea ficticia');
  await p.locator('button[type=submit]').click();await expect(p.locator('button[type=submit]')).toBeDisabled();
  await page.evaluate(()=>window.__resolve({ok:true}));await expect(p).toHaveCount(0);results.push({kind:'Lead',verb,state:'accion-alternativa'});
 }
 await page.goto(url+'banco');await page.getByRole('button',{name:'Abrir Convert',exact:true}).click();
 await page.getByRole('button',{name:'Convertir sin contacto',exact:true}).click();await expect(page.getByRole('dialog').locator('footer .studio-btn-primary')).toBeDisabled();
 expect(await page.evaluate(()=>window.__payload.args[1])).toBeUndefined();await page.evaluate(()=>window.__resolve({markbox:'DTD-PRUEBA',created:false}));await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.goto(url+'banco');await page.getByRole('button',{name:'Abrir Lead',exact:true}).click();await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('button',{name:'Abrir Lead',exact:true})).toBeFocused();
 await page.goto(url+'banco');await page.getByRole('button',{name:'Abrir Convert',exact:true}).click();await page.getByRole('button',{name:'Cancelar',exact:true}).click();results.push({kind:'Convert',state:'cancelar',restored:await page.getByRole('button',{name:'Abrir Convert',exact:true}).evaluate(el=>el===document.activeElement)});
 for(const action of ['Guardar dueño','Agregar tarea']) {
  await page.goto(url+'banco');await page.getByRole('button',{name:'Abrir Tarjeta',exact:true}).click();const p=page.getByRole('dialog');
  if(action==='Guardar dueño')await p.getByLabel('Dueño de la tarjeta (Studio)').selectOption('asesor');
  else await p.getByLabel('Nueva tarea').fill('Tarea ficticia');
  const button=p.getByRole('button',{name:action,exact:true});await button.click();await page.evaluate(()=>window.__resolve({}));await expect(page.locator('output')).toHaveText('Ficha actualizada');results.push({kind:'Tarjeta',action,state:'accion-local'});
 }
 await page.goto(url+'banco?readonly');await page.getByRole('button',{name:'Abrir Tarjeta',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('Sin tareas.');await expect(page.getByRole('button',{name:'Agregar nota',exact:true})).toHaveCount(0);
 const hashes=Object.fromEntries([...paths,'app/studio/(app)/crm/_components/PanelesFase3.module.css','app/studio/studio.css','app/studio/tokens.css',...['nunito-sans','sora'].map(n=>`lib/font-files/${n}-latin-wght.woff2`),'scripts/fixtures/dashboard-crm-paneles.tsx','scripts/dashboard-crm-paneles-fixture.mjs'].map(p=>[p,createHash('sha256').update(base&&paths.includes(p)?execFileSync('git',['show','c9067214c:'+p]):readFileSync(p)).digest('hex')]));
 writeFileSync(join(out,'report.json'),JSON.stringify({head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),base,results,errors,hashes},null,2));console.log(JSON.stringify({out,base,errors,issues:results.filter(r=>r.overflow||r.clipped?.length||r.restored===false||r.footer===false||r.locked===false)},null,2));
 expect(errors).toEqual([]);if(!base){expect(results.filter(r=>r.overflow||r.clipped?.length||r.restored===false||r.footer===false||r.locked===false)).toEqual([]);}
}finally{await browser?.close();await server.close();}
