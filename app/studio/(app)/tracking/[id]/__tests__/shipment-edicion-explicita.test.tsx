import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {registroFicha} from '@/scripts/fixtures/tracking-edicion-registro';
import {VEHICLE_CATEGORY_OPTIONS, type Shipment} from '@/lib/studio/shipment-types';
import {ShipmentDataPanel} from '../_components/ShipmentDataPanel';
import {ShipmentPlanPanel} from '../_components/ShipmentPlanPanel';
const calls=vi.hoisted(()=>({datos:vi.fn(),plan:vi.fn(),reservado:vi.fn(),lectura:vi.fn()}));
vi.mock('../actions',()=>({updateShipment:calls.datos,updateShipmentPlan:calls.plan}));
vi.mock('../datos-reservados-actions',()=>({updateShipmentSinUbicacion:calls.reservado}));
vi.mock('../datos-lectura-actions',()=>({leerDatosEnvio:calls.lectura}));
vi.mock('../_components/ChangeDestinationModal',()=>({
  ChangeDestinationModal: ({ shipment, onClose }: { shipment: typeof fixture; onClose: () => void }) => (
    <div role="dialog">
      <p>Destino vigente: {shipment.destination}</p>
      <button onClick={onClose}>Cerrar modal de prueba</button>
    </div>
  ),
}));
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

function guardarEnVuelo(tipo: typeof tipos[number]) {
  let resolver!: (result: { ok: true }) => void;
  calls[tipo].mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
  return () => act(async () => resolver({ ok: true }));
}

function datosLeidos(fila: Shipment) {
  return {
    origin: fila.origin, destination: fila.destination, notes: fila.notes,
    vehicle_category: fila.vehicle_category, vehicle_model: fila.vehicle_model,
    status: fila.status, shipment_service: fila.shipment_service,
    destination_gps: fila.destination_gps, weight_kg: fila.weight_kg, volume_m3: fila.volume_m3,
  };
}

function lecturaEnVuelo() {
  let resolver!: (fila: Shipment) => void;
  calls.lectura.mockImplementationOnce(() => new Promise(resolve => {
    resolver = fila => resolve({ ok: true, datos: datosLeidos(fila) });
  }));
  return (fila: Shipment) => act(async () => resolver(fila));
}

