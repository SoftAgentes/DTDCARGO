/** Banco local, sin servicios reales. --prepare no levanta servidor ni navegador. */
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const output=resolve(tmpdir(),"dtd-task_e41d4336d018");
const matrix={base:"f2f197879",status:"PREPARADO_NO_EJECUTADO",appearances:["light","dark"],viewports:[{width:320,height:844},{width:390,height:844},{width:1440,height:1000}],zoom:[100,200],scenarios:[
 {id:"costing-negative",designs:["Overview","Ranking de embarques","Desglose por categoría","Margen por ruta","Contenedores","Templates por ruta","Forecast pipeline","editor de costos"],purpose:"Cifras largas, margen negativo y positivo; columnas finales/acciones"},
 {id:"costing-partial",designs:["Overview","Ranking de embarques","Margen por ruta","Contenedores"],purpose:"Subtotal/raya sin tasa, VES desactivado; cero de otra fila"},
 {id:"costing-zero",designs:["Overview","Desglose por categoría","Ranking de embarques"],purpose:"Cero genuino, denominadores y estados vacíos"},
 {id:"agents-large",designs:["KPI","fila","modal de run","tool call","SkillCard estimación"],purpose:"Costo hasta 4 decimales; 1.234,57M tokens y minutos grandes"},
 {id:"agents-micro",designs:["KPI","fila","modal","SkillCard estimación"],purpose:"<$0,01, umbrales tokens 999/1000/999999/1000000 y latencia 999/1000/59999/60000"},
 {id:"agents-null",designs:["fila","modal"],purpose:"Ausencia diferenciada de cero"}],checks:["Texto esperado y precisión","window.fixtureMeasure(): rect de texto y TODOS los ancestros con overflow","documentWidth frente a innerWidth","Scroll interno y última columna o acción alcanzable al extremo derecho","Tab/Shift+Tab y Enter/Space para tabs y filas; Escape/foco restaurado de modal y drawer","Zoom nativo 200% más 320/390 de viewport, sin CSS zoom que falsee medición","Comparar snapshot JSON de window.fixtureInputs antes/después de navegación"]};
if(process.argv.includes("--prepare")){
 const ts=await import("typescript");
 const entry="scripts/fixtures/costing-agentes-visual.tsx";
 const source=await readFile(resolve(root,entry),"utf8");
 const parsed=ts.transpileModule(source,{fileName:entry,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
 const diagnostics=(parsed.diagnostics??[]).map(d=>ts.flattenDiagnosticMessageText(d.messageText,"\n"));
 if(diagnostics.length)throw new Error(diagnostics.join("\n"));
 const inputs=[entry,"scripts/fixtures/costing-agentes-visual.css","app/studio/studio.css","app/studio/tokens.css","lib/font-files/sora-latin-wght.woff2","lib/font-files/nunito-sans-latin-wght.woff2","lib/font-files/jetbrains-mono-latin-wght.woff2","app/studio/(app)/costing/_components/CostingClient.tsx","app/studio/(app)/costing/_components/CostEditorDrawer.tsx","app/studio/(app)/admin/agentes/_components/RunsTable.tsx","app/studio/(app)/admin/agentes/_components/AgentKpisRow.tsx","app/studio/(app)/admin/agentes/_components/SkillCard.tsx"];
 const hashes={};for(const f of inputs){await access(resolve(root,f));hashes[f]=createHash("sha256").update(await readFile(resolve(root,f))).digest("hex");}
 await mkdir(output,{recursive:true});await writeFile(resolve(output,"preparacion.json"),JSON.stringify({matrix,hashes,tsxDiagnostics:diagnostics,serverStarted:false,browserStarted:false},null,2));
 console.log(JSON.stringify({output,matrix,checkedFiles:inputs.length,tsxDiagnostics:diagnostics,serverStarted:false,browserStarted:false},null,2));
}else if(process.argv.includes("--serve")){
 // Iniciar únicamente después de la señal del Director. Solo loopback.
 const {createServer}=await import(pathToFileURL(createRequire(createRequire(import.meta.url).resolve("vitest/package.json")).resolve("vite")).href);const {default:react}=await import("@vitejs/plugin-react");
 const sharedTheme=(await readFile(resolve(root,"app/globals.css"),"utf8")).match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1];
 if(!sharedTheme) throw new Error("No se encontró el bloque @theme de producto");
 const actionNames=["saveShipmentCosts","createTemplate","updateTemplate","deleteTemplate","softDeleteTemplate","restoreTemplate"];
 const server=await createServer({root,configFile:false,plugins:[react(),{name:"limites-fixture",enforce:"pre",resolveId(id,importer){
  if(id==="server-only")return "\0fixture-server-only";
  if(id==="next/navigation")return "\0fixture-navigation";
  if(id==="next/link")return "\0fixture-link";
  if((id==="../actions"||id.endsWith("/costing/actions"))&&importer?.includes("costing"))return "\0fixture-actions";
 },load(id){
  if(id==="\0fixture-server-only")return "export {};";
  if(id==="\0fixture-navigation")return `export const useRouter=()=>({push:()=>{},refresh:()=>{},replace:()=>{}});export const usePathname=()=>'/fixture';export const useSearchParams=()=>new URLSearchParams(location.search);`;
  if(id==="\0fixture-link")return `import {createElement} from 'react';export default function Link({children,href,...props}){return createElement('a',{...props,href,onClick:e=>e.preventDefault()},children)}`;
  if(id==="\0fixture-actions")return actionNames.map(n=>`export async function ${n}(){throw new Error('Fixture: acción real bloqueada')}`).join(';');
 },configureServer(s){s.middlewares.use(async(req,res,next)=>{if(!req.url?.startsWith('/_fixture'))return next();res.setHeader('Content-Type','text/html;charset=utf-8');res.end(await s.transformIndexHtml('/_fixture',`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{${sharedTheme}}</style><title>Banco Costing / Agentes</title></head><body><div id="root"></div><script type="module" src="/scripts/fixtures/costing-agentes-visual.tsx"></script></body></html>`));});}}],resolve:{alias:{"@":root}},server:{host:"127.0.0.1",port:3091,strictPort:true},css:{postcss:{plugins:[]}}});
 await server.listen();console.log('Preparado para señal de navegador: http://127.0.0.1:3091/_fixture?scenario=costing-negative&theme=light');
}else throw new Error("Usa --prepare o --serve (este último solo tras señal del Director)");
