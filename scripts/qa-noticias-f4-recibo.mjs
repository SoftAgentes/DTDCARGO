// Valida evidencia ya medida; no ejecuta navegador ni servicios.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import crypto from 'node:crypto';
const e=path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0688-noticias-botones');
const read=n=>JSON.parse(fs.readFileSync(path.join(e,n),'utf8'));
const receipt=read('revalidacion-head.json');
const assert=(v,m)=>{if(!v)throw Error(m)};
assert(receipt.sha==='f31a4cbd28c3c5275856c9d42c8157e0acb40036','Cabeza del recibo');
for(const [p,expected] of Object.entries(receipt.sourceEquivalenceToHead)){
 const actual=cp.execFileSync('git',['hash-object','--',p],{encoding:'utf8'}).trim();
 assert(actual===expected,'Blob distinto: '+p);
}
for(const [n,h] of Object.entries(receipt.artifactSha256))assert(crypto.createHash('sha256').update(fs.readFileSync(path.join(e,n))).digest('hex')===h,'Artefacto distinto: '+n);
const options=read('options-final.json');
const darkInactive=options.filter(r=>r.theme==='dark').flatMap(r=>r.options).filter(o=>o.active==='false');
assert(darkInactive.length>0,'Falta opción inactiva oscura');
const rows=read('disabled-local.json').rows;
for(const theme of ['light','dark']){
 const brief=rows.find(r=>r.theme===theme&&r.step===0);
 assert(brief?.requests===1&&brief.loading.some(c=>c.disabled&&c.busy==='true')&&brief.after.some(c=>c.busy==='false'&&!c.disabled),'Brief sin carga/recuperación: '+theme);
 const enabled=rows.find(r=>r.theme===theme&&r.state==='sufficient-article');
 const blocked=rows.find(r=>r.theme===theme&&r.state==='verify-marker');
 assert(enabled?.words===440&&enabled.disabled===false&&blocked?.words===440&&blocked.disabled===true,'VERIFICAR sin control suficiente: '+theme);
}
assert(receipt.results.darkInactiveContrast>=4.5,'Contraste inactivo');
console.log(JSON.stringify({mode:'recibo validado; sin nueva corrida navegador',sha:receipt.sha,productBlobs:Object.keys(receipt.sourceEquivalenceToHead).length,artifactHashes:Object.keys(receipt.artifactSha256).length,darkInactive:darkInactive.length,results:receipt.results},null,2));
