/* SDD-0686: control local reproducible. No instala ni comparte objetos Git.
 * CORREO_TEST_DEPS debe apuntar al proveedor existente con lock identico.
 * Ejecutar desde la raiz limpia del commit candidato, en turno serial:
 * node scripts/check-correo-bd076-aislado.cjs
 * Conserva control.json y ambos recibos en la carpeta temporal anunciada.
 */
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync,spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const sha=value=>createHash('sha256').update(value).digest('hex');
const root=process.cwd();
const provider=process.env.CORREO_TEST_DEPS;
assert.ok(provider,'CORREO_TEST_DEPS requerido; sin instalaciones');
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
assert.equal(git(root,'status','--porcelain'),'','control exige commit y arbol limpio');
const head=git(root,'rev-parse','HEAD');
const lock=sha(fs.readFileSync(path.join(root,'pnpm-lock.yaml')));
assert.equal(sha(fs.readFileSync(path.join(provider,'pnpm-lock.yaml'))),lock,'lock del proveedor');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'correo-bd076-'));
const checkout=path.join(folder,'checkout');
fs.mkdirSync(checkout);
git(checkout,'init','--quiet');
git(checkout,'fetch','--quiet',root,head);
git(checkout,'checkout','--quiet','-b','control-correo','FETCH_HEAD');
assert.equal(fs.existsSync(path.join(checkout,'.git','objects','info','alternates')),false,'sin objetos compartidos');
const historical='9bc9cf9e62ff71e0b943dc672bfc6c29ab395760';
const absent=()=>spawnSync('git',['cat-file','-e',historical+'^{commit}'],{cwd:checkout,encoding:'utf8'}).status!==0;
assert.ok(absent(),'objeto historico debe estar ausente');
const runs=[];
for(const [mode,args] of [['semantico',[]],['exacto',['--exact']]]) {
 const receipt=path.join(folder,mode+'.json');
 const output=execFileSync(process.execPath,['scripts/check-correo-bd076-main.cjs',...args],{cwd:checkout,env:{...process.env,CORREO_RECEIPT:receipt},encoding:'utf8'}).trim();
 const result=JSON.parse(fs.readFileSync(receipt,'utf8'));
 assert.equal(result.runnerHead,head);
 assert.equal(result.accionesAzules,47);
 for(const record of result.records) assert.equal(record.measuredWorktreeBlob,git(checkout,'rev-parse',head+':'+record.file),'bytes medidos pertenecen al candidato');
 runs.push({mode,output:JSON.parse(output),receipt,sha256:sha(fs.readFileSync(receipt))});
}
assert.ok(absent(),'objeto historico sigue ausente al cerrar');
assert.equal(git(checkout,'status','--porcelain'),'','control no escribe producto');
assert.equal(sha(fs.readFileSync(path.join(provider,'pnpm-lock.yaml'))),lock,'lock proveedor conservado');
const result={candidateSha:head,checkout,comparisonBaseSha:'89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e',historicalObject:historical,historicalObjectAbsent:true,sharedAlternates:false,provider,lockSha256:lock,runs,limits:'Control offline; funciones extraidas, DOM jsdom y dobles ficticios; sin importacion integrada, red, seed, DB ni cliente de correo real.'};
const target=path.join(folder,'control.json');
fs.writeFileSync(target,JSON.stringify(result,null,2),'utf8');
console.log(JSON.stringify({receipt:target,sha256:sha(fs.readFileSync(target)),candidateSha:head,historicalObjectAbsent:true}));
