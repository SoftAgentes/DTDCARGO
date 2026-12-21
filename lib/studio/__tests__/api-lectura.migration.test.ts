// @vitest-environment node
/**
 * SDD-0720 · Contrato de la migración 0586 sobre PostgreSQL embebido (PGlite).
 *
 * Aplica el archivo REAL sobre un fixture mínimo de `api_keys` (0193) y prueba:
 *  - columnas, defaults y checks (rol viewer, scopes cerrados, rpm 1..600);
 *  - `api_key_consume`: ventana por minuto, tope, revocada y last_used_at;
 *  - privilegios: anon/authenticated no ejecutan la función ni leen ventanas;
 *  - RLS: solo admin activo del tenant ve/escribe sus llaves; support no.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const MIGRACION = readFileSync(
  resolve(ROOT, "supabase/migrations/0586_api_lectura_servicio.sql"),
  "utf8",
).replace(/\r\n/g, "\n");

const TENANT = "33333333-3333-4333-8333-333333333333";
const OTRO_TENANT = "44444444-4444-4444-8444-444444444444";
const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SUPPORT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const KEY = "11111111-1111-4111-8111-111111111111";

const FIXTURE = `
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end;
$roles$;

grant usage on schema public to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable set search_path = ''
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table auth.users (id uuid primary key);

create table public.tenants (id uuid primary key);
create table public.user_tenants (
  user_id uuid not null references auth.users(id),
  tenant_id uuid not null references public.tenants(id),
  role text not null,
  disabled_at timestamptz,
  primary key (user_id, tenant_id)
);

create or replace function public.get_user_tenant_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select (pg_catalog.array_agg(ut.tenant_id))[1]
  from public.user_tenants ut
  where ut.user_id = (select auth.uid()) and ut.disabled_at is null
  having pg_catalog.count(*) = 1;
$$;
grant execute on function public.get_user_tenant_id() to authenticated;

create or replace function public.is_tenant_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(exists (
    select 1 from public.user_tenants ut
    where ut.user_id = (select auth.uid())
      and ut.tenant_id = (select public.get_user_tenant_id())
      and ut.role = 'admin'
      and ut.disabled_at is null
  ), false);
$$;
grant execute on function public.is_tenant_admin() to authenticated;

-- Forma mínima de public.api_keys (0193) + su policy original.
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  last_used_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
grant select, insert, update on public.api_keys to authenticated;
revoke all on public.api_keys from anon;
alter table public.api_keys enable row level security;
create policy "api_keys by tenant" on public.api_keys for all to authenticated
  using (tenant_id = public.get_user_tenant_id())
  with check (tenant_id = public.get_user_tenant_id());
`;

async function conBase() {
  const db = await pgliteLimpio();
  await db.exec(FIXTURE);
  await db.exec(MIGRACION);
  await db.exec(`
    insert into public.tenants (id) values ('${TENANT}'), ('${OTRO_TENANT}');
    insert into auth.users (id) values ('${ADMIN}'), ('${SUPPORT}');
    insert into public.user_tenants (user_id, tenant_id, role)
      values ('${ADMIN}', '${TENANT}', 'admin'), ('${SUPPORT}', '${TENANT}', 'support');
  `);
  return db;
}

describe("SDD-0720 · migración 0586 de la API de lectura", () => {
  it("agrega columnas con defaults seguros y exige role viewer", async () => {
    const db = await conBase();
    try {
      await db.exec(`
        insert into public.api_keys (id, tenant_id, name, key_prefix, key_hash)
        values ('${KEY}', '${TENANT}', 'Miguel – Supervisor', 'dtd_ro_abc', 'hash-1');
      `);
      const { rows } = await db.query<{
        api_role: string;
        api_scopes: string[];
        api_rate_limit_per_minute: number;
      }>("select api_role, api_scopes, api_rate_limit_per_minute from public.api_keys where id = $1", [KEY]);
      expect(rows[0]).toEqual({ api_role: "viewer", api_scopes: [], api_rate_limit_per_minute: 60 });

      await expect(
        db.exec(`update public.api_keys set api_role = 'admin' where id = '${KEY}'`),
      ).rejects.toThrow(/api_keys_role_lectura_check/);
    } finally {
      await db.close();
    }
  });

  it("solo admite los scopes de lectura y un rpm entre 1 y 600", async () => {
    const db = await conBase();
    try {
      await expect(
        db.exec(`
          insert into public.api_keys (tenant_id, name, key_prefix, key_hash, api_scopes)
          values ('${TENANT}', 'x', 'dtd_ro_x', 'h-billing', array['billing:read']);
        `),
      ).rejects.toThrow(/api_keys_scopes_lectura_check/);

      await expect(
        db.exec(`
          insert into public.api_keys (tenant_id, name, key_prefix, key_hash, api_rate_limit_per_minute)
          values ('${TENANT}', 'x', 'dtd_ro_y', 'h-rpm', 0);
        `),
      ).rejects.toThrow(/api_keys_rate_limit_check/);

      await db.exec(`
        insert into public.api_keys (tenant_id, name, key_prefix, key_hash, api_scopes, api_rate_limit_per_minute)
        values ('${TENANT}', 'ok', 'dtd_ro_z', 'h-ok',
          array['shipments:read','containers:read','clients:read','preorders:read','reports:read'], 120);
      `);
    } finally {
      await db.close();
    }
  });

  it("api_key_consume cuenta por minuto, respeta el tope y actualiza last_used_at", async () => {
    const db = await conBase();
    try {
      await db.exec(`
        insert into public.api_keys (id, tenant_id, name, key_prefix, key_hash, api_scopes, api_rate_limit_per_minute)
        values ('${KEY}', '${TENANT}', 'Miguel – Supervisor', 'dtd_ro_abc', 'hash-consumo',
          array['shipments:read'], 2);
      `);
      const llamar = async () => {
        const { rows } = await db.query<{
          allowed: boolean;
          remaining: number;
          reset_at: string;
        }>("select * from public.api_key_consume($1, $2)", [KEY, 2]);
        return rows[0];
      };
      await expect(llamar()).resolves.toMatchObject({ allowed: true, remaining: 1 });
      await expect(llamar()).resolves.toMatchObject({ allowed: true, remaining: 0 });
      await expect(llamar()).resolves.toMatchObject({ allowed: false, remaining: 0 });

      const { rows } = await db.query<{ last_used_at: string | null; total: number }>(
        `select last_used_at, (select count(*)::int from public.api_rate_windows where key_id = $1) as total
         from public.api_keys where id = $1`,
        [KEY],
      );
      expect(rows[0].last_used_at).not.toBeNull();
      expect(rows[0].total).toBe(1);

      await db.exec(`update public.api_keys set revoked_at = now() where id = '${KEY}'`);
      await expect(llamar()).resolves.toMatchObject({ allowed: false, remaining: 0 });
    } finally {
      await db.close();
    }
  });

  it("anon y authenticated no ejecutan el RPC ni leen las ventanas; service_role sí", async () => {
    const db = await conBase();
    try {
      const { rows } = await db.query<{ quien: string; puede_fn: boolean; puede_tabla: boolean }>(`
        select 'anon' as quien,
               has_function_privilege('anon', 'public.api_key_consume(uuid,integer)', 'execute') as puede_fn,
               has_table_privilege('anon', 'public.api_rate_windows', 'select') as puede_tabla
        union all
        select 'authenticated',
               has_function_privilege('authenticated', 'public.api_key_consume(uuid,integer)', 'execute'),
               has_table_privilege('authenticated', 'public.api_rate_windows', 'select')
        union all
        select 'service_role',
               has_function_privilege('service_role', 'public.api_key_consume(uuid,integer)', 'execute'),
               has_table_privilege('service_role', 'public.api_rate_windows', 'select')
      `);
      const porQuien = Object.fromEntries(rows.map((r) => [r.quien, r]));
      expect(porQuien.anon).toMatchObject({ puede_fn: false, puede_tabla: false });
      expect(porQuien.authenticated).toMatchObject({ puede_fn: false, puede_tabla: false });
      expect(porQuien.service_role).toMatchObject({ puede_fn: true, puede_tabla: true });
    } finally {
      await db.close();
    }
  });

  it("RLS de api_keys: admin del tenant ve y crea; support no ve ni escribe", async () => {
    const db = await conBase();
    try {
      await db.exec(`
        insert into public.api_keys (id, tenant_id, name, key_prefix, key_hash)
        values ('${KEY}', '${TENANT}', 'Miguel – Supervisor', 'dtd_ro_abc', 'hash-rls');
      `);
      const como = async (usuario: string, sql: string, params: unknown[] = []) => {
        await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${usuario}', false);`);
        try {
          return await db.query(sql, params);
        } finally {
          await db.exec("reset role;");
        }
      };

      const adminVe = await como(ADMIN, "select count(*)::int as n from public.api_keys");
      expect(adminVe.rows[0]).toEqual({ n: 1 });

      const supportVe = await como(SUPPORT, "select count(*)::int as n from public.api_keys");
      expect(supportVe.rows[0]).toEqual({ n: 0 });

      await expect(
        como(
          SUPPORT,
          `insert into public.api_keys (tenant_id, name, key_prefix, key_hash)
           values ('${TENANT}', 'intruso', 'dtd_ro_x', 'hash-intruso')`,
        ),
      ).rejects.toThrow(/row-level security|violates/i);

      await como(
        ADMIN,
        `insert into public.api_keys (tenant_id, name, key_prefix, key_hash)
         values ('${TENANT}', 'ok-admin', 'dtd_ro_y', 'hash-admin')`,
      );
      const adminDespues = await como(ADMIN, "select count(*)::int as n from public.api_keys");
      expect(adminDespues.rows[0]).toEqual({ n: 2 });
    } finally {
      await db.close();
    }
  });
});
