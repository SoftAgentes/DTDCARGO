const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {createRequire} = require('node:module');
const root = process.cwd();
const deps=process.env.PORTAL_DEPS_ROOT || root; process.env.NODE_PATH=path.join(deps,'node_modules'); require('module').Module._initPaths(); const r = createRequire(path.join(deps, 'package.json'));
const esbuild = require(path.join(deps,'node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild'));
const cr = createRequire(r.resolve('@tailwindcss/postcss'));
const nr = createRequire(cr.resolve('@tailwindcss/node'));
const folder = process.env.PORTAL_FIXTURE_DIR || path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0688-foco-movil');
fs.mkdirSync(folder,{recursive:true});
const entry = `
import React, {useState} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {PortalShell} from '@/app/portal/_components/PortalShell';
import {usePathname} from 'next/navigation';
export function Fixture(){
 const [theme,setTheme]=useState('light');
 const [complete,setComplete]=useState(false);
 const [calc,setCalc]=useState(0);
 React.useEffect(()=>{const listener=()=>setCalc(x=>x+1);window.addEventListener('portal:open-calc',listener);return()=>window.removeEventListener('portal:open-calc',listener)},[]);
 const pathname=usePathname();
 return <div className="portal-sys"><div data-portal-theme={theme} className="min-h-screen bg-paper">
 <PortalShell name="Cliente Demo" markbox="DTD-DEMO" themed theme={theme} profileComplete={complete} showClub={false} soporteLastReplyAt="2099-01-01T00:00:00Z" sailing={null} sailingDaysToCutoff={null} avisos={[]}>
 <h1>ArnÃ©s aislado del menÃº</h1><p>Ruta ficticia: <output id="ruta">{pathname}</output></p>
 <button id="tema" onClick={()=>setTheme(t=>t==='light'?'dark':'light')}>Cambiar tema</button>
 <button id="perfil" onClick={()=>setComplete(c=>!c)}>Cambiar perfil ficticio</button>
 <p id="estado">{complete?'Perfil completo':'Perfil incompleto'} / {theme} / Calculadora: {calc}</p>
 </PortalShell></div></div>;
}
if(typeof window!=='undefined' && !window.__SSR_MENU__) {hydrateRoot(document.getElementById('root'),<Fixture/>);window.__MENU_HIDRATADO__=true;}
`;
const mocks = {'../actions': 'export async function signOutAction(){};export async function markPortalAvisosSeenAction(){return {ok:true}};export async function setPortalVistaAction(){return {ok:true}};export async function markPortalGuiaVistaAction(){return {ok:true}};',
 'next/navigation': `import {useSyncExternalStore} from 'react';export function useRouter(){return {refresh(){}}};export function usePathname(){return useSyncExternalStore(f=>{window.addEventListener('popstate',f);return()=>window.removeEventListener('popstate',f)},()=>window.location.pathname,()=>'/portal/documentos')}`,
 'next/link': `import React from 'react';export default function Link({href,onClick,children,...props}){return <a {...props} href={href} onClick={e=>{onClick?.(e);if(!e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button===0){e.preventDefault();history.pushState({},'',href);window.dispatchEvent(new Event('popstate'))}}}>{children}</a>}`,
 'next/image': `import React from 'react';export default function Image({priority,fill,unoptimized,...props}){return <img {...props}/>}`,
 './PortalFooter': `export function PortalFooter(){return null}`,
};
const plugin = {name:'fixtures-explicitos',setup(build){
 build.onResolve({filter:/.*/},args=>{
  if(/^react(?:-dom)?($|\/)/.test(args.path))return {path:r.resolve(args.path),external:build.initialOptions.platform==='node'};
  if(mocks[args.path])return {path:args.path,namespace:'fixture'};
  if(args.path.startsWith('@/')){const base=path.join(root,args.path.slice(2));return {path:['.tsx','.ts','.js',''].map(e=>base+e).find(f=>fs.existsSync(f))};}
 });
 build.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:mocks[args.path],loader:'tsx',resolveDir:root}));
}};
(async()=>{
 const common={stdin:{contents:entry,loader:'tsx',resolveDir:root,sourcefile:'fixture.tsx'},bundle:true,plugins:[plugin],jsx:'automatic',logLevel:'warning'};
 await esbuild.build({...common,platform:'browser',outfile:path.join(folder,'bundle.js'),define:{'process.env.NODE_ENV':'"development"'}});
 await esbuild.build({...common,platform:'node',format:'cjs',packages:'external',outfile:path.join(folder,'server.cjs')});
 const {Fixture}=require(path.join(folder,'server.cjs'));
 const React=r('react');const {renderToString}=r('react-dom/server');
 const markup=renderToString(React.createElement(Fixture));
 const compiler=await cr('@tailwindcss/node').compile(fs.readFileSync('app/globals.css','utf8'),{base:root,onDependency(){}});
 const scanner=new (nr('@tailwindcss/oxide').Scanner)({});
 const candidates=scanner.scanFiles(['app/portal/_components/PortalSidebar.tsx','app/portal/_components/PortalShell.tsx','components/BrandMark.tsx','app/portal/_components/PortalTopbar.tsx'].map(file=>({content:fs.readFileSync(path.join(root,file),'utf8'),extension:'tsx'})).concat([{content:entry,extension:'tsx'}]));
 const fontCSS='@font-face{font-family:NunitoFixture;src:url(/fonts/nunito-sans-latin-wght.woff2);font-weight:200 1000}@font-face{font-family:SoraFixture;src:url(/fonts/sora-latin-wght.woff2);font-weight:100 800}@font-face{font-family:MonoFixture;src:url(/fonts/jetbrains-mono-latin-wght.woff2);font-weight:100 800}:root{--font-nunito:NunitoFixture;--font-sora:SoraFixture;--font-jetbrains-mono:MonoFixture}';
 fs.writeFileSync(path.join(folder,'style.css'),fontCSS+compiler.build(candidates)+fs.readFileSync('app/portal/claridad.css','utf8'));
 fs.writeFileSync(path.join(folder,'index.html'),'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MenÃº Portal hidratado aislado</title><link rel="stylesheet" href="/style.css"><div id="root">'+markup+'</div><script src="/bundle.js"></script>');
 if(process.argv.includes('--build-only'))return;
 http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');let file;
  if(url.pathname.startsWith('/fonts/'))file=path.join(root,'lib/font-files',path.basename(url.pathname));
  else if(url.pathname.startsWith('/brand/'))file=path.join(root,'public/brand',path.basename(url.pathname));
  else file=path.join(folder,['/bundle.js','/style.css'].includes(url.pathname)?url.pathname.slice(1):'index.html');
  const type=file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':file.endsWith('.png')?'image/png':'text/html; charset=utf-8';
  fs.readFile(file,(err,data)=>{res.writeHead(err?404:200,{'Content-Type':type});res.end(err?'Fixture no disponible':data)});
 }).listen(8770,'127.0.0.1',()=>console.log(JSON.stringify({pid:process.pid,folder,url:'http://127.0.0.1:8770/portal/documentos',candidates:candidates.length})));
})().catch(e=>{console.error(e);process.exitCode=1});
