import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),require=createRequire(import.meta.url);
const cached=fs.readdirSync('node_modules/.pnpm').filter(n=>n.startsWith('esbuild@'));
if(cached.length!==1)throw Error('Esbuild local ambiguo o ausente; no instalar automáticamente.');
const {build}=require(path.resolve('node_modules/.pnpm',cached[0],'node_modules/esbuild'));
const explicitDir=process.env.TRACKING_EVIDENCE_DIR?.trim();
const dir=explicitDir ? path.resolve(explicitDir) : fs.mkdtempSync(path.join(tmpdir(),'tracking-edicion-producto-'));
fs.mkdirSync(dir,{recursive:true});
fs.accessSync(dir,fs.constants.W_OK);
console.log('Destino de evidencia:',dir);
const consumerDir='app/studio/(app)/tracking/[id]/_components/';
const consumers=['ShipmentDataPanel.tsx','ShipmentPlanPanel.tsx'].map(s=>consumerDir+s);
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const fontCss=[['Archivo','archivo-latin-wght.woff2'],['Archivo Black','archivo-black-latin-400.woff2'],['JetBrains Mono','jetbrains-mono-latin-wght.woff2']].map(([name,file])=>`@font-face{font-family:'${name}';font-style:normal;font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(path.join('lib/font-files',file)).toString('base64')}) format('woff2')}`).join('');
const fixtureCss=`*{box-sizing:border-box}body{margin:0;background:var(--bg-base);color:var(--ink)}.fixture{--font-archivo:'Archivo';--font-archivo-black:'Archivo Black';font:400 var(--t-cuerpo)/1.5 var(--f-sans);max-width:960px;margin:auto;padding:var(--s-6)}.fixture aside,.fixture summary{color:var(--ink-soft);font-size:var(--t-caption)}.fixture article{background:var(--bg-surface);border:1px solid var(--border-strong);border-radius:var(--r-lg);padding:var(--s-6)}.fixture h1{font:600 var(--t-pantalla)/1.3 var(--f-display)}.fixture h2{font:600 var(--t-seccion)/1.3 var(--f-display);margin:0 0 var(--s-4)}.fixture nav{display:flex;gap:var(--s-3);margin:var(--s-4) 0}.fixture nav button{font:inherit;padding:var(--s-2) var(--s-4);border:1px solid var(--border-strong);border-radius:var(--r-sm);color:var(--ink);background:var(--bg-surface)}.fixture-controls{display:flex;flex-wrap:wrap;gap:var(--s-4)}.fixture-controls label{display:grid}.fixture :is(button,input,select,textarea,a):focus-visible{outline:2px solid var(--accion-text);outline-offset:var(--s-1)}@media(max-width:600px){.fixture{padding:var(--s-3)}.fixture article{padding:var(--s-4)}}`;
for(const baseline of [true,false]){
  const sources=Object.fromEntries(consumers.map(file=>[file,baseline?execFileSync('git',['show','d26a2e7:'+file],{encoding:'utf8'}):fs.readFileSync(file,'utf8')]));
  const result=await build({entryPoints:['scripts/fixtures/tracking-edicion-producto.tsx'],bundle:true,write:false,outdir:path.join(tmpdir(),'tracking-producto-bundle'),platform:'browser',format:'iife',jsx:'automatic',minify:true,metafile:true,define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'local-only',setup(b){
    b.onLoad({filter:/Shipment(Data|Plan)Panel\.tsx$/},args=>({contents:sources[path.relative(root,args.path).replaceAll('\\','/')],loader:'tsx',resolveDir:path.dirname(args.path)}));
    b.onResolve({filter:/fixture:preflight/},()=>({path:require.resolve('tailwindcss/preflight.css')}));
    b.onResolve({filter:/datos-lectura-actions$/},()=>({path:'lector',namespace:'fixture'}));
    b.onResolve({filter:/(^\.\.\/actions$|datos-reservados-actions$)/},()=>({path:'actions',namespace:'fixture'}));
    b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'fixture'}));
    b.onResolve({filter:/^@\/lib\/i18n$/},()=>({path:'i18n',namespace:'fixture'}));
    b.onResolve({filter:/^@\//},a=>b.resolve(path.resolve(root,a.path.slice(2)),{resolveDir:root,kind:a.kind}));
    b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='lector'?`export const leerDatosEnvio=async()=>window.fixtureRead();`:a.path==='actions'?`export const updateShipment=(id,p,fd)=>window.fixtureSave('datos',id,fd);export const updateShipmentSinUbicacion=(id,p,fd)=>window.fixtureSave('reservado',id,fd);export const updateShipmentPlan=(id,p,fd)=>window.fixtureSave('plan',id,fd);export const changeDestination=async()=>({error:'No disponible en banco local'});export const lookupRateForNewDestination=async()=>({rate:null});`:a.path==='navigation'?`export const useRouter=()=>({refresh(){},push(){throw Error('Navegación bloqueada')}});`:`export const useT=()=>key=>key;`}));
  }}]});
  const server=Object.keys(result.metafile.inputs).filter(s=>/lib\/db\/|supabase|server-only/.test(s.replaceAll('\\','/')));if(server.length)throw Error('Frontera no aislada: '+server.join(','));
  const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text.replaceAll('</script','<\\/script'),css=result.outputFiles.find(f=>f.path.endsWith('.css')).text;
  const html=`<!doctype html><html lang="es" data-density="compact"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:;connect-src 'none';form-action 'none'"><title>Banco producto Datos y Plan</title><style>${fontCss}${css}${fixtureCss}</style><div id="root"></div><script>${js}</script></html>`;
  const name=baseline?'antes':'candidato';fs.writeFileSync(path.join(dir,name+'.html'),html);fs.writeFileSync(path.join(dir,name+'-manifest.json'),JSON.stringify({base:'d26a2e7879d155a87ab3fb0ba9c2d90ea256d02c',html:sha(html),consumers:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,sha(v)])),serverInputs:server.length},null,2));console.log(name,sha(html),html.length);
}
