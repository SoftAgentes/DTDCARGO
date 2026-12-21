import {cleanup,render,screen,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {EmbarquesClient} from '../EmbarquesClient';
import {ToastProvider} from '@/app/studio/_components/ui/ToastProvider';
import type {ShipmentListRow} from '@/lib/studio/shipment-queries';
vi.mock('../ShipmentDetailDrawer',()=>({ShipmentDetailDrawer:({shipment}:{shipment:ShipmentListRow})=><div role="dialog" aria-label={shipment.code}/> }));
afterEach(cleanup);
const envio=(id:string):ShipmentListRow=>({id,code:'FICTICIO-'+id,client_name:'Cliente Alfa',client_markbox:'DTD-8001',origin:'Origen ficticio',destination:'Destino ficticio',shipment_service:'puerta_a_puerta_DDP',status:'draft',weight_kg:null,volume_m3:1,created_at:'2026-11-24T12:00:00Z'});
const shipments=[envio('A1'),envio('A2'),envio('A3')];
const eliminacion={estado:'lista' as const,info:{A1:{bloqueos:{},avisos:{}},A2:{bloqueos:{invoices:1},avisos:{}},A3:{bloqueos:{},avisos:{}}}};
function montar(adjuntos=true){return render(<ToastProvider><EmbarquesClient shipments={shipments} pestanaInicial="all" contenedores={null} eliminacion={eliminacion} adjuntos={adjuntos?{}:null}/></ToastProvider>)}
describe('F7: semantica y seleccion de grupos',()=>{
 it('asocia encabezados y celdas nativos sin inventar orden por columna',()=>{
  montar();const table=screen.getByRole('table',{name:'Embarques de Cliente Alfa'});
  expect(table.tagName).toBe('TABLE');expect(within(table).getAllByRole('columnheader')).toHaveLength(9);
  for(const th of within(table).getAllByRole('columnheader'))expect(th).toHaveAttribute('scope','col');
  for(const row of within(table).getAllByRole('row').slice(1))expect(within(row).getAllByRole('cell')).toHaveLength(9);
  expect(table.querySelector('[aria-sort]')).toBeNull();
  expect(screen.getByRole('region',{name:'Embarques de Cliente Alfa'})).toHaveAttribute('tabindex','0');
 });
 it('omite Adjuntos cuando la lectura no esta disponible',()=>{
  montar(false);const table=screen.getByRole('table',{name:'Embarques de Cliente Alfa'});
  expect(within(table).getAllByRole('columnheader')).toHaveLength(8);
  expect(within(table).queryByRole('columnheader',{name:'Adjuntos'})).toBeNull();
 });
 it('anuncia apertura y relaciona el grupo con su contenido',async()=>{
  montar();const user=userEvent.setup();const group=screen.getByRole('button',{name:/Cliente Alfa/});
  expect(group).toHaveAttribute('aria-expanded','true');const id=group.getAttribute('aria-controls');expect(id).toBeTruthy();expect(document.getElementById(id!)).not.toBeNull();
  await user.click(group);expect(group).toHaveAttribute('aria-expanded','false');expect(screen.queryByRole('table')).toBeNull();
  await user.click(group);expect(group).toHaveAttribute('aria-expanded','true');expect(document.getElementById(id!)).not.toBeNull();
 });
 it('seleccion parcial y grupal conserva bloqueos sin abrir el detalle',async()=>{
  montar();const user=userEvent.setup();const a1=screen.getByRole('checkbox',{name:/^Seleccionar FICTICIO-A1$/});
  const a2=screen.getByRole('checkbox',{name:/^Seleccionar FICTICIO-A2$/});const a3=screen.getByRole('checkbox',{name:/^Seleccionar FICTICIO-A3$/});
  const group=screen.getByRole('checkbox',{name:/Seleccionar los embarques de Cliente Alfa/});
  await user.click(a1);expect(group).toBePartiallyChecked();expect(screen.queryByRole('dialog')).toBeNull();
  await user.click(group);expect(a1).toBeChecked();expect(a3).toBeChecked();expect(a2).not.toBeChecked();
  expect(screen.getByRole('img',{name:'No se puede eliminar'})).toHaveAccessibleDescription(/factura sin anular/);
  await user.click(screen.getByRole('button',{name:/^Cancelar selección$/}));expect(a1).not.toBeChecked();expect(a3).not.toBeChecked();
 });
});

describe('F7: los nombres completos no admiten sufijos',()=>{
 const casos=[
  {role:'checkbox' as const,name:'Seleccionar FICTICIO-A1',matcher:/^Seleccionar FICTICIO-A1$/},
  {role:'checkbox' as const,name:'Seleccionar FICTICIO-A2',matcher:/^Seleccionar FICTICIO-A2$/},
  {role:'checkbox' as const,name:'Seleccionar FICTICIO-A3',matcher:/^Seleccionar FICTICIO-A3$/},
  {role:'button' as const,name:'Cancelar selección',matcher:/^Cancelar selección$/},
 ];
 it.each(casos)('$role: $name exige el nombre completo',({role,name,matcher})=>{
  const sufijo=name+' con sufijo';
  const controles=(mostrarCompleto:boolean)=><div>
   {mostrarCompleto&&(role==='checkbox'?<input type="checkbox" aria-label={name}/>:<button type="button">{name}</button>)}
   {role==='checkbox'?<input type="checkbox" aria-label={sufijo}/>:<button type="button">{sufijo}</button>}
  </div>;
  const {rerender}=render(controles(true));
  const completo=screen.getByRole(role,{name:matcher});
  const ampliado=screen.getByRole(role,{name:sufijo});
  expect(completo).not.toBe(ampliado);
  rerender(controles(false));
  expect(screen.queryByRole(role,{name:matcher})).toBeNull();
  expect(screen.getByRole(role,{name:sufijo})).toBe(ampliado);
 });
});
