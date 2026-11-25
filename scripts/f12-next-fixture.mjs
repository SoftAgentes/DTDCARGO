import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd();
const deps=process.env.F12_DEPS_ROOT || root;
const folder=process.env.F12_NEXT_DIR || path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0688-f12-next');
const app=path.join(folder,'app');
const inventory=JSON.parse(fs.readFileSync('scripts/fixtures/f12-rutas.json','utf8'));
function write(file,content){const target=path.join(folder,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content);}
const hashes={};
for(const file of ['app/studio/(app)/_components/OperacionCargando.tsx','app/studio/(app)/_components/OperacionCargando.module.css','app/studio/(app)/_components/EsqueletoOperacion.tsx','app/studio/(app)/_components/PresentacionCarga.tsx',...['embarques','tracking','clientes','cobranzas','facturacion'].map(name=>`app/studio/(app)/${name}/layout.tsx`),...['clientes','embarques'].map(name=>`app/studio/(app)/${name}/@ficha/loading.tsx`),...inventory.entries.flatMap(e=>e.loading?[e.loading]:[])]){
  const bytes=fs.readFileSync(file);write(file,bytes);hashes[file]=crypto.createHash('sha256').update(bytes).digest('hex');
}
write('lib/studio/rbac-guard.ts','/** Gate ficticio exclusivo del banco, sin autenticación ni servicios. */ export async function requireModuleView(_name:string) {}');
write('package.json',JSON.stringify({name:'f12-next-fixture',private:true}));
write('tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',lib:['dom','esnext'],jsx:'preserve',module:'esnext',moduleResolution:'bundler',esModuleInterop:true,skipLibCheck:true,paths:{'@/*':['./*']}},include:['**/*.ts','**/*.tsx','.next/types/**/*.ts'],exclude:['node_modules']}));
write('next.config.mjs','export default {devIndicators:false};');
if(!fs.existsSync(path.join(folder,'node_modules')))fs.symlinkSync(path.join(deps,'node_modules'),path.join(folder,'node_modules'),'junction');
write('app/globals.css',fs.readFileSync('app/studio/tokens.css','utf8')+'\nbody{margin:0;font-family:system-ui;background:var(--bg-base);color:var(--ink)}.shell{display:block;min-height:100vh}.shell>aside{padding:var(--s-4)}main{flex:1;min-width:0;padding:var(--s-6)}.fixture-panel{position:fixed;inset:5% 2% 5% auto;width:60%;padding:var(--s-6);background:var(--bg-elevated);border:1px solid var(--border)}/* Instrumentación exclusiva del banco: marca de pintura, sin alterar flujo ni foco. */ [data-loading-shape]::after{content:"";position:fixed;right:0;bottom:0;width:4px;height:4px;background:rgb(255,0,255);pointer-events:none;z-index:2147483647}');
write('app/layout.tsx',`import './globals.css';export default function Root({children}){return <html lang="es"><body className="studio-sys">{children}</body></html>}`);
write('app/studio/(app)/layout.tsx',`import {Controls} from '@/Controls';import {PresentacionCarga} from '@/app/studio/(app)/_components/PresentacionCarga';export default function Shell({children}){return <div className="shell"><aside id="native-shell"><Controls/></aside><main><PresentacionCarga>{children}</PresentacionCarga></main></div>}`);
write('Controls.tsx',`'use client';import {useEffect} from 'react';import Link from 'next/link';import {useRouter} from 'next/navigation';export function Controls(){const r=useRouter();useEffect(()=>{window.__F12_CONTROLS_READY__=true;return()=>{window.__F12_CONTROLS_READY__=false}},[]);return <nav><p>Shell ficticio</p><Link prefetch={false} href="/studio/clientes?delay=900">Clientes</Link><br/><Link prefetch={false} href="/studio/embarques?delay=900">Embarques</Link><br/><Link prefetch={false} href="/studio/tracking?delay=900">Tracking</Link><br/><button onClick={()=>r.refresh()}>Recargar datos</button><button onClick={()=>r.back()}>Volver</button></nav>}`);
write('FixtureData.tsx',`import Link from 'next/link';import {connection} from 'next/server';export async function FixtureData({name,searchParams,panel=false}){await connection();const q=await searchParams;const delay=Math.min(Number(q?.delay??600),2000);await new Promise(r=>setTimeout(r,delay));if(q?.error==='1')throw Error('Fallo ficticio del banco F12');return <article data-native-content={name} className={panel?'fixture-panel':undefined}><h1>{panel?'Ficha ficticia':'Datos ficticios'}</h1><p>{name}</p><p data-version>{Date.now()}</p><Link prefetch={false} href={name==='embarques'?'/studio/embarques/ficha-cliente/DTD-DEMO?delay=900':'/studio/clientes/ficha/DTD-DEMO?delay=900'}>Abrir ficha ficticia</Link></article>}`);
write('app/studio/(app)/tracking/error.tsx',`'use client';import Link from 'next/link';export default function FixtureError(){return <section role="alert"><h1>Error ficticio</h1><Link prefetch={false} href="/studio/dashboard?delay=0">Volver al inicio ficticio</Link></section>}`);
for(const entry of inventory.entries){
  if(entry.shape==='redirect'){
    const destination=entry.destination || '/studio/clientes/DTD-DEMO';
    write(entry.page,`import {redirect} from 'next/navigation';export default function Alias(){redirect(${JSON.stringify(destination)});}`);
  }else if(entry.shape==='empty-slot')write(entry.page,'export default function Empty(){return null;}');
  else if(entry.shape==='intercepted-slot')write(entry.page,`import {FixtureData} from '@/FixtureData';export default async function Page({searchParams}){return <FixtureData name="${entry.segment}" searchParams={searchParams} panel/>;}`);
  else write(entry.page,`import {FixtureData} from '@/FixtureData';export default function Page({searchParams}){return <FixtureData name="${entry.segment}" searchParams={searchParams}/>;}`);
}
for(const modulo of ['clientes','embarques']){
  write(`app/studio/(app)/${modulo}/@ficha/default.tsx`,'export default function Empty(){return null;}');
}
write('source-hashes.json',JSON.stringify(hashes,null,2));
console.log(JSON.stringify({folder,app,routes:inventory.entries.length,sourceFiles:Object.keys(hashes).length,limitation:'Router Next real; páginas, gates, panel y shell ficticios, sin servicios.'}));
