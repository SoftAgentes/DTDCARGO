// Fixture local: componentes reales; acciones, navegación y búsqueda en memoria.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=process.cwd(),req=createRequire(path.join(root,'package.json'));
const out=fs.mkdtempSync(path.join(os.tmpdir(),'tracking-acciones-'));
const {createServer}=await import(pathToFileURL(req.resolve('vite',{paths:[path.dirname(req.resolve('vitest/package.json'))]})));
const react=(await import(pathToFileURL(req.resolve('@vitejs/plugin-react')))).default;
const names=['updateShipmentGroupReference','correctShipmentMeasures','previewCorrectShipmentMeasures','previewSplitShipment','splitShipment','changeDestination','lookupRateForNewDestination','cancelShipment','deleteShipment','previewReassignShipmentClient','reassignShipmentClient','transitionShipment'];
const mocks={
 '@/lib/i18n':'export const useT=()=>key=>key;',
 'fixture:acciones':names.map(n=>`export async function ${n}(...args){(window.calls??=[]).push({name:'${n}',args}); return ${n==='previewReassignShipmentClient'?JSON.stringify({ok:true,resultado:{outcome:'preview',oldMarkbox:'DTD-0000',newMarkbox:'DTD-DEMO',blockers:{},warnings:{},moved:{},portal:{documentos:{},eventos:0,eventosConNota:0}}}):n==='lookupRateForNewDestination'?'{rate:null}':'{ok:false,error:"Respuesta simulada; sin escritura"}'};}`).join('\n'),
 'next/navigation':'export const useRouter=()=>({refresh(){},push(){}});',
 'next/link':`import React from 'react';export default function Link(p){return <a {...p}/>}`,
 '@/app/studio/_components/ui/ToastProvider':'export const useToast=()=>({success(){},error(){},info(){}});',
 '@/app/studio/_components/ui/ClientCombobox':`import React from 'react';export function ClientCombobox(p){return <button type="button" onClick={()=>p.onSelect({id:'fixture-client',markbox:'DTD-DEMO',name:'Cliente ficticio'})}>Elegir fixture</button>}`,
 '@/app/studio/(app)/embarques/_components/AsistenteBorrado':'export function AsistenteBorrado(){return null;}',
};
fs.writeFileSync(path.join(out,'index.html'),'<html><div id="root"></div><script type="module" src="/main.tsx"></script></html>');
fs.writeFileSync(path.join(out,'main.tsx'),fs.readFileSync(path.join(root,'scripts/fixtures/tracking-acciones-ejemplos.tsx')));
const server=await createServer({root:out,configFile:false,envDir:out,cacheDir:path.join(out,'.vite'),logLevel:'error',plugins:[{name:'fixture-local',enforce:'pre',resolveId(id,importer){const matched=Object.keys(mocks).find(k=>k.startsWith('@/')&&id.replaceAll('\\','/').replace(/\.[cm]?[tj]sx?$/,'').replace(/\/index$/,'').endsWith(k.slice(1)));if(matched)return '\0'+matched;if(id.startsWith(root.replaceAll('\\','/')+'/'))id='@/'+id.slice(root.length+1);if(id==='../actions'&&importer?.includes('/tracking/'))return '\0fixture:acciones';id=id.replace(/\.[cm]?[tj]sx?$/,'').replace(/\/index$/,'');if(id in mocks)return '\0'+id;},load(id){if(id.startsWith('\0'))return mocks[id.slice(1)];},transform(code,id){if(id.startsWith('\0')&&code.includes('<'))return {code:code.replace('return <a {...p}/>','return React.createElement("a",p)').replace('return <button type="button" onClick={()=>p.onSelect({id:\'fixture-client\',markbox:\'DTD-DEMO\',name:\'Cliente ficticio\'})}>Elegir fixture</button>',`return React.createElement('button',{type:'button',onClick:()=>p.onSelect({id:'fixture-client',markbox:'DTD-DEMO',name:'Cliente ficticio'})},'Elegir fixture')`),map:null};}},react()],resolve:{alias:{'@':root,react:path.join(root,'node_modules/react'),'react-dom':path.join(root,'node_modules/react-dom')}},server:{host:'127.0.0.1',port:0,fs:{allow:[root,out]}}});
let browser;const results=[],errors=[];
try{await server.listen();const url='http://127.0.0.1:'+server.httpServer.address().port;browser=await req('@playwright/test').chromium.launch({headless:true,channel:'chromium'});const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
 const gps=process.argv.includes('--destino-gps') ? await (await import('./tracking-destino-ejemplos-check.mjs')).comprobar({page,url,out,root}) : null;
 const cases=gps ? [] : [['grupo','grupo-wechat','Anotar grupo'],['destino','cd-reason',null],['pie','cancel-reason','Cancelar envío'],['pie','delete-reason','Eliminar envío'],['asignar','reasignar-motivo','Asignar cliente'],['estado','exc-note','Marcar excepción']];
 for(const theme of ['light','dark'])for(const width of [1280,390,320])for(const [caso,id,open] of cases){await page.setViewportSize({width,height:960});await page.goto(url+'/?caso='+caso);await page.addStyleTag({content:'@font-face{font-family:Nunito;src:url("/@fs/'+root.replaceAll('\\','/')+'/lib/font-files/nunito-sans-latin-wght.woff2")}@font-face{font-family:Sora;src:url("/@fs/'+root.replaceAll('\\','/')+'/lib/font-files/sora-latin-wght.woff2")}:root{--font-archivo:Nunito;--font-archivo-black:Sora}body{margin:0}'});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);await page.evaluate(()=>document.fonts.ready);if(open)await page.getByRole('button',{name:new RegExp(open)}).click();if(caso==='asignar')await page.getByRole('button',{name:'Elegir fixture'}).click();const field=page.locator('#'+id);await field.waitFor();assert.equal(await field.inputValue(),'');assert.ok((await field.getAttribute('class')).includes('ejemplo'));const placeholder=await field.getAttribute('placeholder');const styles=await field.evaluate(e=>({example:getComputedStyle(e,'::placeholder').fontStyle,color:getComputedStyle(e,'::placeholder').color,opacity:getComputedStyle(e,'::placeholder').opacity,rect:e.getBoundingClientRect().toJSON(),background:getComputedStyle(e).backgroundColor}));assert.equal(styles.example,'italic');assert.equal(styles.opacity,'1');await field.focus();await page.keyboard.type('Motivo ficticio de prueba');assert.equal(await field.inputValue(),'Motivo ficticio de prueba');assert.equal(await field.evaluate(e=>getComputedStyle(e).fontStyle),'normal');await field.fill('');assert.equal(await field.inputValue(),'');await page.keyboard.press('Tab');assert.notEqual(await page.evaluate(()=>document.activeElement?.id),id);await page.screenshot({path:path.join(out,`${theme}-${width}-${id}.png`)});if(theme==='light'&&width===1280){
const send=async(name)=>page.getByRole('button',{name,exact:true}).click();
if(id==='grupo-wechat'){await send('Guardar grupo');}
if(id==='exc-note'){await send('Marcar excepci\u00f3n');}
if(id==='cancel-reason'){await page.getByRole('checkbox').check();assert.equal(await page.getByRole('button',{name:'Confirmar cancelaci\u00f3n'}).isDisabled(),true);}
if(id==='delete-reason'){await page.locator('#delete-typed-code').fill('DTD-DEMO');assert.equal(await page.getByRole('button',{name:'Confirmar eliminaci\u00f3n'}).isDisabled(),true);}
if(id==='reasignar-motivo'){assert.equal(await page.getByRole('button',{name:'Pasar a DTD-DEMO'}).isDisabled(),true);}
if(id==='cd-reason'){await page.locator('#cd-new-dest').fill('Zona ficticia de prueba');await page.locator('#cd-fee').fill('0');await send('Continuar \u2192');assert.equal(await page.locator('#cd-reason').count(),1);}
if(id!=='grupo-wechat'&&id!=='exc-note'){
await field.fill('Motivo ficticio de prueba');
if(id==='cancel-reason')await send('Confirmar cancelaci\u00f3n');
if(id==='delete-reason')await send('Confirmar eliminaci\u00f3n');
if(id==='reasignar-motivo')await send('Pasar a DTD-DEMO');
if(id==='cd-reason'){await send('Continuar \u2192');await send('Confirmar cambio');}
}
const payloads=await page.evaluate(()=>window.calls??[]);assert.ok(!JSON.stringify(payloads).includes(placeholder));assert.ok(payloads.some(p=>!p.name.startsWith('preview')&&p.name!=='lookupRateForNewDestination'));}
results.push({theme,width,id,placeholder,styles,clipping:styles.rect.right>width||styles.rect.left<0,calls:await page.evaluate(()=>window.calls??[])});}
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'resultados.json'),JSON.stringify({results,errors,gps},null,2));console.log(out);
}finally{await browser?.close();await server.close();}
