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
  const sites = analizar('a.tsx', 'const s={borderRadius:3, width:30, padding:0, height:"50%"}; const a=<div style={{gap:calc(), fontSize:"var(--text)"}}/>');
  assert.deepEqual(sites.map(s => s.classification), ['pendiente de adopcion', 'geometria funcional por revisar', 'cero', 'porcentaje']);
  assert.equal(analizar('a.tsx', '// borderRadius:3\nconst a="padding:3"').length, 0);
});
test('siete sustituciones exactas y ninguna otra edición de producto', () => {
  let changes = 0;
  for (const name of ['AgendaView','CalendarClient','CalendarLegend','EventChip','MonthView','UpcomingHolidaysCard']) {
    const file = `app/studio/(app)/calendario/_components/${name}.tsx`;
    const original = execFileSync('git', ['show', `${base.base}:${file}`], { encoding: 'utf8' });
    const expected = original.replace(/borderRadius: (3|10)(?=,)/g, (_, n) => { changes++; return `borderRadius: "var(--r-${n === '3' ? 'xs' : 'lg'})"`; });
    assert.equal(fs.readFileSync(file, 'utf8').replaceAll('\r\n','\n'), expected.replaceAll('\r\n','\n'));
  }
  assert.equal(changes, 7);
});
test('CSS real: tokens invariantes en temas y densidades, sin override compartido', () => {
  const files = execFileSync('git', ['ls-files', '--', 'app/studio'], { encoding: 'utf8' }).trim().split('\n').filter(f => f.endsWith('.css'));
  const declarations = files.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/--r-(xs|lg)\s*:\s*([^;}]+)/g)].map(m => [f,m[1],m[2].trim()]));
  assert.deepEqual(declarations, [['app/studio/tokens.css','xs','3px'],['app/studio/tokens.css','lg','10px']]);
  const moduleFiles = execFileSync('git',['ls-files','--','app/studio/(app)/calendario'],{encoding:'utf8'}).trim().split('\n');
  for (const f of moduleFiles) assert.doesNotMatch(fs.readFileSync(f,'utf8'), /["']?--r-(xs|lg)["']?\s*:/);
});
