import {ClientDetailClient} from '@/app/studio/(app)/clientes/_components/ClientDetailClient';
import {ClientDetailPanel} from '@/app/studio/(app)/clientes/_components/ClientDetailPanel';
import {ClientsClient, type ClientListRow} from '@/app/studio/(app)/clientes/_components/ClientsClient';
import {usePathname,useSearchParams} from 'next/navigation';
import {canSpecial} from '@/lib/studio/rbac';
import type {StudioUserRole} from '@/lib/studio/user-types';
import type {Client} from '@/lib/studio/client-types';
const client: Client={id:'sintetico-0000',tenant_id:'tenant-prueba',markbox:'DTD-0000',
 name:'Cliente ficticio NombreLargoSinEspaciosNombreLargoSinEspaciosNombreLargoSinEspacios',
 email:'correo.sintetico.muy.largo.para.probar@ejemplo.invalid',phone:'+00000000000000000000',
 address:null,rif:'V-000000000000000',contact_name:null,tier:'vip',notes:'NOTA_SINTETICA_SOLO_EN_FICHA',lat:null,lng:null,
 registration_channel:'portal',doc_kind:'persona',doc_verify_status:null,doc_verify_source:null,
 doc_registry_name:null,doc_verified_at:null,cedula_photo_path:null,advisor_id:null,aliado_id:null,person_id:null,
 created_at:'2026-11-24T12:00:00Z',updated_at:'2026-11-24T12:00:00Z',deleted_at:null};
const {notes,...projection}=client;
const rows:ClientListRow[]=[{...projection,hasNote:Boolean(notes)},
 {...projection,id:'sintetico-8002',markbox:'DTD-8002',name:'Cliente ficticio segundo',created_at:'2026-10-01T12:00:00Z',hasNote:false}];
export function ListadosFixture(){
 const params=useSearchParams();const pathname=usePathname();const roleParam=params.get('rol');
 const role:StudioUserRole=roleParam==='commercial'?'commercial':roleParam==='operations'?'operations':roleParam==='admin'?'admin':'support';
 // Misma conjunción de la entrada servidor: capacidad, vista tracking y privacidad.
 // Las dos lecturas de sesión se adaptan en memoria, no simulan autorización DB.
 const puedeAsignar=canSpecial(role,'reassign_shipment_owner')&&!params.has('sin-tracking')&&!params.has('ocultar-nombres');
 const q=params.get('q')??'';const tier=params.get('tier')==='vip'?'vip':'all';const pending=params.get('pending')==='1';
 const filtered=params.has('vacio')?[]:rows.filter(row=>(!q||row.name.toLowerCase().includes(q.toLowerCase()))&&(tier==='all'||row.tier===tier)&&(!pending||row.doc_verify_status===null));
 return <main style={{padding:16,minWidth:0}}>
 {pathname.includes('/ficha/')&&<ClientDetailPanel listadoHref={'/studio/clientes?'+params}><ClientDetailClient client={client} canViewStatement={false}><p>{client.name}</p><p>{client.notes}</p></ClientDetailClient></ClientDetailPanel>}
 <ClientsClient clients={filtered} aliados={[]} puedeAsignar={puedeAsignar} filters={{q,tier,pendingReview:pending}} total={filtered.length} limite={Number(params.get('limite')??200)} topeAlcanzado={false}
 adjuntos={params.has('sin-adjuntos')?null:{'sintetico-0000':{ficha:1,internosEmbarques:2,portal:3,total:6}}}/>
 </main>;
}
