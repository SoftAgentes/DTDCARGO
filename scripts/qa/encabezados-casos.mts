import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventory, snapshot, check, matrix, baselineDigest, applyAnalysisMigration } from './encabezados.mts';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const canonical='app/studio/_components/ui/EncabezadoPagina.tsx';
const page='app/studio/(app)/ejemplo/page.tsx';
const child='app/studio/(app)/ejemplo/Cliente.tsx';
const imp='import { EncabezadoPagina as Titulo } from "@/app/studio/_components/ui/EncabezadoPagina";';
const fixture=(body:string,extra:Record<string,string>={}):Record<string,string>=>({[canonical]:'export function EncabezadoPagina(){return <h1>Título</h1>}',[page]:body,...extra});
const scan=(files:Record<string,string>)=>inventory(root,files);
const good=fixture(`${imp} export default function Pantalla(){return <Titulo titulo="Ejemplo"/>}`);
const baseline=snapshot(scan(good));
const require=createRequire(import.meta.url);
function ssr(source:string):number {
  const compile=(src:string,modules:Record<string,unknown>={})=>{
    const context={exports:{} as Record<string,unknown>,require:(id:string)=>id==='react/jsx-runtime'?require(id):modules[id]};
    runInNewContext(ts.transpileModule(src,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
    return context.exports;
  };
  const head=compile(good[canonical]);
  const view=compile(source,{'@/app/studio/_components/ui/EncabezadoPagina':head,'next/navigation':require('next/navigation'),react:React}).default as React.ComponentType;
  return (renderToStaticMarkup(React.createElement(view)).match(/<h1(?:\s|>)/g)??[]).length;
}
for(const [label,wrapper,call,count,opaque] of [
  ['prop local renderizada','function Cabecera({titulo}){return <header>{titulo}</header>}','<Cabecera titulo={<Titulo/>}/>',2,false],
  ['reenvío con alias','function Interior({titulo: visible}){return <header>{visible}</header>} function Cabecera({titulo}){return <Interior titulo={titulo}/>}','<Cabecera titulo={<Titulo/>}/>',2,false],
  ['objeto props y spread','function Interior(props){return <header>{props.titulo}</header>} function Cabecera(props){return <Interior {...props}/>}','<Cabecera titulo={<Titulo/>}/>',2,false],
  ['desestructuración local','function Cabecera(props){const {titulo: visible}=props;return <header>{visible}</header>}','<Cabecera titulo={<Titulo/>}/>',2,false],
  ['prop descartada','function Cabecera({titulo}){return <header>Sin prop</header>}','<Cabecera titulo={<Titulo/>}/>',1,false],
  ['prop transformada opaca','function identidad(x){return x} function Cabecera({titulo}){return <header>{identidad(titulo)}</header>}','<Cabecera titulo={<Titulo/>}/>',2,true],
  ['rest opaco explícito','function Cabecera({...rest}){return <header>{rest.titulo}</header>}','<Cabecera titulo={<Titulo/>}/>',2,true],
  ['prop con valor por defecto','function Cabecera({titulo=<Titulo/>}){return <header>{titulo}</header>}','<Cabecera/>',2,false],
] as const) test(`SSR de referencia: ${label}`,t=>{
  const source=`${imp} ${wrapper} export default function Pantalla(){return <><Titulo/>${call}</>}`;
  const data=scan(fixture(source)),state=data.routes.find(r=>r.file===page)!.states[0],issues=check(data,baseline);
  assert.equal(ssr(source),count);
  if(opaque){assert.ok(state.unknown.length>0);assert.ok(issues.some(e=>e.startsWith('RENDER_REQUERIDO')));}
  else {assert.equal(state.titles.length,count);assert.equal(state.unknown.length,0);if(count===1)assert.deepEqual(issues,[]);else assert.ok(issues.some(e=>e.startsWith('SEGUNDO_H1')));}
  t.diagnostic(JSON.stringify({label,ssr:count,detected:state.titles.length,unknown:state.unknown,issues}));
});
for(const [label,setup,body,call,count,opaque] of [
  ['reenvía solo claves restantes','','return <Interior {...rest}/>','<Cabecera quitado={<Titulo/>} titulo={<Titulo/>}/>',2,false],
  ['no resucita clave retirada','','return <Interior {...rest}/>','<Cabecera titulo={<Titulo/>}/>',1,false],
  ['lectura local desestructurada','function leer({habilitado}){if(habilitado)return true;return false}','leer(rest);return <Interior {...rest}/>','<Cabecera quitado={false} habilitado titulo={<Titulo/>}/>',2,false],
  ['retorno de JSX no obtiene exención','function leer({titulo}){return titulo}','leer(rest);return <Interior {...rest}/>','<Cabecera titulo={<Titulo/>}/>',2,true],
  ['negación lógica no escribe','','const flag=!!rest.habilitado;return <Interior {...rest} habilitado={flag}/>','<Cabecera titulo={<Titulo/>}/>',2,false],
  ['prop reenviada descartada','','return <Descarta {...rest}/>','<Cabecera quitado={false} titulo={<Titulo/>}/>',1,false],
  ['mutación sigue opaca','','rest.titulo=<Titulo/>;return <Interior {...rest}/>','<Cabecera/>',2,true],
  ['alias sigue opaco','','const alias=rest;alias.titulo=<Titulo/>;return <Interior {...rest}/>','<Cabecera/>',2,true],
  ['escape a llamada sigue opaco','function alterar(obj){obj.titulo=<Titulo/>}','alterar(rest);return <Interior {...rest}/>','<Cabecera/>',2,true],
  ['alias anidado sigue opaco','','const alias={rest};alias.rest.titulo=<Titulo/>;return <Interior {...rest}/>','<Cabecera/>',2,true],
  ['dependencias React solo comparan identidad','import {useLayoutEffect} from "react";','useLayoutEffect(()=>{},[rest]);return <Interior {...rest}/>','<Cabecera titulo={<Titulo/>}/>',2,false],
  ['callback React no oculta escritura','import {useLayoutEffect} from "react";','useLayoutEffect(()=>{rest.titulo=<Titulo/>},[rest]);return <Interior {...rest}/>','<Cabecera/>',1,true],
  ['hook homónimo no tiene exención','function useLayoutEffect(_fn,deps){deps[0].titulo=<Titulo/>}','useLayoutEffect(()=>{},[rest]);return <Interior {...rest}/>','<Cabecera/>',2,true],
] as const)test(`SSR rest por spread: ${label}`,()=>{
  const removed=label==='no resucita clave retirada'?'titulo':'quitado';
  const source=`${imp} ${setup} function Interior({titulo}){return <header>{titulo}</header>} function Descarta(){return <header/>} function Cabecera({${removed},...rest}){${body}} export default function Pantalla(){return <><Titulo/>${call}</>}`;
  assert.equal(ssr(source),count);
  const states=scan(fixture(source)).routes.find(r=>r.file===page)!.states;
  if(opaque)assert.ok(states.some(s=>s.unknown.some(u=>u.includes('spread no resuelto'))));
  else {assert.ok(states.every(s=>s.titles.length===count));assert.ok(states.every(s=>s.unknown.length===0));}
});

test('SSR rest: perder o duplicar la contribución reenviada no obtiene crédito',()=>{
  const source=`${imp} function Interior({titulo}){return <header>{titulo}</header>} function Cabecera({quitado,...rest}){return <Interior {...rest}/>} export default function Pantalla(){return <Cabecera titulo={<Titulo/>}/>}`;
  const frozen=snapshot(scan(fixture(source)));
  const lost=source.replace('<Interior {...rest}/>','<header/>');
  const doubled=source.replace('<Interior {...rest}/>','<><Interior {...rest}/><Interior {...rest}/></>');
  assert.equal(ssr(source),1);assert.equal(ssr(lost),0);assert.equal(ssr(doubled),2);
  assert.ok(check(scan(fixture(lost)),frozen).some(e=>e.startsWith('TITULO_PERDIDO')));
  assert.ok(check(scan(fixture(doubled)),frozen).some(e=>e.startsWith('SEGUNDO_H1')));
});

// Tres contrastes independientes de la revisión y equivalencias de alcance/receptor.
const restContrast=(extra:string,modifier:string,own:boolean,prop:boolean)=>`${imp}${extra}function Interior({titulo}){return <header>{titulo}</header>}function Cabecera({quitado,...rest}){${modifier}return <Interior {...rest}/>}export default function Pantalla(){return <>${own?'<Titulo/>':''}<Cabecera ${prop?'titulo={<Titulo/>}':''}/></>}`;
const effectImport='import {useLayoutEffect} from "react";';
const flagReader='function leer({habilitado}){if(habilitado)return true;return false}';
for(const [label,extra,before,after,own,prop,count] of [
  ['revisor: sombra local del hook importado',effectImport,'useLayoutEffect(()=>{},[rest]);','function useLayoutEffect(_fn,deps){deps[0].titulo=<Titulo/>} useLayoutEffect(()=>{},[rest]);',true,false,2],
  ['revisor: sombra local del helper flags',flagReader,'leer(rest);','function leer(obj){obj.titulo=<Titulo/>} leer(rest);',true,false,2],
  ['revisor: delete del receptor entre paréntesis','','','delete (rest).titulo;',false,true,0],
  ['alias importado sombreado por parámetro','import {useLayoutEffect as efecto} from "react";','efecto(()=>{},[rest]);','function ejecutar(efecto){efecto(()=>{},[rest])} ejecutar(function(_fn,deps){deps[0].titulo=<Titulo/>});',true,false,2],
  ['helper sombreado por const de bloque',flagReader,'leer(rest);','{const leer=obj=>{obj.titulo=<Titulo/>};leer(rest);}',true,false,2],
  ['delete con envoltorios TS equivalentes','','','delete (((rest as object)!)).titulo;',false,true,0],
  ['delete con receptor no modelado conserva opacidad','','','delete (0,rest).titulo;',false,true,0],
  ['escritura con receptor envuelto','','','((rest as object)!).titulo=<Titulo/>;',true,false,2],
] as const)test(`SSR identidad rest: ${label}`,()=>{
  const healthy=restContrast(extra,before,own,prop),mutated=restContrast(extra,after,own,prop);
  assert.equal(ssr(healthy),1);assert.equal(ssr(mutated),count);
  const frozen=snapshot(scan(fixture(healthy))),data=scan(fixture(mutated));
  const states=data.routes.find(r=>r.file===page)!.states,errors=check(data,frozen);
  if(states.some(s=>s.unknown.length))assert.ok(errors.some(e=>e.startsWith('RENDER_REQUERIDO')));
  else {assert.ok(states.every(s=>s.titles.length===count));assert.ok(errors.some(e=>e.startsWith(count===0?'TITULO_PERDIDO':'SEGUNDO_H1')));}
  assert.ok(errors.length>0,'No se admite el verde falso frente al render mutado');
});

for(const [label,assignment,count] of [
  ['control directo','leer=cambiar;',2],
  ['revisor: array','[leer]=[cambiar];',2],
  ['revisor: for-of','for(leer of [cambiar]){}',2],
  ['objeto con clave','({lector:leer}={lector:cambiar});',2],
  ['objeto abreviado','({leer}={leer:cambiar});',2],
  ['patrón anidado con default','({a:[leer=cambiar]}={a:[]});',2],
  ['default abreviado','({leer=cambiar}={});',2],
  ['rest anidado array','[...[leer]]=[cambiar];',2],
  ['rest objeto','({...leer}={k:cambiar});','throws'],
  ['for-in','for(leer in {k:0}){}','throws'],
  ['patrón parentizado','([leer]=[cambiar]);',2],
  ['for-of parentizado','for((leer) of [cambiar]){}',2],
  ['asignación compuesta efectiva','leer&&=cambiar;',2],
  ['asignación compuesta conservadora','leer||=cambiar;',1],
  ['update postfijo','leer++;','throws'],
  ['update prefijo parentizado','++(leer);','throws'],
  ['escape abreviado','const referencias={leer};',1],
] as const)test(`SSR identidad helper: ${label}`,()=>{
  const build=(effect:string)=>`${imp}${flagReader}function cambiar(obj){obj.titulo=<Titulo/>}function Interior({titulo}){return <header>{titulo}</header>}function Cabecera({quitado,...rest}){${effect}leer(rest);return <Interior {...rest}/>}export default function Pantalla(){return <><Titulo/><Cabecera/></>}`;
  const healthy=build(''),mutated=build(assignment);
  assert.equal(ssr(healthy),1);
  if(count==='throws')assert.throws(()=>ssr(mutated),/not a function/);
  else assert.equal(ssr(mutated),count);
  const frozen=snapshot(scan(fixture(healthy))),data=scan(fixture(mutated));
  const states=data.routes.find(r=>r.file===page)!.states;
  assert.ok(states.some(s=>s.unknown.some(u=>u.includes('spread no resuelto'))));
  assert.ok(check(data,frozen).some(e=>e.startsWith('RENDER_REQUERIDO')));
});

test('SSR negativo: perder prop al delegar elimina el único título',()=>{
  const wrapper='function Cabecera({titulo}){return <header>{titulo}</header>}';
  const before=`${imp} ${wrapper} export default function Pantalla(){return <Cabecera titulo={<Titulo/>}/>}`;
  const after=before.replace('{titulo}</header>','Sin título</header>');
  assert.equal(ssr(before),1);assert.equal(ssr(after),0);
  assert.ok(check(scan(fixture(after)),snapshot(scan(fixture(before)))).some(e=>e.startsWith('TITULO_PERDIDO')));
});

for(const [label,setup,render,count,opaque] of [
  ['prop renderizada','const p={titulo:<Titulo/>};','<Cabecera {...p}/>',2,false],
  ['prop descartada','const p={titulo:<Titulo/>};','<Descarta {...p}/>',1,false],
  ['objeto plano sin JSX','const p={mensaje:"Resultado"};','<Cabecera {...p}/>',1,false],
  ['spread literal directo','','<Cabecera {...{titulo:<Titulo/>}}/>',2,false],
  ['spread con reenvío','const p={titulo:<Titulo/>};const q={...p};','<Cabecera {...q}/>',2,false],
  ['objeto reenviado como prop','const p={titulo:<Titulo/>};','<Reenvio datos={p}/>',2,false],
  ['objeto mutado reenviado como prop','const p={titulo:null};p.titulo=<Titulo/>;','<Reenvio datos={p}/>',2,true],
  ['objeto mutable','let p={titulo:<Titulo/>};','<Cabecera {...p}/>',2,true],
  ['mutación local','const p={titulo:null};p.titulo=<Titulo/>;','<Cabecera {...p}/>',2,true],
  ['alias que escapa','const p={titulo:null};const alias=p;alias.titulo=<Titulo/>;','<Cabecera {...p}/>',2,true],
  ['getter','const p={get titulo(){return <Titulo/>}};','<Cabecera {...p}/>',2,true],
] as const)test(`SSR spread local: ${label}`,()=>{
  const source=`${imp} function Cabecera({titulo}){return <header>{titulo}</header>} function Reenvio({datos}){return <Cabecera {...datos}/>} function Descarta(){return <header>Sin prop</header>} export default function Pantalla(){${setup}return <><Titulo/>${render}</>}`;
  const data=scan(fixture(source)),states=data.routes.find(r=>r.file===page)!.states;
  assert.equal(ssr(source),count);
  if(opaque)assert.ok(states.some(s=>s.unknown.length>0));
  else {assert.ok(states.every(s=>s.titles.length===count));assert.ok(states.every(s=>s.unknown.length===0));}
  if(count===2)assert.ok(check(data,baseline).some(e=>/^(SEGUNDO_H1|RENDER_REQUERIDO)/.test(e)));
});

test('SSR negación simple: variantes exclusivas conservan título; duplicado sigue bloqueado',()=>{
  for(const open of [false,true]){
    const source=`${imp} export default function Pantalla(){const abierto=${open};return <>{!abierto&&<Titulo/>}{abierto&&<Titulo/>}</>}`;
    assert.equal(ssr(source),1);
    const data=scan(fixture(source)),states=data.routes.find(r=>r.file===page)!.states;
    assert.equal(states.length,2);assert.ok(states.every(s=>s.titles.length===1));
    const duplicate=scan(fixture(source.replace('return <>','return <><Titulo/>')));
    assert.ok(check(duplicate,baseline).some(e=>e.startsWith('SEGUNDO_H1')));
  }
});
test('transición de análisis: solo aplica a hashes y rutas exactos',()=>{
  const before=snapshot(scan(fixture('export default function Pantalla(){return null}'))),after=snapshot(scan(good));
  const migration={previousSha256:baselineDigest(before),currentSha256:baselineDigest(after),changedRoutes:[page]};
  assert.deepEqual(applyAnalysisMigration(before,after,migration).screens,after.screens);
  assert.equal(applyAnalysisMigration(before,after,{...migration,changedRoutes:[]}),before);
  assert.equal(applyAnalysisMigration(before,{...after,pending:['otro']},migration),before);
});
test('transición de análisis: no amplía identidades pendientes',()=>{
  const before=snapshot(scan(good)),data=scan(fixture('export default function Pantalla(){return <h1>Nueva deuda</h1>}')),after=snapshot(data);
  const migration={previousSha256:baselineDigest(before),currentSha256:baselineDigest(after),changedRoutes:[page]};
  assert.ok(check(data,after,applyAnalysisMigration(before,after,migration)).some(e=>e.startsWith('BASELINE_AMPLIADA')));
});
test('transición de análisis: no permite regresión posterior con certificado original',()=>{
  const before=snapshot(scan(fixture('export default function Pantalla(){return null}'))),after=snapshot(scan(good));
  const migration={previousSha256:baselineDigest(before),currentSha256:baselineDigest(after),changedRoutes:[page]};
  const mutant=scan(fixture(`${imp} export default function Pantalla(){return <><Titulo/><Titulo/></>}`));
  assert.ok(check(mutant,after,applyAnalysisMigration(before,after,migration)).some(e=>e.startsWith('SEGUNDO_H1')));
});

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
for(const [label,source] of [
  ['import directo','import {notFound} from "next/navigation"; export default function Pantalla(){notFound()}'],
  ['alias importado y return','import {notFound as ausente} from "next/navigation"; export default function Pantalla(){return ausente()}'],
] as const) test(`F15 notFound Next incondicional: ${label}`,()=>{
  const data=scan(fixture(source));
  assert.equal(data.routes.find(r=>r.file===page)!.classification,'notFound sin UI');
  assert.equal(snapshot(data).screens[page],undefined);
  assert.throws(()=>ssr(source),(error:unknown)=>Boolean(error&&typeof error==='object'&&'digest' in error&&error.digest==='NEXT_HTTP_ERROR_FALLBACK;404'));
});
for(const [label,source] of [
  ['homónimo local','function notFound(){return null} export default function Pantalla(){notFound()}'],
  ['alias sombreado por parámetro','import {notFound as ausente} from "next/navigation"; export default function Pantalla(ausente){ausente()}'],
  ['rama condicional con UI',`${imp} import {notFound} from "next/navigation"; const fallo=false; export default function Pantalla(){if(fallo)notFound();return <Titulo/>}`],
  ['puede capturar y llegar a UI',`${imp} import {notFound} from "next/navigation"; export default function Pantalla(){try {notFound()} catch {} return <Titulo/>}`],
  ['helper opaco importado','import {otro as notFound} from "./opaco"; export default function Pantalla(){notFound()}'],
  ['type-only no es implementación','import type {notFound} from "next/navigation"; export default function Pantalla(){notFound()}'],
  ['entrada sustituible por código de módulo','import {notFound} from "next/navigation"; export default function Pantalla(){notFound()} Pantalla=()=>null;'],
  ['generador no es una invocación directa','import {notFound} from "next/navigation"; export default function* Pantalla(){notFound()}'],
] as const) test(`F15 no exime auxiliar aparente: ${label}`,()=>{
  const data=scan(fixture(source));
  assert.equal(data.routes.find(r=>r.file===page)!.classification,'módulo');
  assert.ok(snapshot(data).screens[page]);
});
test('F15 SSR: UI condicional y catch siguen titulados; duplicado no queda exento',()=>{
  for(const source of [
    `${imp} import {notFound} from "next/navigation"; const fallo=false; export default function Pantalla(){if(fallo)notFound();return <Titulo/>}`,
    `${imp} import {notFound} from "next/navigation"; export default function Pantalla(){try {notFound()} catch {} return <Titulo/>}`,
  ]) assert.equal(ssr(source),1);
  const source=`${imp} import {notFound} from "next/navigation"; const fallo=false; export default function Pantalla(){if(fallo)notFound();return <><Titulo/><Titulo/></>}`;
  const data=scan(fixture(source));
  assert.equal(ssr(source),2);assert.equal(data.routes.find(r=>r.file===page)!.classification,'módulo');
  assert.ok(check(data,baseline).some(e=>e.startsWith('SEGUNDO_H1')));
});
test('F15 homónimo sin título conserva el rechazo del gate',()=>{
  const data=scan(fixture('function notFound(){return null} export default function Pantalla(){notFound()}'));
  assert.ok(check(data,baseline).some(e=>e.startsWith('TITULO_PERDIDO')));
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
