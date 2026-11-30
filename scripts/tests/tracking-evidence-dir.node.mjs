import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {test} from 'node:test';
import {discoverHarnessTests} from './run-harness.mjs';

test('el destino automático es exclusivo y el explícito se conserva', () => {
  assert.ok(discoverHarnessTests().some(file=>file.endsWith('tracking-evidence-dir.node.mjs')));
  const source=fs.readFileSync(new URL('../fixtures/tracking-edicion-producto-build.mjs',import.meta.url),'utf8');
  const start=source.indexOf('const explicitDir=');
  const end=source.indexOf('const consumerDir=',start);
  assert.ok(start>=0 && end>start);
  const parent=fs.mkdtempSync(path.join(tmpdir(),'tracking-rutas-test-'));
  const resolve=env=>vm.runInNewContext(source.slice(start,end)+'\ndir;',{
    fs,path,tmpdir:()=>parent,process:{env},console:{log(){}},
  });
  try {
    const first=resolve({});
    fs.writeFileSync(path.join(first,'recibo.txt'),'sellado');
    const second=resolve({});
    assert.notEqual(first,second);
    assert.equal(fs.readFileSync(path.join(first,'recibo.txt'),'utf8'),'sellado');
    for(const env of [{TRACKING_EVIDENCE_DIR:''},{TRACKING_EVIDENCE_DIR:'   '},{LOCALAPPDATA:parent}]) {
      const actual=resolve(env);
      assert.notEqual(actual,first);
      fs.writeFileSync(path.join(actual,'escribible.txt'),'ok');
    }
    const explicit=path.join(parent,'explicito');
    assert.equal(resolve({TRACKING_EVIDENCE_DIR:explicit}),explicit);
    assert.equal(resolve({TRACKING_EVIDENCE_DIR:explicit}),explicit);
  } finally {
    fs.rmSync(parent,{recursive:true,force:true});
  }
});
