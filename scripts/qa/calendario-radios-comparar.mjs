// Compara los recibos DOM y PNG; falla ante diferencia o cobertura incompleta.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const out=process.argv[2], deps=process.env.F9_NODE_MODULES || path.join(process.cwd(),'node_modules');
const pngDir=fs.readdirSync(path.join(deps,'.pnpm')).find(n=>/^pngjs@/.test(n));
const resolve = createRequire(import.meta.url).resolve;
const {PNG}=(await import(pathToFileURL(resolve('pngjs', { paths: [path.join(deps,'.pnpm',pngDir,'node_modules')] })).href)).default;
const expected={'AgendaView:1':'10px','CalendarClient:1':'10px','CalendarLegend:1':'3px','EventChip:1':'3px','MonthView:1':'10px','MonthView:2':'3px','UpcomingHolidaysCard:1':'10px'};
const read=file=>JSON.parse(fs.readFileSync(path.join(out,file),'utf8').replace(/^\uFEFF/,''));
const rows=[],coverage=new Set();let observations=0;
for(const theme of ['light','dark'])for(const density of ['normal','compact','ultra'])for(const view of ['Mes','Agenda']){
  const state=`${theme}-${density}-${view}`;
  const a=read('base-'+state+'.json'),b=read('candidata-'+state+'.json');
  for(const [variant,value]of [['base',a],['candidata',b]]){
    assert.equal(value.theme,theme);assert.equal(value.density,density);assert.equal(value.view,view);
    assert.ok(value.fonts.every(f=>f.status==='loaded'));
    for(const e of value.elements){assert.ok(expected[e.site],e.site);assert.deepEqual(e.radii,Array(4).fill(expected[e.site]));coverage.add([variant,theme,density,e.site].join('|'));observations++;}
  }
  const equal=isDeepStrictEqual(a,b);
  const pa=PNG.sync.read(fs.readFileSync(path.join(out,'base-'+state+'.png'))),pb=PNG.sync.read(fs.readFileSync(path.join(out,'candidata-'+state+'.png')));
  assert.equal(pa.width,pb.width);assert.equal(pa.height,pb.height);
  let pixels=0;
  for(let i=0;i<pa.data.length;i+=4)if(pa.data[i]!==pb.data[i]||pa.data[i+1]!==pb.data[i+1]||pa.data[i+2]!==pb.data[i+2]||pa.data[i+3]!==pb.data[i+3])pixels++;
  rows.push({state,nodesPerVersion:a.elements.length,layoutElements:a.layout.length,domEqual:equal,differentPixels:pixels,image:{width:pa.width,height:pa.height}});
}
const manifest=read('manifest.json');
const summary={base:manifest.base,candidate:manifest.candidate,cssSha256:manifest.cssSha256,viewport:{width:1280,height:1000,dpr:1},rows,observations,cornerValues:observations*4,coveredSiteConfigurations:coverage.size,expectedSiteConfigurations:Object.keys(expected).length*6*2,verdict:rows.every(r=>r.domEqual&&r.differentPixels===0)&&coverage.size===84?'PASO':'FALLO'};
fs.writeFileSync(path.join(out,'comparacion-final.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));assert.equal(summary.verdict,'PASO');
