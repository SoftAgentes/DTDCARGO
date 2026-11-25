import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {ShipmentDataPanel} from '../_components/ShipmentDataPanel';

const write=vi.hoisted(()=>vi.fn());
vi.mock('../actions',()=>({updateShipment:write}));
vi.mock('../datos-reservados-actions',()=>({updateShipmentSinUbicacion:write}));
vi.mock('@/lib/i18n',()=>({useT:()=> (key:string)=>key}));
vi.mock('../_components/ChangeDestinationModal',()=>({ChangeDestinationModal:({onClose}:{onClose:()=>void})=><div role="dialog" aria-label="Cambio de destino simulado"><button onClick={onClose} type="button">Cerrar prueba</button></div>}));
const base={id:'fixture',code:'ENV-001234',status:'in_transit',shipment_service:'transporte_terrestre',origin:'Origen ficticio',destination:'Destino ficticio',destination_gps:'10.4806, -66.9036',notes:null,weight_kg:3,volume_m3:2,vehicle_category:null,vehicle_model:null,client_markbox:'DTD-001234',client_name:'Cliente ficticio'};
function panel(overrides:Record<string,unknown>={},canEdit=true,nombresOcultos=false){render(<ShipmentDataPanel shipment={{...base,...overrides} as never} canEdit={canEdit} nombresOcultos={nombresOcultos}/>);editarSiDisponible();}
afterEach(()=>{expect(write).not.toHaveBeenCalled();cleanup();});
describe('Tracking · nombre de campo separado de su acción',()=>{
  it.each(['in_transit','delivered'])('Destino tiene nombre exacto con y sin acción (%s)',status=>{
    panel({status});const input=screen.getByRole('textbox',{name:'Destino'});expect(input).toHaveAttribute('id','destination');
    const action=screen.queryByRole('button',{name:'Cambiar destino →'});expect(Boolean(action)).toBe(status==='in_transit');if(action)expect(action.closest('label')).toBeNull();
  });
  it('clic en la etiqueta enfoca el input; el botón conserva su handler separado',async()=>{
    const user=userEvent.setup();panel();const input=screen.getByRole('textbox',{name:'Destino'});
    await user.click(document.querySelector('label[for="destination"]')!);expect(input).toHaveFocus();
    await user.click(screen.getByRole('button',{name:'Cambiar destino →'}));expect(screen.getByRole('dialog',{name:'Cambio de destino simulado'})).toBeInTheDocument();
    await user.click(screen.getByRole('button',{name:'Cerrar prueba'}));expect(screen.queryByRole('dialog')).toBeNull();
  });
  it.each(['10.4806, -66.9036','https://maps.app.goo.gl/fixture',null])('GPS terrestre conserva nombre, foco y href (%s)',async gps=>{
    const user=userEvent.setup();panel({destination_gps:gps});const input=screen.getByRole('textbox',{name:'GPS destino (recomendado)'});
    expect(input).toHaveAttribute('id','destination_gps');await user.click(document.querySelector('label[for="destination_gps"]')!);expect(input).toHaveFocus();
    const link=screen.queryByRole('link',{name:'Abrir en Google Maps ↗'});expect(Boolean(link)).toBe(Boolean(gps));
    if(link){expect(link.closest('label')).toBeNull();expect(link).toHaveAttribute('href',gps!.startsWith('https:')?gps!:('https://maps.google.com/?q='+encodeURIComponent(gps!)));expect(link).toHaveAttribute('target','_blank');expect(link).toHaveAttribute('rel','noopener noreferrer');}
  });
  it('GPS no terrestre conserva su etiqueta sin la recomendación',()=>{
    panel({shipment_service:'consolidado_lcl'});expect(screen.getByRole('textbox',{name:'GPS destino'})).toBeInTheDocument();
  });
  it('nombres ocultos no montan GPS ni enlace y conservan aviso de privacidad',()=>{
    panel({client_name:'NOMBRE-OCULTO-FICTICIO',origin:null,destination:null},true,true);expect(document.getElementById('destination_gps')).toBeNull();expect(screen.queryByRole('link',{name:'Abrir en Google Maps ↗'})).toBeNull();expect(screen.queryByText('NOMBRE-OCULTO-FICTICIO')).toBeNull();expect(screen.getByText(/La ubicación de entrega no se muestra en tu región/)).toBeInTheDocument();
  });
  it('lectura conserva pares semánticos y no introduce controles',()=>{
    panel({},false);expect(screen.queryByRole('textbox')).toBeNull();expect(screen.queryByRole('button')).toBeNull();expect(screen.getByText('Destino ficticio')).toBeInTheDocument();expect(screen.getByText('10.4806, -66.9036')).toBeInTheDocument();
  });
});

function editarSiDisponible() { const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Editar datos' || el.textContent === 'Editar plan'); if (button) fireEvent.click(button); }
