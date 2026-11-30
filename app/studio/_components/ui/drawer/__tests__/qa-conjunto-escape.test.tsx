import {render, screen, waitFor, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {it, expect, vi} from 'vitest';
import {DrawerShell} from '../DrawerShell';
import {SplitActionButton} from '../../SplitActionButton';
vi.mock('@/lib/i18n',()=>({useT:()=> (key:string)=>key}));

function Banco({pending=false, hermana=false}) {
  const [open,setOpen]=useState(false);
  const [top,setTop]=useState(true);
  return <><button type="button" onClick={()=>setOpen(true)}>Abrir banco</button>
    {open && <DrawerShell title="Banco conjunto" pending={pending} onClose={()=>setOpen(false)}>
      <SplitActionButton memoryKey="qa-conjunto" actions={[{key:'crear',idleLabel:'Crear y cerrar',onAction:async()=>{}}]}/>
    </DrawerShell>}
    {open && hermana && top && <DrawerShell title="Capa hermana" pending={false} onClose={()=>setTop(false)}><button type="button">Control superior</button></DrawerShell>}
  </>;
}

it('primer Escape devuelve al botón del menú; segundo al activador exterior',async()=>{
  const user=userEvent.setup();render(<Banco/>);
  const activador=screen.getByRole('button',{name:'Abrir banco'});
  await user.click(activador);
  const menu=screen.getByRole('button',{name:'Más opciones de la acción'});
  await user.click(menu);expect(screen.getByRole('menu')).toBeVisible();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('menu')).toBeNull();
  await waitFor(()=>expect(menu).toHaveFocus());
  expect(screen.getByRole('dialog',{name:'Banco conjunto'})).toBeVisible();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(()=>expect(activador).toHaveFocus());
});

it('pending conserva el panel después de cerrar el menú',async()=>{
  const user=userEvent.setup();render(<Banco pending/>);
  await user.click(screen.getByRole('button',{name:'Abrir banco'}));
  await user.click(screen.getByRole('button',{name:'Más opciones de la acción'}));
  await user.keyboard('{Escape}{Escape}');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(screen.getByRole('dialog')).toBeVisible();
});

it('Escape en capa hermana solo cierra la superior',async()=>{
  const user=userEvent.setup();render(<Banco hermana/>);
  await user.click(screen.getByRole('button',{name:'Abrir banco'}));
  screen.getByRole('button',{name:'Control superior'}).focus();
  fireEvent.keyDown(document.activeElement!,{key:'Escape'});
  expect(screen.queryByRole('dialog',{name:'Capa hermana'})).toBeNull();
  expect(screen.getByRole('dialog',{name:'Banco conjunto'})).toBeVisible();
});
