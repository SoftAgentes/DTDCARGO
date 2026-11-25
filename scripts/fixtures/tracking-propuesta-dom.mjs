import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {JSDOM,VirtualConsole} from 'jsdom';
import userEventModule from '@testing-library/user-event';
const require=createRequire(import.meta.url);
const userEvent=userEventModule.default??userEventModule;
const testingDom=await import(pathToFileURL(require.resolve('@testing-library/dom',{paths:[path.dirname(require.resolve('@testing-library/user-event'))]})));
const fireEvent=testingDom.fireEvent??testingDom.default.fireEvent;
const html=fs.readFileSync('docs/design/studio/tracking-datos-plan-propuesta/tracking-propuesta.html','utf8');
const evidence=path.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia/0688-propuesta-datos-plan/task_7db2ae990a88');
fs.mkdirSync(evidence,{recursive:true});
const records=[];
function until(doc,predicate){
  return new Promise((resolve,reject)=>{
    const check=()=>{try{if(predicate()){observer.disconnect();clearTimeout(timer);resolve();}}catch{/* Todavía no está el estado definitivo. */}};
    const observer=new doc.defaultView.MutationObserver(check);
    const timer=setTimeout(()=>{observer.disconnect();reject(Error('No llegó el estado observable de la muestra'));},10000);
    observer.observe(doc,{subtree:true,childList:true,attributes:true,characterData:true});check();
  });
}
async function sample(caso,seccion){
  console.log('Caso DOM',caso,seccion);
  const errors=[];let network=0;
  const dom=new JSDOM(html,{url:`https://muestra.invalid/?caso=${caso}&seccion=${seccion}`,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message)).on('error',e=>errors.push(String(e))),beforeParse(w){w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.addEventListener('error',e=>errors.push(e.error?.stack??e.message));w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.fetch=()=>{network++;throw Error('Sin red');};w.open=()=>{network++;throw Error('Sin ventanas externas');};}});
  try{
    const doc=dom.window.document,user=userEvent.setup({document:doc});
    await until(doc,()=>doc.querySelector('.propuesta-panel'));
    const panel=()=>doc.querySelector('.propuesta-panel');
    const iniciar=()=>panel().querySelector('.propuesta-panel-cab button');
    if(caso==='consulta'){
      assert.equal(iniciar(),null);assert.equal(panel().querySelector('form'),null);assert.equal(panel().querySelector('input,select,textarea'),null);records.push({caso,seccion,consulta:true});return;
    }
    assert.ok(iniciar());assert.equal(panel().querySelectorAll('.propuesta-panel-cab button').length,1);
    iniciar().focus();await user.keyboard('{Enter}');
    await until(doc,()=>panel().querySelector('form'));
    const form=()=>panel().querySelector('form');
    const guardar=()=>panel().querySelector('.propuesta-acciones button');
    const cancelar=()=>panel().querySelector('.propuesta-acciones button+button');
    assert.ok(form().contains(doc.activeElement));assert.ok(guardar().disabled);
    for(const el of Array.from(form().querySelectorAll('input:not([type=hidden]):not([type=radio]):not([hidden]),textarea,select:not([hidden])')))assert.ok(el.labels?.length,`Etiqueta de ${el.id}`);
    if(seccion==='datos'){
      assert.equal(form().querySelector('[name=client_name],[name=client_markbox]'),null);
      if(caso==='reservado'){assert.equal(form().querySelector('#destination_gps'),null);assert.ok(!panel().textContent.includes('Nombre restringido ficticio'));assert.ok(!panel().textContent.includes('10.5, -66.9'));}
      if(caso==='contenedor'||caso==='reservado'){assert.equal(form().querySelector('#weight_kg,#volume_m3'),null);assert.match(form().querySelector('dl[aria-label="Medidas del embarque"]').textContent,/0,00 kg/);}
      if(caso==='terrestre'){
        const gps=form().querySelector('#destination_gps');assert.ok(gps);const map=gps.parentElement.querySelector('a');assert.equal(map.textContent.trim(),'Abrir en Google Maps ↗');
        await user.click(map);assert.equal(network,0);assert.equal(doc.querySelectorAll('.propuesta-categorias input[type=radio]').length,6);assert.ok(panel().textContent.includes('Camión chico (Ford 350, Iveco, etc.)'));
      }
      if(caso==='sinGps')assert.equal(form().querySelector('.propuesta-gps a'),null);
    }
    const field=()=>form().querySelector(seccion==='datos'?'#notes':'#planning_reason');
    const original=field().value;
    await user.clear(field());await user.type(field(),'Texto ficticio conservado');
    if(seccion==='plan')fireEvent.change(form().querySelector('#planned_departure_local'),{target:{value:'2026-11-26T09:30'}});
    await until(doc,()=>!guardar().disabled);
    await user.selectOptions(doc.getElementById('muestra-respuesta'),'error');await user.click(guardar());
    await until(doc,()=>!panel().querySelector('[role=alert]').hidden);
    assert.equal(field().value,'Texto ficticio conservado');
    if(seccion==='plan')assert.equal(form().querySelector('#planned_departure_local').value,'2026-11-26T09:30');
    assert.equal(dom.window.propuestaEventos.filter(e=>e.tipo==='error-local').length,1);
    cancelar().focus();await user.keyboard(' ');await until(doc,()=>!panel().querySelector('form'));
    assert.equal(doc.activeElement,iniciar());
    await user.keyboard('{Enter}');await until(doc,()=>panel().querySelector('form'));assert.equal(field().value,original);
    await user.clear(field());await user.type(field(),'Cambio ficticio aprobado');await until(doc,()=>!guardar().disabled);
    await user.selectOptions(doc.getElementById('muestra-respuesta'),'ok');await user.click(guardar());
    await until(doc,()=>!panel().querySelector('form')&&doc.querySelector('[role=status]').textContent.includes('guardado'));
    assert.equal(doc.activeElement,iniciar());
    if(seccion==='datos')assert.ok(panel().textContent.includes('Cambio ficticio aprobado'));
    assert.equal(dom.window.propuestaEventos.filter(e=>e.tipo==='exito-local').length,1);
    const intentos=dom.window.propuestaEventos.filter(e=>e.tipo==='intento-local');assert.equal(intentos.length,2);
    if(caso==='reservado')assert.ok(intentos.every(e=>!('destination_gps' in e.payload)));
    assert.equal(dom.window.propuestaFronterasInvocadas??0,0);assert.equal(network,0);assert.deepEqual(errors,[]);
    records.push({caso,seccion,teclado:'Enter abre; Space cancela; foco inicial y retorno al disparador',errorConserva:true,cancelarRestaura:true,exitoAnunciado:true,intentosLocales:intentos.length,fronterasInvocadas:0,red:network});
  }catch(error){const doc=dom.window.document;fs.writeFileSync(path.join(evidence,`diagnostico-${caso}-${seccion}.html`),doc.getElementById('root')?.outerHTML??'Sin raíz');console.error({caso,seccion,errors,eventos:dom.window.propuestaEventos,fronteras:dom.window.propuestaFronterasInvocadas,botones:Array.from(doc.querySelectorAll('button')).map(b=>[b.textContent,b.disabled]),foco:doc.activeElement?.id});throw error;}finally{dom.window.close();}
}
(async()=>{
  for(const seccion of ['datos','plan'])await sample('editable',seccion);
  for(const caso of ['contenedor','reservado','consulta','terrestre','sinGps'])await sample(caso,'datos');
  await sample('consulta','plan');
  fs.writeFileSync(path.join(evidence,'dom.json'),JSON.stringify({cases:records.length,records,scope:'React real en HTML autónomo / jsdom; geometría y teclado físico pendientes del turno de navegador.'},null,2)+'\n');
  console.log(JSON.stringify({passed:records.length,records}));
})().catch(e=>{console.error(e);process.exitCode=1;});
