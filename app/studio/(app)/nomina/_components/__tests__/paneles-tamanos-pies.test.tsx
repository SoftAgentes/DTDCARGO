import {act, cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AmonestacionDrawer} from '../AmonestacionDrawer';
import {employees} from '@/scripts/fixtures/nomina-paneles-datos';
const m=vi.hoisted(()=>({emitir:vi.fn(),close:vi.fn()}));
vi.mock('../../actions',()=>({emitirAmonestacionAction:(...args:unknown[])=>m.emitir(...args)}));
beforeEach(()=>vi.resetAllMocks());afterEach(cleanup);
async function acta(){
 const user=userEvent.setup();render(<AmonestacionDrawer employees={employees} onClose={m.close}/>);const panel=screen.getByRole('dialog');
 const siguiente=()=>within(panel).getByRole('button',{name:'Siguiente'});
 expect(panel.querySelector('footer button[type=submit]')).toBeNull();await user.click(siguiente());
 fireEvent.change(within(panel).getByLabelText(/Relato del hecho/),{target:{value:'Relato ficticio extenso que debe conservarse al navegar.'}});await user.click(siguiente());
 fireEvent.change(within(panel).getByLabelText(/Testigos/),{target:{value:'Sin personas reales; dato ficticio.'}});await user.click(siguiente());return {user,panel};
}
describe('Nómina · composición real del pie por pasos',()=>{
 it('mantiene navegación y submit HTML final sin ejecutar al avanzar o volver',async()=>{
  const {user,panel}=await acta();const submit=within(panel).getByRole('button',{name:'Emitir amonestación'});expect(submit).toHaveAttribute('form','amonestacion-form');expect(submit).toHaveAttribute('type','submit');expect(panel.querySelector('#amonestacion-form')).toBe(submit.closest('aside')?.querySelector('form'));
  await user.click(within(panel).getByRole('button',{name:'Atrás'}));expect(within(panel).getByLabelText(/Testigos/)).toHaveValue('Sin personas reales; dato ficticio.');await user.click(within(panel).getByRole('button',{name:'Siguiente'}));expect(within(panel).getByText('Relato ficticio extenso que debe conservarse al navegar.')).toBeVisible();expect(m.emitir).not.toHaveBeenCalled();expect(m.close).not.toHaveBeenCalled();
 });
 it('bloquea salida mientras envía y mantiene borrador tras error en memoria',async()=>{
  let resolve!:(value:{error:string})=>void;m.emitir.mockImplementation(()=>new Promise(r=>{resolve=r}));const {user,panel}=await acta();await user.click(within(panel).getByRole('button',{name:'Emitir amonestación'}));await waitFor(()=>expect(m.emitir).toHaveBeenCalledTimes(1));const payload=m.emitir.mock.calls[0].at(-1) as FormData;expect(payload.get('narrative')).toBe('Relato ficticio extenso que debe conservarse al navegar.');expect(within(panel).getByRole('button',{name:'Atrás'})).toBeDisabled();await user.keyboard('{Escape}');expect(screen.getByRole('dialog')).toBe(panel);await act(async()=>resolve({error:'Error ficticio de revisión'}));await waitFor(()=>expect(within(panel).getByRole('button',{name:'Atrás'})).toBeEnabled());await user.click(within(panel).getByRole('button',{name:'Atrás'}));expect(within(panel).getByLabelText(/Testigos/)).toHaveValue('Sin personas reales; dato ficticio.');expect(m.close).not.toHaveBeenCalled();
 });
});