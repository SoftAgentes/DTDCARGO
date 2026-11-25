import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';

const [repo, ref, deps] = process.argv.slice(2);
const loadDependency = createRequire(import.meta.url);
const dep = name => loadDependency(path.join(deps, name));
const ts=dep('typescript'),jsx=dep('react/jsx-runtime'),R=dep('react'),{renderToStaticMarkup}=dep('react-dom/server'),{JSDOM}=dep('jsdom');
const git=(...a)=>execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trimEnd();
const sha=git('rev-parse',ref),files=new Set(git('ls-tree','-r','--name-only',sha,'app/portal','lib').split('\n'));
const pagina='app/portal/(app)/facturas/[code]/comprobante/page.tsx';
const sourceBlobs={},cache={};
let fxRate=0.004, ally=false, override={};
const inv=()=>({code:'FICT-001',currency:'VES',clientName:'Cliente ficticio',base:2000,ivaRate:16,ivaAmount:320,total:2320,paid:0,status:'emitida',issuedAt:'2026-01-01',dueDate:null,shipmentCode:'ENV-FICT-01',fxRate,lines:[{qty:1234.5,unitPrice:1,desc:'Concepto ficticio'}],notes:'Nota publica ficticia',...override});
function load(p){
 const file=[p,p+'.ts',p+'.tsx',p+'/index.ts'].find(v=>files.has(v));assert.ok(file,p);
 if(cache[file])return cache[file];
 sourceBlobs[file]=git('rev-parse',sha+':'+file);
 const source=git('show',sha+':'+file);
 const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const exports={};cache[file]=exports;
 function req(k){
  if(k==='react/jsx-runtime')return jsx;
  if(k==='react')return R;
  if(k==='server-only')return {};
  if(k==='next/link')return ({href,children})=>R.createElement('a',{href},children);
  if(k==='next/navigation')return {notFound:()=>{throw Error('Inesperado')}};
  if(k==='@/lib/db/server')return {createClient:async()=>Object.freeze({})};
  if(k==='@/lib/portal/portal-queries')return {getMyInvoice:async()=>inv(),getPortalClient:async()=>({markbox:'XX-YY-1234'})};
  if(k==='@/lib/studio/aliados/brand-resolve')return {resolveBrandForPortal:async()=>({kind:ally?'aliado':'dtd',name:ally?'Aliado ficticio':'DTD Cargo',legalName:'Entidad ficticia',supportEmail:'ayuda@example.invalid',supportWebsite:'https://example.invalid'})};
  if(k==='@/lib/design-tokens')return {CONTACT:{ve:{address:'Lugar ficticio',city:'Ciudad ficticia'}}};
  if(k==='@/components/BrandMark')return {BrandMark:()=>R.createElement('span',{},'Logo de prueba')};
  if(k==='@/components/Icon')return {ArrowIcon:()=>null};
  if(k==='./PrintButton')return {PrintButton:()=>R.createElement('button',{},'Imprimir')};
  if(k.startsWith('@/lib/')&&!/db\/|queries|actions|server\//.test(k))return load(k.slice(2));
  if(k.startsWith('.'))return load(path.posix.join(path.posix.dirname(file),k));
  throw Error('Dependencia no prevista '+k);
 }
 vm.compileFunction(js,['exports','require'],{filename:file})(exports,req);return exports;
}
(async()=>{
 const page=load(pagina).default;
 const outdir=path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0686-0687-comprobante-portal');
 fs.mkdirSync(outdir,{recursive:true});
 const casos=[];
 const fixtures=[
  {name:'dtd-tasa-pequena',rate:0.004,ally:false,data:{ivaRate:16.125}},
  {name:'aliado-precision',rate:12.34567891,ally:true,data:{ivaRate:16.125}},
  {name:'ajuste-negativo',rate:0.004,ally:false,data:{base:-1234.5,total:-1234.5,ivaRate:0,ivaAmount:0,lines:[{qty:-1234.5,unitPrice:1,desc:'Ajuste ficticio'}]}},
  {name:'anulada-con-pago',rate:12.34567891,ally:true,data:{status:'anulada',paid:300}},
  {name:'sobrepago',rate:12.34567891,ally:false,data:{paid:3000}},
 ];
 for(const f of fixtures){
  fxRate=f.rate;ally=f.ally;override=f.data;
  const dto=JSON.stringify(inv());
  const markup=renderToStaticMarkup(await page({params:Promise.resolve({code:'FICT-001'})}));
  assert.equal(JSON.stringify(inv()),dto);
  const html='<!doctype html><html lang="es-VE"><meta charset="utf-8"><title>Comprobante ficticio '+f.name+'</title><body>'+markup+'</body></html>';
  const filename='comprobante-'+sha.slice(0,9)+'-'+f.name+'.html';
  fs.writeFileSync(path.join(outdir,filename),html,'utf8');
  const dom=new JSDOM(html),article=dom.window.document.getElementById('portal-comprobante');assert.ok(article);
  const nodes=[...article.querySelectorAll('*')],linea=article.querySelector('tbody tr');
  const vino=nodes.filter(e=>e.style.color==='var(--doc-wine)').map(e=>e.textContent.trim());
  assert.ok(article.textContent.includes('YY-1234'));assert.ok(!article.textContent.includes('XX-YY-1234'));
  casos.push({fixture:f.name,tasa:f.rate,tasaMostrada:nodes.find(e=>!e.children.length&&e.textContent.includes('BCV'))?.textContent,cantidad:linea.children[1].textContent,subtotal:linea.children[3].textContent,vino,estado:nodes.find(e=>!e.children.length&&/^(Anulada|Pagada|Vencida|Pendiente|Emitida)$/.test(e.textContent.trim()))?.textContent,html:filename,texto:article.textContent});
  dom.window.close();
 }
 const out={sha,sourceBlobs,casos,metodo:'SSR real de fuente Git y helpers con fixtures sinteticos, consultas y marca simuladas; cero servicios. HTML local, no PDF hermano ni gate real.'};
 fs.writeFileSync(path.join(outdir,'comprobante-'+sha.slice(0,9)+'.json'),JSON.stringify(out,null,2));
 const resumen = casos.map(caso => {
  const copia = { ...caso };
  delete copia.texto;
  return copia;
 });
 console.log(JSON.stringify(resumen));
})().catch(e=>{console.error(e);process.exitCode=1});
