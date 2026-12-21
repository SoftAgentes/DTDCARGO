import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {afterAll,afterEach,beforeAll,beforeEach,describe,expect,it,vi} from 'vitest';
import type {PasoAsistente,PlanBorrado} from '@/lib/studio/borrado/asistente';
import {FooterActions} from '../_components/FooterActions';

const calls=vi.hoisted(()=>({cancel:vi.fn(),delete:vi.fn(),plan:vi.fn(),step:vi.fn(),push:vi.fn(),toast:vi.fn()}));
vi.mock('../actions',()=>({cancelShipment:calls.cancel,deleteShipment:calls.delete}));
vi.mock('@/app/studio/(app)/embarques/actions',()=>({leerPlanDeBorradoAction:calls.plan,ejecutarPasoDeBorradoAction:calls.step}));
vi.mock('next/navigation',()=>({useRouter:()=>({push:calls.push})}));
vi.mock('@/lib/i18n',()=>({useT:()=> (key:string)=>key}));
vi.mock('@/app/studio/_components/ui/ToastProvider',()=>({useToast:()=>({show:calls.toast})}));
// Footer, useDialogA11y, DrawerShell, AsistenteBorrado y ConfirmDialog son reales.
const originalOffsetParent=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'offsetParent');
beforeAll(()=>Object.defineProperty(HTMLElement.prototype,'offsetParent',{configurable:true,get(){return document.body;}}));
afterAll(()=>{if(originalOffsetParent)Object.defineProperty(HTMLElement.prototype,'offsetParent',originalOffsetParent);});
beforeEach(()=>{vi.resetAllMocks();calls.cancel.mockResolvedValue({error:'Error ficticio'});calls.delete.mockResolvedValue({error:'Error ficticio'});calls.plan.mockResolvedValue({ok:false,error:'Lectura ficticia no disponible'});});
afterEach(()=>{expect(calls.cancel.mock.calls.length).toBeLessThanOrEqual(1);expect(calls.delete.mock.calls.length).toBeLessThanOrEqual(1);expect(calls.step).not.toHaveBeenCalled();expect(calls.push).not.toHaveBeenCalled();expect(calls.toast).not.toHaveBeenCalled();cleanup();});
const modes=['cancel','delete'] as const;
const triggerName=(mode:typeof modes[number])=>mode==='cancel'?'Cancelar envío':'Eliminar envío';
const confirmName=(mode:typeof modes[number])=>mode==='cancel'?'Confirmar cancelación':'Confirmar eliminación';
const reasonId=(mode:typeof modes[number])=>mode==='cancel'?'cancel-reason':'delete-reason';
function montar(){return render(<FooterActions shipmentId="id-fixture" shipmentCode="ENV-001234" status="in_transit" canDelete/>);}
async function abrir(user:ReturnType<typeof userEvent.setup>,mode:typeof modes[number]){const trigger=screen.getByRole('button',{name:triggerName(mode)});await user.click(trigger);return {trigger,dialog:screen.getByRole('dialog')};}
async function completar(user:ReturnType<typeof userEvent.setup>,mode:typeof modes[number]){await user.type(document.getElementById(reasonId(mode))!,'Motivo ficticio');if(mode==='cancel')await user.click(screen.getByRole('checkbox'));else await user.type(document.getElementById('delete-typed-code')!,'ENV-001234');}

