import React from 'react';
import {createRoot} from 'react-dom/client';
import {CargaDelEmbarque} from '@/app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque';
import {ChangeDestinationModal} from '@/app/studio/(app)/tracking/[id]/_components/ChangeDestinationModal';
import {FooterActions} from '@/app/studio/(app)/tracking/[id]/_components/FooterActions';
import {ReassignClientPanel} from '@/app/studio/(app)/tracking/[id]/_components/ReassignClientPanel';
import {StateActionsPanel} from '@/app/studio/(app)/tracking/[id]/_components/StateActionsPanel';
import '@/app/studio/tokens.css';
import '@/app/studio/studio.css';
const caso=new URLSearchParams(location.search).get('caso');
const shipment={id:'fixture',code:'DTD-DEMO',destination:'Zona ficticia',status:'in_transit'};
createRoot(document.getElementById('root')!).render(<main className="studio-sys" style={{padding:16}}>
  {caso==='grupo' && <CargaDelEmbarque shipmentId="fixture" shipmentCode="DTD-DEMO" carga={{enContenedor:false,cajas:null,cbm:null,pesoKg:null,contenedor:null} as never} cbmEmbarque={null} pesoEmbarque={null} grupo={null} puedeEditarGrupo puedeCorregir={false} puedePartir={false} puedeVerNombres={false}/>}
  {caso==='destino' && <ChangeDestinationModal shipment={shipment as never} onClose={()=>{}}/>}
  {caso==='pie' && <FooterActions shipmentId="fixture" shipmentCode="DTD-DEMO" status="in_transit" canDelete/>}
  {caso==='asignar' && <ReassignClientPanel shipmentId="fixture" shipmentCode="DTD-DEMO" currentMarkbox="DTD-0000" sinCliente/>}
  {caso==='estado' && <StateActionsPanel shipmentId="fixture" service={'transporte_terrestre' as never} status="in_transit"/>}
</main>);
