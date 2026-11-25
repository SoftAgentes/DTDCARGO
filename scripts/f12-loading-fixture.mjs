// Banco React aislado: fallbacks productivos, shell ficticio; no es router Next real.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = process.cwd();
const depsRoot = process.env.F12_DEPS_ROOT || root;
const deps = createRequire(path.join(depsRoot, 'package.json'));
const store = path.join(depsRoot, 'node_modules/.pnpm');
const esbuildPackage = fs.readdirSync(store).find(name => name.startsWith('esbuild@'));
if (!esbuildPackage) throw new Error('No hay esbuild existente; no se instala automáticamente.');
const esbuild = deps(path.join(store, esbuildPackage, 'node_modules/esbuild'));
const folder = process.env.F12_FIXTURE_DIR || path.join(process.env.LOCALAPPDATA, 'DTD-rebrand-evidencia/0688-f12');
fs.mkdirSync(folder, { recursive: true });
const inventory = JSON.parse(fs.readFileSync('scripts/fixtures/f12-rutas.json', 'utf8'));
const routes = inventory.entries.filter(e => e.loading && e.shape !== 'redirect');
const imports = routes.map((e,i) => `import Loading${i} from ${JSON.stringify('@/'+e.loading)};`).join('\n');
const entry = `import React,{Suspense,startTransition,useState} from 'react';import {createRoot} from 'react-dom/client';
${imports}
import {PresentacionCarga} from '@/app/studio/(app)/_components/PresentacionCarga';
const routes=${JSON.stringify(routes)};const fallbacks=[${routes.map((_,i)=>`Loading${i}`).join(',')}];
const cache=new Map();let serial=0;
function prepare(id,delay){const key=++serial;const record={ready:false,id};cache.set(key,record);record.promise=new Promise(resolve=>setTimeout(()=>{record.ready=true;resolve()},delay));return key;}
function Data({request}){const record=cache.get(request);if(!record.ready)throw record.promise;return <article data-content={record.id}><h1>Contenido ficticio</h1><p>{routes[record.id].segment}</p><a href="#dato">Dato de prueba</a></article>}
function App(){const [request,setRequest]=useState(()=>prepare(0,900));const record=cache.get(request);const Loading=fallbacks[record.id];
window.fixtureNavigate=(id,delay=900,refresh=false)=>{const next=prepare(id,delay);if(refresh)startTransition(()=>setRequest(next));else setRequest(next)};
return <div className="fixture-shell"><aside id="shell">Shell ficticio estable <a href="#inicio">Inicio</a></aside><main><PresentacionCarga><Suspense fallback={<Loading/>}><Data request={request}/></Suspense></PresentacionCarga></main></div>}
createRoot(document.getElementById('root')).render(<App/>);window.__F12__=true;`;
await esbuild.build({stdin:{contents:entry,loader:'tsx',resolveDir:root},bundle:true,platform:'browser',outfile:path.join(folder,'bundle.js'),jsx:'automatic',plugins:[{name:'deps-locales',setup(build){
  build.onResolve({filter:/^react(?:-dom)?(?:\/.*)?$/},args=>({path:deps.resolve(args.path)}));
  build.onResolve({filter:/^@\//},args=>{const base=path.join(root,args.path.slice(2));return {path:['','.tsx','.ts'].map(ext=>base+ext).find(file=>fs.existsSync(file))};});
}}]});
const css = fs.readFileSync(path.join(folder,'bundle.css'),'utf8');
fs.writeFileSync(path.join(folder,'style.css'),fs.readFileSync('app/studio/tokens.css','utf8')+css+'\nbody{margin:0;background:var(--bg-base);color:var(--ink);font-family:system-ui}.fixture-shell{display:flex;min-height:100vh}.fixture-shell>aside{width:15%;padding:var(--s-4);border-right:1px solid var(--border)}main{flex:1;min-width:0;padding:var(--s-6)}');
fs.writeFileSync(path.join(folder,'index.html'),'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="root" class="studio-sys"></div><script src="/bundle.js"></script>');
fs.writeFileSync(path.join(folder,'routes.json'),JSON.stringify(routes));
console.log(JSON.stringify({folder,routes:routes.length,limitation:'React Suspense con datos ficticios; no router Next ni servicios'}));
