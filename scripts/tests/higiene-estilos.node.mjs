import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import ts from 'typescript';
import { execFileSync } from 'node:child_process';
import { analizar, introducciones, extraerSitios, reagrupar, fuenteCanonica, digestConciliacion, huellaScannerCrudo, verificarObligaciones, validarModeloConciliacion, conciliarRepositorio } from '../qa/higiene-estilos.mjs';
const base = JSON.parse(fs.readFileSync(new URL('../qa/fixtures/higiene-estilos-base.json', import.meta.url)));
test('inventario real sin introducciones; las bajas no dan crédito', () => {
  const result = conciliarRepositorio(process.cwd());
  assert.equal(base.sites.length, 7646);
  const pendientes = result.obligations.filter(o => o.status !== 'PASO');
  assert.ok(!result.residual.length && !pendientes.length, JSON.stringify({
    rawSignatures: result.rawDelta.length,
    rawOccurrences: result.rawDelta.reduce((total, row) => total + row.count, 0),
    residualIncrements: result.residual.reduce((total, row) => total + row.excess, 0),
    activeCredits: result.activeCredits,
    obligations: result.obligations,
    byRoute: [...Map.groupBy(result.residual, row => row.file)]
      .map(([file, rows]) => [file, rows.reduce((sum, row) => sum + row.excess, 0)]),
  }));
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

const virtual = 'app/studio/fixture.tsx';
const byKey = key => (a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0;
const fixtureManifest = (before, current) => {
  const source = (path, text, historical = false) => ({
    path, sourceUtf8LfNoBomSha256: sha(text),
    ...(historical ? { gitBlob: crypto.createHash('sha1').update('blob ' + Buffer.byteLength(text) + '\0' + text).digest('hex'),
      gitPayloadSha256: sha(text), byteLength: Buffer.byteLength(text) } : {}),
  });
  const buckets = new Map();
  for (const [side, files] of [['historicalSites', before], ['expectedCurrentSites', current]]) {
    for (const [file, text] of Object.entries(files)) {
      for (const site of extraerSitios(file, text)) {
        const key = file + '|' + site.signature;
        if (!buckets.has(key)) buckets.set(key, { path: file, signature: site.signature,
          descriptor: { context: site.context, prop: site.prop, raw: site.raw }, historicalSites: [], expectedCurrentSites: [] });
        const bucket = buckets.get(key);
        const owner = site.owner;
        const selector = owner.kind === 'css' ? owner : {
          kind: 'jsx', tag: owner.tag, namedScope: owner.namedScopes.at(-1), containerTag: owner.containerTag,
          branches: owner.branches, attributeAstEquals: Object.fromEntries(Object.entries(owner.attributes).filter(([k]) => k !== 'style')),
          directTextEquals: owner.directText || null, descendantIds: [...new Set(owner.descendantIds)].sort(),
          descendantAttributes: owner.descendants.filter(child => child.tag === 'Aviso' && child.attributes.tono)
            .map(child => ({ tag: child.tag, attributeAstEquals: { tono: child.attributes.tono } })),
        };
        bucket[side].push({ siteId: side + '.' + site.signature + '.' + bucket[side].length, selector, anchor: site.anchor });
      }
    }
  }
  const manifest = { schemaVersion: 1, reviewed: {
    baselineDigest: 'a2460d2c0e1c2621504dbc7ffcf98c0c042e62475d5c09e605a704e66e96f567',
    historicalCommit: '60d2a7a14925731f7df15b242b6d98fda4b8ceb1', scannerProtocol: 'f9-sitios-v2', scannerSha256: huellaScannerCrudo(),
    historicalSources: Object.entries(before).map(([path, text]) => source(path, text, true)),
    currentSources: Object.entries(current).map(([path, text]) => source(path, text)),
    buckets: [...buckets.values()].map(b => ({ ...b, historicalCount: b.historicalSites.length, expectedCurrentCount: b.expectedCurrentSites.length })),
    retained: [], movements: [], functionalQuotas: [], obligations: [],
    evidence: [{ id: 'ficticio', decisionId: 'revision-ficticia', scenario: 'solo unidad', assertion: 'sitio exacto',
      result: 'PASO', evidenceSha256: sha('recibo ficticio'), paths: Object.keys(current).sort() }],
  } };
  const baseline = Object.entries(before).flatMap(([file, text]) => analizar(file, text));
  const sealed = () => {
    const copy = structuredClone(manifest);
    const model = copy.reviewed;
    for (const files of [model.historicalSources, model.currentSources]) files.sort(byKey(row => row.path));
    model.buckets.sort(byKey(row => row.path + '|' + row.signature));
    for (const bucket of model.buckets) {
      bucket.historicalSites.sort(byKey(row => row.siteId));
      bucket.expectedCurrentSites.sort(byKey(row => row.siteId));
    }
    model.retained.sort(byKey(row => [row.from.path, row.from.signature, row.from.siteId].join('|')));
    for (const rows of [model.movements, model.functionalQuotas, model.obligations, model.evidence]) rows.sort(byKey(row => row.id));
    return copy;
  };
  const fingerprint = () => digestConciliacion(sealed());
  const evaluate = (fileMap = current, expectedDigest = fingerprint(), text = JSON.stringify(sealed())) =>
    validarModeloConciliacion(text, { expectedDigest, baseline, read: file => fileMap[file],
      raw: Object.entries(fileMap).flatMap(([file, text]) => analizar(file, text)) });
  return { model: manifest.reviewed, baseline, evaluate, current, sealed, fingerprint };
};

const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const approval = { evidenceId: 'ficticio', decisionId: 'revision-ficticia' };

test('unidad F9: alias local directo válido se borra sin modelar valores', () => {
  const alias = 'type Unit<T> = {type:"leaf"; value:T} | {type:"parent"; children:T[]};';
  const source = 'function C(){\n' + alias + '\nreturn flag && <button style={{width:32}}/>\n}';
  const [site] = extraerSitios(virtual, source);
  assert.deepEqual(site.owner.unsupported, []);
  assert.deepEqual(site.owner.branches, [{ kind: 'and', expression: 'flag', arm: 'right' }]);
  const emit = text => ts.transpileModule(text, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.Preserve, removeComments: true,
  } }).outputText;
  assert.equal(emit(source), emit(source.replace(alias, '')));
  for (const statement of ['const alias=flag;', 'useEffect(()=>run(),[]);', 'state.value++;', 'const active=flag?left:right;']) {
    for (const type of ['', alias]) {
      const [probe] = extraerSitios(virtual, 'function C(){' + type + statement + 'return flag && <button style={{width:32}}/>}');
      assert.deepEqual(probe.owner.unsupported, []);
      assert.deepEqual(probe.owner.branches, site.owner.branches);
    }
  }
  // Describe elegibilidad sintáctica, no equivalencia de efectos o de ramas React.
});

test('unidad F9: quitar la aplicación del alias cambia la huella sellada', () => {
  const bytes = fs.readFileSync(new URL('../qa/higiene-estilos.mjs', import.meta.url), 'utf8');
  const invocation = '    if (aliasTipoLocalPrevio(statement)) continue;\n';
  assert.equal(bytes.split(invocation).length, 2);
  const mutant = bytes.replace(invocation, '');
  assert.notEqual(huellaScannerCrudo(Buffer.from(mutant)), huellaScannerCrudo(Buffer.from(bytes)));
  // El contraste de ejecución y SCANNER_HUELLA usa una sola copia externa en el banco.
});

test('unidad F9: alias no amplía preparación, otros flujos ni callbacks', () => {
  const alias = 'type Unit={x:number};';
  for (const [statement, error] of [
    ['if(flag){run()}', 'IfStatement previo'], ['for(const x of xs){run(x)}', 'ForOfStatement previo'],
    ['try{run()}finally{cleanup()}', 'TryStatement previo'], ['enum Unit {X}', 'EnumDeclaration previo'],
    ['namespace Unit {export const x=1}', 'ModuleDeclaration previo'], ['class Unit {}', 'ClassDeclaration previo'],
  ]) {
    const source = 'function C(){' + alias + statement + 'return <button style={{width:32}}/>}';
    assert.ok(extraerSitios(virtual, source)[0].owner.unsupported.includes(error), statement);
    const f = fixtureManifest({}, { [virtual]: source });
    assert.throws(() => f.evaluate(), /FLUJO_NO_MODELADO/);
  }
  const inGuard = 'function C(){if(flag){' + alias + 'return null;}return <button style={{width:32}}/>}';
  assert.ok(extraerSitios(virtual, inGuard)[0].owner.unsupported.includes('IfStatement previo'));
  const callback = 'function C(){' + alias + 'return wrap(()=> <button style={{width:32}}/>)}';
  assert.ok(extraerSitios(virtual, callback)[0].owner.unsupported.includes('CallExpression'));
  assert.throws(() => fixtureManifest({}, { [virtual]: callback }).evaluate(), /FLUJO_NO_MODELADO/);
});

test('unidad F9: alias rechaza modificadores, decoradores y sintaxis inválida', () => {
  for (const alias of ['export type Unit={x:number};', 'declare type Unit={x:number};',
    '@dec type Unit={x:number};', 'type Unit = ;', 'type Unit={x:number}; const broken = ;']) {
    const source = 'function C(){' + alias + 'return <button style={{width:32}}/>}';
    const [site] = extraerSitios(virtual, source);
    assert.ok(site.owner.unsupported.length, alias);
    assert.throws(() => fixtureManifest({}, { [virtual]: source }).evaluate(), /FLUJO_NO_MODELADO/);
  }
});

test('unidad F9: alias no permite cambiar guarda ni permutar anclas', () => {
  const source = 'function C(){type Unit={x:number};return flag && <button id="uno" style={{width:32}}/>}';
  const f = fixtureManifest({}, { [virtual]: source });
  assert.equal(f.evaluate().activeCredits, 0);
  sameCountNegative(f, virtual, text => text.replace('flag &&', 'other &&'), /ANCLA_HUERFANA/);
  const two = 'function C(){type Unit={x:number};return <><button id="uno" style={{width:32}}/><button id="dos" style={{width:32}}/></>}';
  const pair = fixtureManifest({}, { [virtual]: two });
  const sites = pair.model.buckets[0].expectedCurrentSites;
  [sites[0].anchor, sites[1].anchor] = [sites[1].anchor, sites[0].anchor];
  assert.throws(() => pair.evaluate(), /ANCLA_CADUCADA/);
});
const ref = (bucket, site) => ({ path: bucket.path, signature: bucket.signature, siteId: site.siteId });

function moveBetween(fixture, from, to) {
  const buckets = fixture.model.buckets;
  const old = buckets.find(b => b.historicalSites.includes(from));
  const current = buckets.find(b => b.expectedCurrentSites.includes(to));
  fixture.model.movements.push({ id: 'mov.' + fixture.model.movements.length, from: ref(old, from), to: ref(current, to), units: 1, ...approval });
}

function resealSources(fixture, changed) {
  for (const row of fixture.model.currentSources) row.sourceUtf8LfNoBomSha256 = sha(changed[row.path]);
}

function sameCountNegative(fixture, file, mutation, error, refreshAnchors = false) {
  const changed = { ...fixture.current, [file]: mutation(fixture.current[file]) };
  assert.notEqual(changed[file], fixture.current[file]);
  const ordered = text => analizar(file, text).sort((a, b) => a.signature.localeCompare(b.signature));
  assert.deepEqual(ordered(changed[file]), ordered(fixture.current[file]));
  // Se conserva el selector revisado. El sello ficticio cubre el nuevo archivo, para llegar al fallo de identidad.
  const { currentSources, buckets } = fixture.model;
  Object.assign(fixture.model, structuredClone({ currentSources, buckets }));
  resealSources(fixture, changed);
  if (refreshAnchors) {
    const altered = extraerSitios(file, changed[file]);
    for (const bucket of fixture.model.buckets.filter(b => b.path === file)) {
      assert.equal(bucket.expectedCurrentSites.length, 1);
      const [site] = altered.filter(s => s.signature === bucket.signature);
      bucket.expectedCurrentSites[0].anchor = site.anchor;
    }
  }
  try {
    assert.throws(() => fixture.evaluate(changed), error);
  } finally {
    Object.assign(fixture.model, { currentSources, buckets });
  }
}

test('unidad F9: Plan error/éxito rechaza canje con B=2, A vieja=0, A nueva=1', () => {
  const branch = (condition, name) => '{' + condition + ' && <div style={{marginBottom:12}}><Aviso tono="' + name + '"/></div>}';
  const before = 'function Plan(){return <form>' + branch('state.error', 'error') + branch('state.ok', 'exito') + '</form>}';
  const after = 'function Plan(){return <form><fieldset>' + branch('state.error', 'error') + '</fieldset></form>}';
  const f = fixtureManifest({ [virtual]: before }, { [virtual]: after });
  const [origin, target] = f.model.buckets;
  assert.deepEqual([origin.historicalCount, origin.expectedCurrentCount, target.expectedCurrentCount], [2, 0, 1]);
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  assert.equal(f.evaluate().activeCredits, 1);
  const seal = f.fingerprint();
  f.model.movements[0].from.siteId = origin.historicalSites[1].siteId;
  assert.throws(() => f.evaluate(f.current, seal), /AUTORIDAD_DIGEST/);
  f.model.movements[0].from.siteId = origin.historicalSites[0].siteId;
  sameCountNegative(f, virtual, x => x.replace('state.error', 'state.ok').replace('tono="error"', 'tono="exito"'), /ANCLA_HUERFANA/);
  sameCountNegative(f, virtual, x => x.replace('tono="error"', 'tono="exito"'), /ANCLA_HUERFANA/);
});


test('unidad F9: cambia if con firma, inventario y ancla idénticos', () => {
  const old = 'function A(){return <div id="caso" style={{gap:8}}/>}';
  const next = 'function B(){if(state.error)return <div id="caso" style={{gap:8}}/>;return null;}';
  const f = fixtureManifest({ [virtual]: old }, { [virtual]: next });
  const [origin, target] = f.model.buckets;
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  assert.equal(f.evaluate().activeCredits, 1);
  const swapped = next.replace('state.error', 'state.retry');
  assert.deepEqual(extraerSitios(virtual, swapped)[0].anchor, extraerSitios(virtual, next)[0].anchor);
  sameCountNegative(f, virtual, () => swapped, /ANCLA_HUERFANA/);
});

test('unidad F9: guarda externa cambiada conserva el sufijo y el ancla', () => {
  const old = 'function A(){return <div id="caso" style={{gap:8}}/>}';
  const next = 'function B(){return state.first && (state.error && <div id="caso" style={{gap:8}}/>)}';
  const f = fixtureManifest({ [virtual]: old }, { [virtual]: next });
  const [origin, target] = f.model.buckets;
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  assert.equal(f.evaluate().activeCredits, 1);
  const changed = next.replace('state.first', 'state.retry');
  assert.deepEqual(extraerSitios(virtual, changed)[0].anchor, extraerSitios(virtual, next)[0].anchor);
  sameCountNegative(f, virtual, () => changed, /ANCLA_HUERFANA/);
  target.expectedCurrentSites[0].selector.branches = target.expectedCurrentSites[0].selector.branches.slice(-1);
  assert.throws(() => f.evaluate(), /ANCLA_HUERFANA/);
});

test('unidad F9: modela else, guarda previa y envolturas explícitas, y cierra otros flujos', () => {
  const style = '<div id="caso" style={{gap:8}}/>';
  const old = 'function A(){return ' + style + '}';
  const sameContext = 'function B(){if(state.error)return null;return (' + style + ' as JSX.Element)}';
  const f = fixtureManifest({ [virtual]: old }, { [virtual]: sameContext });
  const [origin, target] = f.model.buckets;
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  assert.deepEqual(target.expectedCurrentSites[0].selector.branches, [{ kind: 'if', expression: 'state.error', arm: 'after-else' }]);
  assert.equal(f.evaluate().activeCredits, 1);
  sameCountNegative(f, virtual, x => x.replace('state.error', 'state.retry'), /ANCLA_HUERFANA/);

  const elseArm = 'function B(){if(state.error){return null}else{return (' + style + ')}}';
  const branch = fixtureManifest({ [virtual]: old }, { [virtual]: elseArm });
  const [left, right] = branch.model.buckets;
  moveBetween(branch, left.historicalSites[0], right.expectedCurrentSites[0]);
  assert.equal(right.expectedCurrentSites[0].selector.branches[0].arm, 'else');
  assert.equal(branch.evaluate().activeCredits, 1);

  for (const unmodeled of [
    'function B(){switch(state.error){case true:return ' + style + ';}}',
    'function B(){try{return ' + style + '}finally{cleanup()}}',
    'function B(){return flag || ' + style + '}',
    'function B(){if(flag){if(maybe())return null}return ' + style + '}',
    'function B(){if(flag){if(maybe())return null;return null}return ' + style + '}',
  ]) {
    sameCountNegative(f, virtual, () => unmodeled, /FLUJO_NO_MODELADO/);
  }

  const callback = 'function B(){return items.map(() => (' + style + '))}';
  const collection = fixtureManifest({}, { [virtual]: callback });
  assert.equal(collection.model.buckets[0].expectedCurrentSites[0].selector.branches.at(-1).kind, 'collection');
  assert.equal(collection.evaluate().residual[0].excess, 1);
  sameCountNegative(collection, virtual, x => x.replace('items.map', 'items.run'), /FLUJO_NO_MODELADO/);
});

test('unidad F9: esquema interno y orden preceden al digest y a los accesos de fuente', () => {
  const f = fixtureManifest({ [virtual]: 'function A(){return <div style={{gap:8}}/>}' },
    { [virtual]: 'function B(){return <div style={{gap:8}}/>}' });
  const [origin, target] = f.model.buckets;
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  const valid = f.sealed();
  const unreadable = {
    expectedDigest: '0'.repeat(64),
    get raw() { assert.fail('inventario abierto antes de validar el sello'); },
    get baseline() { assert.fail('baseline abierto antes de validar el sello'); },
    read() { assert.fail('fuente abierta antes de validar el sello'); },
  };
  const reject = (edit, reason) => {
    const candidate = structuredClone(valid);
    edit(candidate.reviewed);
    assert.throws(() => validarModeloConciliacion(JSON.stringify(candidate), unreadable), reason);
  };
  reject(model => { model.movements[0].to.alias = 'ficticio'; }, /ESQUEMA referencia al sitio/);
  reject(model => { model.buckets[0].historicalCount = '1'; }, /CONJUNTO_FORMA/);
  reject(model => { model.buckets.reverse(); }, /ORDEN_CANONICO conjuntos/);
  reject(model => { model.evidence[0].paths.push(virtual); }, /EVIDENCIA_INCOMPLETA/);
  const multiple = fixtureManifest({}, { [virtual]: 'function A(){return <main>'
    + '<div id="uno" style={{gap:8}}/><div id="dos" style={{gap:8}}/></main>}' }).sealed();
  multiple.reviewed.buckets[0].expectedCurrentSites.reverse();
  assert.throws(() => validarModeloConciliacion(JSON.stringify(multiple), unreadable), /ORDEN_CANONICO sitios actuales/);
  assert.throws(() => validarModeloConciliacion(JSON.stringify(valid), unreadable), /AUTORIDAD_DIGEST/);
});

test('unidad F9: scanner crudo alterado con misma etiqueta y sello previo válido', async () => {
  const f = fixtureManifest({}, { [virtual]: 'function A(){return <div style={{gap:8}}/>}' });
  const valid = f.sealed();
  const bytes = fs.readFileSync(new URL('../qa/higiene-estilos.mjs', import.meta.url), 'utf8');
  const scope = fs.mkdtempSync(path.join(os.tmpdir(), 'f9-huella-'));
  const link = path.join(scope, 'node_modules');
  const alteredPath = path.join(scope, 'scanner.mjs');
  const altered = bytes.replace('return \'radio\'', 'return \'otra familia\'');
  assert.notEqual(altered, bytes);
  assert.strictEqual(huellaScannerCrudo(Buffer.from(bytes.replace('const digestRevisado = null;', 'const digestRevisado = "ficticio";'))),
    valid.reviewed.scannerSha256);
  assert.notEqual(huellaScannerCrudo(Buffer.from(altered)), valid.reviewed.scannerSha256);
  fs.writeFileSync(alteredPath, altered);
  try {
    fs.symlinkSync(fs.realpathSync('node_modules'), link, process.platform === 'win32' ? 'junction' : 'dir');
    const scanner = await import(pathToFileURL(alteredPath));
    const options = {
      expectedDigest: digestConciliacion(valid),
      get raw() { assert.fail('inventario abierto con scanner incompatible'); },
      read() { assert.fail('fuente abierta con scanner incompatible'); },
    };
    assert.throws(() => scanner.validarModeloConciliacion(JSON.stringify(valid), options), /SCANNER_HUELLA f9-sitios-v2/);
  } finally {
    if (fs.existsSync(link)) {
      if (process.platform === 'win32') fs.rmdirSync(link);
      else fs.unlinkSync(link);
    }
    fs.unlinkSync(alteredPath);
    fs.rmdirSync(scope);
  }
  assert.equal(fs.existsSync(scope), false);
});

test('unidad F9: Datos conserva seis bajas históricas y solo acredita título y Notas', () => {
  const node = id => '<div style={{marginBottom:14}}><textarea id="' + id + '"/></div>';
  const old = 'function Datos(){return <form>' + ['titulo', 'notes', 'gps', 'peso', 'vehiculo', 'otro'].map(node).join('') + '</form>}';
  const next = 'function Datos(){return <form><fieldset>' + node('titulo') + node('notes') + '</fieldset></form>}';
  const f = fixtureManifest({ [virtual]: old }, { [virtual]: next });
  const [origin, target] = f.model.buckets;
  assert.deepEqual([origin.historicalCount, origin.expectedCurrentCount, target.expectedCurrentCount], [6, 0, 2]);
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  moveBetween(f, origin.historicalSites[1], target.expectedCurrentSites[1]);
  assert.equal(f.evaluate().activeCredits, 2);
  sameCountNegative(f, virtual, x => x.replace('id="notes"', 'id="gps"'), /ANCLA_HUERFANA/);
});

test('unidad F9: Asignar/Rastrear comparte clase y firma, no propietario ni rama', () => {
  const link = (branch, name, literal) => '{' + branch + ' && <Link className="studio-emb-rastrear" href="/ficticio" aria-label="' + name + '"'
    + (literal ? ' style={{minHeight:44}}' : '') + '>' + name + '</Link>}';
  const body = link('s.id && esSinCliente(s.client_markbox)', 'Asignar cliente', true) + link('s.id', 'Rastrear', false);
  const old = 'function GroupedTable(){return <span>' + body + '</span>}';
  const next = 'function GroupedTable(){return <td>' + body + '</td>}';
  const f = fixtureManifest({ [virtual]: old }, { [virtual]: next });
  const [origin, target] = f.model.buckets;
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  assert.equal(f.evaluate().activeCredits, 1);
  sameCountNegative(f, virtual, () => 'function GroupedTable(){return <td>'
    + link('s.id && esSinCliente(s.client_markbox)', 'Asignar cliente', false) + link('s.id', 'Rastrear', true) + '</td>}', /ANCLA_HUERFANA/);
});

test('unidad F9: duplicidad física, ancla ambigua, huérfana y cuota sobre traslado', () => {
  const fixture = () => {
    const f = fixtureManifest({ [virtual]: 'function A(){return <div id="uno" style={{gap:8}}/>}' },
      { [virtual]: 'function B(){return <main><div id="uno" style={{gap:8}}/><div id="dos" style={{gap:8}}/></main>}' });
    const [origin, target] = f.model.buckets;
    moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
    return { f, target };
  };
  {
    const { f, target } = fixture();
    assert.equal(f.evaluate().residual[0].excess, 1);
    target.expectedCurrentSites[0].selector.attributeAstEquals = {};
    assert.throws(() => f.evaluate(), /ANCLA_AMBIGUA/);
  }
  {
    const { f, target } = fixture();
    target.expectedCurrentSites[0].selector.attributeAstEquals.id = '"tres"';
    assert.throws(() => f.evaluate(), /ANCLA_HUERFANA/);
  }
  {
    const { f, target } = fixture();
    target.expectedCurrentSites[1].selector = structuredClone(target.expectedCurrentSites[0].selector);
    assert.throws(() => f.evaluate(), /SITIO_REAL_REPETIDO/);
  }
  {
    const { f, target } = fixture();
    f.model.functionalQuotas.push({ id: 'doble', to: ref(target, target.expectedCurrentSites[0]), units: 1,
      purpose: 'ficticio', groupId: null, ...approval });
    assert.throws(() => f.evaluate(), /DESTINO_YA_CONSUMIDO/);
  }
});

test('unidad F9: impide reencadenar un alta y permite una baja histórica distinta', () => {
  const node = (owner, id) => 'function ' + owner + '(){return <div id="' + id + '" style={{gap:8}}/>}';
  for (const same of [true, false]) {
    const f = fixtureManifest({ [virtual]: node('A', 'a') + node('B', 'b') },
      { [virtual]: node('B', same ? 'b' : 'alta-b') + node('C', 'c') });
    const [a, b, c] = f.model.buckets;
    moveBetween(f, a.historicalSites[0], b.expectedCurrentSites[0]);
    moveBetween(f, b.historicalSites[0], c.expectedCurrentSites[0]);
    if (same) assert.throws(() => f.evaluate(), /REENCADENAMIENTO/);
    else assert.equal(f.evaluate().activeCredits, 2);
  }
});

test('unidad F9: retenidos explícitos y ciclos entre bajas históricas reales', () => {
  const node = (owner, id) => 'function ' + owner + '(){return <div id="' + id + '" style={{gap:8}}/>}';
  const f = fixtureManifest({ [virtual]: node('A', 'a') + node('B', 'b') },
    { [virtual]: node('A', 'a') + node('B', 'b-nuevo') });
  const [a, b] = f.model.buckets;
  f.model.retained.push({ from: ref(a, a.historicalSites[0]), to: ref(a, a.expectedCurrentSites[0]) });
  assert.equal(f.evaluate().residual[0].excess, 1);
  moveBetween(f, b.historicalSites[0], a.expectedCurrentSites[0]);
  assert.throws(() => f.evaluate(), /DESTINO_YA_CONSUMIDO/);
  f.model.movements.pop();
  f.model.retained.pop();
  assert.throws(() => f.evaluate(), /BAJA_NO_ACREDITADA/);

  const cycle = fixtureManifest({ [virtual]: node('A', 'a') + node('B', 'b') },
    { [virtual]: node('A', 'alta-a') + node('B', 'alta-b') });
  const [left, right] = cycle.model.buckets;
  moveBetween(cycle, left.historicalSites[0], right.expectedCurrentSites[0]);
  moveBetween(cycle, right.historicalSites[0], left.expectedCurrentSites[0]);
  assert.throws(() => cycle.evaluate(), /CICLO_TRASLADO/);
  cycle.model.movements.splice(1);
  cycle.model.movements[0].to = ref(left, left.expectedCurrentSites[0]);
  assert.throws(() => cycle.evaluate(), /AUTOARISTA/);
});

test('unidad F9: entradas estrictas, digest ajeno, caducidad y cuentas nuevas', () => {
  const old = 'function A(){return <div id="original" style={{gap:8}}/>}';
  const next = 'function B(){return <div id="destino" style={{gap:8}}/>}';
  const f = fixtureManifest({ [virtual]: old }, { [virtual]: next });
  const [a,b] = f.model.buckets;
  moveBetween(f, a.historicalSites[0], b.expectedCurrentSites[0]);
  assert.equal(f.evaluate().activeCredits, 1);
  assert.throws(() => f.evaluate(f.current, null), /AUTORIDAD_DIGEST/);
  const seal = f.fingerprint();
  a.historicalSites[0].anchor.fragmentSha256 = sha('huella autocertificada');
  assert.throws(() => f.evaluate(f.current, seal), /AUTORIDAD_DIGEST/);
  assert.throws(() => f.evaluate(f.current, seal, '{"schemaVersion":1,"\\u0073chemaVersion":1,"reviewed":null}'), /CLAVE_DUPLICADA/);
  assert.throws(() => f.evaluate(f.current, seal, '{"schemaVersion":1,"reviewed":null,"expectedDigest":"ficticio"}'), /ESQUEMA manifiesto/);
  assert.throws(() => f.evaluate({ [virtual]: next + '\n// cambio' }), /FUENTE_CADUCADA/);
  assert.equal(f.evaluate({ ...f.current, 'app/studio/otra.tsx': 'const a=<div style={{gap:3}}/>' }).residual[0].excess, 1);
  assert.throws(() => f.evaluate({ [virtual]: old + next }), /FUENTE_CADUCADA/);
  const withOriginal = { [virtual]: old + next };
  resealSources(f, withOriginal);
  assert.throws(() => f.evaluate(withOriginal), /CONJUNTO_ACTUAL_INCOMPLETO/);
  assert.equal(fuenteCanonica(Buffer.from('\uFEFFuno\r\ndos\n')), 'uno\ndos\n');
  assert.throws(() => fuenteCanonica(Buffer.from('uno\rdos')), /FUENTE_CODIFICACION/);
  assert.throws(() => fuenteCanonica(Uint8Array.of(0xc3)), /encoded data/);
});


const searchFile = 'app/studio/_components/wiring/GlobalSearchModal.tsx';
const cssFile = 'app/studio/(app)/_components/OperacionCargando.module.css';
const skeletonFile = 'app/studio/(app)/_components/EsqueletoOperacion.tsx';

test('unidad F9: GlobalSearch exige simultáneamente wrapper y footer con delta crudo cero', () => {
  const text = fuenteCanonica(fs.readFileSync(searchFile));
  const wrapperConToken = '{searchError && (\n          <div style={{ padding: "var(--s-2) var(--s-4)" }}>';
  assert.ok(text.includes(wrapperConToken));
  const f = fixtureManifest({ [searchFile]: text }, { [searchFile]: text });
  // El sellado admisible cubre las fuentes de la obligación, no inventa cuotas para el literal.
  f.model.buckets = [];
  f.model.obligations.push({ id: 'globalsearch.dos-anclas', ...approval });
  assert.equal(f.evaluate().obligations[0].status, 'PASO');
  sameCountNegative(f, searchFile, x => x.replace('padding: "8px 18px"', 'padding: "var(--s-2) var(--s-4)"')
    .replace(wrapperConToken,
      '{searchError && (\n          <div style={{ padding: "8px 18px" }}>'), /GLOBAL_SEARCH_FOOTER/);
  assert.equal(verificarObligaciones(file => file === searchFile ? text : '')[0].status, 'PENDIENTE');
});

test('unidad F9: srOnly exige regla, consumidor y cuatro cuotas indivisibles', () => {
  const current = { [cssFile]: fs.readFileSync(cssFile, 'utf8'), [skeletonFile]: fs.readFileSync(skeletonFile, 'utf8') };
  const f = fixtureManifest({}, current);
  f.model.buckets = f.model.buckets.filter(b => b.path === cssFile && b.descriptor.context === '.srOnly|');
  assert.equal(f.model.buckets.length, 4);
  for (const b of f.model.buckets) f.model.functionalQuotas.push({
    id: 'sr.' + b.descriptor.prop, to: ref(b, b.expectedCurrentSites[0]), units: 1, purpose: 'prueba de recorte indivisible',
    groupId: 'carga.srOnly', ...approval,
  });
  f.model.obligations.push({ id: 'carga.srOnly', ...approval });
  assert.equal(f.evaluate().obligations[1].status, 'PASO');
  assert.equal(f.evaluate().activeCredits, 4);
  const wrapped = { ...current, [skeletonFile]: current[skeletonFile]
    .replace('    </section>\n  );\n}', '    </section> as React.JSX.Element\n  );\n}') };
  assert.notEqual(wrapped[skeletonFile], current[skeletonFile]);
  assert.deepEqual(analizar(skeletonFile, wrapped[skeletonFile]), analizar(skeletonFile, current[skeletonFile]));
  const currentSources = structuredClone(f.model.currentSources);
  resealSources(f, wrapped);
  assert.equal(f.evaluate(wrapped).activeCredits, 4);
  f.model.currentSources = currentSources;
  sameCountNegative(f, skeletonFile, x => x.replace('  return (', '  const seccion = (')
    .replace('    </section>\n  );\n}', '    </section>\n  );\n  return null;\n}'), /SR_ONLY_CONSUMIDOR/);
  sameCountNegative(f, skeletonFile, x => x.replace('  return (',
    '  const styles = { root: "", srOnly: "", structure: "" };\n  return ('), /SR_ONLY_CONSUMIDOR/);
  sameCountNegative(f, skeletonFile, x => x.replace('</section>',
    '<div aria-hidden="true" className={styles.structure} /></section>'), /SR_ONLY_CONSUMIDOR/);
  sameCountNegative(f, skeletonFile, x => x + '\nfunction EsqueletoOperacion() { return null; }', /ANCLA_AMBIGUA/);
  const last = f.model.functionalQuotas.pop();
  assert.throws(() => f.evaluate(), /SR_ONLY_GRUPO_INCOMPLETO/);
  f.model.functionalQuotas.push(last);
  sameCountNegative(f, cssFile, x => x.replace('clip-path: inset(50%); ', ''), /SR_ONLY_REGLA/, true);
  sameCountNegative(f, cssFile, x => x.replace('.srOnly { position: absolute;', '.srOnly { position: relative;'), /SR_ONLY_REGLA/, true);
  sameCountNegative(f, skeletonFile, x => x.replace('} role="status"', '}').replace('aria-hidden="true" className={styles.structure}',
    'aria-hidden="true" role="status" className={styles.structure}'), /SR_ONLY_CONSUMIDOR/);
  sameCountNegative(f, skeletonFile, x => x.replace('className={styles.srOnly} role="status"', 'role="status"')
    .replace('aria-hidden="true" className={styles.structure}', 'aria-hidden="true" className={styles.srOnly}'), /SR_ONLY_CONSUMIDOR/);
});

for (const [panel, signature, count] of [
  ['ShipmentPlanPanel', 'd084e1a87cf262f73f12b755', 1],
  ['ShipmentDataPanel', '6cfdd6e99349c1b089e170e1', 2],
]) {
  test('unidad F9: admite los destinos reales de ' + panel, () => {
    const file = 'app/studio/(app)/tracking/[id]/_components/' + panel + '.tsx';
    const source = fuenteCanonica(fs.readFileSync(file));
    const f = fixtureManifest({}, { [file]: source });
    f.model.buckets = f.model.buckets.filter(row => row.path === file && row.signature === signature);
    const [bucket] = f.model.buckets;
    assert.equal(bucket.expectedCurrentCount, count);
    const owners = bucket.expectedCurrentSites.map(site => site.selector);
    if (count === 1) {
      assert.deepEqual(owners[0].descendantAttributes, [{ tag: 'Aviso', attributeAstEquals: { tono: '"error"' } }]);
      assert.ok(owners[0].branches.some(branch => branch.expression === 'state.error'));
    } else {
      assert.equal(owners.filter(owner => owner.directTextEquals === 'Datos del envío').length, 1);
      assert.equal(owners.filter(owner => owner.descendantIds.includes('"notes"')).length, 1);
    }
    for (const [i, site] of bucket.expectedCurrentSites.entries()) {
      f.model.functionalQuotas.push({ id: 'admisibilidad.' + i, to: ref(bucket, site), units: 1,
        purpose: 'prueba ficticia de identidad', groupId: null, ...approval });
    }
    assert.equal(f.evaluate().activeCredits, count);
    for (const owner of owners) {
      assert.ok(owner.branches.some(branch => branch.kind === 'if'
        && branch.expression === '!canEdit' && branch.arm === 'after-else'));
    }
    sameCountNegative(f, file, x => x.replace('if (!canEdit) {', 'if (!canShip) {'), /ANCLA_HUERFANA/);
    sameCountNegative(f, file, x => {
      const guard = x.indexOf('if (!canEdit) {');
      const end = x.indexOf('    return (', guard);
      assert.ok(guard >= 0 && end > guard);
      return x.slice(0, end) + x.slice(end).replace('    return (', '    if (canContinue) return (');
    }, /FLUJO_NO_MODELADO.*IfStatement previo/);
  });
}

test('unidad F9: tipo de rama histórica se valida antes del digest y la lectura', () => {
  const historical = 'function A(){if(ok)return <div style={{gap:8}}/>;return null}';
  const current = 'function B(){return <div style={{gap:8}}/>}';
  const f = fixtureManifest({ [virtual]: historical }, { [virtual]: current });
  const [origin, target] = f.model.buckets;
  moveBetween(f, origin.historicalSites[0], target.expectedCurrentSites[0]);
  assert.equal(f.evaluate().activeCredits, 1);
  const manifest = f.sealed();
  const branch = manifest.reviewed.buckets.find(bucket => bucket.historicalCount).historicalSites[0].selector.branches[0];
  assert.deepEqual(branch, { kind: 'if', expression: 'ok', arm: 'then' });
  branch.kind = ['if'];
  const unreadable = {
    expectedDigest: '0'.repeat(64),
    get raw() { assert.fail('inventario abierto antes de validar el esquema'); },
    get baseline() { assert.fail('baseline abierto antes de validar el esquema'); },
    read() { assert.fail('fuente abierta antes de validar el esquema'); },
  };
  assert.throws(() => validarModeloConciliacion(JSON.stringify(manifest), unreadable), /SELECTOR_RAMA/);
});

function comprobarIntervaloFooter(source, useSpan) {
  const ast = ts.createSourceFile(searchFile, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hints = ['chrome.search.kbd_navigate', 'chrome.search.kbd_select', 'chrome.search.kbd_toggle'];
  const candidatos = [];

  function visitar(node) {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(ast) === 'div') {
      const attrs = node.openingElement.attributes.properties;
      const style = attrs.find(attr => ts.isJsxAttribute(attr) && attr.name.getText(ast) === 'style')?.initializer;
      const objeto = style && ts.isJsxExpression(style) && style.expression;
      const borde = objeto && ts.isObjectLiteralExpression(objeto) && objeto.properties.some(prop =>
        ts.isPropertyAssignment(prop) && prop.name.getText(ast) === 'borderTop'
        && ts.isStringLiteral(prop.initializer) && prop.initializer.text === '1px solid var(--border)');
      if (borde) {
        const spans = node.children.filter(child => ts.isJsxElement(child) && child.openingElement.tagName.getText(ast) === 'span');
        const clavesPorSpan = spans.map(span => span.children.filter(ts.isJsxExpression).map(child => child.expression)
          .filter(expr => expr && ts.isCallExpression(expr) && ts.isIdentifier(expr.expression)
            && expr.expression.text === 't' && expr.arguments.length === 1 && ts.isStringLiteral(expr.arguments[0]))
          .map(call => call.arguments[0].text));
        if (hints.every(hint => clavesPorSpan.some(claves => claves.length === 1 && claves[0] === hint))) {
          candidatos.push(node);
        }
      }
    }
    ts.forEachChild(node, visitar);
  }
  visitar(ast);
  assert.equal(candidatos.length, 1, 'Se esperaba un footer con borde superior y los tres hints directos');
  const [footer] = candidatos;
  const intervalo = node => [node.getStart(ast), node.getEnd()].map(pos => Buffer.byteLength(source.slice(0, pos), 'utf8'));
  const esperado = intervalo(footer);
  const comprobar = span => assert.deepEqual(span, esperado);
  comprobar(useSpan);

  const dialogo = ts.findAncestor(footer.parent, node => ts.isJsxElement(node)
    && node.openingElement.attributes.properties.some(attr => ts.isJsxAttribute(attr)
      && attr.name.getText(ast) === 'role' && attr.initializer && ts.isStringLiteral(attr.initializer)
      && attr.initializer.text === 'dialog'));
  assert.ok(dialogo);
  assert.ok(hints.every(hint => dialogo.getText(ast).includes(hint)));
  assert.throws(() => comprobar(intervalo(dialogo)), { code: 'ERR_ASSERTION' });
}

test('unidad F9: la extracción real reagrupa sin cambiar las firmas crudas', () => {
  const checks = [
    ['app/studio/(app)/embarques/_components/EmbarquesClient.tsx', '7355921183df8b94c237598a', 1],
    ['app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel.tsx', 'd084e1a87cf262f73f12b755', 1],
    ['app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx', '6cfdd6e99349c1b089e170e1', 2],
    [searchFile, '3cf7ce54c9167bcbe84dd5d2', 1],
    [cssFile, 'ae69a1f6f633589563166104', 1],
  ];
  for (const [file, signature, count] of checks) {
    const source = fuenteCanonica(fs.readFileSync(file));
    const sites = extraerSitios(file, source);
    assert.deepEqual(reagrupar(sites), analizar(file, source));
    const matching = sites.filter(s => s.signature === signature);
    assert.equal(matching.length, count);
    if (file === searchFile) {
      const [footer] = matching;
      assert.equal(footer.prop, 'padding');
      assert.equal(footer.raw, '8px 18px');
      comprobarIntervaloFooter(source, footer.anchor.useSpan);
    }
    if (file.includes('EmbarquesClient')) {
      assert.equal(matching[0].owner.directText, 'Asignar cliente');
      assert.ok(matching[0].owner.branches.some(b => b.expression.includes('esSinCliente(s.client_markbox)')));
    }
    if (file.includes('ShipmentPlan')) {
      assert.ok(matching[0].owner.branches.some(b => b.expression === 'state.error'));
    }
    if (file.includes('ShipmentData')) {
      assert.ok(matching.some(s => s.owner.directText === 'Datos del envío'));
      assert.ok(matching.some(s => s.owner.descendantIds.includes('"notes"')));
    }
  }
});