describe('Tracking · reconciliación', () => {
  const inicial = {
    ...fixture,
    destination: 'Destino A ficticio',
    updated_at: '2026-11-25T12:00:00Z',
  };
  const destinoVigente = {
    ...inicial,
    destination: 'Destino B ficticio',
    destination_gps: '11.1, -66.8',
    weight_kg: 7.25,
    updated_at: '2026-11-25T12:01:00Z',
  };

  it('reconcilia destino, GPS y medida intactos al guardar solo Notas, y el modal usa el destino vigente', async () => {
    const view = render(<ShipmentDataPanel shipment={inicial} canEdit />);
    const { user } = await abrir('datos');
    cambiar('datos', 'Nota editada ficticia');
    view.rerender(<ShipmentDataPanel shipment={destinoVigente} canEdit />);
    await user.click(screen.getByRole('button', { name: 'Cambiar destino →' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Destino vigente: Destino B ficticio');
    await user.click(screen.getByRole('button', { name: 'Cerrar modal de prueba' }));
    expect(screen.getByLabelText('Notas')).toHaveValue('Nota editada ficticia');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('alert');
    const [id, , payload] = calls.datos.mock.calls[0];
    expect(id).toBe(inicial.id);
    expect(Object.fromEntries(payload)).toEqual({
      origin: inicial.origin,
      destination: destinoVigente.destination,
      destination_gps: destinoVigente.destination_gps,
      weight_kg: '7.25',
      volume_m3: '',
      vehicle_category: inicial.vehicle_category,
      vehicle_model: inicial.vehicle_model,
      notes: 'Nota editada ficticia',
    });
  });

  it('conserva un campo editado aunque cambie en props y repone una ubicación nueva que aún no tiene control', async () => {
    const anterior = { ...inicial, shipment_service: 'consolidado_lcl' as const, vehicle_category: null, vehicle_model: null, destination_gps: null };
    const view = render(<ShipmentDataPanel shipment={anterior} canEdit />);
    const { user } = await abrir('datos');
    fireEvent.change(screen.getByLabelText('Destino'), { target: { value: 'Destino editado ficticio' } });
    const vigente = { ...anterior, destination: destinoVigente.destination, destination_gps: destinoVigente.destination_gps, updated_at: destinoVigente.updated_at };
    view.rerender(<ShipmentDataPanel shipment={vigente} canEdit />);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('alert');
    const payload = calls.datos.mock.calls[0][2] as FormData;
    expect(payload.getAll('destination')).toEqual(['Destino editado ficticio']);
    expect(payload.getAll('destination_gps')).toEqual([destinoVigente.destination_gps]);
    expect(payload.has('vehicle_category')).toBe(false);
  });

  it.each(['antes', 'después'])('Datos muestra solo la fila recibida cuando la relectura llega %s de ok', async (momento) => {
    const resolver = guardarEnVuelo('datos');
    const view = render(<ShipmentDataPanel shipment={inicial} canEdit />);
    const { user } = await abrir('datos');
    cambiar('datos', '  Nota confirmada ficticia  ');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('button', { name: 'Guardando…' });
    view.rerender(<ShipmentDataPanel shipment={destinoVigente} canEdit />);
    const confirmada = { ...destinoVigente, notes: 'Nota confirmada ficticia', updated_at: '2026-11-25T12:02:00Z' };
    if (momento === 'antes') view.rerender(<ShipmentDataPanel shipment={confirmada} canEdit />);
    await resolver();
    expect(screen.getByRole('status')).toHaveTextContent('Datos guardados.');
    expect(screen.getByText('Destino B ficticio')).toBeInTheDocument();
    if (momento === 'después') {
      view.rerender(<ShipmentDataPanel shipment={{ ...destinoVigente }} canEdit />);
      expect(screen.queryByText('Nota confirmada ficticia')).toBeNull();
      view.rerender(<ShipmentDataPanel shipment={confirmada} canEdit />);
    }
    expect(screen.getByText('Nota confirmada ficticia')).toBeInTheDocument();
    await abrir('datos');
    expect(screen.getByLabelText('Notas')).toHaveValue('Nota confirmada ficticia');
    expect(screen.getByLabelText('Destino')).toHaveValue('Destino B ficticio');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    view.rerender(<ShipmentDataPanel shipment={{ ...confirmada, notes: 'Nota posterior ficticia', updated_at: '2026-11-25T12:03:00Z' }} canEdit />);
    expect(screen.getByText('Nota posterior ficticia')).toBeInTheDocument();
  });

  it('Datos espera la respuesta solicitada aunque C llegue después de ok y conserva el borrador', async () => {
    const resolver = guardarEnVuelo('datos');
    const view = render(<ShipmentDataPanel shipment={inicial} canEdit />);
    const { user } = await abrir('datos');
    fireEvent.change(screen.getByLabelText('Destino'), { target: { value: 'Destino B ficticio' } });
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('button', { name: 'Guardando…' });
    await resolver();
    expect(screen.getByRole('status')).toHaveTextContent('Actualización de la ficha pendiente');
    expect(screen.getByText('Destino A ficticio')).toBeInTheDocument();
    expect(screen.queryByText('Destino B ficticio')).toBeNull();

    await abrir('datos');
    expect(screen.getByLabelText('Destino')).toHaveValue('Destino A ficticio');
    cambiar('datos', 'Nota escrita mientras llega C');
    // Una prop nueva con el valor enviado y la misma revisión tampoco permite escribir.
    view.rerender(<ShipmentDataPanel shipment={{ ...inicial, destination: 'Destino B ficticio' }} canEdit />);
    const guardar = screen.getByRole('button', { name: 'Guardar' });
    expect(guardar).toBeDisabled();
    expect(guardar).toHaveAccessibleDescription('Usa Actualizar datos para volver a guardar. Tu borrador se conserva aquí.');
    fireEvent.submit(document.querySelector('form')!);
    expect(calls.datos).toHaveBeenCalledTimes(1);

    const vigente = { ...destinoVigente, destination: 'Destino C ficticio', updated_at: '2026-11-25T12:02:00Z' };
    view.rerender(<ShipmentDataPanel shipment={vigente} canEdit />);
    expect(guardar).toBeDisabled();
    calls.lectura.mockResolvedValueOnce({ ok: true, datos: datosLeidos(vigente) });
    await user.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    await waitFor(() => expect(guardar).toBeEnabled());
    expect(screen.getByLabelText('Notas')).toHaveValue('Nota escrita mientras llega C');
    await user.click(guardar);
    await screen.findByRole('alert');
    expect(calls.datos).toHaveBeenCalledTimes(2);
    const payload = calls.datos.mock.calls[1][2] as FormData;
    expect(payload.getAll('destination')).toEqual(['Destino C ficticio']);
    expect(payload.get('notes')).toBe('Nota escrita mientras llega C');
  });

  it('permite reintentar tras fallo o rechazo y mantiene Actualizar datos al cancelar y volver a editar', async () => {
    calls.datos.mockResolvedValueOnce({ ok: true });
    render(<ShipmentDataPanel shipment={inicial} canEdit />);
    const { user } = await abrir('datos');
    cambiar('datos', 'Primer guardado ficticio');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('button', { name: 'Actualizar datos' });
    await abrir('datos');
    cambiar('datos', 'Nota del reintento');
    calls.lectura.mockResolvedValueOnce({ ok: false, error: 'El doble no pudo leer' });
    await user.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El doble no pudo leer');
    expect(screen.getByLabelText('Notas')).toHaveValue('Nota del reintento');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'Actualizar datos' })).toBeEnabled();
    await abrir('datos');
    cambiar('datos', 'Nueva nota del borrador');
    calls.lectura.mockRejectedValueOnce(new Error('Excepción ficticia de red'));
    await user.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    await screen.findByText('No pudimos actualizar los datos. Intenta de nuevo.');
    expect(screen.getByLabelText('Notas')).toHaveValue('Nueva nota del borrador');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    calls.lectura.mockResolvedValueOnce({ ok: true, datos: datosLeidos(inicial) });
    await user.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    await screen.findByText('Datos actualizados.');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
    expect(screen.getByLabelText('Notas')).toHaveValue('Nueva nota del borrador');
  });

  it('descarta una lectura al recibir datos relevantes durante el intento y permite un reintento explícito', async () => {
    calls.datos.mockResolvedValueOnce({ ok: true });
    const view = render(<ShipmentDataPanel shipment={inicial} canEdit />);
    const { user } = await abrir('datos');
    cambiar('datos');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('button', { name: 'Actualizar datos' });
    await abrir('datos');
    cambiar('datos', 'Nota escrita durante la lectura');
    const resolver = lecturaEnVuelo();
    const actualizar = screen.getByRole('button', { name: 'Actualizar datos' });
    await user.click(actualizar);
    await user.click(actualizar);
    expect(calls.lectura).toHaveBeenCalledTimes(1);
    view.rerender(<ShipmentDataPanel shipment={destinoVigente} canEdit />);
    await resolver(inicial);
    expect(screen.getByRole('alert')).toHaveTextContent('Los datos cambiaron durante la lectura.');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    expect(screen.getByLabelText('Notas')).toHaveValue('Nota escrita durante la lectura');

    const tercera = { ...destinoVigente, destination: 'Destino C después de releer' };
    const reintentar = lecturaEnVuelo();
    await user.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    view.rerender(<ShipmentDataPanel shipment={{ ...destinoVigente }} canEdit />);
    await reintentar(tercera);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
    const nuevaProp = { ...tercera, notes: 'Otra nota del servidor' };
    view.rerender(<ShipmentDataPanel shipment={nuevaProp} canEdit />);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Actualizar datos' })).toBeEnabled();
    expect(screen.getByLabelText('Notas')).toHaveValue('Nota escrita durante la lectura');
    expect(calls.lectura).toHaveBeenCalledTimes(2);
  });

  it.each(['envío', 'permiso', 'privacidad', 'contenedor'])('ignora una lectura tardía al cambiar %s y completar el nuevo intento primero', async cambio => {
    const view = render(<ShipmentDataPanel shipment={inicial} canEdit />);
    const { user } = await abrir('datos');
    calls.datos.mockResolvedValueOnce({ ok: true });
    cambiar('datos');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    const resolverAnterior = lecturaEnVuelo();
    await user.click(await screen.findByRole('button', { name: 'Actualizar datos' }));

    const siguiente = cambio === 'envío' ? { ...inicial, id: 'otro-envio-ficticio' } : inicial;
    const propsSiguientes = { nombresOcultos: cambio === 'privacidad', enContenedor: cambio === 'contenedor' };
    if (cambio === 'permiso') {
      view.rerender(<ShipmentDataPanel shipment={siguiente} canEdit={false} />);
      expect(screen.queryByRole('button', { name: 'Actualizar datos' })).toBeNull();
    }
    view.rerender(<ShipmentDataPanel shipment={siguiente} canEdit {...propsSiguientes} />);
    const { user: otroUsuario } = await abrir('datos');
    const escritura = cambio === 'privacidad' ? calls.reservado : calls.datos;
    escritura.mockResolvedValueOnce({ ok: true });
    cambiar('datos', 'Nota de la instancia nueva');
    await otroUsuario.click(screen.getByRole('button', { name: 'Guardar' }));
    const resolverSiguiente = lecturaEnVuelo();
    await otroUsuario.click(await screen.findByRole('button', { name: 'Actualizar datos' }));
    expect(calls.lectura.mock.calls[1]).toEqual([siguiente.id, propsSiguientes]);
    await resolverSiguiente({ ...siguiente, destination: 'Destino de la lectura nueva' });
    await resolverAnterior({ ...inicial, destination: 'Destino de la lectura caducada' });
    expect(screen.getByText('Destino de la lectura nueva')).toBeInTheDocument();
    expect(screen.queryByText('Destino de la lectura caducada')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Actualizar datos' })).toBeNull();
  });

  it.each(['antes', 'después'])('Plan conserva la revisión y zona correctas con revalidación %s de ok', async (momento) => {
    const resolver = guardarEnVuelo('plan');
    const view = render(<ShipmentPlanPanel shipment={inicial} canEdit />);
    const { user } = await abrir('plan');
    await user.selectOptions(screen.getByLabelText('Zona horaria'), 'Asia/Shanghai');
    cambiar('plan', 'Motivo de cambio ficticio');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    const sent = calls.plan.mock.calls[0][2] as FormData;
    expect(Object.fromEntries(sent)).toEqual({
      planning_version: '1',
      planned_departure_at: '2026-11-24T00:00:00.000Z',
      planned_arrival_at: '',
      planned_delivery_at: '',
      planning_timezone: 'Asia/Shanghai',
      planning_reason: 'Motivo de cambio ficticio',
    });
    view.rerender(<ShipmentPlanPanel shipment={{ ...inicial }} canEdit />);
    const siguiente = {
      ...inicial,
      planning_version: 3,
      planning_timezone: 'UTC',
      planned_departure_at: '2026-11-26T11:15:00Z',
    };
    if (momento === 'antes') view.rerender(<ShipmentPlanPanel shipment={siguiente} canEdit />);
    await resolver();
    expect(screen.getByRole('status')).toHaveTextContent('Plan guardado.');
    if (momento === 'después') {
      await abrir('plan');
      expect(screen.getByLabelText('Zona horaria')).toHaveValue('Asia/Shanghai');
      expect(screen.getByLabelText('Salida planificada')).toHaveValue('2026-11-24T08:00');
      expect(new FormData(document.querySelector('form')!).get('planning_version')).toBe('2');
      await user.click(screen.getByRole('button', { name: 'Cancelar' }));
      view.rerender(<ShipmentPlanPanel shipment={siguiente} canEdit />);
    }
    view.rerender(<ShipmentPlanPanel shipment={{ ...inicial }} canEdit />);
    await abrir('plan');
    expect(screen.getByLabelText('Zona horaria')).toHaveValue('UTC');
    expect(screen.getByLabelText('Salida planificada')).toHaveValue('2026-11-26T11:15');
    expect(new FormData(document.querySelector('form')!).get('planning_version')).toBe('3');
  });

  it.each([
    ['datos', 'envío'], ['datos', 'permiso'], ['plan', 'envío'], ['plan', 'permiso'],
  ] as const)('una confirmación en vuelo de %s no llega a la ficha tras cambiar %s', async (tipo, cambio) => {
    const resolver = guardarEnVuelo(tipo);
    const Panel = tipo === 'datos' ? ShipmentDataPanel : ShipmentPlanPanel;
    const view = render(<Panel shipment={inicial} canEdit />);
    const { user } = await abrir(tipo);
    cambiar(tipo, 'Borrador del contexto anterior');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('button', { name: 'Guardando…' });
    const siguiente = cambio === 'envío' ? { ...inicial, id: 'otro-envio-ficticio' } : inicial;
    view.rerender(<Panel shipment={siguiente} canEdit={cambio === 'envío'} />);
    await resolver();
    expect(document.querySelector('form')).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByText('Borrador del contexto anterior')).toBeNull();
    expect(calls[tipo]).toHaveBeenCalledTimes(1);
    expect(calls[tipo].mock.calls[0][0]).toBe(inicial.id);
  });

  it('asocia el error de categoría y lo retira al escoger un valor canónico', async () => {
    calls.datos.mockResolvedValue({
      error: 'Para transporte terrestre el tipo de vehículo es obligatorio.',
      fieldErrors: { vehicle_category: 'Obligatorio.' },
    });
    montar('datos');
    const { user } = await abrir('datos');
    await user.click(screen.getByRole('radio', { name: '— Sin especificar —' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    const aviso = await screen.findByRole('alert');
    const group = screen.getByRole('group', { name: 'Categoría vehículo*' });
    expect(aviso).toHaveFocus();
    expect(group).toHaveAccessibleDescription('Obligatorio.');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    const corregido = screen.getByRole('radio', { name: 'Gandola' });
    await user.click(corregido);
    expect(corregido).toHaveFocus();
    expect(group).not.toHaveAccessibleDescription();
    expect(group).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(calls.datos).toHaveBeenCalledTimes(1);
  });
});


it("revisión independiente: una fila posterior discrepante gobierna lectura y el siguiente guardado", async () => {
  const inicial = { ...fixture, destination: "Destino A prueba revisión", updated_at: "2026-11-25T12:00:00Z" };
  let fila = inicial;
  let responder!: (resultado: { ok: true }) => void;
  calls.datos.mockImplementationOnce((_id, _prev, fd: FormData) => {
    fila = { ...fila, destination: String(fd.get("destination")), updated_at: "2026-11-25T12:01:00Z" };
    return new Promise(resolve => { responder = resolve; });
  });
  const view = render(<ShipmentDataPanel shipment={inicial} canEdit />);
  const { user } = await abrir("datos");
  fireEvent.change(screen.getByLabelText("Destino"), { target: { value: "Destino B prueba revisión" } });
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await screen.findByRole("button", { name: "Guardando…" });
  expect(fila.destination).toBe("Destino B prueba revisión");
  expect(calls.datos).toHaveBeenCalledTimes(1);

  // La escritura B ya ocurrió en el doble, pero no ha llegado su respuesta.
  // Otra escritura C sí produce la primera fila revalidada que ve el panel.
  fila = { ...fila, destination: "Destino C prueba revisión", updated_at: "2026-11-25T12:02:00Z" };
  view.rerender(<ShipmentDataPanel shipment={fila} canEdit />);
  await act(async () => responder({ ok: true }));
  expect(screen.getByRole("status")).toHaveTextContent("Datos guardados.");
  const lectura = screen.queryByText("Destino C prueba revisión") ? "C" : screen.queryByText("Destino B prueba revisión") ? "B" : "otro";

  await abrir("datos");
  cambiar("datos", "Nota en espera de relectura");
  expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
  fireEvent.submit(document.querySelector("form")!);
  expect(calls.datos).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  calls.lectura.mockResolvedValueOnce({ ok: true, datos: datosLeidos(fila) });
  await user.click(screen.getByRole("button", { name: "Actualizar datos" }));
  await screen.findByText("Datos actualizados.");
  await abrir("datos");
  const destinoReabierto = (screen.getByLabelText("Destino") as HTMLInputElement).value;
  cambiar("datos", "Cambio exclusivo de Notas");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await screen.findByRole("alert");
  expect(calls.datos).toHaveBeenCalledTimes(2);
  const payload = calls.datos.mock.calls[1][2] as FormData;
  expect(payload.get("notes")).toBe("Cambio exclusivo de Notas");
  expect({ lectura, destinoReabierto, destinoEnSegundoEnvio: payload.get("destination") }).toEqual({
    lectura: "C",
    destinoReabierto: "Destino C prueba revisión",
    destinoEnSegundoEnvio: "Destino C prueba revisión",
  });
});


it("revisión independiente: una lectura previa a la escritura no autoriza reenviar con revalidación ausente", async () => {
  const inicial = { ...fixture, destination: "Destino A ficticio de revisión", updated_at: "2026-11-25T12:00:00Z" };
  let fila = inicial;
  let confirmar!: () => void;
  calls.datos.mockImplementationOnce((_id, _prev, fd: FormData) => new Promise(resolve => {
    confirmar = () => {
      fila = { ...fila, destination: String(fd.get("destination")), updated_at: "2026-11-25T12:02:00Z" };
      resolve({ ok: true });
    };
  }));
  const view = render(<ShipmentDataPanel shipment={inicial} canEdit />);
  const { user } = await abrir("datos");
  fireEvent.change(screen.getByLabelText("Destino"), { target: { value: "Destino B ficticio de revisión" } });
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await screen.findByRole("button", { name: "Guardando…" });
  expect(calls.datos).toHaveBeenCalledTimes(1);

  // C es una escritura independiente, previa al commit B de la acción.
  fila = { ...fila, destination: "Destino C ficticio de revisión", updated_at: "2026-11-25T12:01:00Z" };
  view.rerender(<ShipmentDataPanel shipment={fila} canEdit />);
  await act(async () => confirmar());
  expect(fila.destination).toBe("Destino B ficticio de revisión");
  expect(fila.updated_at).toBe("2026-11-25T12:02:00Z");
  // La respuesta es ok y no llega la fila de B. La última prop es C.
  const anunciaEspera = (screen.getByRole("status").textContent ?? "").includes("Actualización de la ficha pendiente");
  await abrir("datos");
  cambiar("datos", "Solo cambia Notas en segundo intento");
  const guardar = screen.getByRole("button", { name: "Guardar" }) as HTMLButtonElement;
  const bloqueado = guardar.disabled;
  await act(async () => { fireEvent.submit(document.querySelector("form")!); });
  const segundo = calls.datos.mock.calls[1]?.[2] as FormData | undefined;
  expect({
    anunciaEspera, bloqueado, llamadas: calls.datos.mock.calls.length,
    destinoReenviado: segundo?.get("destination") ?? null,
  }).toEqual({ anunciaEspera: true, bloqueado: true, llamadas: 1, destinoReenviado: null });
  view.rerender(<ShipmentDataPanel shipment={fila} canEdit />);
  expect(guardar).toBeDisabled();
  calls.lectura.mockResolvedValueOnce({ ok: true, datos: datosLeidos(fila) });
  await user.click(screen.getByRole("button", { name: "Actualizar datos" }));
  await waitFor(() => expect(guardar).toBeEnabled());
  expect(screen.getByLabelText("Notas")).toHaveValue("Solo cambia Notas en segundo intento");
  await user.click(guardar);
  await screen.findByRole("alert");
  expect(calls.datos.mock.calls[1][2].get("destination")).toBe("Destino B ficticio de revisión");
});


it("revisión independiente: prop anterior fuera de orden no regresa el destino en el primer guardado", async () => {
  const anterior = { ...fixture, destination: "Destino A antiguo de revisión", updated_at: "2026-11-25T12:00:00Z" };
  const vigente = { ...anterior, destination: "Destino C vigente de revisión", updated_at: "2026-11-25T12:02:00Z" };
  const view = render(<ShipmentDataPanel shipment={anterior} canEdit />);
  const { user } = await abrir("datos");
  cambiar("datos", "Solo se cambian Notas");
  view.rerender(<ShipmentDataPanel shipment={vigente} canEdit />);
  await user.click(screen.getByRole("button", { name: "Cambiar destino →" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Destino C vigente de revisión");
  // Esta fila ya era anterior a C. Llega tardíamente al mismo montaje.
  view.rerender(<ShipmentDataPanel shipment={{ ...anterior }} canEdit />);
  const modalVigente = screen.getByRole("dialog").textContent?.includes("Destino C vigente de revisión");
  await user.click(screen.getByRole("button", { name: "Cerrar modal de prueba" }));
  expect(screen.getByLabelText("Notas")).toHaveValue("Solo se cambian Notas");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await screen.findByRole("alert");
  expect(calls.datos).toHaveBeenCalledTimes(1);
  const payload = calls.datos.mock.calls[0][2] as FormData;
  expect({ modalVigente, destinoEnviado: payload.get("destination"), notas: payload.get("notes") }).toEqual({
    modalVigente: true,
    destinoEnviado: "Destino C vigente de revisión",
    notas: "Solo se cambian Notas",
  });
});


describe('Permiso por instancia', () => {
  it('Datos deniega edición al omitir el permiso aunque otra instancia lo tenga', () => {
    const view = render(<><ShipmentDataPanel shipment={fixture} canEdit /><ShipmentDataPanel shipment={{...fixture,id:'otro-ficticio'}} /></>);
    expect(screen.getAllByRole('button', {name:'Editar datos'})).toHaveLength(1);
    view.rerender(<ShipmentDataPanel shipment={fixture} />);
    expect(screen.queryByRole('button', {name:'Editar datos'})).toBeNull();
    expect(document.querySelector('form,input,textarea,select')).toBeNull();
  });
});


describe('regresiones de foco de relectura',()=>{
  it.each(tipos)('revocar %s anuncia lectura y recupera foco interno sin restaurar borrador',async tipo=>{
    const view=montar(tipo);await abrir(tipo);cambiar(tipo);
    view.rerender(tipo==='datos'?<ShipmentDataPanel shipment={fixture} canEdit={false} nombresOcultos enContenedor/>:<ShipmentPlanPanel shipment={fixture} canEdit={false}/>);
    expect(screen.getByRole('group',{name:'Contenido vigente en lectura'})).toHaveFocus();
    expect(screen.getByText(/El acceso de.*modo lectura/)).toHaveAttribute('aria-live','polite');
    expect(document.querySelector('form')).toBeNull();
    if(tipo==='datos'){expect(document.body.innerHTML).not.toContain(fixture.client_name!);expect(document.body.innerHTML).not.toContain(fixture.destination_gps!);}
    view.rerender(tipo==='datos'?<ShipmentDataPanel shipment={fixture} canEdit/>:<ShipmentPlanPanel shipment={fixture} canEdit/>);
    await abrir(tipo);expect(screen.getByLabelText(tipo==='datos'?'Notas':/Motivo de planificaci.n o cambio/)).not.toHaveValue('Borrador ficticio');
  });
  it.each(tipos)('revocar %s conserva foco exterior',async tipo=>{
    const view=montar(tipo);await abrir(tipo);
    const outside=document.createElement('button');document.body.append(outside);outside.focus();
    view.rerender(tipo==='datos'?<ShipmentDataPanel shipment={fixture} canEdit={false}/>:<ShipmentPlanPanel shipment={fixture} canEdit={false}/>);
    expect(outside).toHaveFocus();outside.remove();
  });
  it('error bloqueante de relectura enfoca aviso y reintento conserva borrador',async()=>{
    calls.datos.mockResolvedValue({ok:true});calls.lectura.mockResolvedValueOnce({ok:false,error:'Relectura bloqueada ficticia'}).mockResolvedValueOnce({ok:true,datos:fixture});
    montar('datos');const {user}=await abrir('datos');cambiar('datos');await user.click(screen.getByRole('button',{name:'Guardar'}));
    await waitFor(()=>expect(document.querySelector('form')).toBeNull());await abrir('datos');cambiar('datos','Borrador de reintento');
    await user.click(screen.getByRole('button',{name:'Actualizar datos'}));await screen.findByText('Relectura bloqueada ficticia');expect(screen.getByRole('alert')).toHaveFocus();expect(screen.getByRole('button',{name:'Guardar'})).toBeDisabled();
    expect(screen.getByLabelText('Notas')).toHaveValue('Borrador de reintento');
    await user.click(screen.getByRole('button',{name:'Actualizar datos'}));await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar'})).toBeEnabled());expect(screen.getByLabelText('Notas')).toHaveValue('Borrador de reintento');expect(calls.datos).toHaveBeenCalledTimes(1);
  });
});
