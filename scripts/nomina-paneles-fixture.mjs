// Banco focal serial: composición real y adaptadores exclusivamente en memoria.
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);
const {createServer}=await import(pathToFileURL(require.resolve('vite',{paths:[dirname(require.resolve('vitest/package.json'))]})));
const panelFiles=JSON.parse(execFileSync('git',['ls-files','--format=%(path)','app/studio/(app)/nomina/_components/*Drawer.tsx'],{encoding:'utf8'}).split('\n').filter(Boolean).map(f=>JSON.stringify(f)).join(',').replace(/^/,'[').replace(/$/,']'));
const files=[...panelFiles,'scripts/fixtures/nomina-paneles.tsx','scripts/fixtures/nomina-paneles-datos.ts','app/studio/_components/ui/drawer/DrawerShell.tsx'];
const hashes=()=>Object.fromEntries(files.map(f=>[f,createHash('sha256').update(process.argv.includes('--base')&&panelFiles.includes(f)?execFileSync('git',['show','d31753859:'+f]):readFileSync(join(root,f))).digest('hex')]));const output=mkdtempSync(join(tmpdir(),'nomina-paneles-'));
const names=[...readFileSync(join(root,'app/studio/(app)/nomina/actions.ts'),'utf8').matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>m[1]||m[2]);
const actions=`import * as d from '/scripts/fixtures/nomina-paneles-datos';
const kind=()=>new URLSearchParams(location.search).get('kind')??'';
async function local(name,args){
 if(name==='getEmployeeEditViewAction'){if(kind()==='EditarEmpleadoCarga')return new Promise(resolve=>window.__resolveRead=resolve);return kind()==='EditarEmpleadoError'?{error:'Error ficticio de lectura'}:{employee:d.employee}}
 if(name==='getRegistrationReviewAction'){if(kind()==='RevisarSolicitudCarga')return new Promise(resolve=>window.__resolveRead=resolve);return kind()==='RevisarSolicitudError'?{error:'Error ficticio de lectura'}:{ok:true,registration:d.registration}}
 window.__actionCalls=(window.__actionCalls??0)+1;window.__actionName=name;window.__payload=args.findLast(a=>a instanceof FormData);return new Promise((resolve,reject)=>{window.__resolveAction=resolve;window.__rejectAction=reject});
}
${names.map(n=>`export async function ${n}(...args){return local('${n}',args)}`).join('\n')}`;const mocks={'next/link':`import {createElement} from 'react';export default function Link({scroll,prefetch,...props}){return createElement('a',props)}`,'next/navigation':`export const useRouter=()=>({refresh(){},push(){},replace(){}});export const useSearchParams=()=>new URLSearchParams();export const usePathname=()=>'/studio/nomina';`,'@/app/studio/_components/ui/ToastProvider':`export const useToast=()=>({show(){},success(){},error(){},info(){},dismiss(){}});`};
const server=await createServer({root,configFile:false,envFile:false,css:{postcss:{plugins:[]}},cacheDir:join(output,'cache'),esbuild:{jsx:'automatic'},optimizeDeps:{noDiscovery:true,include:['react','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime']},resolve:{alias:{'@':root}},plugins:[{name:'memoria',enforce:'pre',resolveId(id){const matched=Object.keys(mocks).find(k=>k.startsWith('@/')&&id.replaceAll('\\','/').replace(/\.[tj]sx?$/,'').endsWith(k.slice(1)));if(matched)return '\0mock:'+matched;if(id.endsWith('/actions')||id==='../actions')return '\0acciones';if(id in mocks)return '\0mock:'+id},load(id){if(process.argv.includes('--base')&&/\/[A-Za-z]+Drawer\.tsx$/.test(id))return execFileSync('git',['show','d31753859d5a854435bf0c2c71ddf529d0227d68:'+id.replaceAll('\\','/').slice(root.replaceAll('\\','/').length+1)],{encoding:'utf8'});if(id==='\0acciones')return actions;if(id.startsWith('\0mock:'))return mocks[id.slice(6)];if(id.startsWith(root.replaceAll('\\','/'))&&/\.[tj]sx?$/.test(id)){const text=readFileSync(id,'utf8');if(/^['"]use server['"];?/m.test(text))return [...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)/g)].map(m=>'export async function '+(m[1]||m[2])+'(){throw Error("Acción bloqueada")}').join('\n')}}}],server:{host:'127.0.0.1',port:0},appType:'custom'});
server.middlewares.use(async(req,res,next)=>{if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml('/',`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app/globals.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>@font-face{font-family:Nunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2')}@font-face{font-family:Sora;src:url('/lib/font-files/sora-latin-wght.woff2')}@font-face{font-family:'JetBrains Mono';src:url('/lib/font-files/jetbrains-mono-latin-wght.woff2')}.studio-sys{--font-archivo:Nunito;--font-archivo-black:Sora;font-family:Nunito}body{margin:0}*{box-sizing:border-box}</style></head><body class="studio-sys"><div id="root"></div><script type="module">import React from 'react';import{createRoot}from'react-dom/client';import{NominaPanelFixture}from'/scripts/fixtures/nomina-paneles.tsx';createRoot(document.getElementById('root')).render(React.createElement(NominaPanelFixture));</script></body></html>`))});
await server.listen();console.log(JSON.stringify({url:server.resolvedUrls.local[0],output}));
const {chromium,expect}=await import('@playwright/test');
const browser=await chromium.launch({headless:true});const page=await browser.newPage();page.setDefaultTimeout(12000);
const results=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
const scenarios=['Amonestacion','Asistencia','AsistenciaEditar','CuotaPrestamo','EditarEmpleadoCarga','EditarEmpleadoError','EditarEmpleado','Empleado','EmpleadoAcceso','EmpleadoEditar','EmpleadoExito','EnviarComunicacion','EnviarComunicacionExito','Feriado','GenerarCorte','GenerarCorteSinReglas','GenerarFiniquito','GenerarFiniquitoSinReglas','GenerarInvitacion','GenerarInvitacionExito','PagoPrestador','Prestador','PrestadorEditar','Prestamo','Puesto','PuestoEditar','Reglas','ReglasSinAmpliada','RevisarSolicitudCarga','RevisarSolicitudError','RevisarSolicitud','RevisarSolicitudRechazo','RevisarSolicitudExito'];
async function llenar(panel){
 for(const select of await panel.locator('select:enabled').all()){
  const option=await select.locator('option:not([disabled])').evaluateAll(options=>options.find(o=>o.value)?.value);if(option)await select.selectOption(option);
 }
 for(const input of await panel.locator('input:visible:enabled:not([readonly]):not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea:visible:enabled').all()){
  const p=await input.evaluate(e=>({type:e.type,name:e.name,placeholder:e.placeholder,max:e.max,min:e.min,maxLength:e.maxLength,date:!!e.closest('[data-date-field]')}));
  if(p.date){await input.fill('15/11/2026');await input.press('Tab')}
  else if(p.type==='number')await input.fill(String(Math.min(Number(p.max)||123,Math.max(Number(p.min)||0,2))));
  else if(p.type==='email')await input.fill('persona@example.test');
  else if(p.type==='date')await input.fill('2026-11-15');
  else if(p.type==='time')await input.fill('08:30');
  else {const text=(p.type==='textarea'?'Descripción ficticia de contenido extenso para comprobar reflujo. '.repeat(5):'Dato ficticio de prueba');await input.fill(p.maxLength>0?text.slice(0,p.maxLength):text)}
 }
}
const ts=require('typescript');
const inventory=panelFiles.flatMap(file=>{const source=process.argv.includes('--base')?execFileSync('git',['show','d31753859:'+file],{encoding:'utf8'}):readFileSync(join(root,file),'utf8');const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);const rows=[];function visit(node){if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&node.tagName.getText(ast)==='DrawerShell'){const values=Object.fromEntries(node.attributes.properties.filter(ts.isJsxAttribute).map(a=>[a.name.getText(ast),a.initializer?.getText(ast)]));rows.push({file,instance:rows.length+1,line:ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1,width:values.width??null,tamano:values.tamano??null})}ts.forEachChild(node,visit)}visit(ast);return rows});
expect(inventory).toHaveLength(18);expect(new Set(inventory.map(r=>r.file)).size).toBe(16);
const capturedHashes=hashes();
const medir=e=>{const r=e.getBoundingClientRect();const foot=e.querySelector('footer')??[...e.children].at(-1);const f=foot?.getBoundingClientRect();return {width:r.width,overflow:e.scrollWidth>e.clientWidth,bodyOverflows:[...e.querySelectorAll('form')].map(x=>x.scrollWidth>x.clientWidth),footerBottom:f?.bottom,footerHeight:f?.height,visibleButtons:[...foot?.querySelectorAll('button,a')??[]].map(x=>({name:x.textContent?.trim(),form:x.getAttribute('form'),type:x.getAttribute('type'),disabled:x.disabled})),clipped:[...e.querySelectorAll('button,input:not([type=hidden]),select,textarea')].filter(x=>{const b=x.getBoundingClientRect();return b.width&&(b.right>r.right+1||b.left<r.left-1)}).map(x=>x.id||x.getAttribute('name')||x.textContent?.slice(0,50))}};
async function registrar(panel,scenario,width,state='principal'){
 const metrics=await panel.evaluate(medir);if(!process.argv.includes('--base')){const target=/^(Amonestacion|EditarEmpleado|Empleado|Puesto)/.test(scenario)?640:scenario.startsWith('Reglas')?760:520;expect(Math.abs(metrics.width-Math.min(target,width*.96))).toBeLessThan(1);expect(metrics.overflow).toBe(false);expect(metrics.bodyOverflows).not.toContain(true);expect(metrics.clipped).toEqual([])}results.push({scenario,viewport:width,state,...metrics});await page.screenshot({path:join(output,`${scenario}-${width}-${state}.png`)});writeFileSync(join(output,'report.json'),JSON.stringify({base:process.argv.includes('--base'),inventory,results,errors,hashes:capturedHashes},null,2));
}
try{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 const selected=process.argv.includes('--acciones')?['Amonestacion','AsistenciaEditar','CuotaPrestamo','EmpleadoAcceso','EnviarComunicacion','Feriado','GenerarCorte','GenerarFiniquito','GenerarInvitacion','PagoPrestador','PrestadorEditar','Prestamo','PuestoEditar','Reglas','RevisarSolicitud','RevisarSolicitudRechazo']:process.argv.includes('--case')?[process.argv[process.argv.indexOf('--case')+1]]:scenarios;
 for(const width of (process.argv.includes('--zoom-only')?[]:process.argv.includes('--acciones')?[320]:[1400,390,320]))for(const scenario of selected){
  await page.setViewportSize({width,height:900});await page.goto(server.resolvedUrls.local[0]+'?kind='+scenario);const opener=page.getByRole('button',{name:'Abrir panel ficticio',exact:true});await opener.focus();await page.keyboard.press('Enter');let panel=page.getByRole('dialog');await expect(panel).toBeVisible();await page.evaluate(()=>document.fonts.ready);
  if(scenario==='EditarEmpleado')await expect(panel.locator('form')).toBeVisible();if(scenario.endsWith('Error'))await expect(panel.getByText('Error ficticio de lectura',{exact:true})).toBeVisible();
  if(scenario.startsWith('RevisarSolicitud')&&!scenario.endsWith('Carga')&&!scenario.endsWith('Error'))await expect(panel.locator('#aprobar-solicitud-form')).toBeVisible();
  if(scenario==='EmpleadoAcceso'||scenario==='EmpleadoExito'){await panel.locator('[name=give_access]').check();await expect(panel.locator('[name=access_role]')).toBeVisible()}
  if(['Empleado','EmpleadoEditar'].includes(scenario))await expect(panel.locator('[name=give_access]')).toHaveCount(0);if(scenario.endsWith('SinReglas'))await expect(panel.locator('footer button[type=submit]')).toBeDisabled();if(scenario==='ReglasSinAmpliada')await expect(panel.locator('[name=vigente_desde]')).toBeDisabled();if(scenario==='Reglas')await expect(panel.locator('[name=vigente_desde]')).toBeEnabled();if(scenario==='RevisarSolicitudRechazo')await panel.getByRole('button',{name:'Rechazar',exact:true}).click();
  if(scenario.endsWith('Exito')){
   await llenar(panel);const button=panel.locator('footer button[type=submit]');await button.click();await page.waitForFunction(()=>window.__resolveAction);await page.evaluate(()=>window.__resolveAction({ok:true,createdToken:'token-ficticio-no-valido',invitationLink:location.origin+'/invitacion-ficticia',createdCode:'QA-1',accessWarning:'Aviso ficticio de acceso sin envío real'}));
   if(scenario==='EnviarComunicacionExito')await expect(panel).toHaveAccessibleName('Comunicación enviada');if(scenario==='RevisarSolicitudExito')await expect(panel).toHaveAccessibleName('Solicitud aprobada');if(scenario==='GenerarInvitacionExito')await expect(panel.getByText('Invitación lista',{exact:true})).toBeVisible();if(scenario==='EmpleadoExito')await expect(panel.getByText('Empleado creado · invitación lista',{exact:true})).toBeVisible();
  }
  await registrar(panel,scenario,width);
  if(scenario==='Amonestacion'){
   for(let step=1;step<=3;step++){await llenar(panel);await panel.getByRole('button',{name:'Siguiente',exact:true}).click();await registrar(panel,scenario,width,'paso-'+(step+1))}
   await expect(panel.locator('footer button[type=submit]')).toHaveAttribute('form','amonestacion-form');
  }
  if(process.argv.includes('--acciones')){
   await llenar(panel);const form=panel.locator('form').first();const before=await form.evaluate(e=>[...new FormData(e)]);const submit=panel.locator('footer button[type=submit]');expect(await submit.evaluate(e=>!!e.form)).toBe(true);await submit.focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>window.__resolveAction);await expect(panel.locator('header button')).toBeDisabled();await page.keyboard.press('Escape');await expect(panel).toBeVisible();expect(await page.evaluate(()=>window.__actionCalls)).toBe(1);await page.evaluate(()=>window.__resolveAction({error:'Error ficticio para conservar borrador'}));await expect(panel.getByText('Error ficticio para conservar borrador',{exact:true})).toBeVisible();await expect(submit).toBeEnabled();const after=await form.evaluate(e=>[...new FormData(e)]);expect(after).toEqual(before);await registrar(panel,scenario,width,'error-memoria');results.push({scenario,viewport:width,state:'contrato-formulario',samePayload:true,action:await page.evaluate(()=>window.__actionName),calls:await page.evaluate(()=>window.__actionCalls),focusInside:await panel.evaluate(e=>e.contains(document.activeElement))});
  }
  if(!scenario.endsWith('Carga')){await panel.locator('header button').focus();await page.keyboard.press('Escape');await expect(panel).toHaveCount(0);await expect(opener).toBeFocused()}
 }
 expect(errors).toEqual([]);
}finally{writeFileSync(join(output,'report.json'),JSON.stringify({base:process.argv.includes('--base'),inventory,results,errors,hashes:capturedHashes},null,2));console.log(JSON.stringify({output,count:results.length,errors}));await browser.close();await server.close()}