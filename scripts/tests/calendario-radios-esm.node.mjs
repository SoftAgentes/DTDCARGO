// Banco automático descubierto por harness:test/verify. Sin evidencia histórica.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function withBank(fn) {
  const parent = fs.realpathSync(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(parent, 'dtd-f9-auto-'));
  try { return fn(dir); }
  finally {
    // Borrado limitado al directorio propio, resuelto dentro del temporal esperado.
    assert.equal(fs.realpathSync(path.dirname(dir)), parent);
    assert.ok(path.basename(dir).startsWith('dtd-f9-auto-'));
    fs.rmSync(dir, { recursive:true, force:true, maxRetries:3 });
    assert.equal(fs.existsSync(dir), false);
  }
}
function run(script, output, args = [], emptyProfile = false) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^F9_/i.test(k) || /^LOCALAPPDATA$/i.test(k) || /^PATH$/i.test(k)) delete env[k];
  // Solo Node en PATH: el modo sintético tampoco puede depender de un git ancestro.
  env.PATH = path.dirname(process.execPath);
  if (emptyProfile) { env.LOCALAPPDATA=path.join(output,'perfil-vacio'); fs.mkdirSync(env.LOCALAPPDATA); }
  const result=spawnSync(process.execPath,[path.join(root,'scripts/qa',script),output,...args],{cwd:root,env,encoding:'utf8',maxBuffer:8*1024*1024,windowsHide:true});
  assert.ifError(result.error); assert.equal(result.signal,null);
  return result;
}
// PNG RGBA mínimo independiente del lector pngjs usado por el ejecutable real.
function png(red = 80) {
  function chunk(type, data) {
    const bytes=Buffer.concat([Buffer.from(type),data]); let crc=0xffffffff;
    for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    const length=Buffer.alloc(4),tail=Buffer.alloc(4);length.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);
    return Buffer.concat([length,bytes,tail]);
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(2,0);header.writeUInt32BE(1,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(Buffer.from([0,red,90,100,255,10,20,30,255]))),chunk('IEND',Buffer.alloc(0))]);
}
function dataset(dir) {
  const legend=Array(6).fill('CalendarLegend:1');
  const views={Mes:['MonthView:1','MonthView:2','EventChip:1',...legend,'CalendarClient:1','UpcomingHolidaysCard:1'],Agenda:['AgendaView:1',...legend,'CalendarClient:1','UpcomingHolidaysCard:1']};
  for(const theme of ['light','dark'])for(const density of ['normal','compact','ultra'])for(const [view,sites] of Object.entries(views)){
    const dom={theme,density,view,fonts:[{family:'Fuente ficticia',status:'loaded'}],viewport:{width:1280,height:1000,dpr:1},elements:sites.map((site,i)=>({site,path:`fixture/nodo-${i}`,text:`Ficticio ${i}`,rect:{x:i,y:2,width:100,height:20},radii:Array(4).fill(/^(CalendarLegend|EventChip):|^MonthView:2$/.test(site)?'3px':'10px')})),layout:[{path:'fixture',rect:{width:1280,height:1000}}]};
    for(const variant of ['base','candidata']){const key=`${variant}-${theme}-${density}-${view}`;fs.writeFileSync(path.join(dir,key+'.json'),JSON.stringify(dom));fs.writeFileSync(path.join(dir,key+'.png'),png());}
  }
  fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({base:'sintetica-base',candidate:'sintetica-candidata',cssSha256:'fixture-temporal-no-visual'}));
}

test('generador real en modo sintético: sin perfil, F9 ni historial Git', () => withBank(dir => {
  const result=run('calendario-radios-fixture.mjs',dir,['--synthetic-base']);
  assert.equal(result.status,0,result.stderr);
  const manifest=read(path.join(dir,'manifest.json'));
  assert.equal(manifest.base,'synthetic-literal-radii');assert.equal(manifest.candidate,'current-working-tree');assert.equal(manifest.synthetic,true);
  assert.equal(Object.keys(manifest.sources).length,12);
  for(const variant of ['base','candidata']){
    assert.equal(Object.entries(manifest.sources).filter(([k])=>k.startsWith(variant+':')).reduce((n,[,v])=>n+v.sites,0),7);
    assert.ok(fs.statSync(path.join(dir,variant+'.js')).size>100000);
    assert.match(fs.readFileSync(path.join(dir,variant+'.html'),'utf8'),new RegExp('/'+variant+'\\.js'));
  }
  assert.equal(manifest.cssSha256,hash(fs.readFileSync(path.join(dir,'fixture.css'))));
}));

test('comparador real: paridad completa de fixtures temporales sin variables', () => withBank(dir => {
  dataset(dir);const result=run('calendario-radios-comparar.mjs',dir);assert.equal(result.status,0,result.stderr);
  const summary=read(path.join(dir,'comparacion-final.json'));
  assert.equal(summary.verdict,'PASO');assert.equal(summary.rows.length,12);assert.equal(summary.observations,240);assert.equal(summary.cornerValues,960);assert.equal(summary.coveredSiteConfigurations,84);
  assert.ok(summary.rows.every(r=>r.domEqual&&r.differentPixels===0));
}));

test('negativo DOM con perfil vacío: diferencia de geometría aunque PNG coincida', () => withBank(dir => {
  dataset(dir);const file=path.join(dir,'candidata-light-normal-Mes.json'),dom=read(file);dom.elements[0].rect.width++;fs.writeFileSync(file,JSON.stringify(dom));
  const result=run('calendario-radios-comparar.mjs',dir,[],true);assert.equal(result.status,1);
  const summary=read(path.join(dir,'comparacion-final.json'));assert.equal(summary.verdict,'FALLO');assert.equal(summary.rows[0].domEqual,false);assert.equal(summary.rows[0].differentPixels,0);
}));

test('negativo PNG con perfil vacío: un píxel diferente aunque DOM coincida', () => withBank(dir => {
  dataset(dir);fs.writeFileSync(path.join(dir,'candidata-light-normal-Mes.png'),png(81));
  const result=run('calendario-radios-comparar.mjs',dir,[],true);assert.equal(result.status,1);
  const summary=read(path.join(dir,'comparacion-final.json'));assert.equal(summary.verdict,'FALLO');assert.equal(summary.rows[0].domEqual,true);assert.equal(summary.rows[0].differentPixels,1);
}));

test('negativo de radios: valores incorrectos no pasan por coincidir entre versiones', () => withBank(dir => {
  dataset(dir);
  for(const variant of ['base','candidata']){const file=path.join(dir,variant+'-light-normal-Mes.json'),dom=read(file);dom.elements[0].radii=Array(4).fill('9px');fs.writeFileSync(file,JSON.stringify(dom));}
  const result=run('calendario-radios-comparar.mjs',dir);assert.equal(result.status,1);assert.match(result.stderr,/9px/);
}));

test('los temporales se eliminan también cuando falla el cuerpo del banco', () => {
  let created;
  assert.throws(()=>withBank(dir=>{created=dir;fs.writeFileSync(path.join(dir,'ficticio'),'prueba');throw Error('fallo deliberado');}),/fallo deliberado/);
  assert.equal(fs.existsSync(created),false);
});
