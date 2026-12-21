// SDD-0650: fidelidad del stub auth.uid usado por reconstruccion y bancos SQL.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
const testsDir = new URL('../../supabase/tests/', import.meta.url);
const stub = readFileSync(new URL('_supabase-platform-stubs.sql', testsDir), 'utf8');
const body = stub.match(/create function auth\.uid\(\)[\s\S]*?as \$\$([\s\S]*?)\$\$;/i)?.[1];
test('auth.uid sigue prioridad y ausencia de la plataforma, sin identidad test.uid residual', () => {
  assert.ok(body);
  const normalized = body.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').trim();
  assert.equal(normalized, "select coalesce( nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub') )::uuid");
});
test('los consumidores del stub compartido fijan la identidad de plataforma', () => {
  let consumers = 0;
  for (const file of readdirSync(testsDir).filter(f => f.endsWith('.test.sql'))) {
    const source = readFileSync(new URL(file, testsDir), 'utf8');
    if (!source.includes('_supabase-platform-stubs.sql')) continue;
    consumers++;
    assert.ok(!source.includes('test.uid'), file + ': identidad antigua');
  }
  assert.ok(consumers > 0, 'inventario vacio');
  const race = readFileSync(new URL('../qa/cobro-factura-race.mjs', import.meta.url), 'utf8');
  assert.ok(!race.includes("set_config('test.uid'"));
});
