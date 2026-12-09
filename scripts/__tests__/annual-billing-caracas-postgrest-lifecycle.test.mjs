import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { prepareEvidence, resourceLifecycle } from '../tests/annual-billing-caracas-postgrest.mjs';

for (const target of ['C:\\repo', 'c:\\REPO\\nested', 'C:\\repo\\..\\repo\\capture', '\\\\?\\C:\\repo\\capture']) {
  test('Rechaza evidencia interna: ' + target, async () => {
    await assert.rejects(prepareEvidence('C:\\repo', target, {
      realpath: async () => { throw Error('No debe consultar FS'); },
      mkdir: async () => { throw Error('No debe escribir'); },
    }, path.win32));
  });
}
test('Alias interno y errores de canonicalización fallan antes de mkdir', async () => {
  for (const mode of ['alias', 'denied', 'relative']) {
    let writes = 0;
    await assert.rejects(prepareEvidence('/repo', '/outside', {
      realpath: async p => {
        if (p === '/repo') return p;
        if (mode === 'denied') throw Object.assign(Error('denegado'), { code: 'EACCES' });
        return mode === 'alias' ? '/repo/nested' : 'relative';
      }, mkdir: async () => { writes++; },
    }, path.posix));
    assert.equal(writes, 0);
  }
});
test('Directorio externo nuevo se crea exclusivo; hermano se admite', async () => {
  const writes = [];
  await prepareEvidence('/repo', '/repo-sibling/new', {
    realpath: async p => { if (p.endsWith('/new')) throw Object.assign(Error(), { code: 'ENOENT' }); return p; },
    mkdir: async (...args) => writes.push(args),
  }, path.posix);
  assert.deepEqual(writes, [['/repo-sibling/new', { recursive: false }]]);
});

function fixture(mode) {
  const calls = [], rows = new Map(); let count = 0;
  const transport = async args => {
    calls.push(args);
    const network = args[0] === 'network';
    const action = network ? args[1] : args[0];
    const selector = args.at(-1);
    if (action === 'create') {
      const id = (++count).toString(16).padStart(64, 'a');
      const labels = {};
      args.forEach((arg, i) => { if (arg === '--label') { const [k,v] = args[i+1].split('='); labels[k] = v; } });
      const name = network ? selector : args[args.indexOf('--name')+1];
      rows.set(id, { Id: id, Name: '/' + name, Config: { Labels: labels } });
      if (mode === 'uncertain') throw 'error original';
      return { code: 0, stdout: id };
    }
    if (action === 'inspect') {
      const row = rows.get(selector) ?? [...rows.values()].find(r => r.Name === '/' + selector);
      if (!row) return { code: 1, stderr: mode === 'post-inspect-unknown' ? 'daemon inaccesible' : 'Error: No such ' + (network ? 'network' : 'object') + ': ' + selector };
      if (mode === 'denied') return { code: 1, stderr: 'daemon inaccesible' };
      return { code: 0, stdout: JSON.stringify([row]) };
    }
    if (action === 'rm') {
      if (mode === 'remove-fails') return { code: 1 };
      if (mode !== 'remains') rows.delete(selector); return { code: 0 };
    }
    throw Error('Transporte inesperado');
  };
  return { calls, rows, lifecycle: resourceLifecycle(transport, 'synthetic-run') };
}
test('Creación, uso y cierre por IDs acreditados en orden inverso', async () => {
  const f = fixture();
  const net = await f.lifecycle.create('network', 'net', []);
  const pg = await f.lifecycle.create('container', 'pg', []);
  assert.equal(await f.lifecycle.owned('pg'), pg);
  assert.deepEqual(await f.lifecycle.cleanup(), [{ name: 'pg', absent: true }, { name: 'net', absent: true }]);
  assert.deepEqual(f.calls.filter(a => a.includes('rm')).map(a => a.at(-1)), [pg, net]);
});
test('Creación incierta conserva rechazo primitivo y reconcilia sin repetir create', async () => {
  const f = fixture('uncertain');
  await assert.rejects(f.lifecycle.create('container', 'pg', []), e => e === 'error original');
  assert.equal(f.calls.filter(a => a[0] === 'create').length, 1);
  assert.equal((await f.lifecycle.cleanup())[0].absent, true);
});
test('Ownership cambiado impide uso y borrado', async () => {
  const f = fixture();
  const id = await f.lifecycle.create('container', 'pg', []);
  f.rows.get(id).Config.Labels['dtd.run'] = 'foreign';
  await assert.rejects(f.lifecycle.owned('pg'));
  assert.match((await f.lifecycle.cleanup())[0].error, /Ownership/);
  assert.equal(f.calls.filter(a => a.includes('rm')).length, 0);
});
test('Inspect fallido no acredita recurso ni permite borrado', async () => {
  const f = fixture('denied');
  await assert.rejects(f.lifecycle.create('container', 'pg', []), /UNKNOWN/);
  assert.match((await f.lifecycle.cleanup())[0].error, /UNKNOWN/);
  assert.equal(f.calls.filter(a => a.includes('rm')).length, 0);
});
test('Remove fallido se conserva como error', async () => {
  const f = fixture('remove-fails');
  await f.lifecycle.create('container', 'pg', []);
  assert.match((await f.lifecycle.cleanup())[0].error, /Eliminación fallida/);
});
for (const mode of ['remains', 'post-inspect-unknown']) {
  test('No acredita ausencia: ' + mode, async () => {
    const f = fixture(mode);
    await f.lifecycle.create('container', 'pg', []);
    assert.match((await f.lifecycle.cleanup())[0].error, /Ausencia no acreditada/);
  });
}
test('ID cambiado y metadata ilegible impiden borrar', async () => {
  const f = fixture();
  const id = await f.lifecycle.create('container', 'pg', []);
  f.rows.get(id).Id = 'b'.repeat(64);
  await assert.rejects(f.lifecycle.owned('pg'), /ID cambiado/);
  assert.match((await f.lifecycle.cleanup())[0].error, /ID cambiado/);
  assert.equal(f.calls.filter(a => a.includes('rm')).length, 0);
});
