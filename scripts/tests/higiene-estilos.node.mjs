import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { analizar, inventario, introducciones } from '../qa/higiene-estilos.mjs';
const base = JSON.parse(fs.readFileSync(new URL('../qa/fixtures/higiene-estilos-base.json', import.meta.url)));
test('inventario real sin introducciones; las bajas no dan crédito', () => {
  assert.deepEqual(introducciones(inventario(process.cwd()), base.sites), []);
  assert.ok(base.sites.length > 1000);
});
test('mutantes: alta compensada, duplicado, cambio de valor y CSS', () => {
  const file = 'a.tsx';
  const a = 'const a=<div style={{borderRadius: 8, padding: 12}}/>;';
  const b = analizar(file, a);
  for (const source of [a.replace('8', '9'), a + a.replace('const a', 'const b'), a.replace('padding: 12', 'gap: 12')]) assert.ok(introducciones(analizar(file, source), b).length);
  assert.deepEqual(introducciones(analizar(file, '\n// comentario\n' + a), b), []);
  assert.equal(analizar('a.css', '.a { border-radius: 3px; margin: 0; width: 50%; height: 30px }').length, 4);
  assert.ok(introducciones(analizar('a.css', '.b {border-radius:3px}'), analizar('a.css', '.a {border-radius:3px}')).length);
});
test('muestra de exclusiones y estilos compartidos', () => {
  const sites = analizar('a.tsx', 'const s={borderRadius:3, width:30, padding:0, height:"50%"}; const a=<div style={s}/>; const b=<div style={{gap:calc(), fontSize:"var(--text)"}}/>');
  assert.deepEqual(sites.map(s => s.classification), ['pendiente de adopcion', 'geometria funcional por revisar', 'cero', 'porcentaje']);
  assert.equal(analizar('a.tsx', '// borderRadius:3\nconst a="padding:3"').length, 0);
});
test('piloto: usos semanticos de tokens sin congelar copy ni archivos', () => {
  for (const [name, xs, lg] of [['AgendaView',0,1],['CalendarClient',0,1],['CalendarLegend',1,0],['EventChip',1,0],['MonthView',1,1],['UpcomingHolidaysCard',0,1]]) {
    const source = fs.readFileSync(`app/studio/(app)/calendario/_components/${name}.tsx`,'utf8');
    const check = text => {
      // El analizador reconoce ?nicamente objetos enlazados a style JSX.
      const literals = analizar(name+'.tsx',text,{tokens:true}).filter(s => s.prop === 'borderRadius');
      assert.ok(!literals.some(s => ['3','10'].includes(s.raw)));
      assert.equal(literals.filter(s=>s.raw === "var(--r-xs)").reduce((n,s)=>n+s.count,0),xs);
      assert.equal(literals.filter(s=>s.raw === "var(--r-lg)").reduce((n,s)=>n+s.count,0),lg);
    };
    check(source);
    check(source.replace(/Festivos/g,'D?as especiales') + '\n// copy nuevo');
  }
});

test('CSS real: tokens invariantes en temas y densidades, sin override compartido', () => {
  const files = execFileSync('git', ['ls-files', '--', 'app/studio'], { encoding: 'utf8' }).trim().split('\n').filter(f => f.endsWith('.css'));
  const declarations = files.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/--r-(xs|lg)\s*:\s*([^;}]+)/g)].map(m => [f,m[1],m[2].trim()]));
  assert.deepEqual(declarations, [['app/studio/tokens.css','xs','3px'],['app/studio/tokens.css','lg','10px']]);
  const moduleFiles = execFileSync('git',['ls-files','--','app/studio/(app)/calendario'],{encoding:'utf8'}).trim().split('\n');
  for (const f of moduleFiles) assert.doesNotMatch(fs.readFileSync(f,'utf8'), /["']?--r-(xs|lg)["']?\s*:/);
});

test('revision: vecinos/copy no cambian firma y bajas no crean altas', () => {
  const a='function A(){return <div style={{borderRadius:8,padding:12}}>Texto</div>}';
  const b=analizar('a.tsx',a);
  for(const text of [a.replace('padding:12','padding:"var(--s-3)"'),a.replace('padding:12','padding:12,color:"red"'),a.replace('Texto','Otro texto'), '\n// comentario\n'+a]) assert.deepEqual(introducciones(analizar('a.tsx',text),b),[]);
  assert.equal(analizar('a.tsx',a.replace('padding:12','padding:"var(--s-3)"')).length,1);
});
test('revision: movimiento entre componentes y multiplicidad por contenedor', () => {
  const a='function A(){return <div style={{borderRadius:8,padding:12}}/>} function B(){return <div/>}';
  const b='function A(){return <div/>} function B(){return <div style={{borderRadius:8,padding:12}}/>}';
  assert.equal(introducciones(analizar('a.tsx',b),analizar('a.tsx',a)).length,2);
  const arrow = 'const A=()=> <div style={{padding:2}}/>;const B=()=> <div/>;';
  assert.equal(introducciones(analizar('a.tsx',arrow.replace('const A','const C')),analizar('a.tsx',arrow)).length,1);
  const cls = 'class A {render(){return <div style={{padding:2}}/>}}';
  assert.equal(introducciones(analizar('a.tsx',cls.replace('class A','class B')),analizar('a.tsx',cls)).length,1);
  const one='function A(){return <main><div style={{borderRadius:8}}/></main>}';
  const two=one.replace('</main>','<div style={{borderRadius:8}}/></main>');
  assert.equal(introducciones(analizar('a.tsx',two),analizar('a.tsx',one))[0].count,2);
});
test('revision: decimales CSS, datos excluidos y bindings reales con shadowing', () => {
  assert.equal(analizar('a.css','.a{padding:.5rem; margin:-.5em}').length,2);
  assert.deepEqual(introducciones(analizar('a.css','.a {padding: /* nota */ .5rem}'),analizar('a.css','.a{padding:.5rem}')),[]);
  const source='const datos={width:30,padding:90}; const s={borderRadius:3}; function A(){ const s={borderRadius:8};return <div style={s}/> } function B(){return <div style={{...s,padding:2}}/>}';
  const sites=analizar('a.tsx',source);
  assert.deepEqual(sites.map(s=>s.raw),['8','3','2']);
  assert.deepEqual(sites.map(s=>s.context),['A|jsx:div','B|jsx:div','B|jsx:div']);
  assert.equal(analizar('a.tsx','const s={foo:{padding:2}};function A(){return <div style={s.foo}/>}')[0].raw,'2');
  assert.equal(analizar('a.tsx','const s={padding:2};const t=s;function A(){return <div style={t}/>}').length,1);
  assert.equal(analizar('a.tsx','const s={...s};function A(){return <div style={s}/>}').length,0);
});
