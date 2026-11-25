import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {registroFicha} from '@/scripts/fixtures/ficha-registros';
import {VEHICLE_CATEGORY_OPTIONS} from '@/lib/studio/shipment-types';
import {ShipmentDataPanel} from '../_components/ShipmentDataPanel';
import {ShipmentPlanPanel} from '../_components/ShipmentPlanPanel';
const calls=vi.hoisted(()=>({datos:vi.fn(),plan:vi.fn(),reservado:vi.fn()}));
vi.mock('../actions',()=>({updateShipment:calls.datos,updateShipmentPlan:calls.plan}));
vi.mock('../datos-reservados-actions',()=>({updateShipmentSinUbicacion:calls.reservado}));
vi.mock('../_components/ChangeDestinationModal',()=>({ChangeDestinationModal:()=> <div role="dialog">Cambio de destino ficticio</div>}));
const fixture={...registroFicha,shipment_service:'transporte_terrestre' as const,vehicle_category:'camion_chico' as const,vehicle_model:'Modelo ficticio',destination_gps:'10.5, -66.9'};
const tipos=['datos','plan'] as const;
function montar(tipo:typeof tipos[number],props={}) {return render(tipo==='datos'?<ShipmentDataPanel shipment={fixture} canEdit {...props}/>:<ShipmentPlanPanel shipment={fixture} canEdit {...props}/>);}
async function abrir(tipo:typeof tipos[number]) {const user=userEvent.setup();const trigger=screen.getByRole('button',{name:tipo==='datos'?'Editar datos':'Editar plan'});await user.click(trigger);return {user,trigger};}
function cambiar(tipo:typeof tipos[number],value='Borrador ficticio') {fireEvent.change(screen.getByLabelText(tipo==='datos'?'Notas':'Motivo de planificación o cambio'),{target:{value}});}
beforeEach(()=>{vi.resetAllMocks();for(const call of Object.values(calls))call.mockResolvedValue({error:'Error ficticio recuperable'});});
afterEach(cleanup);

