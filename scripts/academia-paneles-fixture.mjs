/** SDD-0688: ejecutable reproducible, sin Next, datos reales ni HTML heredado. */
import { chromium, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { createServer } = await import(pathToFileURL(require.resolve('vite', {paths:[dirname(require.resolve('vitest/package.json'))]})));
const output = mkdtempSync(join(tmpdir(), 'academia-hidratado-'));
const nested = process.argv.includes('--nested');
const source = 'scripts/fixtures/academia-paneles.tsx';
const mocks = {
 'next/link': `import {createElement} from 'react'; export default function Link(props){return createElement('a',props)}`,
 'next/navigation': 'export const useRouter = () => ({refresh(){}}); export const useSearchParams = () => new URLSearchParams();',
 '@/app/studio/_components/ui/ToastProvider': 'export const useToast = () => ({success(){}});',
 '@/app/studio/(app)/academia/actions': `async function action(...args) { window.__fixturePayload = args.at(-1); await new Promise(r => {window.__resolverFixture = r}); return window.__fixtureSuccess ? {} : {error:'Error de prueba: conserva el borrador para reintentar.'}; } ${['Enrollment','Cohort','Course','Lesson','Module'].flatMap(name=>['create','update'].map(verb=>`export const ${verb}${name}Action = action;`)).join(' ')} export async function loadCourseEditorTreeAction() {window.__treeLoads=(window.__treeLoads??0)+1; return await new Promise(r=>{const resolve=data=>r(data?structuredClone(data):null);(window.__treeRequests??=[]).push(resolve);window.__resolveTree=()=>resolve(window.__treeData)});} export async function lookupStudentCiAction() {return {status:'new',normalized:'fixture'}};`,
};
const entry = `import React from 'react'; import {hydrateRoot} from 'react-dom/client'; import {AcademiaPanelFixture} from '/${source}'; hydrateRoot(document.getElementById('root'), React.createElement(AcademiaPanelFixture));`;
const server = await createServer({root, configFile:false, cacheDir:join(output,"vite-cache"), optimizeDeps:{noDiscovery:true,include:["react","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime"]}, esbuild:{jsx:'automatic'}, ssr:{external:['react','react-dom','react-dom/server','react/jsx-runtime']}, resolve:{alias:{'@':root}}, plugins:[{
 name:'academia-fixture', enforce:'pre', resolveId(id, importer) {
  const matched = Object.keys(mocks).find(key => key.startsWith('@/') && id.replaceAll('\\','/').endsWith(key.slice(1)));
  if(matched) return '\0fixture:'+matched;
  if (id in mocks) return '\0fixture:'+id;
  if (id === '../actions' && importer?.includes('/academia/')) return '\0fixture:@/app/studio/(app)/academia/actions';
  if (id === '/fixture-entry.tsx') return '\0fixture-entry';
 }, load(id) { if(id==='\0fixture-entry') return entry; if(id.startsWith('\0fixture:')) return mocks[id.slice(9)]; }
}], server:{host:'127.0.0.1',port:0}, appType:'custom'});
let browser;
try {
 const {renderToString} = await import('react-dom/server');
 const React = await import('react');
 const {AcademiaPanelFixture} = await server.ssrLoadModule('/'+source);
 const html = renderToString(React.createElement(AcademiaPanelFixture));
 server.middlewares.use(async (req,res,next) => {
  if(req.url?.split('?')[0] !== '/') return next();
  const document = await server.transformIndexHtml('/', `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>
  @font-face{font-family:FixtureNunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}
  @font-face{font-family:FixtureSora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}
  .studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}
  </style></head><body class="studio-sys"><div id="root">${html}</div><script type="module" src="/fixture-entry.tsx"></script></body></html>`);
  res.setHeader('Content-Type','text/html');res.end(document);
 });
 await server.listen();
 const url = server.resolvedUrls.local[0];
 browser = await chromium.launch({headless:true});
 const page = await browser.newPage();
 page.setDefaultTimeout(10000);
 const errors=[];page.on('pageerror', error => errors.push(error.message));
 const results=[];const regressions=[];
 if(!nested) for (const kind of ['Enrollment','Cohort','Course','Lesson','Module']) for (const theme of ['light','dark']) for (const width of [1400,375,320]) {
  if(kind!=='Enrollment' && width!==1400) continue;
  await page.setViewportSize({width,height:800});await page.goto(url);
  await page.evaluate(theme => {document.documentElement.dataset.theme=theme;document.documentElement.dataset.density='compact'},theme);
  const opener=page.getByRole('button',{name:'Abrir '+kind,exact:true});
  await opener.evaluate(el=>{window.__activador=el});
  await opener.focus();await page.keyboard.press('Enter');
  const panel=page.getByRole('dialog');await expect(panel).toBeVisible();await expect(panel).toBeFocused();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('14px FixtureNunito') && document.fonts.check('18px FixtureSora'))).toBe(true);
  const name=panel.locator('form input').first();const draft='Nombre de prueba largo para revisar el borrador';await name.fill(draft);
  if(kind==='Enrollment') await page.getByLabel('Correo').fill('prueba@example.invalid');
  const submit=panel.locator('button[type=submit]');await expect(submit).toBeEnabled();
  expect(await submit.evaluate(el=>el.form?.id)).toBe(kind.toLowerCase()+'-form');
  await submit.focus();await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Cerrar',exact:true})).toBeFocused();
  await submit.click();await expect(submit).toBeDisabled();await page.keyboard.press('Escape');await expect(panel).toBeVisible();
  expect(await page.evaluate(()=>Object.values(window.__fixturePayload).includes('Nombre de prueba largo para revisar el borrador'))).toBe(true);
  await expect(panel.getByRole('button',{name:'Cancelar',exact:true})).toBeDisabled();
  await page.evaluate(()=>window.__resolverFixture());await expect(submit).toBeEnabled();
  await expect(name).toHaveValue(draft);
  await expect(panel).toContainText('Error de prueba');
  const measured=await panel.evaluate(panel=>{
   const b=panel.getBoundingClientRect();const footer=panel.querySelector('footer').getBoundingClientRect();
   return {width:b.width, overflow:panel.scrollWidth>panel.clientWidth, footerVisible:footer.bottom<=innerHeight, clipped:[...panel.querySelectorAll('input,button,label,footer')].filter(el=>{const r=el.getBoundingClientRect();return r.left<b.left || r.right>b.right}).length};
  });
  expect(Math.abs(measured.width-Math.min(['Enrollment','Module'].includes(kind)?520:640,width*.96))).toBeLessThan(1);expect(measured.overflow).toBe(false);expect(measured.clipped).toBe(0);expect(measured.footerVisible).toBe(true);
  await page.screenshot({path:join(output,`${kind}-${theme}-${width}.png`)});
  await page.keyboard.press('Escape');await expect(panel).toHaveCount(0);const restoredFocus = await opener.evaluate(el => document.activeElement === el);
  const focusAfterClose = await page.evaluate(() => document.activeElement?.tagName);
  expect(await opener.evaluate(el=>el===window.__activador)).toBe(true);
  await opener.focus();await page.keyboard.press('Enter');await expect(panel).toBeFocused();
  await panel.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(panel).toHaveCount(0);
  const cancelRestored=await opener.evaluate(el=>el===window.__activador && document.activeElement===el);
  await opener.focus();await page.keyboard.press('Enter');await expect(panel).toBeFocused();
  await panel.locator('form input').first().fill(draft);await submit.click();await expect(submit).toBeDisabled();
  await page.evaluate(()=>{window.__fixtureSuccess=true;window.__resolverFixture()});await expect(panel).toHaveCount(0);
  const successRestored=await opener.evaluate(el=>el===window.__activador && document.activeElement===el);

  results.push({kind,theme,viewport:width,...measured,restoredFocus,cancelRestored,successRestored,focusAfterClose});console.log(JSON.stringify(results.at(-1)));
 }
 if(nested) for(const child of ['Course','Module','Lesson']) for(const close of ['Escape','Cancelar','Guardar','SinActivador','SinCurso']) {
  if(child==='Course' && close==='SinActivador') continue;
  await page.setViewportSize({width:1400,height:900});await page.goto(url);
  await page.evaluate(()=>{window.__treeData={id:'fixture-curso',tenant_id:'fixture',title:'Curso ficticio',slug:'curso-ficticio',tier:'inicial',status:'borrador',summary:'Resumen ficticio',level:null,sort:0,modules:[{id:'fixture-modulo',tenant_id:'fixture',course_id:'fixture-curso',title:'Modulo ficticio',sort:0,lessons:[{id:'fixture-leccion',module_id:'fixture-modulo',course_id:'fixture-curso',tenant_id:'fixture',title:'Leccion ficticia',kind:'video',status:'borrador',sort:0,widget:null,duration_min:null,free_preview:false}]}]}});
  const opener=page.getByRole('button',{name:'Abrir CourseEditor',exact:true});await opener.focus();await page.keyboard.press('Enter');
  const editor=page.getByRole('dialog').first();await editor.evaluate(el=>{window.__editor=el});await expect(editor).toContainText('Cargando');
  await expect.poll(()=>page.evaluate(()=>typeof window.__resolveTree)).toBe('function');await page.evaluate(()=>window.__resolveTree());
  const trigger=child==='Course'?editor.getByRole('button',{name:'Editar curso',exact:true}):editor.getByRole('button',{name:'Editar',exact:true}).nth(child==='Module'?0:1);
  await trigger.evaluate(el=>{window.__nestedActivator=el});await trigger.focus();await page.keyboard.press('Enter');
  const sub=page.getByRole('dialog').last();await expect(page.getByRole('dialog')).toHaveCount(2);await expect(sub).toBeFocused();
  const submit=sub.locator('button[type=submit]');await submit.focus();await page.keyboard.press('Tab');await expect(sub.getByRole('button',{name:'Cerrar',exact:true})).toBeFocused();
  if(close==='Guardar') {
   await sub.locator('form input').first().fill('Cambio ficticio');await submit.click();await expect(submit).toBeDisabled();
   await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(2);await expect(sub.getByRole('button',{name:'Cancelar',exact:true})).toBeDisabled();
   await page.evaluate(()=>{window.__fixtureSuccess=true;window.__resolverFixture()});
  } else if(close!=='Cancelar') await page.keyboard.press('Escape'); else await sub.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(1);await expect.poll(()=>page.evaluate(()=>window.__treeLoads)).toBe(2);
  const during=await page.evaluate(()=>({connected:window.__nestedActivator.isConnected,focused:document.activeElement===window.__nestedActivator,active:document.activeElement?.tagName}));
  await page.evaluate(close=>{if(close==='SinCurso') window.__treeData=null;else {window.__treeData.summary='Recarga verificada';if(close==='SinActivador') window.__treeData.modules=[];}window.__resolveTree()},close);await expect(editor).toContainText(close==='SinCurso'?'No se pudo cargar el curso.':'Recarga verificada');
  if(close==='SinCurso'||close==='SinActivador') await expect(editor).toBeFocused();
  const after=await page.evaluate(()=>({connected:window.__nestedActivator.isConnected,focused:document.activeElement===window.__nestedActivator,active:document.activeElement?.tagName,fallback:document.activeElement===window.__editor}));
  results.push({child,close,during,after});console.log(JSON.stringify(results.at(-1)));
  await page.keyboard.press('Escape');await expect(editor).toHaveCount(0);
 }
 if(nested) {
  await page.goto(url);await page.getByRole('button',{name:'Abrir CourseEditor',exact:true}).click();
  const editor=page.getByRole('dialog');await expect(editor).toContainText('Cargando');
  await expect.poll(()=>page.evaluate(()=>typeof window.__resolveTree)).toBe('function');await page.evaluate(()=>window.__resolveTree());
  await expect(editor).toContainText('No se pudo cargar el curso.');await expect(editor).toBeFocused();
 }
 if(nested) {
  const seed={id:'fixture-curso',tenant_id:'fixture',title:'Curso base',slug:'base',tier:'inicial',status:'borrador',summary:'Base',modules:[{id:'m',tenant_id:'fixture',course_id:'fixture-curso',title:'Modulo base',sort:0,lessons:[]}]};
  async function start() {
   await page.goto(url);await page.evaluate(seed=>{window.__treeData=seed},seed);
   await page.getByRole('button',{name:'Abrir CourseEditor',exact:true}).click();
   await expect.poll(()=>page.evaluate(()=>window.__treeLoads)).toBe(1);await page.evaluate(()=>window.__resolveTree());
   await expect(page.getByRole('dialog').first()).toContainText('Curso base');
  }
  async function closeChild(name,index=0) {
   const editor=page.getByRole('dialog').first();const trigger=editor.getByRole('button',{name,exact:true}).nth(index);
   await trigger.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toHaveCount(2);
   await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(1);
  }
  for(const order of [[1,2],[2,1]]) {
   await start();await closeChild('Editar curso');await closeChild('Editar');
   await expect.poll(()=>page.evaluate(()=>window.__treeLoads)).toBe(3);
   for(const id of order) await page.evaluate(({id,seed})=>window.__treeRequests[id]({...seed,summary:id===1?'Respuesta A':'Respuesta B'}),{id,seed});
   await expect(page.getByRole('dialog')).toContainText('Respuesta B');regressions.push({order,latest:'B'});
  }
  for(const cover of ['hermano','descendiente']) {
   await start();await closeChild('Editar curso');
   if(cover==='hermano') await page.getByRole('button',{name:'Abrir hermano',exact:true}).evaluate(el=>el.click());
   else {await page.getByRole('dialog').first().getByRole('button',{name:'Editar curso',exact:true}).click();}
   const upper=page.getByRole('dialog').last();const lower=page.getByRole('dialog').first();
   const control=upper.locator('input').first();await control.focus();await control.evaluate(el=>el.remove());
   await page.evaluate(seed=>window.__treeRequests[1]({...seed,summary:'Respuesta cubierta'}),seed);
   await expect(lower).toContainText('Respuesta cubierta');await expect(lower).not.toBeFocused();
   await page.keyboard.press('Tab');expect(await upper.evaluate(el=>el.contains(document.activeElement))).toBe(true);
   regressions.push({cover,lowerStoleFocus:false});
  }
  await start();await closeChild('Editar curso');
  await page.getByRole('button',{name:'Cambiar curso',exact:true}).evaluate(el=>el.click());
  await expect.poll(()=>page.evaluate(()=>window.__treeLoads)).toBe(3);
  await page.evaluate(seed=>window.__treeRequests[2]({...seed,id:'otro-curso',title:'Otro curso vigente'}),seed);
  await expect(page.getByRole('dialog')).toContainText('Otro curso vigente');
  await page.evaluate(seed=>window.__treeRequests[1]({...seed,title:'Curso obsoleto'}),seed);
  await expect(page.getByRole('dialog')).toContainText('Otro curso vigente');regressions.push({courseChange:'vigente'});
  await start();await closeChild('Editar curso');await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.evaluate(seed=>window.__treeRequests[1](seed),seed);await expect(page.getByRole('dialog')).toHaveCount(0);regressions.push({unmounted:'ignorado'});
 }
 expect(errors).toEqual([]);
 const files=[source,'app/studio/(app)/academia/_components/CourseEditorDrawer.tsx','scripts/academia-paneles-fixture.mjs',...['Cohort','Course','Enrollment','Lesson','Module'].map(name=>`app/studio/(app)/academia/_components/${name}Drawer.tsx`),'app/studio/_components/ui/drawer/useDialogA11y.ts','app/studio/_components/ui/drawer/DrawerShell.tsx','app/studio/tokens.css','app/studio/studio.css','lib/font-files/nunito-sans-latin-wght.woff2','lib/font-files/sora-latin-wght.woff2'];
 const report={head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),results,regressions,hashes:Object.fromEntries(files.map(file=>[file,createHash('sha256').update(readFileSync(join(root,file))).digest('hex')])),errors};
 writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({output,...report},null,2));
 if(results.some(result=>nested ? !result.during.focused || (['SinCurso','SinActivador'].includes(result.close) ? !result.after.fallback : !result.after.focused) : !result.restoredFocus || !result.cancelRestored || !result.successRestored)) {console.error('FALLO: el foco no vuelve al disparador al cerrar Academia; ver report.json.');process.exitCode=2;}
} finally {await browser?.close();await server.close();}
