import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';

const root=process.cwd(),require=createRequire(import.meta.url);
const cached=fs.readdirSync(path.join(root,'node_modules/.pnpm')).filter(name=>name.startsWith('esbuild@'));
if(cached.length!==1)throw Error('Se requiere un único esbuild existente en el cache local, sin instalar dependencias.');
const {build}=require(path.join(root,'node_modules/.pnpm',cached[0],'node_modules/esbuild'));
const output=path.resolve(root,'docs/design/studio/tracking-datos-plan-propuesta');
const digest=data=>crypto.createHash('sha256').update(data).digest('hex');
const entry='scripts/fixtures/tracking-propuesta.tsx';
const actions=`const blocked=async()=>{window.propuestaFronterasInvocadas=(window.propuestaFronterasInvocadas??0)+1;throw Error('Frontera de negocio bloqueada en la propuesta local');};export const updateShipment=blocked,updateShipmentPlan=blocked,updateShipmentSinUbicacion=blocked,changeDestination=blocked;export const lookupRateForNewDestination=async()=>({rate:null});`;
const result=await build({entryPoints:[entry],absWorkingDir:root,bundle:true,write:false,outdir:path.join(process.env.TEMP??output,'tracking-propuesta-7db2-bundle'),format:'iife',platform:'browser',target:'es2022',jsx:'automatic',minify:true,metafile:true,define:{'process.env.NODE_ENV':'"production"'},plugins:[{
  name:'fronteras-locales',setup(b){
    b.onResolve({filter:/fixture:preflight/},()=>({path:require.resolve('tailwindcss/preflight.css')}));
    b.onResolve({filter:/(^\.\.\/actions$|datos-reservados-actions$)/},()=>({path:'acciones',namespace:'propuesta'}));
    b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'propuesta'}));
    b.onResolve({filter:/^@\/lib\/i18n$/},()=>({path:'i18n',namespace:'propuesta'}));
    b.onResolve({filter:/^@\//},a=>b.resolve(path.resolve(root,a.path.slice(2)),{resolveDir:root,kind:a.kind}));
    b.onLoad({filter:/.*/,namespace:'propuesta'},a=>({loader:'js',contents:a.path==='acciones'?actions:a.path==='navigation'?`export const useRouter=()=>({refresh(){},push(){throw Error('Navegación externa bloqueada')}});`:`export const useT=()=>key=>key;`}));
  },
}]});
const forbidden=Object.keys(result.metafile.inputs).filter(file=>/lib\/db\/|@supabase|server-only|dotenv/.test(file.replaceAll('\\','/')));
if(forbidden.length)throw Error('El bundle incluyó una frontera de servidor: '+forbidden.join(','));
const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text.replaceAll('</script','<\\/script');
const css=result.outputFiles.find(f=>f.path.endsWith('.css')).text;
const fonts=[['Nunito Sans','nunito-sans-latin-wght.woff2'],['Sora','sora-latin-wght.woff2'],['JetBrains Mono','jetbrains-mono-latin-wght.woff2']].map(([name,file])=>`@font-face{font-family:'${name}';font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root,'lib/font-files',file)).toString('base64')}) format('woff2')}`).join('');
const html=`<!doctype html><html lang="es" data-theme="light" data-density="compact"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>DTD-FICTICIO · Propuesta Datos y Plan</title><style>${fonts}${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'tracking-propuesta.html'),html);
const consumers=['app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx','app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel.tsx','app/studio/_components/ui/Ficha.tsx','app/studio/_components/ui/NumericInput.tsx'];
const sourceSample=path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0688-plan-permisos-director/tracking-muestra-7e02504f.html');
const manifest={base:'c80cde253c0b8dcd25fea045daf6d7c6ec9ae70a',htmlSha256:digest(html),bytes:Buffer.byteLength(html),consumerHashes:Object.fromEntries(consumers.map(file=>[file,digest(fs.readFileSync(path.join(root,file)))])),fixtureReference:fs.existsSync(sourceSample)?digest(fs.readFileSync(sourceSample)):null,sourceHashes:Object.fromEntries([entry,'scripts/fixtures/tracking-propuesta.css','scripts/fixtures/tracking-propuesta-build.mjs'].map(file=>[file,digest(fs.readFileSync(path.join(root,file)))])),inputs:Object.keys(result.metafile.inputs),limits:'Propuesta local. Componentes reales, submit interceptado, adaptaciones visuales DOM solo en la muestra. Sin servicios, permisos o writes reales.'};
fs.writeFileSync(path.join(output,'manifiesto.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({html:path.join(output,'tracking-propuesta.html'),sha256:manifest.htmlSha256,bytes:manifest.bytes,consumerCount:consumers.length,serverInputs:forbidden.length}));
