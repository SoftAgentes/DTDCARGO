import React, {useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ShipmentDataPanel} from '@/app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel';
import {ShipmentPlanPanel} from '@/app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel';
import type {Shipment} from '@/lib/studio/shipment-types';
import 'fixture:preflight';
import '@/app/studio/tokens.css';
import '@/app/studio/studio.css';
import './tracking-propuesta.css';

// Misma identidad, valores y fecha de tracking-muestra-7e02504f.html.
const envioBase = {id:'ficha-ficticia',tenant_id:'tenant-ficticio',code:'DTD-FICTICIO',status:'in_transit',shipment_service:'consolidado_lcl',client_name:'Nombre restringido ficticio',client_markbox:' DTD-0123 ',origin:'Origen ficticio',destination:'Destino ficticio',destination_gps:null,weight_kg:0,volume_m3:null,vehicle_category:null,vehicle_model:null,notes:'Nota\ncon salto',planning_timezone:'America/Caracas',planning_version:1,planned_departure_at:'2026-11-24T12:00:00Z',planned_arrival_at:null,planned_delivery_at:null,arrived_destination_at:null,planning_updated_at:null,planning_updated_by:null,delivered_at:null,pod_signed_by:null,delivery_address:null,cancellation_reason:null,deleted_at:null,created_at:'2026-11-24T00:00:00Z',updated_at:'2026-11-24T00:00:00Z'} as Shipment;
const casos = {
  editable:{nombre:'Edición fuera de contenedor',canEdit:true,oculto:false,contenedor:false,corregir:false,terrestre:false,gps:false},
  contenedor:{nombre:'En contenedor · puede corregir medidas',canEdit:true,oculto:false,contenedor:true,corregir:true,terrestre:false,gps:false},
  reservado:{nombre:'Privacidad regional · contenedor sin corrección',canEdit:true,oculto:true,contenedor:true,corregir:false,terrestre:true,gps:true},
  consulta:{nombre:'Consulta sin permiso de edición',canEdit:false,oculto:false,contenedor:false,corregir:false,terrestre:false,gps:false},
  terrestre:{nombre:'Terrestre con GPS · categoría completa',canEdit:true,oculto:false,contenedor:false,corregir:false,terrestre:true,gps:true},
  sinGps:{nombre:'Terrestre sin GPS',canEdit:true,oculto:false,contenedor:false,corregir:false,terrestre:true,gps:false},
} as const;
type Caso = keyof typeof casos;
type Seccion = 'datos'|'plan';
type Evento = {tipo:string;seccion:Seccion;payload?:Record<string,string>;reservado?:boolean};
const eventos: Evento[] = [];
Object.assign(window,{propuestaEventos:eventos,propuestaVersion:'c80cde253',propuestaServidorReal:false});
function fixture(caso:Caso):Shipment {
  const c=casos[caso];
  return {...envioBase,shipment_service:c.terrestre?'transporte_terrestre':envioBase.shipment_service,
    vehicle_category:c.terrestre?'camion_chico':null,vehicle_model:c.terrestre?'Modelo ficticio':null,
    client_name:c.oculto?null:envioBase.client_name,destination_gps:c.oculto?null:c.gps?'10.5, -66.9':null};
}
function huella(form:HTMLFormElement) {
  return JSON.stringify(Array.from(form.elements).filter((el):el is HTMLInputElement=>el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el instanceof HTMLSelectElement).map(el=>[el.id,el.value]));
}
/** Adaptaciones de la propuesta en el DOM del consumidor real; no editan app/.
 * Se insertan encabezados y radios nativos, se conserva el select original como
 * portador de value/name y se bloquea todo submit/servicio en el envoltorio. */
