import {act, cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CargaDelEmbarque} from '../_components/CargaDelEmbarque';

const actions = vi.hoisted(()=>({previewCorrect:vi.fn(),previewSplit:vi.fn(),correct:vi.fn(),split:vi.fn()}));
vi.mock('../actions',()=>({previewCorrectShipmentMeasures:actions.previewCorrect,previewSplitShipment:actions.previewSplit,correctShipmentMeasures:actions.correct,splitShipment:actions.split,updateShipmentGroupReference:vi.fn()}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('@/lib/i18n',()=>({useT:()=> (key:string)=>key}));
vi.mock('@/app/studio/_components/ui/ToastProvider',()=>({useToast:()=>({success:vi.fn()})}));
vi.mock('@/app/studio/_components/ui/ClientCombobox',()=>({ClientCombobox:({onSelect}:{onSelect:(hit:unknown)=>void})=><button type="button" onClick={()=>onSelect({id:'cliente-fixture',markbox:'DTD-001234',name:'Cliente ficticio'})}>Elegir fixture</button>}));

const lugares={shipment:{cbm:2,weightKg:3},receipt:{boxes:4},consolidationItem:null};
const corregir={outcome:'preview',before:lugares,after:lugares,blockers:{},warnings:{}};
const partir={outcome:'preview',parts:{original:{boxes:3,cbm:1,weightKg:2},nueva:{code:'ENV-001234-B',clientMarkbox:'DTD-001234',boxes:1,cbm:1,weightKg:1},boxCodes:['CAJA-00001234']},blockers:{},warnings:{}};
function montar(permiso=true) {
  return render(<CargaDelEmbarque shipmentId="id-fixture" shipmentCode="ENV-001234" carga={{enContenedor:true,cajas:4,cbm:2,pesoKg:3,contenedor:{containerNo:'CONT-001234',ref:'DTD-CONSOL-0004',nombre:'DDP 64'}} as never} cbmEmbarque={2} pesoEmbarque={3} grupo={undefined} puedeEditarGrupo={false} puedeCorregir={permiso} puedePartir={permiso} puedeVerNombres={permiso}/>);
}
function abrir(mode:'corregir'|'partir') {fireEvent.click(screen.getByRole('button',{name:mode==='corregir'?'Corregir medidas':'Partir embarque'}));return within(screen.getByRole('dialog'));}
function escribir(id:string,value:string){const e=document.getElementById(id)!;fireEvent.change(e,{target:{value}});fireEvent.blur(e);}
function completarParte(){escribir('partir-cajas','1');escribir('partir-cbm','0');escribir('partir-kg','0');}
function descripcion(button:HTMLElement){const id=button.getAttribute('aria-describedby');expect(id).toBeTruthy();const p=document.getElementById(id!);expect(p).not.toBeNull();return p!;}
function previewControlada(mode:'corregir'|'partir'){let resolver!:(value:unknown)=>void;const action=mode==='corregir'?actions.previewCorrect:actions.previewSplit;action.mockImplementationOnce(()=>new Promise(r=>{resolver=r;}));return async(value:unknown)=>{await act(async()=>resolver(value));};}
async function esperaRevision(d:ReturnType<typeof within>,mode:'corregir'|'partir'){
  const review=await d.findByRole('button',{name:'Revisando…'});const final=d.getByRole('button',{name:mode==='corregir'?'Corregir medidas':'Partir'});
  expect(review).toBeDisabled();expect(final).toBeDisabled();expect(descripcion(review)).toBe(descripcion(final));expect(descripcion(final)).toHaveTextContent('Espera a que termine la revisión.');expect(descripcion(final)).not.toHaveAttribute('aria-live');
}
async function revisionTerminada(d:ReturnType<typeof within>,mode:'corregir'|'partir'){
  await waitFor(()=>expect(d.queryByRole('button',{name:'Revisando…'})).toBeNull());
  // Una preview válida oculta la revisión; un error conserva su botón estable.
  await waitFor(()=>expect(d.getByRole('button',{name:mode==='corregir'?'Corregir medidas':/^Partir(?: en |$)/})).not.toHaveAccessibleDescription('Espera a que termine la revisión.'));
}
beforeEach(()=>{vi.clearAllMocks();actions.previewCorrect.mockResolvedValue({ok:true,resultado:corregir});actions.previewSplit.mockResolvedValue({ok:true,resultado:partir});});
afterEach(()=>{expect(actions.correct).not.toHaveBeenCalled();expect(actions.split).not.toHaveBeenCalled();cleanup();});

describe('Carga · razones efectivas de acciones',()=>{
  it('identifica el contenedor por su número de embarque, no por la consolidación interna',()=>{
    montar();expect(screen.getByText(/En el contenedor DDP 64/)).toBeInTheDocument();expect(document.body.textContent).not.toContain('DTD-CONSOL');
  });
  it('expone requisitos visibles sin foco del disabled y no cambia cero por ausencia',()=>{
    montar();const d=abrir('partir');const review=d.getByRole('button',{name:'Revisar las dos partes'});
    expect(review).toBeDisabled();const note=descripcion(review);
    expect(note).toHaveTextContent('el cliente de la lista, las cajas, el CBM, el peso en kg');
    expect(note).not.toHaveAttribute('role');expect(note).not.toHaveAttribute('aria-live');expect(document.activeElement).not.toBe(review);
    completarParte();expect(review).toBeDisabled();expect(descripcion(review)).toHaveTextContent('completa: el cliente de la lista.');
    fireEvent.click(d.getByRole('button',{name:'Elegir fixture'}));expect(review).toBeEnabled();expect(review).not.toHaveAttribute('aria-describedby');expect(document.getElementById('partir-revision-razon')).toBeNull();
  });
  it.each(['corregir','partir'] as const)('explica preview y motivo de %s en el botón real y conserva la ayuda del campo',async mode=>{
    const resolver=previewControlada(mode);
    montar();const d=abrir(mode);let final=d.getByRole('button',{name:mode==='corregir'?'Corregir medidas':'Partir'});
    expect(final).toBeDisabled();expect(descripcion(final)).toHaveTextContent('Primero revisa');
    if(mode==='partir'){fireEvent.click(d.getByRole('button',{name:'Elegir fixture'}));completarParte();}
    fireEvent.click(d.getByRole('button',{name:mode==='corregir'?'Revisar el cambio':'Revisar las dos partes'}));
    await esperaRevision(d,mode);expect(document.getElementById(mode+'-motivo')).toBeNull();
    await resolver({ok:true,resultado:mode==='corregir'?corregir:partir});await revisionTerminada(d,mode);
    await waitFor(()=>expect(document.getElementById(mode+'-final-razon')).toHaveTextContent('motivo de 4 a 1000 caracteres'));
    final=d.getByRole('button',{name:mode==='corregir'?'Corregir medidas':'Partir en ENV-001234 y ENV-001234-B'});
    expect(descripcion(final)).toHaveTextContent('motivo de 4 a 1000 caracteres');expect(descripcion(final)).not.toHaveTextContent('Cliente ficticio');
    expect(document.getElementById(mode+'-motivo')).toHaveAttribute('aria-describedby',mode+'-motivo-ayuda');
    expect(document.getElementById(mode+'-motivo-ayuda')).toHaveTextContent('no escribas datos personales');
    escribir(mode+'-motivo','  abc  ');expect(final).toBeDisabled();
    escribir(mode+'-motivo','Motivo ficticio');expect(final).toBeEnabled();expect(final).not.toHaveAttribute('aria-describedby');
    escribir(mode+'-motivo','');expect(final).toBeDisabled();expect(descripcion(final)).toHaveTextContent('motivo');
    if(mode==='partir')expect(actions.previewSplit).toHaveBeenCalledWith('id-fixture','cliente-fixture',{boxes:1,cbm:0,weightKg:0});
  });
  it('comparte una sola explicación de espera entre revisión y final, sin otra live region',async()=>{
    let done:(value:unknown)=>void=()=>{};actions.previewCorrect.mockImplementation(()=>new Promise(r=>{done=r;}));
    montar();const d=abrir('corregir');fireEvent.click(d.getByRole('button',{name:'Revisar el cambio'}));
    const review=await d.findByRole('button',{name:'Revisando…'});const final=d.getByRole('button',{name:'Corregir medidas'});
    expect(review).toBeDisabled();expect(final).toBeDisabled();expect(descripcion(review)).toBe(descripcion(final));expect(descripcion(final)).not.toHaveAttribute('aria-live');
    await act(async()=>done({ok:true,resultado:corregir}));
    await revisionTerminada(d,'corregir');expect(descripcion(final)).toHaveTextContent('motivo de 4 a 1000 caracteres');
  });
  it.each(['corregir','partir'] as const)('asocia noDisponible al aviso existente de %s sin duplicarlo',async mode=>{
    const resolver=previewControlada(mode);
    montar();const d=abrir(mode);if(mode==='partir'){fireEvent.click(d.getByRole('button',{name:'Elegir fixture'}));completarParte();}
    fireEvent.click(d.getByRole('button',{name:mode==='corregir'?'Revisar el cambio':'Revisar las dos partes'}));
    await esperaRevision(d,mode);await resolver({ok:false,error:'Esta acción todavía no está disponible.',noDisponible:true});
    await revisionTerminada(d,mode);
    const aviso=await d.findByText('Esta acción todavía no está disponible.');expect(d.getAllByText('Esta acción todavía no está disponible.')).toHaveLength(1);
    expect(descripcion(d.getByRole('button',{name:mode==='corregir'?'Revisar el cambio':'Revisar las dos partes'}))).toContainElement(aviso);
    expect(descripcion(d.getByRole('button',{name:mode==='corregir'?'Corregir medidas':'Partir'}))).toContainElement(aviso);
  });
  it.each(['corregir','partir'] as const)('distingue bloqueo de motivo pendiente en %s',async mode=>{
    const result={...(mode==='corregir'?corregir:partir),outcome:'blocked',blockers:{factura_emitida:1}};
    const resolver=previewControlada(mode);
    montar();const d=abrir(mode);if(mode==='partir'){fireEvent.click(d.getByRole('button',{name:'Elegir fixture'}));completarParte();}
    fireEvent.click(d.getByRole('button',{name:mode==='corregir'?'Revisar el cambio':'Revisar las dos partes'}));
    await esperaRevision(d,mode);await resolver({ok:true,resultado:result});await revisionTerminada(d,mode);
    await waitFor(()=>expect(document.getElementById(mode+'-final-razon')).toHaveTextContent('Resuelve los bloqueos'));
    expect(document.getElementById(mode+'-motivo')).toBeNull();
  });
  it('conserva ocultación por capacidades y no expone razones fuera del diálogo',()=>{
    montar(false);expect(screen.queryByRole('button')).toBeNull();expect(document.querySelector('[id$="-razon"]')).toBeNull();
  });
});
