// QA local: compara cada archivo aportado con su cabeza revisada.
import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const git = (...args) => cp.execFileSync('git', args, {encoding:'utf8'}).trim();
const snapshot=git('rev-parse','HEAD');
const comparisons=new Map();
function changed(a,b){
 const key=JSON.stringify([a,b]);
 if(!comparisons.has(key))comparisons.set(key,new Set(git('diff','--no-renames','--name-only','-z',a,b).split('\0').filter(Boolean)));
 return comparisons.get(key);
}
const base='fc36b40c58c2094f47f3d22f6b11c84ee67c6c23';
const refs=['732f56368639f8cc10879edc335b64b7a809c926','8a4a0ae0a','a17f4a04b','7243f2054','ab067f4d6','ab0b4a4bc','4821a9a72','08d897efb08ffd63bcf63050f9337237a282e459','b7c3912b40393da150f7b9dedb9d2326a58ed6e4'];
refs.push('2ae72bac38f52618924abda1145e29fe0135fd8f');
refs.push('f31a4cbd28c3c5275856c9d42c8157e0acb40036');
refs.push('9595175d21fe2b46bbe531d1f97dbf0b4661f2b4');
refs.push('e0bc0be33b7738eeb3d95cb98e5e504370250703','b8304de9593055113e1eebceaa152b4bf5b4d4c0');
// Cabezas revisadas posteriores al verify congelado, en orden de reunión.
const posterior=['e1f2667161e20f75e5a0a2ad87adfb5ed031ce70','03bef1b25394eae2f75bf48c1c8a94813e3f8381','059a0570571876741113f4bdffe59227668b06eb','95cbef9041667958c833d568f1eaad438259ea33','4a2196c39a9a7a2a8530622a00b44d0cb69e538f','94420370e1ab1f4e63c7e712809ff7c74d08d8c6','8591c1dff7658a9fae3eba184d9be8193e44f9f9','08c4ed45c46529aec73fb274573e244e37ea4891'];
posterior.push('3bc494564494a8b3e6659367696d9c81effc78b8','1b34d273f54e0fff74f74175df48a0e54eb0fc58','17387797139cb737ed83509881c9c13b6f080f89','46a146a83f179314179c171cee416524a7df4de4','a592f27891f582a9bca10628c51261834ead41f2');
posterior.push('52fbed08c640736918f042e7d35e508bbc1be024','b6296ab8313dbe82cc2d9ed4af34b55156f140b7','29bfaebe7150fe1d0d113b481a2f7c2fb5dcabc5');
posterior.push('7c7a613f0a02269e0345e1a8f460259924929cf4');
posterior.push('b87538adc1565370ba5f2267ad1719bd7dd422e7');
posterior.push('32fe54d4db3625a9b484d5e347339751439ce87f');
posterior.push('2ebc1096a4c986a6f5fede5b5bdf69ed9f766bba');
posterior.push('a5e4765b71260319a07e8631a2f2eda556826a41');
posterior.push('3f5612aca31c7a9c675111625e99683484a78b51');
posterior.push('e0394c1505cf56379affc5d5e7ea332aba74b707','f23e5ce6a52cbb398f0dac3dd9747cc728066287');
posterior.push('9ae2752c56e76790d009af26aab3d261544e9760','d439b0c3b9f4a0fedc41a1f50905023fbac7f04a');
posterior.push('e3b75e48cf0b85707a590ddbcde80ec7901784f0','69ea3eff851116fe0a803a7091e80244fa8b7d37','76ad7dba43579b0021c6c52a4a7caade18f6d042');
posterior.push('c9b3c82c73daab5b42ebf40a52d4325d4f060c8b');
posterior.push('b06760c6ecf562e76809b029d78695e3ec0a2e0c');
posterior.push('d32959e9191e795a131a4e6e6ccf0261e2e497e0','edd07630ec94e69cfeeb3712c2f6ee14084a13d6','617a6bd54b806f626155652e48de46d10e611f9f','f2f19787995a61c2c13666b870279b023141d8e6','305a59c08a680e66ada5672836cc78b42c0ccd2e','ef74e51c762c44eea326503ae0b85058c210dcca','3b4f989facad823a5404c671f9d04623985521ce');
posterior.push('ec41ef6e0d9aeac2d6127701dd54bed21b72ac0c','b6fd7f1300b6aa150ec3ea9074f37045e246dd4c','681bd3741ed4b9f625331a97f659708d15995159','f5fd1b93e5be83ec3e45183f3fade1c8e02d69aa');
posterior.push('4564da1c533618af9f1c3a8ae866b1384e715a1a');
refs.push(...posterior);
const specs=new Set(['docs/specs/0687-rebrand-cifras-formato-ve/spec.md','docs/specs/0688-rebrand-simetria-pantallas/spec.md','docs/specs/0686-rebrand-color-accion-azul/spec.md']);
const latest=new Map();
const ownInstrumentation=new Set(['scripts/qa-rebrand-procedencia.mjs','scripts/portal-foco-fixture.cjs','scripts/portal-foco-regression.cjs','scripts/portal-foco-fixture.mjs','scripts/portal-foco-regression.mjs','.agents/handoffs/0687-tarifas/antes.cjs','.agents/handoffs/0687-tarifas/observar.cjs','.agents/handoffs/task_12c382a96843-postverify.md']);
for(const ref of posterior){
 const parent=git('merge-base','62787ff61',ref);
 for(const p of git('diff','--name-only','--diff-filter=ACMR',parent,ref).split('\n').filter(Boolean))if(!specs.has(p)){
  const previous=latest.get(p);
  if(p==='lib/shared/cifras.ts'){latest.set(p,'2ebc1096a4c986a6f5fede5b5bdf69ed9f766bba');continue;} // Solapamiento resuelto por firma optativa aprobada.
  if(p==='__tests__/movil-referidos-cifras.test.tsx'){latest.set(p,ref);continue;} // Dos deltas independientes; unión comprobada abajo.
  if(!previous||ownInstrumentation.has(p)){latest.set(p,ref);continue;}
  if(!changed(previous,ref).has(p))continue;
  const common=git('merge-base',previous,ref);
  if(!changed(common,ref).has(p))continue; // El candidato solo hereda una versión anterior.
  if(!changed(common,previous).has(p)){latest.set(p,ref);continue;}
  throw Error('Solapamiento de aportes requiere procedencia explícita: '+p+' '+previous+' '+ref);
 }
}
for(const [p,ref] of latest){
 if(p==='.agents/handoffs/task_14e9c0a5a154.md')continue; // Informe propio acumulativo, sin producto.
 if(ownInstrumentation.has(p)||p==='lib/shared/cifras.ts'||p==='__tests__/movil-referidos-cifras.test.tsx')continue; // Composiciones explícitas comprobadas abajo.
 if(changed(ref,snapshot).has(p))throw Error('Aporte posterior alterado: '+p+' de '+ref);
}
const union=new Set(); const result=[];
for(const ref of refs){
 const sha=git('rev-parse',ref); git('merge-base','--is-ancestor',sha,'HEAD');
 const paths=git('diff','--name-only',base,sha).split('\n').filter(Boolean);
 const differences=[];
 for(const p of paths){union.add(p); if(changed(sha,snapshot).has(p))differences.push(p);}
 result.push({sha,files:paths.length,differences});
}
const extra=git('diff','--name-only',base,'HEAD').split('\n').filter(p=>p&&!union.has(p));
console.log(JSON.stringify({head:git('rev-parse','HEAD'),base,result,extra},null,2));
// Academia previa difiere solo en piezas compartidas revisadas en Clientes.
// Clientes difiere solo en la exportación ya revisada de Academia.
const shared=new Set(['app/studio/_components/ui/drawer/DrawerShell.tsx','app/studio/_components/ui/drawer/useDialogA11y.ts']);
for(const p of shared){
 const current=git('show','HEAD:'+p);
 const clientes=git('show','b7c3912b4:'+p);
 const expected=p.endsWith('useDialogA11y.ts')?clientes.replace('function isTopmostDialog(', 'export function isTopmostDialog('):clientes;
 if(current!==expected)throw Error('Composición compartida inesperada: '+p);
}
const academiaPosterior=new Set(['app/studio/(app)/academia/_components/CourseEditorDrawer.tsx','scripts/academia-paneles-fixture.mjs','scripts/fixtures/academia-paneles.tsx']);
for(const p of academiaPosterior){
 if(git('diff','732f56368','HEAD','--',p))throw Error('Academia posterior alterada: '+p);
}
const clientesSha=git('rev-parse','b7c3912b4');
const saldo='lib/portal/saldo-de-cuenta.ts';
if(git('diff','2ae72bac3','HEAD','--',saldo))throw Error('Saldo PDF alterado');
const noticias=new Set(['NoticiasActions.css','Step0Brief.tsx','Step1Headlines.tsx','Step2Outlines.tsx','Step3Article.css','Step3Article.tsx'].map(n=>'app/studio/(app)/marketing/noticias-web/_components/'+n));
for(const p of noticias)if(git('diff',latest.get(p)||'f31a4cbd2','HEAD','--',p))throw Error('Noticias alterada: '+p);
// Reconstruye la unión textual de los hunks disjuntos de fichas y Portal.

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'qa-css-union-'));
const cssRefs=['ab067f4d6',base,'9595175d'];
const files=cssRefs.map((r,i)=>{const f=path.join(temp,i+'.css');fs.writeFileSync(f,git('show',r+':app/globals.css')+'\n');return f});
const cssExpected=cp.execFileSync('git',['merge-file','-p',...files],{encoding:'utf8'}).trim();
if(cssExpected!==git('show','HEAD:app/globals.css'))throw Error('Hunks CSS compartidos no conservados');
// Dos adiciones disjuntas aprobadas: firma optativa numérica y lectura Bs finita.
const cifrasFiles=['e3b75e48c','62787ff61','e0394c150'].map((r,i)=>{const f=path.join(temp,'cifras-'+i+'.ts');fs.writeFileSync(f,git('show',r+':lib/shared/cifras.ts')+'\n');return f});
const cifrasExpected=cp.execFileSync('git',['merge-file','-p',...cifrasFiles],{encoding:'utf8'}).trim();
if(cifrasExpected!==git('show','HEAD:lib/shared/cifras.ts'))throw Error('Hunks compartidos de cifras no conservados');
const referidosPath='__tests__/movil-referidos-cifras.test.tsx';
const referidosFiles=['e3b75e48c','024a368fb','76ad7dba'].map((r,i)=>{const f=path.join(temp,'referidos-'+i+'.tsx');fs.writeFileSync(f,git('show',r+':'+referidosPath)+'\n');return f});
const referidosExpected=cp.execFileSync('git',['merge-file','-p',...referidosFiles],{encoding:'utf8'}).trim();
if(referidosExpected!==git('show','HEAD:'+referidosPath))throw Error('Fixture Referidos perdió adiciones o corrección de tipos');
const tipos=new Set(['app/studio/(app)/tracking/[id]/__tests__/shipment-data-panel-cifras.test.tsx','app/studio/_components/ui/drawer/__tests__/qa-conjunto-escape.test.tsx']);
for(const p of tipos)if(git('diff','e0bc0be33','HEAD','--',p))throw Error('Corrección de tipos alterada: '+p);
// Los originales siguen anclados a la base previa al rename; el ejecutable
// nuevo se compara con su blob comprometido en HEAD (incluido este archivo).
const qaBase='62787ff619a287f8609988749a48109651535087';
const renamed=['.agents/handoffs/0686-fichas/observar','scripts/qa-noticias-articulo','scripts/qa-noticias-f4-recibo','scripts/qa-rebrand-procedencia'];
for(const stem of renamed){
 const old=stem+'.cjs', next=stem+'.mjs';
 // Exige evidencia histórica disponible y ausencia de un segundo ejecutable.
 git('show',qaBase+':'+old);
 if(fs.existsSync(old))throw Error('Ejecutable antiguo presente: '+old);
 if(git('hash-object','--',next)!==git('rev-parse','HEAD:'+next))throw Error('QA alterado: '+next);
}
const qaMutable=new Set([...renamed.map(p=>p+'.cjs'),'.agents/handoffs/task_12c382a96843.md','.agents/handoffs/0686-fichas.md','.agents/handoffs/0686-contraste-noticias.md']);
const unexpected=result.filter(r=>r.sha!==git('rev-parse','a17f4a04b')&&r.sha!==git('rev-parse','4821a9a72')).flatMap(r=>r.differences.filter(p=>!latest.has(p)&&!specs.has(p)&&!shared.has(p)&&!noticias.has(p)&&!tipos.has(p)&&!qaMutable.has(p)&&p!=='app/globals.css'&&p!==saldo&&!(r.sha===clientesSha&&academiaPosterior.has(p))));
if(unexpected.length)throw Error('Diferencias inesperadas: '+unexpected.join(', '));
if(git('rev-parse','HEAD')!==snapshot)throw Error('HEAD cambió durante la comparación');
