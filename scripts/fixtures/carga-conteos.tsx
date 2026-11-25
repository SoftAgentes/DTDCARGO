import React from 'react';
import {createRoot} from 'react-dom/client';
import {CargaDelEmbarque} from '@/app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque';
import '@/app/studio/tokens.css';
import '@/app/studio/studio.css';

const query = new URLSearchParams(location.search);
const casos = [
  {boxes:0, cbm:0, weightKg:0},
  {boxes:1, cbm:1, weightKg:1},
  {boxes:1234, cbm:1234, weightKg:1234},
  {boxes:null, cbm:null, weightKg:null},
  {boxes:undefined, cbm:undefined, weightKg:undefined},
  {boxes:1234, cbm:1234.5678, weightKg:1234.56},
  {boxes:1, cbm:0.0012, weightKg:1234.5},
];
const medida = casos[Number(query.get('caso') ?? 0)];
const enContenedor = !query.has('fuera');
// Solo datos ficticios y respuestas de preview en memoria; nunca RPC.
Object.assign(window, {fixtureMedida:medida});
createRoot(document.getElementById('root')!).render(<main className="studio-sys" style={{padding:16}}>
  <CargaDelEmbarque shipmentId="id-001234" shipmentCode="ENV-001234"
    carga={{enContenedor, cajas:medida.boxes, cbm:medida.cbm, pesoKg:medida.weightKg,
      contenedor:{containerNo:'CONT-001234'}} as never}
    cbmEmbarque={medida.cbm ?? null} pesoEmbarque={medida.weightKg ?? null}
    grupo={undefined} puedeEditarGrupo={false}
    puedeCorregir={!query.has('lectura')} puedePartir={!query.has('lectura')}
    puedeVerNombres={!query.has('sin-nombres')}/>
</main>);
