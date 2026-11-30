import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {FooterActions} from '../_components/FooterActions';
import {ReassignClientPanel} from '../_components/ReassignClientPanel';
import {ShipmentDataPanel} from '../_components/ShipmentDataPanel';

const actions=vi.hoisted(()=>({cancel:vi.fn(),delete:vi.fn(),reassign:vi.fn(),preview:vi.fn(),update:vi.fn(),reserved:vi.fn()}));
vi.mock('../actions',()=>({cancelShipment:actions.cancel,deleteShipment:actions.delete,reassignShipmentClient:actions.reassign,previewReassignShipmentClient:actions.preview,updateShipment:actions.update}));
vi.mock('../datos-reservados-actions',()=>({updateShipmentSinUbicacion:actions.reserved}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('@/lib/i18n',()=>({useT:()=> (key:string)=>key}));
vi.mock('@/app/studio/_components/ui/ToastProvider',()=>({useToast:()=>({success:vi.fn()})}));
vi.mock('@/app/studio/(app)/embarques/_components/AsistenteBorrado',()=>({AsistenteBorrado:()=>null}));
vi.mock('../_components/ChangeDestinationModal',()=>({ChangeDestinationModal:()=>null}));
vi.mock('@/app/studio/_components/ui/ClientCombobox',()=>({ClientCombobox:({onSelect}:{onSelect:(hit:unknown)=>void})=><button type="button" onClick={()=>onSelect({id:'cliente-fixture',markbox:'DTD-001234',name:'Cliente ficticio'})}>Elegir fixture</button>}));
const preview={outcome:'preview',oldMarkbox:'DTD-0000',newMarkbox:'DTD-001234',blockers:{},warnings:{},moved:{},portal:{documentos:{},eventos:0,eventosConNota:0}};
const shipment={id:'fixture',code:'ENV-001234',status:'in_transit',shipment_service:'consolidado_lcl',origin:'Origen ficticio',destination:'Destino ficticio',notes:null,weight_kg:3,volume_m3:2,vehicle_category:null,vehicle_model:null,destination_gps:null};
function desc(button:HTMLElement){const id=button.getAttribute('aria-describedby');expect(id).toBeTruthy();const note=document.getElementById(id!);expect(note).not.toBeNull();expect(note).not.toHaveAttribute('aria-live');return note!;}
function edit(id:string,value:string){fireEvent.change(document.getElementById(id)!,{target:{value}});}
function previewControlada(){let resolver!:(value:unknown)=>void;actions.preview.mockImplementationOnce(()=>new Promise(r=>{resolver=r;}));return async(value:unknown)=>{await act(async()=>resolver(value));};}
async function esperaPrevia(){const button=screen.getByRole('button',{name:'Pasar'});await waitFor(()=>expect(button).toHaveAccessibleDescription('Espera a que termine la revisión del cliente.'));expect(button).toBeDisabled();expect(screen.getByText('Revisando qué se mueve…')).toBeInTheDocument();return button;}
beforeEach(()=>{vi.clearAllMocks();actions.preview.mockResolvedValue({ok:true,resultado:preview});});
afterEach(()=>{for(const fn of [actions.cancel,actions.delete,actions.reassign,actions.update,actions.reserved])expect(fn).not.toHaveBeenCalled();cleanup();});
describe('Tracking · otros cuatro requisitos corregibles',()=>{
  it('cancelar explica razón y casilla sin depender del foco ni cambiar la doble confirmación',()=>{
    render(<FooterActions shipmentId="fixture" shipmentCode="ENV-001234" status="in_transit" canDelete/>);
    fireEvent.click(screen.getByRole('button',{name:'Cancelar envío'}));const button=screen.getByRole('button',{name:'Confirmar cancelación'});
    expect(button).toBeDisabled();expect(desc(button)).toHaveTextContent('razón de al menos 10 caracteres');
    edit('cancel-reason','Motivo ficticio');expect(button).toBeDisabled();expect(desc(button)).toHaveTextContent('marcando la casilla');
    fireEvent.click(screen.getByRole('checkbox'));expect(button).toBeEnabled();expect(button).not.toHaveAttribute('aria-describedby');
    edit('cancel-reason','');expect(button).toBeDisabled();expect(desc(button)).toHaveTextContent('razón');
  });
  it('eliminar explica motivo y código literal sin revelar el dato en la explicación',()=>{
    render(<FooterActions shipmentId="fixture" shipmentCode="ENV-001234" status="in_transit" canDelete/>);
    fireEvent.click(screen.getByRole('button',{name:'Eliminar envío'}));const button=screen.getByRole('button',{name:'Confirmar eliminación'});
    expect(desc(button)).toHaveTextContent('motivo de al menos 4 caracteres');
    edit('delete-reason','Motivo ficticio');expect(desc(button)).toHaveTextContent('código del envío tal como aparece');expect(desc(button)).not.toHaveTextContent('ENV-001234');
    edit('delete-typed-code','ENV-001235');expect(button).toBeDisabled();
    edit('delete-typed-code',' ENV-001234 ');expect(button).toBeEnabled();expect(button).not.toHaveAttribute('aria-describedby');
    expect(screen.getByLabelText('Motivo (obligatorio, sin datos personales)')).toBeInTheDocument();
  });
  it('reasignar mantiene cliente, preview y motivo como requisitos separados',async()=>{
    const resolver=previewControlada();
    render(<ReassignClientPanel shipmentId="fixture" shipmentCode="ENV-001234" currentMarkbox="DTD-0000" sinCliente/>);
    fireEvent.click(screen.getByRole('button',{name:'Asignar cliente'}));const d=within(screen.getByRole('dialog'));let button=d.getByRole('button',{name:'Pasar'});
    expect(button).toBeDisabled();expect(desc(button)).toHaveTextContent('Elige el cliente de la lista');
    fireEvent.click(d.getByRole('button',{name:'Elegir fixture'}));await esperaPrevia();expect(document.getElementById('reasignar-motivo')).toBeNull();
    await resolver({ok:true,resultado:preview});await waitFor(()=>expect(screen.queryByText('Revisando qué se mueve…')).toBeNull());
    await waitFor(()=>expect(d.getByRole('button',{name:'Pasar a DTD-001234'})).toHaveAccessibleDescription('Escribe un motivo de 4 a 1000 caracteres para continuar.'));
    button=d.getByRole('button',{name:'Pasar a DTD-001234'});expect(button).toBeDisabled();expect(desc(button)).toHaveTextContent('motivo de 4 a 1000');expect(desc(button)).not.toHaveTextContent('Cliente ficticio');
    expect(document.getElementById('reasignar-motivo')).toHaveAttribute('aria-describedby','reasignar-motivo-ayuda');
    edit('reasignar-motivo','Motivo ficticio');expect(button).toBeEnabled();expect(button).not.toHaveAttribute('aria-describedby');
    edit('reasignar-motivo','');expect(button).toBeDisabled();
  });
  it('reasignar asocia un aviso único cuando no está disponible',async()=>{
    const resolver=previewControlada();
    render(<ReassignClientPanel shipmentId="fixture" shipmentCode="ENV-001234" currentMarkbox="DTD-0000" sinCliente/>);
    fireEvent.click(screen.getByRole('button',{name:'Asignar cliente'}));fireEvent.click(screen.getByRole('button',{name:'Elegir fixture'}));
    await esperaPrevia();await resolver({ok:false,error:'Esta acción todavía no está disponible.',noDisponible:true});
    await waitFor(()=>expect(screen.queryByText('Revisando qué se mueve…')).toBeNull());
    const aviso=await screen.findByText('Esta acción todavía no está disponible.');expect(screen.getAllByText('Esta acción todavía no está disponible.')).toHaveLength(1);
    const button=screen.getByRole('button',{name:'Pasar'});expect(button).toBeDisabled();expect(button).toHaveAccessibleDescription('Esta acción todavía no está disponible.');expect(document.getElementById('reasignar-error')).toContainElement(aviso);
  });
  it('guardar distingue sin cambios de edición real, sin enviar el formulario',()=>{
    render(<ShipmentDataPanel shipment={shipment as never} canEdit/>);editarSiDisponible();const button=screen.getByRole('button',{name:'Guardar'});
    expect(button).toBeDisabled();expect(desc(button)).toHaveTextContent('No hay cambios para guardar.');
    edit('notes','Nota ficticia');expect(button).toBeEnabled();expect(button).not.toHaveAttribute('aria-describedby');
    edit('notes','');expect(button).toBeDisabled();
  });
  it('conserva ocultación de eliminar y modo de datos sin edición',()=>{
    const view=render(<FooterActions shipmentId="fixture" shipmentCode="ENV-001234" status="delivered" canDelete={false}/>);
    expect(screen.queryByRole('button',{name:'Eliminar envío'})).toBeNull();expect(screen.queryByRole('button',{name:'Cancelar envío'})).toBeNull();view.unmount();
    render(<ShipmentDataPanel shipment={shipment as never} canEdit={false}/>);editarSiDisponible();expect(screen.queryByRole('button',{name:'Guardar'})).toBeNull();expect(document.getElementById('datos-guardar-razon')).toBeNull();
  });
});

function editarSiDisponible() { const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Editar datos' || el.textContent === 'Editar plan'); if (button) fireEvent.click(button); }
