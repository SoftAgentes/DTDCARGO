// Banco local del acceso público. No incluye acciones de servidor reales.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {root,hash,options,dependencies,output}=require('./banco.cjs');
const config=options(process.argv.slice(2),'crear');
const {r,esbuild,cr,nr,report}=dependencies(config.deps);
const out=output(config.out);
const actionMock=`export async function requestMagicLink(previous,formData){const email=String(formData.get('email')||'');window.__CALLS__.push({kind:'request',email});if(window.__HOLD__)await new Promise(resolve=>window.__RELEASE__=resolve);if(window.__CASE__==='error')return {error:'Error sintético: no se envió ningún correo.',email};return {resultado:window.__CASE__==='normal'?'enlace':window.__CASE__,email,requests:(previous.requests||0)+1,equipoAvisado:false}}`;
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import {EntrarForm} from '@/app/entrar/EntrarForm';import {EntrarButton} from '@/app/entrar/[code]/_components/EntrarButton';import {Marco,AccesoNoDisponible} from '@/app/entrar/[code]/page';
const q=new URLSearchParams(location.search);window.__CASE__=q.get('state')||'normal';window.__CALLS__=[];window.__HOLD__=false;window.__BANK_READY__=false;
if(q.get('theme')==='dark')document.documentElement.dataset.portalTheme='dark';
function App(){React.useEffect(()=>{window.__BANK_READY__=true},[]);return <><nav aria-label="Banco sintético" style={{padding:8,background:'var(--color-paper)',color:'var(--color-ink)'}}><strong>Banco sin servicios</strong> <button id="hold" onClick={()=>window.__HOLD__=true}>Pausar respuesta ficticia</button> <button id="release" onClick={()=>{window.__HOLD__=false;window.__RELEASE__?.()}}>Resolver respuesta ficticia</button></nav>{q.get('surface')==='code'?<Marco><h1 style={{fontFamily:'var(--font-archivo-black)',fontSize:26}}>Hola Demo, entra a tu portal</h1><EntrarButton code="codigo-sintetico"/></Marco>:q.get('surface')==='unavailable'?<AccesoNoDisponible/>:<EntrarForm notice={q.get('notice')?'Aviso sintético de mantenimiento':null} authedNotBound={false} prefillEmail="demo@example.invalid"/>}</>}
createRoot(document.getElementById('root')).render(<App/>);`;
const mock={
 'next/link':`import React from 'react';export default function Link({children,...p}){return <a {...p}>{children}</a>}`,
 'next/image':`import React from 'react';export default function Image({priority,unoptimized,fill,...p}){return <img {...p}/>}`,
 'next/navigation':`export function unstable_rethrow(){};export const unstable_isUnrecognizedActionError=()=>false;`,
 '@/app/portal/actions':`export async function signOutAction(){window.__CALLS__.push({kind:'signout'})}`,
 '@/lib/db/admin':`export const createAdminClient=()=>{throw new Error('DB prohibida en el banco')}`,
 '@/lib/studio/portal/access-link':`export const classifyAccessLink=()=>{throw new Error('Auth prohibido')};export const firstName=()=>null;export const loadAccessTarget=classifyAccessLink;export const resolveAccessLink=classifyAccessLink;`,
};
const plugin={name:'sin-servicios',setup(b){b.onResolve({filter:/.*/},a=>{
 if(a.path==='./actions'&&a.importer.endsWith('EntrarForm.tsx'))return {path:'magic',namespace:'fixture'};
 if(a.path==='../actions'&&a.importer.endsWith('EntrarButton.tsx'))return {path:'code',namespace:'fixture'};
 if(mock[a.path])return {path:a.path,namespace:'fixture'};
 if(/^react(?:-dom)?($|\/)/.test(a.path))return {path:r.resolve(a.path)};
 if(a.path.startsWith('@/')){const f=path.join(root,a.path.slice(2));return {path:['.tsx','.ts','/index.ts',''].map(x=>f+x).find(fs.existsSync)}}
 });b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'tsx',contents:a.path==='magic'?actionMock:a.path==='code'?`export async function abrirPortalAction(previous,data){window.__CALLS__.push({kind:'code',code:data.get('code')});if(window.__HOLD__)await new Promise(resolve=>window.__RELEASE__=resolve);return {error:'Respuesta sintética: no se consumió ningún código.'}}`:mock[a.path],resolveDir:root}));
 b.onLoad({filter:/page\.tsx$/},a=>a.path.replaceAll('\\','/').endsWith('/entrar/[code]/page.tsx')?{loader:'tsx',resolveDir:path.dirname(a.path),contents:fs.readFileSync(a.path,'utf8')+'\nexport { Marco, AccesoNoDisponible };'}:undefined);
}};
async function build(){const bundled=await esbuild.build({metafile:true,stdin:{contents:entry,loader:'tsx',resolveDir:root},bundle:true,jsx:'automatic',platform:'browser',outfile:path.join(out,'bundle.js'),plugins:[plugin],define:{'process.env.NODE_ENV':'"development"','process.env':'{}'},logLevel:'warning'});
const cssDependencies=new Set();const css=fs.readFileSync(path.join(root,'app/globals.css'),'utf8');const compiler=await cr('@tailwindcss/node').compile(css,{base:config.deps,onDependency(file){cssDependencies.add(path.resolve(file))}});const scanner=new(nr('@tailwindcss/oxide').Scanner)({});
const files=['app/entrar/EntrarForm.tsx','app/entrar/[code]/page.tsx','app/entrar/[code]/_components/EntrarButton.tsx','components/BrandMark.tsx','app/portal/_components/PortalFieldError.tsx'];
const candidates=scanner.scanFiles(files.map(file=>({content:fs.readFileSync(path.join(root,file),'utf8'),extension:'tsx'})).concat([{content:entry,extension:'tsx'}]));
const fonts='@font-face{font-family:ArchivoBank;src:url(/fonts/archivo-latin-wght.woff2);font-weight:100 900}@font-face{font-family:ArchivoBlackBank;src:url(/fonts/archivo-black-latin-400.woff2);font-weight:400}:root{--font-archivo:ArchivoBank;--font-archivo-black:ArchivoBlackBank;--font-brand-display:ArchivoBlackBank}';
fs.writeFileSync(path.join(out,'style.css'),fonts+compiler.build(candidates));fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acceso público: banco sin servicios</title><link rel="stylesheet" href="/style.css"><div id="root"></div><script src="/bundle.js"></script>');
const inputs=[...files,'app/globals.css','lib/font-files/archivo-latin-wght.woff2','lib/font-files/archivo-black-latin-400.woff2'];
// Incluye modulos transitivos y entradas CSS fisicas; los fixtures se conservan en el script.
const transitive=Object.keys(bundled.metafile.inputs).filter(file=>!file.startsWith('fixture:')&&!file.startsWith('<')).map(file=>path.resolve(root,file));
const physical=[...new Set([...inputs.map(file=>path.join(root,file)),...transitive,...cssDependencies])];
const hashes=Object.fromEntries(physical.map(file=>[path.relative(root,file).replaceAll('\\','/'),hash(file)]));
const artifacts=Object.fromEntries(['bundle.js','style.css','index.html'].map(file=>[file,hash(path.join(out,file))]));
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({base:'89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e',qaOrigin:'70fa36e25',cssDependencies:[...cssDependencies],bundleInputs:bundled.metafile.inputs,files,candidates:candidates.length,callbacks:'memoria; sin backend',dependencies:report,inputs:hashes,artifacts},null,2));console.log(JSON.stringify({out,candidates:candidates.length}));}
build().then(()=>{if(config.buildOnly)return;http.createServer((req,res)=>{const url=new URL(req.url,'http://127.0.0.1');let file;if(url.pathname.startsWith('/fonts/'))file=path.join(root,'lib/font-files',path.basename(url.pathname));else if(url.pathname.startsWith('/brand/'))file=path.join(root,'public/brand',path.basename(url.pathname));else file=path.join(out,['/bundle.js','/style.css'].includes(url.pathname)?url.pathname.slice(1):'index.html');fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'Content-Type':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':file.endsWith('.png')?'image/png':'text/html; charset=utf-8'});res.end(e?'No disponible':data)})}).listen(8782,'127.0.0.1',()=>console.log('Banco 8782 · PID '+process.pid));}).catch(e=>{console.error(e);process.exitCode=1});
