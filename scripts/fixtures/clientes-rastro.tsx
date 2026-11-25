import {useState} from 'react';
import {ClientDrawer} from '@/app/studio/(app)/clientes/_components/ClientDrawer';
import {ClientsClient, type ClientListRow} from '@/app/studio/(app)/clientes/_components/ClientsClient';
import datos from './clientes-datos.json';
export function ListadosFixture(){
 const [edit,setEdit]=useState(false);
 const [empty,setEmpty]=useState(false);
 const clients=empty?[]:[{...datos,hasNote:false},{...datos,id:'sintetico-2',markbox:'DTD-8002',name:'Segundo cliente de prueba',hasNote:false}];
 return <main>
  <button onClick={()=>setEmpty(true)}>Vaciar resultado</button>
  <button onClick={()=>setEdit(true)}>Editar prueba</button>
  {edit&&<ClientDrawer mode="edit" client={datos as ClientListRow} onClose={()=>setEdit(false)}/>}
  <ClientsClient clients={clients as ClientListRow[]} aliados={[]} filters={{}} total={clients.length} limite={50} topeAlcanzado={false} adjuntos={{}}/>
 </main>;
}
