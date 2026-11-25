import {useState} from 'react';
import {ClientDetailClient} from '@/app/studio/(app)/clientes/_components/ClientDetailClient';
import {ClientDetailPanel} from '@/app/studio/(app)/clientes/_components/ClientDetailPanel';
import {ClientsClient, type ClientListRow} from '@/app/studio/(app)/clientes/_components/ClientsClient';
import {usePathname,useSearchParams} from 'next/navigation';
import type {Client} from '@/lib/studio/client-types';
import datos from './clientes-datos.json';
const editClient: Client = {...datos, doc_kind:'persona', tier:'vip', registration_channel:'portal',
 contact_name:null,lat:null,lng:null,aliado_id:null,person_id:null,updated_at:datos.created_at,deleted_at:null};
const {notes,...projection}=editClient;
const firstRow: ClientListRow = {...projection,hasNote:Boolean(notes)};
const secondRow: ClientListRow = {...firstRow,id:'sintetico-2',markbox:'DTD-8002',name:'Segundo cliente de prueba'};
export function ListadosFixture(){
 const pathname=usePathname();
 const detail=pathname.includes('/ficha/')||pathname==='/studio/clientes/DTD-8001';
 const [empty,setEmpty]=useState(false);
 const params=useSearchParams();
 const tier=params.get('tier');
 const validTier=tier==='regular'||tier==='vip'||tier==='premium'||tier==='all'?tier:undefined;
 const q=params.get('q')??'';
 const pendingReview=params.get('pending')==='1';
 const clients: ClientListRow[]=empty?[]:[firstRow,secondRow].filter(row=>
  (!q||row.name.toLowerCase().includes(q.toLowerCase())||row.markbox.toLowerCase().includes(q.toLowerCase()))&&
  (!validTier||validTier==='all'||row.tier===validTier)&&
  (!pendingReview||(row.registration_channel==='portal'&&row.doc_verify_status===null)));
 return <main>
  <button onClick={()=>setEmpty(true)}>Vaciar resultado</button>
  {detail&&<ClientDetailPanel><ClientDetailClient client={editClient} canViewStatement={false} encabezado={<h2>{editClient.name}</h2>}><p>{editClient.notes}</p></ClientDetailClient></ClientDetailPanel>}
  <ClientsClient clients={clients} aliados={[]} filters={{q,tier:validTier,pendingReview}} total={clients.length} limite={Number(params.get('limite')??50)} topeAlcanzado={false} adjuntos={{}}/>
 </main>;
}
