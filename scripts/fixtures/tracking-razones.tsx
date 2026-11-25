import React from 'react';
import {createRoot} from 'react-dom/client';
import {CargaDelEmbarque} from '@/app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque';
import {FooterActions} from '@/app/studio/(app)/tracking/[id]/_components/FooterActions';
import {ReassignClientPanel} from '@/app/studio/(app)/tracking/[id]/_components/ReassignClientPanel';
import {ShipmentDataPanel} from '@/app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel';
import 'fixture:preflight';
import '@/app/studio/tokens.css';
import '@/app/studio/studio.css';
const query=new URLSearchParams(location.search),mode=query.get('mode'),variant=query.get('variant');
const medidas={boxes:4,cbm:2,weightKg:3};
const lugar={shipment:{cbm:2,weightKg:3},receipt:medidas,consolidationItem:null};
Object.assign(window,{
  fixtureCorrect:{outcome:'preview',before:lugar,after:lugar,blockers:{},warnings:{}},
  fixtureSplit:{outcome:'preview',parts:{original:{boxes:3,cbm:1,weightKg:2},nueva:{code:'ENV-001234-B',clientMarkbox:'DTD-001234',boxes:1,cbm:1,weightKg:1},boxCodes:['CAJA-00001234']},blockers:{},warnings:{}},
  fixtureReassign:{outcome:'preview',oldMarkbox:'DTD-0000',newMarkbox:'DTD-001234',blockers:{},warnings:{},moved:{},portal:{documentos:{},eventos:0,eventosConNota:0}},
});
const shipment={id:'id-001234',code:'ENV-001234',status:'in_transit',shipment_service:'consolidado_lcl',origin:'Origen ficticio',destination:'Destino ficticio',notes:null,weight_kg:3,volume_m3:2,vehicle_category:null,vehicle_model:null,destination_gps:null};
if(variant){
  Object.assign(shipment,{shipment_service:'transporte_terrestre',destination_gps:variant==='sin-gps'?null:variant==='enlace'?'https://maps.app.goo.gl/fixture':'10.4806, -66.9036',status:variant==='terminal'?'delivered':'in_transit'});
  if(variant==='no-terrestre')shipment.shipment_service='consolidado_lcl';
  if(variant==='ocultos')Object.assign(shipment,{origin:null,destination:null});
}
createRoot(document.getElementById('root')!).render(<main className="studio-sys" style={{padding:16,maxWidth:720,margin:'auto'}}>
  {(mode==='corregir'||mode==='partir')&&<CargaDelEmbarque shipmentId="id-001234" shipmentCode="ENV-001234" carga={{enContenedor:true,cajas:4,cbm:2,pesoKg:3,contenedor:{containerNo:'CONT-001234'}} as never} cbmEmbarque={2} pesoEmbarque={3} grupo={undefined} puedeEditarGrupo={false} puedeCorregir puedePartir puedeVerNombres/>}
  {(mode==='cancelar'||mode==='eliminar')&&<FooterActions shipmentId="id-001234" shipmentCode="ENV-001234" status="in_transit" canDelete/>}
  {mode==='reasignar'&&<ReassignClientPanel shipmentId="id-001234" shipmentCode="ENV-001234" currentMarkbox="DTD-0000" sinCliente/>}
  {mode==='datos'&&<ShipmentDataPanel shipment={shipment as never} canEdit={variant!=='lectura'} nombresOcultos={variant==='ocultos'}/>}
</main>);
