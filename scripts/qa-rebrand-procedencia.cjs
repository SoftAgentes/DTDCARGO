// QA local: compara cada archivo aportado con su cabeza revisada.
const cp = require('node:child_process');
const git = (...args) => cp.execFileSync('git', args, {encoding:'utf8'}).trim();
const base='fc36b40c58c2094f47f3d22f6b11c84ee67c6c23';
const refs=['732f56368639f8cc10879edc335b64b7a809c926','8a4a0ae0a','a17f4a04b','7243f2054','ab067f4d6','ab0b4a4bc','4821a9a72','08d897efb08ffd63bcf63050f9337237a282e459'];
const specs=new Set(['docs/specs/0688-rebrand-simetria-pantallas/spec.md','docs/specs/0686-rebrand-color-accion-azul/spec.md']);
const union=new Set(); const result=[];
for(const ref of refs){
 const sha=git('rev-parse',ref); git('merge-base','--is-ancestor',sha,'HEAD');
 const paths=git('diff','--name-only',base,sha).split('\n').filter(Boolean);
 const differences=[];
 for(const p of paths){union.add(p); if(git('diff',sha,'HEAD','--',p))differences.push(p);}
 result.push({sha,files:paths.length,differences});
}
const extra=git('diff','--name-only',base,'HEAD').split('\n').filter(p=>p&&!union.has(p));
console.log(JSON.stringify({head:git('rev-parse','HEAD'),base,result,extra},null,2));
const unexpected=result.filter(r=>r.sha!==git('rev-parse','a17f4a04b')&&r.sha!==git('rev-parse','4821a9a72')).flatMap(r=>r.differences.filter(p=>!specs.has(p)));
if(unexpected.length)throw Error('Diferencias inesperadas: '+unexpected.join(', '));
