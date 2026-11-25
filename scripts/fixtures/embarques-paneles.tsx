import { useState } from 'react';
import type { ShipmentListRow } from '@/lib/studio/shipment-queries';
import type { InfoBorradoEmbarque } from '@/lib/studio/borrado/reglas';
import { EmbarquesClient } from '@/app/studio/(app)/embarques/_components/EmbarquesClient';
import { ShipmentDetailDrawer } from '@/app/studio/(app)/embarques/_components/ShipmentDetailDrawer';
import { AsistenteBorrado } from '@/app/studio/(app)/embarques/_components/AsistenteBorrado';
export const shipments: ShipmentListRow[] = Array.from({length:36},(_,n)=>({id:`qa-${n+1}`,code:`QA-FICTICIO-${String(n+1).padStart(4,'0')}`,client_name:'Cliente ficticio Alfa',client_markbox:'QA-SIN-CLIENTE-REAL',origin:'Origen ficticio',destination:'Destino ficticio',shipment_service:'puerta_a_puerta_DDP',status:'draft',weight_kg:null,volume_m3:1.2,created_at:'2026-11-01T10:00:00Z'}));
const info: Record<string,InfoBorradoEmbarque> = Object.fromEntries(shipments.map((s,n)=>[s.id,{bloqueos:n%3===0?{}:n%3===1?{client_claims:1}:{invoices:1},avisos:{}}]));
export function EmbarquesPanelFixture(){
 const [panel,setPanel]=useState('');
 const denied=typeof location!=='undefined'&&location.search.includes('denied');
 return <main className="studio-main"><button onClick={()=>setPanel('detalle')}>Abrir detalle</button><button onClick={()=>setPanel('asistente')}>Abrir asistente</button><EmbarquesClient shipments={shipments} adjuntos={undefined} eliminacion={denied?undefined:{estado:'lista',info}} pestanaInicial="all"/>{panel==='detalle'&&<ShipmentDetailDrawer shipment={shipments[0]} cajas={{estado:'sin_recepcion'}} onClose={()=>setPanel('')}/>}{panel==='asistente'&&<AsistenteBorrado shipmentId="qa-3" shipmentCode="QA-FICTICIO-0003" onClose={()=>setPanel('')} onEliminado={()=>setPanel('')}/>}</main>
}
