import {EmbarquesClient} from '@/app/studio/(app)/embarques/_components/EmbarquesClient';
import {useSearchParams} from 'next/navigation';
import type {ShipmentListRow} from '@/lib/studio/shipment-queries';
import type {ContenedoresDeEmbarques} from '@/lib/studio/embarques-contenedores';
import type {InfoBorradoEmbarque} from '@/lib/studio/borrado/reglas';
const make=(id:string,extra:Partial<ShipmentListRow>={}):ShipmentListRow=>({id,code:'FICTICIO-'+id,client_name:'Cliente Alfa NombreLargoSinEspaciosNombreLargoSinEspacios',client_markbox:'DTD-8001',origin:'Origen ficticio largo SinEspaciosSinEspaciosSinEspacios',destination:'Destino ficticio largo SinEspaciosSinEspaciosSinEspacios',shipment_service:'puerta_a_puerta_DDP',status:'draft',weight_kg:12.5,volume_m3:1.25,created_at:'2026-11-24T12:00:00Z',...extra});
const shipments:ShipmentListRow[]=[make('A1'),make('A2',{status:'exception'}),make('B1',{client_name:'Cliente Beta',client_markbox:'DTD-8002'}),make('F1',{client_name:'Cliente FCL',client_markbox:'DTD-8003',shipment_service:'fcl_directo'}),make('S1',{client_name:'Cliente sin contenedor',client_markbox:'DTD-0000'}),make('N1',{client_name:null,client_markbox:null})];
const containers:ContenedoresDeEmbarques={contenedores:[{id:'c64',ref:'DTD-CONSOL-FICTICIO64',containerNo:'FICT0000001',numeroDtd:64,status:'zarpado',naviera:'Naviera ficticia',eta:'2026-12-12',createdAt:'2026-11-01T12:00:00Z'},{id:'c63',ref:'DTD-CONSOL-FICTICIO63',containerNo:null,numeroDtd:63,status:'consolidando',naviera:null,eta:null,createdAt:'2026-10-01T12:00:00Z'}],porEmbarque:{A1:'c64',A2:'c64',B1:'c64',F1:'c63'},cajasPorEmbarque:{A1:2,A2:3,B1:1,F1:4},recibidasPorContenedor:{c64:{'DTD-8001':2}}};
const info:Record<string,InfoBorradoEmbarque>=Object.fromEntries(shipments.map(s=>[s.id,{bloqueos:s.id==='A2'?{invoices:1}:{},avisos:{}}]));
export function ListadosFixture(){
 const params=useSearchParams();const mode=params.get('variante');
 const datos=mode==='fallback'?null:mode==='solo-sin-contenedor'?{contenedores:[],porEmbarque:{}}:containers;
 return <main style={{padding:16,minWidth:0}}><EmbarquesClient shipments={params.has('vacio')?[]:shipments} pestanaInicial="all" contenedores={datos}
 adjuntos={params.has('sin-adjuntos')?null:Object.fromEntries(shipments.map(s=>[s.id,{internos:1,portal:0,total:1}]))}
 eliminacion={params.has('sin-seleccion')?undefined:params.has('bloqueos-no-disponibles')?{estado:'no_disponible'}:{estado:'lista',info}}
 facturacion={params.has('facturar')?{estado:'lista',contenedores:['c64'],facturados:{}}:params.has('facturar-no-disponible')?{estado:'no_disponible'}:undefined}/></main>;
}
