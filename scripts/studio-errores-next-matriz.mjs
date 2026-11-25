import {spawn,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {writeFileSync,existsSync,unlinkSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const fixture=resolve(process.argv[2]);
assert.match(fixture.replaceAll('\\','/'),/\/Temp\/studio-f15-[^/]+$/);
const out=join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia','task_0597051b548b','matriz-'+Date.now());mkdirSync(out,{recursive:true});
console.log('EVIDENCIA '+out);
const boundary=`export {EstadoNoDisponible as default} from '@/app/studio/_components/EstadoNoDisponible';`;
const require=createRequire('C:/Users/AKX generator/Desktop/Developer/DTDCARGO/package.json');
const files=['app/studio/not-found.tsx','app/studio/(app)/not-found.tsx'];
const catchFile=join(fixture,'app/studio/[...rutaNoDisponible]/page.tsx');
for(const mode of ['none','studio','app','both','both-catch']){
 if(existsSync(catchFile))unlinkSync(catchFile);
 for(let i=0;i<files.length;i++){const p=join(fixture,files[i]);if(existsSync(p))unlinkSync(p);if(mode==='both'||mode==='both-catch'||mode===['studio','app'][i])writeFileSync(p,boundary);}
 if(mode==='both-catch'){const folder=join(fixture,'app/studio/[...rutaNoDisponible]');mkdirSync(folder,{recursive:true});writeFileSync(join(folder,'page.tsx'),`import {notFound} from 'next/navigation';export default function Missing(){notFound()}`);}
 const server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port','3149'],{cwd:fixture,stdio:['ignore','pipe','pipe']});
 let log='';const ready=new Promise((resolve,reject)=>{server.stdout.on('data',b=>{log+=b;if(log.includes('Ready in'))resolve()});server.stderr.on('data',b=>log+=b);server.on('exit',c=>reject(Error('Next sali? '+c+' '+log)));});
 const results=[];
 try{await ready;

 const cli=(args)=>{const command='& orca '+args.map(a=>"'"+a.replaceAll("'","''")+"'").join(' ');return JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command',command],{encoding:'utf8',maxBuffer:2000000}));};
 const page=cli(['tab','create','--url','http://127.0.0.1:3149/studio/desconocida/ruta','--json']).result.browserPageId;
 try{for(const route of ['/studio/desconocida/ruta','/studio/detalle/ausente','/studio/practica','/studio/detalle/ok']){
  const expected=route.endsWith('/ok')?'Detalle sint\u00e9tico v\u00e1lido':route.includes('desconocida')?(mode==='both-catch'?'Contenido no disponible':'404 p\u00fablico sint\u00e9tico'):route.includes('practica')?(['studio','both','both-catch'].includes(mode)?'Contenido no disponible':'404 p\u00fablico sint\u00e9tico'):(mode==='none'?'404 p\u00fablico sint\u00e9tico':'Contenido no disponible');
  cli(['goto','--page',page,'--url','http://127.0.0.1:3149'+route,'--json']);
  const waited=cli(['wait','--page',page,'--text',expected,'--json']);assert.equal(waited.ok,true);
  const receipt=cli(['snapshot','--page',page,'--full','--json']);
  const tree=typeof receipt.result.snapshot==='string'?receipt.result.snapshot:receipt.result.snapshot.tree;
  assert.equal(receipt.result.url,'http://127.0.0.1:3149'+route);assert.ok(tree.includes(expected),tree);
  writeFileSync(join(out,mode+'-browser-'+route.replaceAll('/','_')+'.json'),JSON.stringify(receipt,null,2));
 }}finally{cli(['tab','close','--page',page,'--json']);}
 for(const access of ['miembro','anon','sin-membresia'])for(const route of ['/studio/desconocida/ruta','/studio/detalle/ausente','/studio/detalle/oculto','/studio/detalle/ok','/studio/practica','/no-publica']){
 const response=await fetch('http://127.0.0.1:3149'+route,{headers:{'x-fixture-access':access},redirect:'manual'});const html=await response.text();
 const visible=html.replace(/<script[\s\S]*?<\/script>/g,'');
 const record={mode,access,route,status:response.status,location:response.headers.get('location'),safe:visible.includes('Contenido no disponible'),public:visible.includes('404 p\u00fablico sint\u00e9tico'),defaultNext:html.includes('This page could not be found'),appLayout:html.includes('data-fixture-layout="app"'),noindex:html.includes('noindex'),headings:[...visible.matchAll(/<h1[^>]*>([^<]*)/g)].map(m=>m[1])};results.push(record);
 writeFileSync(join(out,`${mode}-${access}-${route.replaceAll('/','_')}.html`),html);
 }
 }finally{execFileSync('taskkill',['/PID',String(server.pid),'/T','/F']);writeFileSync(join(out,mode+'-next.log'),log);await new Promise(r=>server.once('exit',r));}
 writeFileSync(join(out,mode+'-reinicio.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({mode,member:results.filter(r=>r.access==='miembro').map(({route,status,safe,public:p,appLayout})=>({route,status,safe,public:p,appLayout}))}));
}