describe('Tracking · edición explícita',()=>{
  it.each(tipos)('lectura inicial e inicio único de %s; Cancelar restaura y retorna foco',async tipo=>{
    montar(tipo);expect(document.querySelector('form')).toBeNull();expect(screen.queryByRole('textbox')).toBeNull();const {user}=await abrir(tipo);
    expect(screen.queryByRole('button',{name:tipo==='datos'?'Editar datos':'Editar plan'})).toBeNull();
    await waitFor(()=>expect(screen.getByLabelText(tipo==='datos'?'Origen':'Zona horaria')).toHaveFocus());cambiar(tipo);
    await user.click(screen.getByRole('button',{name:'Cancelar'}));expect(document.querySelector('form')).toBeNull();expect(screen.getByRole('button',{name:tipo==='datos'?'Editar datos':'Editar plan'})).toHaveFocus();
    await abrir(tipo);expect(screen.getByLabelText(tipo==='datos'?'Notas':'Motivo de planificación o cambio')).toHaveValue(tipo==='datos'?fixture.notes:'');expect(calls[tipo]).not.toHaveBeenCalled();
  });
  it.each(tipos)('error de %s conserva borrador; pending impide Cancelar y doble submit',async tipo=>{
    let done!:(v:unknown)=>void;calls[tipo].mockImplementationOnce(()=>new Promise(r=>{done=r;}));montar(tipo);const {user}=await abrir(tipo);cambiar(tipo);
    await user.click(screen.getByRole('button',{name:'Guardar'}));const busy=await screen.findByRole('button',{name:'Guardando…'});expect(busy).toBeDisabled();expect(screen.getByRole('button',{name:'Cancelar'})).toBeDisabled();await user.click(busy);await user.click(screen.getByRole('button',{name:'Cancelar'}));
    await act(async()=>done({error:'Error ficticio recuperable'}));await screen.findByText('Error ficticio recuperable');expect(screen.getByLabelText(tipo==='datos'?'Notas':'Motivo de planificación o cambio')).toHaveValue('Borrador ficticio');expect(calls[tipo]).toHaveBeenCalledTimes(1);expect(screen.getByRole('button',{name:'Guardar'})).toBeEnabled();
  });
  it.each(tipos)('éxito de %s anuncia y vuelve a lectura con foco',async tipo=>{
    calls[tipo].mockResolvedValue({ok:true});montar(tipo);const {user}=await abrir(tipo);cambiar(tipo);await user.click(screen.getByRole('button',{name:'Guardar'}));await waitFor(()=>expect(document.querySelector('form')).toBeNull());expect(screen.getByRole('status')).toHaveTextContent(tipo==='datos'?'Datos guardados.':'Plan guardado.');expect(screen.getByRole('button',{name:tipo==='datos'?'Editar datos':'Editar plan'})).toHaveFocus();expect(calls[tipo]).toHaveBeenCalledTimes(1);
  });
  it('radios completos con una sola categoría enviada y todos los valores canónicos',async()=>{
    montar('datos');const {user}=await abrir('datos');const group=screen.getByRole('group',{name:'Categoría vehículo*'});expect(group).toBeInTheDocument();expect(screen.getAllByRole('radio')).toHaveLength(VEHICLE_CATEGORY_OPTIONS.length+1);expect(screen.getByRole('radio',{name:'Camión chico (Ford 350, Iveco, etc.)'})).toBeChecked();
    for(const option of [{value:'',label:'— Sin especificar —'},...VEHICLE_CATEGORY_OPTIONS]){await user.click(screen.getByRole('radio',{name:option.label}));expect(new FormData(document.querySelector('form')!).getAll('vehicle_category')).toEqual([option.value]);}
    cambiar('datos');await user.click(screen.getByRole('button',{name:'Guardar'}));await screen.findByText('Error ficticio recuperable');expect(calls.datos.mock.calls[0][2].get('vehicle_category')).toBe('aereo');
  });
  it('una categoría histórica fuera del catálogo conserva la lectura y el valor vacío del editor', async () => {
    const shipment = { ...fixture, vehicle_category: 'Categoría histórica ficticia' };
    render(<ShipmentDataPanel shipment={shipment} canEdit />);
    expect(screen.getByText(shipment.vehicle_category)).toBeInTheDocument();
    const { user } = await abrir('datos');
    expect(screen.getByRole('radio', { name: '— Sin especificar —' })).toBeChecked();
    cambiar('datos');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('alert');
    expect(calls.datos.mock.calls[0][2].getAll('vehicle_category')).toEqual(['']);
  });
  it.each(tipos)('props nuevas no pisan borrador de %s; cancelar usa datos actuales',async tipo=>{
    const view=montar(tipo);const {user}=await abrir(tipo);cambiar(tipo);const next={...fixture,notes:'Nota del servidor',planning_version:8,planned_departure_at:'2026-12-01T12:00:00Z'};
    view.rerender(tipo==='datos'?<ShipmentDataPanel shipment={next} canEdit/>:<ShipmentPlanPanel shipment={next} canEdit/>);
    expect(screen.getByLabelText(tipo==='datos'?'Notas':'Motivo de planificación o cambio')).toHaveValue('Borrador ficticio');if(tipo==='plan')expect(new FormData(document.querySelector('form')!).get('planning_version')).toBe('1');
    await user.click(screen.getByRole('button',{name:'Cancelar'}));await abrir(tipo);if(tipo==='datos')expect(screen.getByLabelText('Notas')).toHaveValue('Nota del servidor');else expect(new FormData(document.querySelector('form')!).get('planning_version')).toBe('8');
  });
  it.each(tipos)('revocar permiso entre abrir y guardar %s retira el editor sin llamar acciones',async tipo=>{
    const view=montar(tipo);await abrir(tipo);cambiar(tipo);view.rerender(tipo==='datos'?<ShipmentDataPanel shipment={fixture} canEdit={false}/>:<ShipmentPlanPanel shipment={fixture} canEdit={false}/>);expect(document.querySelector('form,input,textarea,select,button')).toBeNull();expect(calls[tipo]).not.toHaveBeenCalled();
    view.rerender(tipo==='datos'?<ShipmentDataPanel shipment={fixture} canEdit/>:<ShipmentPlanPanel shipment={fixture} canEdit/>);expect(document.querySelector('form')).toBeNull();
  });
  it('privacidad y contenedor conservan puerta y ausencia de campos reservados/medidas',async()=>{
    montar('datos',{nombresOcultos:true,enContenedor:true,puedeCorregir:false});const {user}=await abrir('datos');expect(screen.queryByText(fixture.client_name!)).toBeNull();expect(document.querySelector('#destination_gps,#weight_kg,#volume_m3')).toBeNull();expect(screen.queryByRole('link')).toBeNull();cambiar('datos');await user.click(screen.getByRole('button',{name:'Guardar'}));await screen.findByText('Error ficticio recuperable');expect(calls.datos).not.toHaveBeenCalled();const fd=calls.reservado.mock.calls[0][2] as FormData;for(const key of ['destination_gps','weight_kg','volume_m3','client_name','client_markbox'])expect(fd.has(key)).toBe(false);
  });
  it('Plan envía zona, instantes y versión originales junto al motivo escrito',async()=>{
    montar('plan');const {user}=await abrir('plan');cambiar('plan','  Motivo ficticio  ');await user.click(screen.getByRole('button',{name:'Guardar'}));await screen.findByText('Error ficticio recuperable');const [id,,fd]=calls.plan.mock.calls[0];expect(id).toBe(fixture.id);expect(fd.get('planning_timezone')).toBe('America/Caracas');expect(fd.get('planning_version')).toBe('1');expect(fd.get('planned_departure_at')).toBe('2026-11-24T12:00:00.000Z');expect(fd.get('planned_arrival_at')).toBe('');expect(fd.get('planning_reason')).toBe('  Motivo ficticio  ');
  });
  it('cambio de estado/identidad actualiza lectura y acción sin pisar campos escritos',async()=>{
    const view=montar('datos');await abrir('datos');cambiar('datos');view.rerender(<ShipmentDataPanel canEdit shipment={{...fixture,status:'delivered',client_markbox:'DTD-NUEVO'}}/>);expect(screen.queryByRole('button',{name:'Cambiar destino →'})).toBeNull();expect(screen.getByText('DTD-NUEVO')).toBeInTheDocument();expect(screen.getByLabelText('Notas')).toHaveValue('Borrador ficticio');
  });
  it('cambio de privacidad invalida borrador reservado, incluso en HTML residual',async()=>{
    const view=montar('datos');await abrir('datos');cambiar('datos');view.rerender(<ShipmentDataPanel canEdit nombresOcultos enContenedor shipment={fixture}/>);expect(document.body.innerHTML).not.toContain(fixture.client_name!);expect(document.body.innerHTML).not.toContain(fixture.destination_gps!);expect(document.querySelector('form')).toBeNull();expect(calls.datos).not.toHaveBeenCalled();
  });
  it('Plan conserva versión de apertura al enviar tras props nuevas y retiene el conflicto',async()=>{
    calls.plan.mockResolvedValue({error:'El plan cambió en otra sesión. Recarga antes de guardar.'});const view=montar('plan');const {user}=await abrir('plan');cambiar('plan');view.rerender(<ShipmentPlanPanel canEdit shipment={{...fixture,planning_version:9}}/>);await user.click(screen.getByRole('button',{name:'Guardar'}));await screen.findByText('El plan cambió en otra sesión. Recarga antes de guardar.');expect(calls.plan.mock.calls[0][2].get('planning_version')).toBe('1');expect(screen.getByLabelText('Motivo de planificación o cambio')).toHaveValue('Borrador ficticio');
  });
  it.each(tipos)('rechazo de transporte de %s conserva controles y permite reintentar',async tipo=>{
    calls[tipo].mockRejectedValueOnce(new Error('Detalle de transporte ficticio'));montar(tipo);const {user}=await abrir(tipo);cambiar(tipo);await user.click(screen.getByRole('button',{name:'Guardar'}));await screen.findByRole('alert');expect(screen.getByLabelText(tipo==='datos'?'Notas':'Motivo de planificación o cambio')).toHaveValue('Borrador ficticio');expect(screen.getByRole('button',{name:'Guardar'})).toBeEnabled();expect(calls[tipo]).toHaveBeenCalledTimes(1);
  });
  it('Sin especificar conserva la validación del servidor y el error del grupo accesible',async()=>{
    calls.datos.mockResolvedValue({error:'Para transporte terrestre el tipo de vehículo es obligatorio.',fieldErrors:{vehicle_category:'Obligatorio.'}});montar('datos');const {user}=await abrir('datos');await user.click(screen.getByRole('radio',{name:'— Sin especificar —'}));await user.click(screen.getByRole('button',{name:'Guardar'}));await screen.findByText('Obligatorio.');expect(calls.datos.mock.calls[0][2].getAll('vehicle_category')).toEqual(['']);expect(screen.getByRole('group',{name:'Categoría vehículo*'})).toHaveAccessibleDescription('Obligatorio.');expect(screen.getByRole('radio',{name:'— Sin especificar —'})).toBeChecked();
  });
});
