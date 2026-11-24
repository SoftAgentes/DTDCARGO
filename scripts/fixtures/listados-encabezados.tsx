import type { ClientListRow } from '@/app/studio/(app)/clientes/_components/ClientsClient';
import fixtureClient from './clientes-datos.json';
import { ClientsClient } from '@/app/studio/(app)/clientes/_components/ClientsClient';
import { EmbarquesClient } from '@/app/studio/(app)/embarques/_components/EmbarquesClient';
export function ListadosFixture(){return <main style={{padding:16}}>{typeof location!=='undefined'&&new URLSearchParams(location.search).get('listado')==='embarques'?<EmbarquesClient shipments={[{id:'envio-ficticio',code:'DDP-PRUEBA',client_name:'Cliente ficticio',client_markbox:'DTD-8001',origin:'Origen ficticio',destination:'Destino ficticio',shipment_service:'puerta_a_puerta_DDP',status:'in_warehouse',weight_kg:null,volume_m3:1,created_at:'2026-10-01T10:00:00Z'}]} adjuntos={undefined}/>:<ClientsClient clients={[{...fixtureClient,hasNote:false} as ClientListRow]} aliados={[]} filters={{tier:'all'}} total={1} limite={50} topeAlcanzado={false} adjuntos={{}}/>}</main>}
