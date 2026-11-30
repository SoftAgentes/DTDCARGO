// SDD-0646: contrato mínimo de plataforma usado por schema-rebuild.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const stub = readFileSync(new URL('../../supabase/tests/_supabase-platform-stubs.sql', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../../supabase/migrations/0552_registro_portal_por_link.sql', import.meta.url), 'utf8');

test('auth.users permite la fecha nula de último acceso que requiere 0552', () => {
  const table = stub.match(/create table auth\.users\s*\(([\s\S]*?)\n\);/i)?.[1];
  assert.ok(table, 'falta el contrato local auth.users');
  // Supabase Auth migrations/00_init_auth_schema.up.sql: timestamptz NULL.
  // No aceptar timestamp sin zona, NOT NULL ni un default que invente accesos.
  assert.match(table, /^\s*last_sign_in_at\s+timestamptz\s+null\s*,?\s*$/im);
  assert.match(migration, /au\.last_sign_in_at > l\.used_at \+ interval '1 hour'/);
});