describe('Footer · foco sin alterar acciones',()=>{
  for(const mode of modes)for(const route of ['volver','escape','fondo'] as const){
    it(`retorna al disparador real: ${mode} por ${route}`,async()=>{
      const user=userEvent.setup();montar();const {trigger,dialog}=await abrir(user,mode);
      if(route==='volver')await user.click(within(dialog).getByRole('button',{name:'Volver'}));
      else if(route==='escape')await user.keyboard('{Escape}');
      else fireEvent.click(dialog.parentElement!);
      await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(trigger).toHaveFocus();expect(calls.cancel).not.toHaveBeenCalled();expect(calls.delete).not.toHaveBeenCalled();
    });
  }
  it.each(modes)('selección inicial, escritura y Tab/ShiftTab conservados: %s',async mode=>{
    const user=userEvent.setup();montar();await abrir(user,mode);const reason=document.getElementById(reasonId(mode)) as HTMLTextAreaElement;
    expect(reason).toHaveFocus();expect(reason.selectionStart).toBe(0);expect(reason.selectionEnd).toBe(0);await completar(user,mode);
    const final=screen.getByRole('button',{name:confirmName(mode)});await user.click(reason);reason.focus();
    // El último control se enfoca sin activar la acción.
    final.focus();await user.tab();expect(reason).toHaveFocus();await user.tab({shift:true});expect(final).toHaveFocus();expect(calls.cancel).not.toHaveBeenCalled();expect(calls.delete).not.toHaveBeenCalled();
  });
  it.each(modes)('error sintético permite cerrar y retornar sin repetir: %s',async mode=>{
    const user=userEvent.setup();montar();const {trigger}=await abrir(user,mode);await completar(user,mode);await user.click(screen.getByRole('button',{name:confirmName(mode)}));await screen.findByText('Error ficticio');
    expect(calls[mode]).toHaveBeenCalledWith('id-fixture','Motivo ficticio');await user.keyboard('{Escape}');await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(trigger).toHaveFocus();
  });
  it('éxito simulado de cancelar retorna solo si el disparador sigue montado',async()=>{
    calls.cancel.mockResolvedValue({});const user=userEvent.setup();montar();const {trigger}=await abrir(user,'cancel');await completar(user,'cancel');await user.click(screen.getByRole('button',{name:confirmName('cancel')}));await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(trigger).toHaveFocus();expect(calls.cancel).toHaveBeenCalledTimes(1);
  });
  it.each(modes)('espera bloquea Volver/Escape y repetición, sin cambiar payload: %s',async mode=>{
    let done:(value:unknown)=>void=()=>{};calls[mode].mockImplementation(()=>new Promise(r=>{done=r;}));const user=userEvent.setup();montar();const {trigger,dialog}=await abrir(user,mode);await completar(user,mode);await user.click(screen.getByRole('button',{name:confirmName(mode)}));
    const busy=await screen.findByRole('button',{name:mode==='cancel'?'Cancelando…':'Eliminando…'});expect(busy).toBeDisabled();expect(within(dialog).getByRole('button',{name:'Volver'})).toBeDisabled();await user.click(busy);await user.keyboard('{Escape}');expect(dialog).toBeInTheDocument();document.getElementById(reasonId(mode))!.focus();await user.tab();expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await act(async()=>done({error:'Error ficticio'}));await screen.findByText('Error ficticio');await user.click(within(dialog).getByRole('button',{name:'Volver'}));expect(trigger).toHaveFocus();expect(calls[mode]).toHaveBeenCalledTimes(1);
  });
  it('fondo durante espera conserva el cierre previo y no dispara otra acción',async()=>{
    let done:(value:unknown)=>void=()=>{};calls.cancel.mockImplementation(()=>new Promise(r=>{done=r;}));const user=userEvent.setup();montar();const {trigger,dialog}=await abrir(user,'cancel');await completar(user,'cancel');await user.click(screen.getByRole('button',{name:confirmName('cancel')}));await screen.findByRole('button',{name:'Cancelando…'});fireEvent.click(dialog.parentElement!);await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(trigger).toHaveFocus();await act(async()=>done({error:'Error ficticio'}));expect(calls.cancel).toHaveBeenCalledTimes(1);
  });
  it('desmontaje por navegación simulada no roba foco al destino nuevo',async()=>{
    let cambiar:()=>void=()=>{};function Harness(){const [open,setOpen]=useState(true);cambiar=()=>setOpen(false);return open?<FooterActions shipmentId="id-fixture" shipmentCode="ENV-001234" status="in_transit" canDelete/>:<button autoFocus type="button">Destino sintético</button>;}
    calls.delete.mockImplementation(async()=>{cambiar();return undefined;});const user=userEvent.setup();render(<Harness/>);const {trigger}=await abrir(user,'delete');await completar(user,'delete');await user.click(screen.getByRole('button',{name:confirmName('delete')}));await waitFor(()=>expect(trigger.isConnected).toBe(false));expect(screen.getByRole('button',{name:'Destino sintético'})).toHaveFocus();expect(calls.delete).toHaveBeenCalledTimes(1);
  });
  it('asistente real y confirmación anidada conservan foco de su capa',async()=>{
    const paso:PasoAsistente={tipo:'asistente',clave:'embarque',accion:'eliminar_embarque',objetivoId:'id-fixture',codigo:'ENV-001234',titulo:'Eliminar embarque ficticio',queEs:'Paso ficticio sin ejecución',consecuencia:'Confirmación sintética',modulo:'Tracking',enlace:null,permanencia:'P3',friccion:'R3',pideMotivo:true,boton:'Revisar paso ficticio',confirmar:'Eliminar embarque ficticio',hecho:'No se ejecuta'};
    const plan:PlanBorrado={estado:'en_curso',embarque:{id:'id-fixture',codigo:'ENV-001234'},pasos:[paso],siguiente:paso};calls.delete.mockResolvedValue({error:'Dependencia ficticia',bloqueado:true});calls.plan.mockResolvedValue({ok:true,plan});
    const user=userEvent.setup();montar();const {trigger}=await abrir(user,'delete');await completar(user,'delete');await user.click(screen.getByRole('button',{name:confirmName('delete')}));await user.click(await screen.findByRole('button',{name:'Ver los pasos para eliminarlo'}));
    const drawer=await screen.findByRole('dialog',{name:'Eliminar ENV-001234 paso a paso'});const step=await within(drawer).findByRole('button',{name:'Revisar paso ficticio'});await user.click(step);const inner=screen.getAllByRole('dialog').at(-1)!;expect(inner).not.toBe(drawer);await user.keyboard('{Escape}');await waitFor(()=>expect(screen.getAllByRole('dialog')).toHaveLength(1));expect(step).toHaveFocus();await user.keyboard('{Escape}');await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(trigger).toHaveFocus();expect(calls.plan).toHaveBeenCalledTimes(1);expect(calls.step).not.toHaveBeenCalled();
  });
  it('permisos y estado terminal siguen ocultando disparadores',()=>{
    render(<FooterActions shipmentId="id-fixture" shipmentCode="ENV-001234" status="delivered" canDelete={false}/>);expect(screen.queryByRole('button')).toBeNull();
  });
});
