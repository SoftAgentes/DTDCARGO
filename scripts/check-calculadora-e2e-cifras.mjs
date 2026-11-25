/* QA offline SDD-0687. No sustituye Playwright: prueba datos/formato y los
 * literales efectivos de las aserciones, sin navegador, red ni servicios.
 * CALCULADORA_TEST_DEPS apunta a un checkout con TypeScript instalado.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
// Guía vigente: docs/runbooks/qa-correo-calculadora-offline.md.
const loadDependency = createRequire(import.meta.url);
const ts = loadDependency(loadDependency.resolve('typescript',{paths:[process.env.CALCULADORA_TEST_DEPS || process.cwd()]}));
const base='60d2a7a14925731f7df15b242b6d98fda4b8ceb1';
const cache=new Map();
function load(file) {
 if(cache.has(file)) return cache.get(file);
 const exports={};cache.set(file,exports);
 const src=fs.readFileSync(file,'utf8');
 const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const requireLocal=key=>{
  assert.ok(key.startsWith('@/lib/')||key.startsWith('./'),'solo módulos puros locales: '+key);
  return load(path.resolve(key.startsWith('@/')?key.slice(2):path.join(path.dirname(file),key))+'.ts');
 };
 vm.runInNewContext(code,{exports,require:requireLocal,Intl},{filename:file});
 return exports;
}
const calc=load(path.resolve('lib/calculadora.ts'));
const cifras=load(path.resolve('lib/shared/cifras.ts'));
const input={modo:'ddp',cbmTotal:12,pesoKg:0,embalaje:'estandar',ciudadId:'valencia',bateria:false,cargaEspecial:false,tarifaCBMOverride:850};
const cot=calc.calcularEnvioLCL(input);
assert.equal(cot.total,10200);assert.equal(cot.sinPeso,true);assert.equal(cot.pesoMaxSinRecargoKg,9000);
const full={...input,pesoKg:4800};const closed=calc.calcularEnvioLCL(full);
assert.equal(closed.total,10200);assert.equal(closed.sinPeso,false);
const lcl={...input,modo:'consolidado',cbmTotal:4,tarifaCBMOverride:580,minChargeOverride:0,ciudadId:calc.CONSOLIDADO_DESTINO.id};
const consolidated=calc.calcularEnvioLCL(lcl,undefined,[calc.CONSOLIDADO_DESTINO]);
assert.equal(consolidated.total,2320);assert.equal(consolidated.pesoMaxSinRecargoKg,4000);
const low=calc.calcularEnvioLCL({...lcl,cbmTotal:.5},undefined,[calc.CONSOLIDADO_DESTINO]);
assert.ok(low.alerta);assert.equal(calc.parseDecimalInput('0,5'),.5);assert.equal(calc.parseDecimalInput('4800'),4800);
const samples={ddp:'$'+cifras.fmtNumeroPantalla(cot.total),lcl:'$'+cifras.fmtNumeroPantalla(consolidated.total),sinPeso:calc.whatsappTextFromCotizacion(cot,input),conPeso:calc.whatsappTextFromCotizacion(closed,full),cbmControl:'12',pesoControl:'4800',pesoAusenteControl:'',cbmBajoControl:'0,5'};
const files=['e2e/calculadora-hidratacion.spec.ts','e2e/calculadora-sin-peso.spec.ts'];
function literals(src){const ast=ts.createSourceFile('spec.ts',src,ts.ScriptTarget.Latest,true);const out=[];function visit(n){if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&['toContainText','toContain','toHaveValue'].includes(n.expression.name.text)&&n.arguments.length&&ts.isStringLiteral(n.arguments[0]))out.push(n.arguments[0].text);ts.forEachChild(n,visit);}visit(ast);return out;}
const assertions=files.map(file=>({file,literales:literals(fs.readFileSync(file,'utf8'))}));
const expected=[...assertions.flatMap(x=>x.literales)];
const checks=[['ddp',samples.ddp,'$10.200'],['lcl',samples.lcl,'$2.320'],['peso humano',samples.conPeso,'Peso total: 4.800 kg'],['peso ausente',samples.sinPeso,'Peso total: sin indicar'],['CBM humano',samples.conPeso,'CBM total: 12 m³'],['estimado piso',samples.sinPeso,'Estimado web: desde US$10.200,00'],['estimado cerrado',samples.conPeso,'Estimado web: US$10.200,00'],['peso control',samples.pesoControl,'4800'],['CBM control',samples.cbmControl,'12'],['peso ausente control',samples.pesoAusenteControl,''],['CBM bajo control',samples.cbmBajoControl,'0,5']];
for(const [name,actual,want] of checks){assert.ok(expected.includes(want),'literal de aserción presente: '+name);assert.ok(actual.includes(want),name);}
const redGreen=[['ddp',samples.ddp,'10,200','$10.200'],['lcl',samples.lcl,'2,320','$2.320'],['peso WhatsApp posterior',samples.conPeso,'Peso total: 4800 kg','Peso total: 4.800 kg']].map(([name,actual,old,current])=>{assert.ok(!actual.includes(old));assert.ok(actual.includes(current));return {name,antes:old,despues:current,resultado:'ROJO antes / VERDE después (offline)'};});
const negatives=[['precio incorrecto','$10.201','$10.200'],['precio ausente','','$2.320'],['CBM perdido','CBM total: 0 m³','CBM total: 12 m³'],['peso ausente como cero','Peso total: 0 kg','Peso total: sin indicar'],['peso sin agrupar','Peso total: 4800 kg','Peso total: 4.800 kg'],['piso confundido con precio cerrado','Estimado web: desde US$10.200,00','Estimado web: US$10.200,00']].map(([name,mutated,want])=>{assert.throws(()=>assert.ok(mutated.includes(want)),undefined,name);return {name,resultado:'RECHAZADO'};});
for(const file of files){const src=fs.readFileSync(file,'utf8');const old=execFileSync('git',['show',base+':'+file],{encoding:'utf8'});assert.equal((src.match(/test\("/g)||[]).length,(old.match(/test\("/g)||[]).length);for(const guard of ['await esperarHidratado(','await escribir(','waitUntil: "commit"'])assert.equal(src.split(guard).length,old.split(guard).length,'guarda conservada: '+guard);assert.ok(!/test\.(skip|only|fixme)|waitForTimeout|setTimeout/.test(src));}
const sha256=x=>createHash('sha256').update(x).digest('hex');
const receipt={base,head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),archivos:files.map(file=>({file,sha256:sha256(fs.readFileSync(file))})),samples,redGreen,negatives,proyectosConservados:['chromium','mobile-chrome','mobile-safari'],limite:'Controles offline de datos, formato y literales AST; NO prueban DOM, hidratación ni E2E. La corrida dirigida se coordina con integrador.'};
if(process.env.CALCULADORA_RECEIPT)fs.writeFileSync(process.env.CALCULADORA_RECEIPT,JSON.stringify(receipt,null,2),'utf8');
console.log(JSON.stringify({checks:checks.length,redGreen:redGreen.length,negativos:negatives.length,estado:'PASÓ offline'}));
