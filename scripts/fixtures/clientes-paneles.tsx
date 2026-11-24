import { cloneElement, isValidElement, useEffect, useState, type ReactNode, type ReactElement } from 'react';
import { ClientDetailContent } from '../../app/studio/(app)/clientes/_components/ClientDetailContent';
import { ClientDetailPanel } from '../../app/studio/(app)/clientes/_components/ClientDetailPanel';
import { ClientDrawer } from '../../app/studio/(app)/clientes/_components/ClientDrawer';
import { FusionPanel } from '../../app/studio/(app)/clientes/_components/FusionPanel';
import type { Client } from '../../lib/studio/client-types';
import datos from './clientes-datos.json';
const fixtureClient = { ...datos } as Client;
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('empresa')) {
 fixtureClient.doc_kind = 'empresa'; fixtureClient.rif = 'J-000000000'; fixtureClient.contact_name = 'Contacto ficticio';
}
// Ejecuta la composición server real fuera del render. Solo las lecturas son adaptadas.
async function resolverServidor(node: unknown): Promise<unknown> {
 if (Array.isArray(node)) return Promise.all(node.map(async (value,index) => {
   const child = await resolverServidor(value);
   return isValidElement(child) && child.key === null ? cloneElement(child, {key: 'fixture-'+index}) : child;
 }));
 if (isValidElement(node)) {
   if (typeof node.type === 'function' && node.type.constructor.name === 'AsyncFunction') {
     return resolverServidor(await (node.type as (props: unknown) => Promise<ReactNode>)(node.props));
   }
   return cloneElement(node as ReactElement<Record<string, unknown>>, await resolverServidor(node.props) as Record<string, unknown>);
 }
 if (node && typeof node === 'object') return Object.fromEntries(await Promise.all(Object.entries(node).map(async ([key,value])=>[key,await resolverServidor(value)])));
 return node;
}
const content = await resolverServidor(await ClientDetailContent({markbox:'DTD-8001',enPanel:true})) as ReactNode;
export function ClientesPanelFixture() {
 const [open,setOpen]=useState<string|null>(null);
 useEffect(() => { (window as unknown as {__cerrar:()=>void}).__cerrar=()=>setOpen(null); }, []);
 return <>{['Ficha','Crear','Editar','Fusion'].map(k=><button type="button" key={k} onClick={()=>setOpen(k)}>Abrir {k}</button>)}
 {open==='Ficha' && <ClientDetailPanel>{content}</ClientDetailPanel>}
 {(open==='Crear'||open==='Editar') && <ClientDrawer mode={open==='Crear'?'create':'edit'} client={open==='Editar'?fixtureClient:undefined} onClose={()=>setOpen(null)}/>}
 {open==='Fusion' && <FusionPanel par={{survivor:{id:'c1',markbox:'DTD-8001',name:fixtureClient.name},merged:{id:'c2',markbox:'DTD-8002',name:'Otra ficha ficticia'}}} onClose={()=>setOpen(null)} onInvertir={()=>{(window as unknown as {__invertido:boolean}).__invertido=true}} onFusionado={()=>{throw Error('Escritura no permitida')}}/>}
 </>;
}
