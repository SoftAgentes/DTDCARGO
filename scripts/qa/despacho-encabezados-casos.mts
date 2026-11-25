/** SSR de fuentes reales; dobles cerrados en memoria, sin cargar clientes externos.
 * El modelo de hooks ejecuta callbacks; no sustituye una prueba del scheduler React.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const require=createRequire(import.meta.url);
const base='app/studio/(app)/despacho/';
const paquete=(id:string)=>({id,package_kind:'warehouse_receipt_cn',markbox:`FICT-${id}`,client_name:`Ficticio ${id}`,city:'Valencia',pay:'pagado',boxes_total:5,weight_kg:10,cbm:1,days_in_warehouse:2,score:60});
const permitidos=new Set([
  `${base}page.tsx`, ...['DispatchClient','DispatchKpis','DispatchQueueTable','ActiveOdsPanel','CreateOdDrawer'].map(n=>`${base}_components/${n}.tsx`),
  'lib/shared/cbm.ts','lib/studio/dispatch-types.ts','lib/studio/dispatch-scoring.ts','lib/studio/dispatch-rules-types.ts',
  'app/studio/_components/ui/Badge.tsx','app/studio/_components/ui/Aviso.tsx','components/StatusIcon.tsx',
  'app/studio/_components/ui/drawer/DrawerShell.tsx','app/studio/_components/ui/EtiquetaEstable.tsx',
]);
type Nodo=React.ReactElement<Record<string,unknown>>;
type ActionResult={error?:string;ok?:boolean};
type HookFrame={values:unknown[];index:number};
type ObservedProps={
  onToggle:(p:ReturnType<typeof paquete>)=>void;
  onChangeShipped:(id:string,n:number)=>void;
  selectedIds:Set<string>;shippedMap:Map<string,number>;
  formAction:(fd:FormData)=>Promise<void>;
};
function banco(headerMutation?:'duplicar'|'retirar',extraImport?:string) {
  let query='hub=valencia&status=pendiente',refresh=0,actionCalls=0;
  let finish:((result:ActionResult)=>void)|undefined;
  let frame:HookFrame|undefined;
  const frames=new Map<string,HookFrame>();
  const seen=new Map<string,{props:Record<string,unknown>;node:React.ReactNode}>();
  const hosts:Nodo[]=[];
  const hooks={...React,
    useState(initial:unknown){const f=frame!;const i=f.index++;if(!(i in f.values))f.values[i]=typeof initial==='function'?initial():initial;return [f.values[i],(v:unknown)=>{f.values[i]=typeof v==='function'?v(f.values[i]):v;}];},
    useTransition:()=>[false,(fn:()=>void)=>fn()],
    useEffect:()=>{}, // No DOM ni efectos: los cierres probados se invocan explícitamente.
    useOptimistic:(value:unknown)=>[value,()=>{}],
    useRef:(value:unknown)=>({current:value}),useId:()=> 'qa-drawer-title',
    useActionState(fn:(prev:ActionResult,fd:FormData)=>Promise<ActionResult>,initial:ActionResult){
      const f=frame!,i=f.index++;if(!(i in f.values))f.values[i]={result:initial,pending:false};
      const cell=f.values[i] as {result:ActionResult;pending:boolean};
      return [cell.result,async(fd:FormData)=>{cell.pending=true;try{cell.result=await fn(cell.result,fd);}finally{cell.pending=false;}},cell.pending];
    },
  };
  const mocks:Record<string,unknown>={
    react:hooks,'react/jsx-runtime':require('react/jsx-runtime'),
    // Solo semántica SSR: no simula navegación, prefetch ni efectos de Next.
    'next/link':{__esModule:true,default:({href,children,prefetch,...props}:{href:string;children:React.ReactNode;prefetch?:boolean})=>{
      assert.equal(typeof href,'string');
      assert.equal(prefetch,false);
      return React.createElement('a',{...props,href},children);
    }},
    'next/navigation':{useRouter:()=>({replace:(url:string)=>{query=url.split('?')[1]??'';},refresh:()=>{refresh++;}}),usePathname:()=>'/studio/despacho',useSearchParams:()=>new URLSearchParams(query)},
    '@/lib/db/server':{createClient:async()=>({from:(table:string)=>{assert.equal(table,'user_tenants');return {select:()=>({maybeSingle:async()=>({data:null})})};}})},
    '@/lib/studio/rbac-guard':{requireModuleView:async(module:string)=>assert.equal(module,'despacho')},
    '@/lib/studio/dispatch-queries':{listEligiblePackages:async()=>[paquete('A'),paquete('B')],listActiveDispatchOrders:async()=>[],computeDispatchKpis:async()=>({packagesInQueue:2,activeOds:0,todayCreated:0,todayCompleted:0,avgCapacityUsagePct:0,cancelledThisWeek:0})},
    '@/lib/studio/dispatch-rules-queries':{getDispatchRules:async()=>load('lib/studio/dispatch-rules-types.ts').DEFAULT_DISPATCH_RULES},
    '@/lib/studio/dispatch-routes-queries':{listRoutes:async()=>[]},
    '@/lib/studio/tms-queries':{listAvailableDrivers:async()=>[],listAvailableTrucks:async()=>[]},
    '@/lib/studio/hooks/use-realtime-refresh':{useRealtimeRefresh:()=>({status:'connected'})},
    '@/lib/i18n':{useT:()=>((key:string)=>key)},
    '@/app/studio/_components/icons':{Icon:{close:()=>null}},
    '@/app/studio/_components/ui/drawer/useDialogA11y':{useDialogA11y:()=>{}},
    '@/app/studio/_components/ui/RealtimeIndicator':{RealtimeIndicator:()=>null},
    // La cancelación no se ejercita en este recibo; cualquier intento falla.
    [`@/${base}_components/CancelOdDrawer`]:{CancelOdDrawer:()=>{throw Error('cancelación fuera del fixture');}},
    [`@/${base}actions`]:{createDispatchOrderAction:()=>{actionCalls++;return new Promise(r=>{finish=r;});}},
  };
  const cache=new Map<string,Record<string,unknown>>();
  function load(file:string):Record<string,unknown> {
    if(cache.has(file))return cache.get(file)!;
    assert.ok(permitidos.has(file),`Importación fuera de allowlist SSR: ${file}`);
    const context={exports:{} as Record<string,unknown>,require:(id:string)=>{
      if(Object.hasOwn(mocks,id))return mocks[id];
      const target=id.startsWith('@/')?id.slice(2):id.startsWith('.')?relative(root,resolve(root,dirname(file),id)).replaceAll('\\','/'):undefined;
      assert.ok(target,`Dependencia externa bloqueada: ${id}`);
      const mock=mocks[`@/${target}`];if(mock)return mock;
      const resolved=[target,`${target}.tsx`,`${target}.ts`].find(p=>existsSync(resolve(root,p))&&permitidos.has(p));
      assert.ok(resolved,`Fuente no autorizada: ${id} desde ${file}`);
      return load(resolved);
    },URLSearchParams,Map,Set,FormData,console};
    cache.set(file,context.exports);
    let source=readFileSync(resolve(root,file),'utf8');
    if(file===`${base}page.tsx`&&extraImport)source=`import ${JSON.stringify(extraImport)};\n${source}`;
    if(file===`${base}page.tsx`&&headerMutation)source=source.replace(/<h1\b[\s\S]*?<\/h1>/,heading=>headerMutation==='duplicar'?heading+heading:'');
    runInNewContext(ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context,{filename:file,timeout:1000});
    return context.exports;
  }
  function expand(node:React.ReactNode,path='root'):React.ReactNode {
    if(Array.isArray(node))return node.map((n,i)=>{const item=expand(n,`${path}/${i}`);return React.isValidElement(item)?React.cloneElement(item,{key:item.key??i}):item;});
    if(!React.isValidElement(node))return node;
    const el=node as Nodo;
    if(typeof el.type==='function'){
      const name=el.type.name,key=`${path}:${name}`;const f=frames.get(key)??{values:[],index:0};frames.set(key,f);f.index=0;
      const previous=frame;frame=f;let output:React.ReactNode;try{output=(el.type as (props:Record<string,unknown>)=>React.ReactNode)(el.props);}finally{frame=previous;}
      seen.set(name,{props:el.props,node:output});return expand(output,key);
    }
    if(typeof el.type==='string')hosts.push(el);
    // React SSR recibe solo nodos expandidos; no ejecuta hooks del modelo.
    return React.cloneElement(el,{},expand(el.props.children as React.ReactNode,`${path}/children`));
  }
  let page:React.ReactNode;
  return {
    async init(){page=await (load(`${base}page.tsx`).default as (props:{searchParams:Promise<object>})=>Promise<React.ReactNode>)({searchParams:Promise.resolve({})});},
    render(){seen.clear();hosts.length=0;return renderToStaticMarkup(expand(page));},
    component:(name:string)=>{const entry=seen.get(name);assert.ok(entry,`Componente ausente: ${name}`);return {props:entry.props as ObservedProps,node:entry.node};},
    button:(label:string)=>{const el=hosts.find(n=>n.type==='button'&&n.props.children===label);assert.ok(el,`Botón ausente: ${label}`);assert.equal(typeof el.props.onClick,'function');return el.props as {onClick:()=>void};},
    close:()=>{const el=hosts.find(n=>n.type==='button'&&n.props['aria-label']==='chrome.action.close');assert.ok(el);assert.equal(typeof el.props.onClick,'function');(el.props.onClick as ()=>void)();},
    resolve:(value:ActionResult)=>{assert.ok(finish);finish(value);},
    get query(){return query;},get refresh(){return refresh;},get actionCalls(){return actionCalls;},
  };
}

for(const result of ['error','éxito'] as const)test(`Despacho SSR real: encabezado, callbacks y resultado persistente (${result})`,async()=>{
  const b=banco();await b.init();
  const encabezado=(html:string,drawer:boolean)=>{
    assert.equal((html.match(/<h1(?:\s|>)/g)??[]).length,1);assert.match(html,/Cola de despacho/);
    assert.match(html,/<a\b[^>]*href="\/studio\/despacho\/reglas"[^>]*>reglas<\/a>/);
    assert.equal(html.includes('role="dialog"'),drawer);
    if(drawer)assert.match(html,/<h2[^>]*>Crear orden de despacho<\/h2>/);
  };
  encabezado(b.render(),false);
  b.component('DispatchQueueTable').props.onToggle(paquete('NO_EXISTE'));
  b.render();assert.equal(b.component('DispatchQueueTable').props.selectedIds.size,0);
  b.component('DispatchQueueTable').props.onToggle(paquete('A'));
  b.render();b.component('DispatchQueueTable').props.onChangeShipped('A',99);
  b.render();assert.equal(b.component('DispatchQueueTable').props.shippedMap.get('A'),5);
  b.render();b.component('DispatchQueueTable').props.onChangeShipped('A',3);
  b.render();b.button('Crear OD').onClick();encabezado(b.render(),true);
  assert.match(b.query,/status=pendiente/);assert.match(b.query,/view=create-od/);
  assert.equal(b.component('CreateOdDrawer').props.shippedMap.get('A'),3);
  const fd=new FormData();fd.set('packages',JSON.stringify([{package_id:'A',boxes_shipped:3}]));
  const action=b.component('CreateOdDrawer').props.formAction(fd);
  encabezado(b.render(),true);assert.match(b.render(),/Creando orden de despacho/);
  // Cambio de selección por callbacks reales durante la petición: el aviso conserva A.
  b.component('DispatchQueueTable').props.onToggle(paquete('A'));
  b.render();b.component('DispatchQueueTable').props.onToggle(paquete('B'));
  b.render();b.resolve(result==='error'?{error:'RECHAZO_FICTICIO'}:{ok:true});await action;
  encabezado(b.render(),true);b.close();const closed=b.render();encabezado(closed,false);
  assert.match(closed,result==='error'?/RECHAZO_FICTICIO/:/Orden de despacho creada/);
  assert.equal((closed.match(/FICT-A: 3 cajas/g)??[]).length,1);
  assert.doesNotMatch(closed,/FICT-B: 3 cajas/);assert.equal(b.actionCalls,1);
  assert.equal(b.component('DispatchQueueTable').props.selectedIds.has('B'),true);
  const refresh=b.refresh;b.render();assert.equal(b.refresh,refresh);
  b.button('Crear OD').onClick();encabezado(b.render(),true);
  assert.equal(b.component('CreateOdDrawer').props.shippedMap.get('B'),5);
});

test('Despacho SSR: imports ajenos siguen cerrados tras admitir Link',async()=>{
  for(const importado of ['node:http','next/image','@/lib/db/otro','./fuente-no-autorizada','toString','constructor']) {
    await assert.rejects(banco(undefined,importado).init(),/Dependencia externa bloqueada|Fuente no autorizada/);
  }
});

test('Despacho SSR controles: duplicar o retirar el encabezado cambia el conteo real',async()=>{
  for(const [mutation,count] of [['duplicar',2],['retirar',0]] as const){
    const b=banco(mutation);await b.init();assert.equal((b.render().match(/<h1(?:\s|>)/g)??[]).length,count);
    b.component('DispatchQueueTable').props.onToggle(paquete('A'));b.render();b.button('Crear OD').onClick();
    assert.equal((b.render().match(/<h1(?:\s|>)/g)??[]).length,count);
  }
});
