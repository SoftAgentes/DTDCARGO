// Contrato SDD-0688 descubierto por harness:test y por el paso harness de verify.
import '../qa/encabezados-casos.mts';
import '../qa/despacho-encabezados-casos.mts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverHarnessTests } from './run-harness.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
test('SDD-0688: el descubridor normal incluye este contrato',()=>{
  assert.ok(discoverHarnessTests(resolve(root,'scripts/tests')).some(f=>f.endsWith('encabezados.node.mjs')));
});
test('SDD-0688: CLI real desde checkout, sin variables privadas',()=>{
  const env=Object.fromEntries(['PATH','SystemRoot','WINDIR','TEMP','TMP'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
  const r=spawnSync(process.execPath,['scripts/qa/encabezados.mts'],{cwd:root,env,encoding:'utf8',windowsHide:true,timeout:90000});
  assert.ifError(r.error);
  assert.equal(r.status,0,r.stdout+r.stderr);
  assert.match(r.stdout,/AST: \d+ TSX; \d+ h1; \d+ canónicos;/);
});