function anotar(form:HTMLFormElement,seccion:Seccion) {
  const titulo=(antes:Element|null,texto:string)=>{if(!antes)return;const h=document.createElement('h3');h.className='propuesta-subtitulo';h.textContent=texto;antes.before(h);};
  if(seccion==='plan') {
    titulo(form.querySelector('label'),'Fechas previstas');
    const reason=form.querySelector<HTMLInputElement>('#planning_reason');
    if(reason){titulo(reason.labels?.[0]??null,'Por qué cambia el plan');const p=document.createElement('p');p.id='propuesta-motivo-ayuda';p.className='propuesta-ayuda';p.textContent='Mínimo 4 caracteres. No incluyas datos personales.';reason.after(p);reason.setAttribute('aria-describedby',p.id);}
    return;
  }
  const origin=form.querySelector('#origin');titulo(origin?.parentElement?.parentElement??null,'Recorrido');
  const dest=form.querySelector<HTMLInputElement>('#destination');
  if(dest){const bloque=dest.parentElement!;bloque.classList.add('propuesta-destino');const accion=bloque.querySelector('button');if(accion)bloque.append(accion);}
  const gps=form.querySelector<HTMLInputElement>('#destination_gps');
  if(gps){const bloque=gps.parentElement!;bloque.classList.add('propuesta-gps');const label=bloque.querySelector('label');if(label)label.textContent=label.textContent?.replace('📍 ','')??'';}
  const peso=form.querySelector('#weight_kg');titulo(peso?.closest('div[style*="grid-template-columns"]')??form.querySelector('dl[aria-label="Medidas del embarque"]'),'Medidas');
  const select=form.querySelector<HTMLSelectElement>('#vehicle_category');
  if(select){
    const grupo=select.parentElement!;titulo(grupo.parentElement,'Vehículo');
    const fs=document.createElement('fieldset');fs.className='propuesta-categorias';
    const legend=document.createElement('legend');legend.className='studio-label';legend.textContent=select.labels?.[0]?.textContent??'Categoría vehículo';fs.append(legend);
    for(const option of Array.from(select.options)){
      const label=document.createElement('label');const radio=document.createElement('input');radio.type='radio';radio.name='propuesta_categoria';radio.value=option.value;radio.checked=select.value===option.value;
      radio.addEventListener('change',()=>{const setter=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value')!.set!;setter.call(select,radio.value);select.dispatchEvent(new Event('change',{bubbles:true}));});
      const texto=document.createElement('span');texto.textContent=option.textContent;label.append(radio,texto);fs.append(label);
    }
    select.hidden=true;select.setAttribute('aria-hidden','true');select.tabIndex=-1;for(const label of Array.from(select.labels??[]))label.hidden=true;grupo.prepend(fs);
  }
  const notas=form.querySelector('#notes');titulo(notas?.parentElement??null,'Notas');
}
function App() {
  const params=new URLSearchParams(location.search);
  const initialCaso=params.get('caso')??'editable';
  const [caso,setCaso]=useState<Caso>((initialCaso in casos?initialCaso:'editable') as Caso);
  const [seccion,setSeccion]=useState<Seccion>(params.get('seccion')==='plan'?'plan':'datos');
  const [antes,setAntes]=useState(params.get('vista')==='antes');
  const [oscuro,setOscuro]=useState(params.get('tema')==='dark');
  const [envio,setEnvio]=useState(()=>fixture(caso));
  const [editando,setEditando]=useState(false),[revision,setRevision]=useState(0);
  const [dirty,setDirty]=useState(false),[pending,setPending]=useState(false);
  const [error,setError]=useState(''),[anuncio,setAnuncio]=useState('');
  const [resultado,setResultado]=useState('ok');
  const root=useRef<HTMLDivElement>(null),disparador=useRef<HTMLButtonElement>(null),firma=useRef(''),volverFoco=useRef(false);
  const c=casos[caso];const editable=c.canEdit&&(antes||editando);
  useLayoutEffect(()=>{document.documentElement.dataset.theme=oscuro?'dark':'light';},[oscuro]);
  useLayoutEffect(()=>{
    const form=root.current?.querySelector('form');
    if(!antes&&editando&&form){anotar(form,seccion);firma.current=huella(form);setDirty(false);const first=form.querySelector<HTMLElement>('input:not([type=hidden]):not([hidden]),select:not([hidden]),textarea');first?.focus();}
    if(!editando&&volverFoco.current){volverFoco.current=false;disparador.current?.focus();}
  },[editando,revision,seccion,caso,antes]);
  const cancelar=()=>{eventos.push({tipo:'cancelar',seccion});setEditando(false);setRevision(r=>r+1);setDirty(false);setError('');setAnuncio('Edición cancelada. Se restauraron los datos guardados.');volverFoco.current=true;};
  const cambiar=()=>{queueMicrotask(()=>{const form=root.current?.querySelector('form');if(form)setDirty(huella(form)!==firma.current);});setError('');};
  const guardar=async(event:React.FormEvent)=>{
    event.preventDefault();event.stopPropagation();const form=event.target as HTMLFormElement;
    if(pending||!c.canEdit)return;if(!form.reportValidity())return;
    const fd=new FormData(form);const payload:Record<string,string>={};for(const [key,value] of fd)if(!key.startsWith('propuesta_'))payload[key]=String(value);
    if(c.oculto)delete payload.destination_gps;
    eventos.push({tipo:'intento-local',seccion,payload,reservado:c.oculto});setPending(true);setError('');
    await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    if(resultado==='error'){setPending(false);setError('No se pudo guardar en esta simulación. Lo que escribiste sigue aquí; puedes corregirlo o reintentar.');eventos.push({tipo:'error-local',seccion});return;}
    const next={...envio};
    if(seccion==='datos'){
      for(const key of ['origin','destination','notes','vehicle_category','vehicle_model'] as const)if(fd.has(key))Object.assign(next,{[key]:String(fd.get(key))||null});
      if(!c.oculto&&fd.has('destination_gps'))next.destination_gps=String(fd.get('destination_gps'))||null;
      if(!c.contenedor)for(const key of ['weight_kg','volume_m3'] as const)if(fd.has(key))next[key]=String(fd.get(key)).trim()===''?null:Number(fd.get(key));
    }else{next.planning_timezone=String(fd.get('planning_timezone'));for(const key of ['planned_departure_at','planned_arrival_at','planned_delivery_at'] as const)next[key]=String(fd.get(key))||null;next.planning_version+=1;}
    setEnvio(next);setPending(false);setEditando(false);setRevision(r=>r+1);setDirty(false);setAnuncio(seccion==='datos'?'Datos guardados en la muestra local.':'Plan guardado en la muestra local.');volverFoco.current=true;eventos.push({tipo:'exito-local',seccion,reservado:c.oculto});
  };
  const reset=(nuevo:Caso)=>{setCaso(nuevo);setEnvio(fixture(nuevo));setEditando(false);setRevision(r=>r+1);setError('');setAnuncio('');};
  const abrir=()=>{setAnuncio('');setError('');setEditando(true);setRevision(r=>r+1);};
  const resumen=seccion==='datos'?'Guarda los datos editables de este envío. No cambia su código, servicio, estado ni cliente.':'Guarda las fechas previstas y el motivo del cambio. Los hitos reales del timeline no se modifican.';
  return <main className="studio-sys propuesta-muestra">
    <aside className="propuesta-contexto"><strong>Propuesta para evaluar</strong><span>Datos ficticios · cambios solo en esta página · sin conexión al ERP</span></aside>
    <details className="propuesta-controles"><summary>Condiciones de la muestra</summary><div className="propuesta-config">
      <label>Escenario<select id="muestra-caso" value={caso} disabled={editando||pending} onChange={e=>reset(e.target.value as Caso)}>{Object.entries(casos).map(([key,v])=><option key={key} value={key}>{v.nombre}</option>)}</select></label>
      <label>Comparación<select id="muestra-vista" value={antes?'antes':'despues'} disabled={editando||pending} onChange={e=>{setAntes(e.target.value==='antes');setRevision(r=>r+1);setError('');setAnuncio('');}}><option value="antes">Antes · consumidores actuales</option><option value="despues">Propuesta · inicio de edición</option></select></label>
      <label>Respuesta local<select id="muestra-respuesta" value={resultado} onChange={e=>setResultado(e.target.value)} disabled={pending}><option value="ok">Éxito simulado</option><option value="error">Error simulado</option></select></label>
      <label className="propuesta-tema"><input type="checkbox" checked={oscuro} onChange={e=>setOscuro(e.target.checked)}/>Tema oscuro</label>
    </div></details>
    <header className="propuesta-cabecera"><div><p className="studio-eyebrow">Tracking · En tránsito</p><h1>DTD-FICTICIO</h1></div><span className="propuesta-capacidad">{c.canEdit?'Edición permitida':'Solo consulta'}</span></header>
    <nav className="propuesta-tabs" aria-label="Sección del envío">{(['datos','plan'] as const).map(s=><button type="button" key={s} aria-current={seccion===s?'page':undefined} disabled={editando||pending} onClick={()=>{setSeccion(s);setError('');setAnuncio('');setRevision(r=>r+1);}}>{s==='datos'?'Datos':'Plan'}</button>)}</nav>
    <section className={`propuesta-panel ${antes?'actual':'propuesta'}`} aria-labelledby="propuesta-titulo">
      <header className="propuesta-panel-cab"><div><h2 id="propuesta-titulo">{seccion==='datos'?'Datos del envío':'Plan operativo'}</h2><p>{editando?'En edición':seccion==='datos'?'Información del envío y su cliente.':'Fechas previstas del envío.'}</p></div>
        {!antes&&!editando&&c.canEdit&&<button ref={disparador} type="button" className="studio-btn studio-btn-primary" onClick={abrir}>{seccion==='datos'?'Editar datos':'Editar plan'}</button>}
      </header>
      {!c.canEdit&&<p className="propuesta-ayuda">Puedes consultar esta sección. Tu permiso actual no permite editarla.</p>}
      <div ref={root} key={`${caso}-${seccion}-${revision}-${antes}`} className={editable?'propuesta-editor':'propuesta-lectura'} onSubmitCapture={guardar} onChange={cambiar} onClickCapture={event=>{const anchor=(event.target as Element).closest('a');if(anchor){event.preventDefault();setAnuncio('El enlace de mapa está disponible para este dato ficticio. En esta muestra no se abre ningún servicio externo.');}}}>
        {seccion==='datos'?<ShipmentDataPanel shipment={envio} canEdit={editable} nombresOcultos={c.oculto} enContenedor={c.contenedor} puedeCorregir={c.corregir}/>:<ShipmentPlanPanel shipment={envio} canEdit={editable}/>} 
      </div>
      <p role="alert" className="propuesta-error" hidden={!error}>{error}</p>
      {!antes&&editando&&<footer className="propuesta-pie"><p className="propuesta-ayuda">{resumen}{c.contenedor&&seccion==='datos'?' Las medidas se conservan; se corrigen en «Corregir medidas» si tu capacidad lo permite.':''}{c.oculto&&seccion==='datos'?' La ubicación reservada se conserva sin mostrarla.':''}</p><div className="propuesta-acciones"><button type="button" className="studio-btn studio-btn-primary" disabled={!dirty||pending} aria-describedby="propuesta-guardar-ayuda" onClick={()=>root.current?.querySelector('form')?.requestSubmit()}>{pending?'Guardando…':'Guardar'}</button><button type="button" className="studio-btn studio-btn-ghost" disabled={pending} onClick={cancelar}>Cancelar</button></div><p id="propuesta-guardar-ayuda" className="propuesta-ayuda">{pending?'Espera a que termine el guardado.':!dirty?'No hay cambios para guardar.':'Guardar aplica los cambios de esta sección; Cancelar restaura lo guardado.'}</p></footer>}
    </section>
    <p role="status" aria-live="polite" className="propuesta-anuncio">{anuncio}</p>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
