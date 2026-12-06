import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registroFicha } from '@/scripts/fixtures/tracking-edicion-registro';
import { ShipmentHeader } from '../_components/ShipmentHeader';
import { ShipmentDataPanel } from '../_components/ShipmentDataPanel';

const calls=vi.hoisted(()=>({write:vi.fn(()=>{throw Error('escritura fuera del banco de encabezados');}),read:vi.fn(()=>{throw Error('lectura fuera del banco de encabezados');})}));
vi.mock('../actions',()=>({updateShipment:calls.write}));
vi.mock('../datos-reservados-actions',()=>({updateShipmentSinUbicacion:calls.write}));
vi.mock('../datos-lectura-actions',()=>({leerDatosEnvio:calls.read}));
vi.mock('../_components/ChangeDestinationModal',()=>({ChangeDestinationModal:()=>{throw Error('modal fuera del banco de encabezados');}}));
afterEach(()=>{cleanup();vi.clearAllMocks();});

// Los componentes y UI transitiva son reales. Solo los límites de datos fallan
// cerrados; SSR no acredita Next, efectos, navegación, foco o visibilidad CSS.
describe('Tracking: render de los consumidores de la incertidumbre AST',()=>{
  for(const nombresOcultos of [false,true])for(const canEdit of [false,true]) {
    it(`SSR conserva lectura sin inventar h1: reservado=${nombresOcultos}, edición=${canEdit}`,()=>{
      const html=renderToStaticMarkup(<><ShipmentHeader shipment={registroFicha} nombresOcultos={nombresOcultos}/><ShipmentDataPanel shipment={registroFicha} canEdit={canEdit} nombresOcultos={nombresOcultos}/></>);
      expect(html).toContain(registroFicha.code);
      expect(html.match(/<h1(?:\s|>)/g)??[]).toHaveLength(0);
      expect(html.includes('Editar datos')).toBe(canEdit);
      expect(calls.write).not.toHaveBeenCalled();expect(calls.read).not.toHaveBeenCalled();
    });
  }
  it('el reenvío real conserva lectura/editor y las mutaciones de título son observables',()=>{
    const tree=(titles:number)=><>{Array.from({length:titles},(_,i)=><h1 key={i}>Encabezado ficticio de control</h1>)}<ShipmentHeader shipment={registroFicha}/><ShipmentDataPanel shipment={registroFicha} canEdit/></>;
    const {container,rerender}=render(tree(1));
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button',{name:'Editar datos'}));
    expect(screen.getByRole('button',{name:'Guardar'})).toBeInTheDocument();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    rerender(tree(0));expect(container.querySelectorAll('h1')).toHaveLength(0);
    rerender(tree(2));expect(container.querySelectorAll('h1')).toHaveLength(2);
    expect(calls.write).not.toHaveBeenCalled();expect(calls.read).not.toHaveBeenCalled();
  });
});
