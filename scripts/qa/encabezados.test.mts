import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventory, snapshot, check, matrix } from './encabezados.mts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const canonical='app/studio/_components/ui/EncabezadoPagina.tsx';
const page='app/studio/(app)/ejemplo/page.tsx';
const child='app/studio/(app)/ejemplo/Cliente.tsx';
const imp='import { EncabezadoPagina as Titulo } from "@/app/studio/_components/ui/EncabezadoPagina";';
const fixture=(body:string,extra:Record<string,string>={}):Record<string,string>=>({[canonical]:'export function EncabezadoPagina(){return <h1>Título</h1>}',[page]:body,...extra});
const scan=(files:Record<string,string>)=>inventory(root,files);
const good=fixture(`${imp} export default function Pantalla(){return <Titulo titulo="Ejemplo"/>}`);
const baseline=snapshot(scan(good));

test('positivo: alias importado y h1 canónico real',()=>assert.deepEqual(check(scan(good),baseline),[]));
test('negativo: segundo canónico simultáneo',()=>{
  const data=scan(fixture(`${imp} export default function Pantalla(){return <><Titulo/><Titulo/></>}`));
  assert.ok(check(data,baseline).some(e=>e.startsWith('SEGUNDO_H1')));
});
test('negativo: segundo literal con canónico',()=>{
  const errors=check(scan(fixture(`${imp} export default function Pantalla(){return <><Titulo/><h1>Extra</h1></>}`)),baseline);
  assert.ok(errors.some(e=>e.startsWith('SEGUNDO_H1')));assert.ok(errors.some(e=>e.startsWith('ALTA_LITERAL')));
});
test('positivo: delegación importada a cliente y alias local',()=>{
  const files=fixture('import { Cliente as Vista } from "./Cliente"; const Alias=Vista; export default function Pantalla(){return <Alias/>}',{[child]:`${imp} export function Cliente(){return <Titulo/>}`});
  assert.deepEqual(check(scan(files),snapshot(scan(files))),[]);
  assert.equal(scan(files).routes[0].states[0].canonical,1);
});
test('negativo: cliente delegado pierde todo su título',()=>{
  const files=fixture('import { Cliente } from "./Cliente"; export default function Pantalla(){return <Cliente/>}',{[child]:`${imp} export function Cliente(){return <Titulo/>}`});
  const before=snapshot(scan(files)); files[child]='export function Cliente(){return <section>Sin título</section>}';
  const errors=check(scan(files),before);
  assert.ok(errors.some(e=>e.startsWith('TITULO_PERDIDO')));assert.ok(errors.some(e=>e.startsWith('DELEGACION_PERDIDA')));
});
test('negativo: la implementación canónica pasa a h2',()=>{
  const files={...good,[canonical]:'export function EncabezadoPagina(){return <h2>Título</h2>}'};
  assert.ok(check(scan(files),baseline).some(e=>e.startsWith('CANONICO_INVALIDO')));
});
test('negativo: título extra dentro de prop canónica',()=>{
  assert.ok(check(scan(fixture(`${imp} export default function Pantalla(){return <Titulo titulo={<h1>Extra</h1>}/>}`)),baseline).some(e=>e.startsWith('SEGUNDO_H1')));
});
test('positivo: ramas ternarias exclusivas no suman dos títulos',()=>{
  const data=scan(fixture(`${imp} export default function Pantalla(){return listo ? <Titulo/> : <Titulo/>}`));
  assert.equal(Math.max(...data.routes[0].states.map(s=>s.titles.length)),1);
});
test('positivo: cuatro igualdad exclusivas no son cuatro h1 simultáneos',()=>{
  const data=scan(fixture(`${imp} export default function Pantalla(){return <>{v==="A"&&<Titulo/>}{v==="B"&&<Titulo/>}{v==="C"&&<Titulo/>}{v==="D"&&<Titulo/>}</>}`));
  assert.equal(Math.max(...data.routes[0].states.map(s=>s.titles.length)),1);
});
test('negativo: layout añade un segundo título a la ruta',()=>{
  const files={...good,'app/studio/(app)/layout.tsx':`${imp} export default function Layout({children}){return <><Titulo/>{children}</>}`};
  assert.ok(check(scan(files),baseline).some(e=>e.startsWith('SEGUNDO_H1')));
});
test('positivo: layout children no duplica el árbol de la página',()=>{
  const files={...good,'app/studio/(app)/layout.tsx':'export default function Layout({children}){return <main>{children}</main>}'};
  assert.deepEqual(check(scan(files),baseline),[]);
});
test('negativo: una alta literal no se compensa retirando otra',()=>{
  const a=scan(fixture('export default function Pantalla(){return <h1>Anterior</h1>}'));
  const b=scan(fixture('export default function Pantalla(){return <h1>Nueva deuda</h1>}'));
  assert.equal(a.sites.filter(s=>s.kind==='literal').length,b.sites.filter(s=>s.kind==='literal').length);
  assert.ok(check(b,snapshot(a)).some(e=>e.startsWith('ALTA_LITERAL')));
});
test('positivo: espacios, líneas y estilos conservan identidad del pendiente',()=>{
  const a=scan(fixture('export default function Pantalla(){return <h1>Anterior</h1>}'));
  const b=scan(fixture('\n\nexport default function Pantalla(){return <h1 className="otro">Anterior</h1>}'));
  assert.deepEqual(snapshot(a).pending,snapshot(b).pending);
});
test('positivo: baja reconciliada y adopción canónica; lista solo baja',()=>{
  const before=snapshot(scan(fixture('export default function Pantalla(){return <h1>Anterior</h1>}')));
  assert.deepEqual(check(scan(good),snapshot(scan(good)),before),[]);
});
test('negativo: editar baseline para agregar deuda falla contra baseline anterior',()=>{
  const data=scan(fixture('export default function Pantalla(){return <h1>Nueva deuda</h1>}'));
  assert.ok(check(data,snapshot(data),baseline).some(e=>e.startsWith('BASELINE_AMPLIADA')));
});
test('negativo: segundo título duplicado con mismo texto tiene identidad distinta',()=>{
  const a=scan(fixture('export default function Pantalla(){return <h1>Igual</h1>}'));
  const b=scan(fixture('export default function Pantalla(){return <><h1>Igual</h1><h1>Igual</h1></>}'));
  assert.ok(check(b,snapshot(a)).some(e=>e.startsWith('ALTA_LITERAL')));
});
test('negativo: sustituir un literal por canónico no compra otro canónico simultáneo',()=>{
  const a=scan(fixture(`${imp} export default function Pantalla(){return <><h1>Viejo</h1><Titulo/></>}`));
  const b=scan(fixture(`${imp} export default function Pantalla(){return <><Titulo/><Titulo/></>}`));
  const after=snapshot(b);
  assert.ok(check(b,after,snapshot(a)).some(e=>e.startsWith('SEGUNDO_H1_NUEVO')));
});
test('positivo: reexportación nombrada con alias llega al canónico',()=>{
  const files=fixture('import { Cabecera } from "./barril"; export default function Pantalla(){return <Cabecera/>}',{'app/studio/(app)/ejemplo/barril.tsx':'export { EncabezadoPagina as Cabecera } from "@/app/studio/_components/ui/EncabezadoPagina";'});
  assert.equal(scan(files).routes.find(r=>r.file===page)!.states[0].canonical,1);
});
test('positivo: redirects sin UI y slots se clasifican por separado',()=>{
  const files=fixture('export default function Pantalla(){redirect("/studio/dashboard");}',{'app/studio/(app)/ejemplo/@ficha/page.tsx':'export default function Slot(){return null}'});
  const rows=scan(files).routes;
  assert.ok(rows.some(r=>r.classification==='redirect sin UI'));assert.ok(rows.some(r=>r.classification==='slot'));
});
test('positivo: error alternativo no se suma a la pantalla normal',()=>{
  const data=scan({...good,'app/studio/(app)/error.tsx':'export default function Error(){return <h1>Error</h1>}'});
  assert.ok(data.routes.some(r=>r.classification==='estado de error'));
  assert.equal(data.routes.find(r=>r.file===page)!.states[0].titles.length,1);
});
test('positivo: layout con usePathname conserva exclusión en subruta',()=>{
  const files=fixture(`${imp} export default function Pantalla(){return <Titulo/>}`,{
    'app/studio/(app)/layout.tsx':'import { usePathname } from "next/navigation"; export default function Layout({children}){const pathname=(usePathname()??"/studio").replace(/\\/+$/,"");if(pathname!=="/studio")return <>{children}</>;return <><h1>Solo índice</h1>{children}</>}',
  });
  assert.equal(scan(files).routes.find(r=>r.file===page)!.states[0].titles.length,1);
});
test('positivo: forwardRef importado de React conserva título delegado',()=>{
  const files=fixture('import { Cliente } from "./Cliente"; export default function Pantalla(){return <Cliente/>}',{[child]:`${imp} import {forwardRef as ref} from "react"; export const Cliente=ref(function Cliente(){return <Titulo/>});`});
  assert.equal(scan(files).routes.find(r=>r.file===page)!.states[0].canonical,1);
});
test('positivo: layout que deniega no renderiza el título de children',()=>{
  const files={...good,'app/studio/(app)/layout.tsx':'export default function Layout({children}){if(denegado)return <h1>Acceso restringido</h1>;return <>{children}</>}'};
  const states=scan(files).routes.find(r=>r.file===page)!.states;
  assert.ok(states.every(s=>s.titles.length===1));
  assert.deepEqual(states.map(s=>s.canonical).sort(),[0,1]);
});
test('negativo: rama antes titulada pierde título',()=>{
  const files=fixture(`${imp} export default function Pantalla(){return falló ? <Titulo/> : <Titulo/>}`);
  const before=snapshot(scan(files));
  const after=scan(fixture(`${imp} export default function Pantalla(){return falló ? <section/> : <Titulo/>}`));
  assert.ok(check(after,before).some(e=>e.startsWith('TITULO_PERDIDO')||e.startsWith('PENDIENTE_NUEVO')));
});
test('repo real: piso de inventario y matriz estable en 13f460916',()=>{
  const data=inventory(root);
  const frozen=JSON.parse(readFileSync(resolve(root,'docs/specs/0688-rebrand-simetria-pantallas/encabezados-pendientes.json'),'utf8'));
  assert.deepEqual(frozen.referenceInventory,{tsxInspected:700,literal:93,canonicalInstances:7});
  assert.ok(data.tsxInspected>=data.routes.length&&data.routes.length>0);
  assert.ok(data.sites.filter(s=>s.kind==='literal').length<=93);
  assert.deepEqual(check(data,frozen),[]);
  assert.equal(matrix(data),readFileSync(resolve(root,'docs/specs/0688-rebrand-simetria-pantallas/encabezados-matriz.md'),'utf8'));
});
