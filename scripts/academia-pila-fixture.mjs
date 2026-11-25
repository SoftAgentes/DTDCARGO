/** SDD-0688: consumidores reales con adaptadores sintéticos del arnés de paneles. */
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chromium, expect } from '@playwright/test';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { createServer } = await import(pathToFileURL(require.resolve('vite', {paths:[dirname(require.resolve('vitest/package.json'))]})));
const output = mkdtempSync(join(tmpdir(), 'academia-pila-'));
const source = 'scripts/fixtures/academia-pila.tsx';
const mocks = {
 'next/image': `import {createElement} from 'react'; export default function Image({unoptimized,priority,fill,...props}){return createElement('img',props)}`,
 'next/link': `import {createElement} from 'react'; export default function Link(props){return createElement('a',props)}`,
 'next/navigation': 'export const useRouter = () => ({refresh(){}}); export const useSearchParams = () => new URLSearchParams();',
 '@/app/studio/_components/ui/ToastProvider': 'export const useToast = () => ({success(){},error(){}});',
 '@/app/studio/(app)/academia/actions': `async function action(){throw new Error('Escritura fuera del fixture Pila')} ${['Enrollment','Cohort','Course','Lesson','Module'].flatMap(name=>['create','update'].map(verb=>`export const ${verb}${name}Action = action;`)).join(' ')} export const emitDiplomasAction=action; export const toggleAttendanceAction=action; export async function loadCourseEditorTreeAction(){return null}; export async function lookupStudentCiAction(){return {status:'new',normalized:'fixture'}};`,
};
const entry = `import React from 'react'; import {hydrateRoot} from 'react-dom/client'; import {AcademiaPilaFixture} from '/${source}'; hydrateRoot(document.getElementById('root'), React.createElement(AcademiaPilaFixture));`;
const server = await createServer({root, configFile:false, cacheDir:join(output,'vite-cache'), optimizeDeps:{noDiscovery:true,include:['react','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime']}, esbuild:{jsx:'automatic'}, ssr:{noExternal:['next'],external:['react','react-dom','react-dom/server','react/jsx-runtime']}, resolve:{alias:{'@':root}}, plugins:[{
 name:'academia-pila', enforce:'pre', resolveId(id, importer) {
  const matched = Object.keys(mocks).find(key => key.startsWith('@/') && id.replaceAll('\\','/').endsWith(key.slice(1)));
  if(matched) return '\0fixture:'+matched;
  if(id in mocks) return '\0fixture:'+id;
  if(id==='../actions' && importer?.includes('/academia/')) return '\0fixture:@/app/studio/(app)/academia/actions';
  if(id==='/fixture-entry.tsx') return '\0fixture-entry';
 }, load(id) {if(id==='\0fixture-entry') return entry; if(id.startsWith('\0fixture:')) return mocks[id.slice(9)];}
}], server:{host:'127.0.0.1',port:0}, appType:'custom'});
let browser;
try {
 const {renderToString} = await import('react-dom/server');
 const React = await import('react');
 const {AcademiaPilaFixture} = await server.ssrLoadModule('/'+source);
 const html = renderToString(React.createElement(AcademiaPilaFixture));
 server.middlewares.use(async (req,res,next) => {
  if(req.url?.split('?')[0]!=='/') return next();
  const document = await server.transformIndexHtml('/', `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app/studio/tokens.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>
  @font-face{font-family:FixtureNunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2');font-weight:200 1000}
  @font-face{font-family:FixtureSora;src:url('/lib/font-files/sora-latin-wght.woff2');font-weight:100 800}
  .studio-sys{--font-archivo:FixtureNunito;--font-archivo-black:FixtureSora;font-family:FixtureNunito}
  </style></head><body class="studio-sys"><div id="root">${html}</div><script type="module" src="/fixture-entry.tsx"></script></body></html>`);
  res.setHeader('Content-Type','text/html');res.end(document);
 });
 await server.listen();
 browser = await chromium.launch({headless:true});
 const page = await browser.newPage({viewport:{width:1400,height:1000}});
 const errors=[];page.on('pageerror', error=>errors.push(error.message));
 await page.route('**/*', route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.goto(server.resolvedUrls.local[0]);
 page.setDefaultTimeout(10000);
 await page.locator('#academia-tab-catalogo').click();
 await page.evaluate(()=>document.fonts.ready);
 const catalogo=page.locator('#academia-panel-catalogo > div');
 const diplomas=page.locator('#fixture-diplomas div').filter({has:page.locator(':scope > #diploma-print-area')});
 const results=[];
 for(const [density,cGap,dGap] of [['normal',16,12],['compact',12,8],['ultra',10,6]]) {
  await page.evaluate(d=>document.documentElement.dataset.density=d,density);
  for(const [name,locator,gap] of [['catalogo',catalogo,cGap],['diplomas',diplomas,dGap]]) {
   const measured=await locator.evaluate(el=>({tag:el.tagName,display:getComputedStyle(el).display,direction:getComputedStyle(el).flexDirection,gap:getComputedStyle(el).gap,children:el.children.length,width:el.getBoundingClientRect().width}));
   console.log(JSON.stringify({density,name,...measured}));
   expect(measured.tag).toBe('DIV');expect(measured.display).toBe('flex');expect(measured.direction).toBe('column');expect(measured.gap).toBe(gap+'px');
   results.push({density,name,...measured});
  }
  await page.screenshot({path:join(output,density+'.png'),fullPage:true});
 }
 await page.getByRole('button',{name:'B',exact:true}).click();
 await expect(page.locator('#diploma-print-area .dpl')).toHaveCount(1);
 await page.getByRole('button',{name:'+ Nuevo curso',exact:true}).first().click();
 await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.emulateMedia({media:'print'});
 const print=await page.locator('#diploma-print-area').evaluate(el=>({display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,width:el.getBoundingClientRect().width,toolbarHidden:[...document.querySelectorAll('[data-print-hide]')].every(n=>getComputedStyle(n).display==='none')}));
 expect(print.display).not.toBe('none');expect(print.visibility).toBe('visible');expect(print.toolbarHidden).toBe(true);
 await page.screenshot({path:join(output,'print-context.png'),fullPage:true});
 expect(errors).toEqual([]);
 const files=[source,'scripts/academia-pila-fixture.mjs','app/studio/_components/ui/Pila.tsx','app/studio/(app)/academia/_components/AcademiaClient.tsx','app/studio/(app)/academia/diplomas/_components/DiplomasClient.tsx','app/studio/tokens.css','app/studio/studio.css'];
 const report={head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),results,print,errors,hashes:Object.fromEntries(files.map(f=>[f,createHash('sha256').update(readFileSync(join(root,f))).digest('hex')]))};
 writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({output,...report},null,2));
} finally {await browser?.close();await server.close();}
