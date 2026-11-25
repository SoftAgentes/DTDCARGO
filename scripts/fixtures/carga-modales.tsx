import React from 'react';
import {createRoot} from 'react-dom/client';
import {CargaDelEmbarque} from '@/app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque';
import 'fixture:preflight';
import '@/app/studio/tokens.css';
import '@/app/studio/studio.css';

const long = new URLSearchParams(location.search).has('largo');
const code = 'ENV-001234' + (long ? '-REFERENCIA'.repeat(2) : '');
const newCode = code + '-B';
const mark = 'DTD-001234' + (long ? '-REFERENCIA'.repeat(8) : '');
const m = {boxes:2468, cbm:2468.246, weightKg:2468.5};
const half = {boxes:1234, cbm:1234.123, weightKg:1234.25};
const lugares = (v:typeof m) => ({shipment:{cbm:v.cbm,weightKg:v.weightKg},receipt:v,consolidationItem:null});
Object.assign(window, {
  fixtureCode:code, fixtureNewCode:newCode, fixtureMark:mark,
  fixtureCorrect:{outcome:'preview',before:lugares(m),after:lugares(half),blockers:{},warnings:{}},
  fixtureSplit:{outcome:'preview',parts:{original:{...half,code},nueva:{...half,code:newCode,clientMarkbox:mark},total:m,
    boxCodes:long ? Array.from({length:12}, (_,i)=>'CAJA-00001234-REFERENCIA-'+i) : ['CAJA-00001234']},blockers:{},warnings:{}},
});
createRoot(document.getElementById('root')!).render(<main className="studio-sys" style={{padding:16}}>
  <CargaDelEmbarque shipmentId="id-001234" shipmentCode={code}
    carga={{enContenedor:true,cajas:m.boxes,cbm:m.cbm,pesoKg:m.weightKg,contenedor:{containerNo:'CONT-001234'}} as never}
    cbmEmbarque={m.cbm} pesoEmbarque={m.weightKg} grupo={undefined} puedeEditarGrupo={false}
    puedeCorregir puedePartir puedeVerNombres/>
</main>);
