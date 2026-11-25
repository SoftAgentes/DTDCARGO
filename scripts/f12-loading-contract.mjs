import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const root = 'app/studio/(app)';
const inventory = JSON.parse(fs.readFileSync('scripts/fixtures/f12-rutas.json', 'utf8'));
const read = file => fs.readFileSync(file, 'utf8');
const componentPath = `${root}/_components/EsqueletoOperacion.tsx`;
const cssPath = `${root}/_components/OperacionCargando.module.css`;

function validate(entries, reader = read) {
  assert.equal(entries.length, 27, 'Piso congelado de rutas y alias de entrada');
  assert.equal(entries.filter(e => e.loading && e.shape !== 'redirect').length, 17, 'Piso de contenido');
  const modules = ['dashboard','embarques','tracking','clientes','cn','cobranzas','facturacion','crm'];
  const actual = modules.flatMap(module => fs.readdirSync(`${root}/${module}`, { recursive: true })
    .filter(file => path.basename(file) === 'page.tsx').map(file => `${root}/${module}/${file.replaceAll('\\', '/')}`));
  actual.push(`${root}/page.tsx`, `${root}/resumen/page.tsx`);
  assert.deepEqual(entries.map(e => e.page).sort(), actual.sort(), 'Toda página real clasificada');
  for (const entry of entries) {
    if (!entry.loading) {
      if (entry.shape === 'redirect') {
        assert.ok(['', 'resumen'].includes(entry.segment));
        assert.ok(reader(entry.page).includes(`redirect("${entry.destination}")`));
        continue;
      }
      assert.ok(['empty-slot','intercepted-slot'].includes(entry.shape));
      assert.ok(entry.page.includes('/@ficha/'));
      continue;
    }
    const source = reader(entry.loading);
    if (entry.shape === 'redirect') { assert.match(source, /return null/); continue; }
    assert.match(source, /OperacionCargando/);
    assert.ok(source.includes(`forma="${entry.shape}"`), `Forma de ${entry.segment}`);
    assert.doesNotMatch(source, /role=|tabIndex|autoFocus|useEffect|setTimeout|fetch\(|createClient|key=/);
  }
  const component = reader(componentPath), css = reader(cssPath);
  assert.match(reader(`${root}/layout.tsx`), /<PresentacionCarga>\{children\}<\/PresentacionCarga>/);
  for(const moduleName of ['clientes','embarques']){
    assert.match(reader(`${root}/${moduleName}/@ficha/loading.tsx`),/return null/);
    assert.match(reader(`${root}/${moduleName}/layout.tsx`),/\{children\}\{ficha\}/);
  }
  assert.equal((component.match(/role="status"/g) ?? []).length, 1, 'Un anuncio local');
  assert.match(component, /aria-busy="true"/);
  assert.match(component, /aria-hidden="true"/);
  assert.doesNotMatch(component, /<button|<input|tabIndex|autoFocus|\.focus\(|role="progressbar"|aria-live=/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /animation:\s*(?!none)[\w-]+|#[0-9a-f]{3,8}\b|rgba?\(/i);
}

test('piso de 27 rutas y 17 cargas con forma y accesibilidad', () => validate(inventory.entries));
test('mutante: omitir una ruta falla', () => assert.throws(() => validate(inventory.entries.slice(1))));
test('mutante: fallback de detalle con forma de lista falla', () => assert.throws(() => validate(inventory.entries, file => file.endsWith('tracking/[id]/loading.tsx') ? read(file).replace('"detail"','"list"') : read(file))));
test('mutantes: controles de foco y anuncios duplicados fallan', () => {
  for (const mutant of ['<button>Esperar</button>', '<span role="status">Cargando</span>']) {
    assert.throws(() => validate(inventory.entries, file => file === componentPath ? read(file) + mutant : read(file)));
  }
});
test('mutante: retirar reduced motion falla', () => assert.throws(() => validate(inventory.entries, file => file === cssPath ? read(file).replace('prefers-reduced-motion','unsupported-motion') : read(file))));
test('mutante: retirar el ámbito de presentación falla', () => assert.throws(() => validate(inventory.entries, file => file === `${root}/layout.tsx` ? read(file).replaceAll('PresentacionCarga','Fragment') : read(file))));
test('mutante: skeleton de listado en el slot vacío falla', () => assert.throws(() => validate(inventory.entries, file => file.endsWith('clientes/@ficha/loading.tsx') ? 'return <OperacionCargando />;' : read(file))));

if(process.env.F12_NATIVE_RECEIPT){
  const receipt=JSON.parse(read(process.env.F12_NATIVE_RECEIPT));
  const fast=receipt.results.filter(result=>result.painted);
  function validateDuration(samples){
    const first=samples.find(sample=>sample.visible);
    const removed=first?samples.find(sample=>sample.at>first.at&&!sample.visible):null;
    assert.ok(first&&removed,'Piso de aparición y retiro observados');
    assert.ok(removed.at-first.at>=180,'Duración hasta retiro, no hasta última mutación visible');
  }
  test('recibo Next pintado: matriz y positivos por ancho/movimiento',()=>{
    assert.ok(fast.length>=16,'Matriz de carga y navegación');
    for(const width of [390,1280])for(const motion of ['reduce','no-preference']){
      for(const delay of [0,80,240])assert.ok(fast.some(result=>result.width===width&&result.motion===motion&&result.delay===delay&&result.phase==='ssr'));
      const positive=fast.find(result=>result.width===width&&result.motion===motion&&result.phase==='navigation');
      assert.ok(positive,'Piso de navegación hidratada');validateDuration(positive.painted);
    }
    for(const result of fast)if(result.painted.some(sample=>sample.visible))validateDuration(result.painted);
  });
  test('mutante: destello pintado de 20ms falla',()=>assert.throws(()=>validateDuration([{at:10,visible:true},{at:30,visible:false}])));
}
