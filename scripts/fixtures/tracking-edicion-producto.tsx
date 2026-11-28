import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ShipmentDataPanel} from '@/app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel';
import {ShipmentPlanPanel} from '@/app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel';
import {registroFicha} from './tracking-edicion-registro';
import type {Shipment} from '@/lib/studio/shipment-types';
import 'tailwindcss/preflight.css';
import '@/app/studio/tokens.css';
import '@/app/studio/studio.css';

Object.assign(window,{fixtureRead:async()=>({ok:true,datos:{origin:'Origen releído ficticio',destination:'Destino releído ficticio',notes:'Nota releída ficticia',vehicle_category:'camion_chico',vehicle_model:'Modelo ficticio',status:'in_transit',shipment_service:'transporte_terrestre',destination_gps:null,weight_kg:0,volume_m3:null}})});
const params=new URLSearchParams(location.search);
const registros: Array<{section:string;id:string;fields:Record<string,string>}> = [];
Object.assign(window,{fixtureWrites:registros,fixtureOutcome:'error',fixtureSave:async(section:string,id:string,fd:FormData)=>{
  registros.push({section,id,fields:Object.fromEntries(Array.from(fd.entries()).map(([k,v])=>[k,String(v)]))});
  await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
  return (window as unknown as {fixtureOutcome:string}).fixtureOutcome==='ok'?{ok:true}:{error:'Error ficticio recuperable. Lo escrito se conserva.'};
}});
function App(){
  const [section,setSection]=useState(params.get('seccion')==='plan'?'plan':'datos');
  const [scenario,setScenario]=useState(params.get('caso')??'terrestre');
  const [permit,setPermit]=useState(scenario!=='consulta');
  const [outcome,setOutcome]=useState('error');
  const hidden=scenario==='reservado';const container=scenario==='contenedor'||hidden;
  const terrestre=['terrestre','sinGps','reservado'].includes(scenario);
  const shipment:Shipment={...registroFicha,shipment_service:terrestre?'transporte_terrestre':'consolidado_lcl',client_name:hidden?null:registroFicha.client_name,destination_gps:hidden?null:scenario==='terrestre'?'10.5, -66.9':null,vehicle_category:terrestre?'camion_chico':null,vehicle_model:terrestre?'Modelo ficticio':null};
  return <main className="studio-sys fixture"><aside>Banco local · DTD-FICTICIO · consumidores reales · sin servicios</aside>
    <details><summary>Condiciones del banco</summary><div className="fixture-controls">
      <label>Escenario<select value={scenario} onChange={e=>{setScenario(e.target.value);setPermit(e.target.value!=='consulta');}}>{['terrestre','sinGps','editable','contenedor','reservado','consulta'].map(s=><option key={s} value={s}>{s}</option>)}</select></label>
      <label>Respuesta<select value={outcome} onChange={e=>{setOutcome(e.target.value);Object.assign(window,{fixtureOutcome:e.target.value});}}><option value="error">Error local</option><option value="ok">Éxito local</option></select></label>
      <label><input type="checkbox" checked={permit} onChange={e=>setPermit(e.target.checked)}/>Permitir editar</label>
    </div></details>
    <h1>{shipment.code}</h1><nav aria-label="Sección"><button type="button" onClick={()=>setSection('datos')}>Datos</button><button type="button" onClick={()=>setSection('plan')}>Plan</button></nav>
    <article><h2>{section==='datos'?'Datos del envío':'Plan operativo'}</h2><div onClickCapture={e=>{if((e.target as Element).closest('a'))e.preventDefault();}}>
    {section==='datos'?<ShipmentDataPanel shipment={shipment} canEdit={permit} nombresOcultos={hidden} enContenedor={container}/>:<ShipmentPlanPanel shipment={shipment} canEdit={permit}/>}</div></article>
  </main>;
}
document.documentElement.dataset.theme=params.get('tema')==='dark'?'dark':'light';
createRoot(document.getElementById('root')!).render(<App/>);
