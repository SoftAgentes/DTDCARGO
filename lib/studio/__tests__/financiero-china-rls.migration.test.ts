// @vitest-environment node
/**
 * SDD-0683 · Contrato de la migración 0587 (Financiero China: RLS de superadmin).
 *
 * Aplica el archivo REAL sobre PGlite con un fixture mínimo de las 7 tablas del
 * Financiero China (0114/0115), sus policies viejas por tenant y los helpers
 * reales de rol (get_user_tenant_id, is_tenant_admin, is_platform_admin).
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const MIGRACION = readFileSync(
  resolve(ROOT, "supabase/migrations/0587_financiero_china_rls_superadmin.sql"),
  "utf8",
).replace(/\r\n/g, "\n");

const TENANT_A = "33333333-3333-4333-8333-333333333333";
const TENANT_B = "44444444-4444-4444-8444-444444444444";
const ADMIN_PLATFORM = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ADMIN_NO_PLATFORM = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SUPPORT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SUPER_OTHER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const PLATFORM_NO_ADMIN = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

const TABLAS = [
  "supplier_charges",
  "supplier_credit_notes",
  "currency_conversions",
  "partner_ledger_entries",
  "supplier_claim_offsets",
  "partner_statements",
  "partner_statement_lines",
] as const;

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
create table public.platform_admins (user_id uuid primary key references auth.users(id));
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

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())
  );
$$;
grant execute on function public.is_platform_admin() to authenticated;

do $tablas$
declare
  t text;
begin
  foreach t in array array[
    'supplier_charges','supplier_credit_notes','currency_conversions',
    'partner_ledger_entries','supplier_claim_offsets','partner_statements',
    'partner_statement_lines'
  ] loop
    execute format('create table public.%I (id uuid primary key, tenant_id uuid not null references public.tenants(id), deleted_at timestamptz, label text)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy %I on public.%I for all to authenticated using (tenant_id = public.get_user_tenant_id()) with check (tenant_id = public.get_user_tenant_id())', t || ' by tenant', t);
    execute format('create policy %I on public.%I for all to service_role using (true) with check (true)', t || ' service_role all', t);
  end loop;
end;
$tablas$;
`;

async function conBase() {
  const db = await pgliteLimpio();
  await db.exec(FIXTURE);
  await db.exec(`
    insert into public.tenants (id) values ('${TENANT_A}'), ('${TENANT_B}');
    insert into auth.users (id) values
      ('${ADMIN_PLATFORM}'), ('${ADMIN_NO_PLATFORM}'), ('${SUPPORT}'),
      ('${SUPER_OTHER}'), ('${PLATFORM_NO_ADMIN}');
    insert into public.platform_admins (user_id) values ('${ADMIN_PLATFORM}'), ('${SUPER_OTHER}'), ('${PLATFORM_NO_ADMIN}');
    insert into public.user_tenants (user_id, tenant_id, role) values
      ('${ADMIN_PLATFORM}', '${TENANT_A}', 'admin'),
      ('${ADMIN_NO_PLATFORM}', '${TENANT_A}', 'admin'),
      ('${SUPPORT}', '${TENANT_A}', 'support'),
      ('${SUPER_OTHER}', '${TENANT_B}', 'admin'),
      ('${PLATFORM_NO_ADMIN}', '${TENANT_A}', 'support');
  `);
  await db.exec(MIGRACION);
  await db.exec(`
    insert into public.supplier_charges (id, tenant_id, label) values ('10000000-0000-4000-8000-000000000001', '${TENANT_A}', 'cargo');
    insert into public.supplier_credit_notes (id, tenant_id, label) values ('10000000-0000-4000-8000-000000000002', '${TENANT_A}', 'nota');
    insert into public.currency_conversions (id, tenant_id, label) values ('10000000-0000-4000-8000-000000000003', '${TENANT_A}', 'conversion');
    insert into public.partner_ledger_entries (id, tenant_id, label) values ('10000000-0000-4000-8000-000000000004', '${TENANT_A}', 'ledger');
    insert into public.supplier_claim_offsets (id, tenant_id, label) values ('10000000-0000-4000-8000-000000000005', '${TENANT_A}', 'offset');
    insert into public.partner_statements (id, tenant_id, label) values ('10000000-0000-4000-8000-000000000006', '${TENANT_A}', 'estado');
    insert into public.partner_statement_lines (id, tenant_id, label) values ('10000000-0000-4000-8000-000000000007', '${TENANT_A}', 'linea');
  `);
  return db;
}

async function como<T>(
  db: PGlite,
  usuario: string,
  fn: () => Promise<T>,
): Promise<T> {
  await db.exec(
    `set role authenticated; select set_config('request.jwt.claim.sub', '${usuario}', false);`,
  );
  try {
    return await fn();
  } finally {
    await db.exec("reset role;");
  }
}

async function contar(db: PGlite, tabla: string): Promise<number> {
  const { rows } = await db.query<{ n: number }>(
    `select count(*)::int as n from public.${tabla}`,
  );
  return rows[0]?.n ?? 0;
}

describe("SDD-0683 · migración 0587 (Financiero China solo superadmin)", () => {
  it("reemplaza las 7 policies viejas, deja las de superadmin y revoca DELETE directo", async () => {
    const db = await conBase();
    try {
      const { rows } = await db.query<{
        tablename: string;
        policyname: string;
      }>(
        `select tablename, policyname from pg_policies
         where schemaname = 'public' and tablename = any($1::text[])
         order by tablename, policyname`,
        [TABLAS],
      );
      const nombres = new Set(rows.map((r) => `${r.tablename}:${r.policyname}`));
      for (const t of TABLAS) {
        expect(nombres.has(`${t}:${t} by tenant`), `${t} vieja`).toBe(false);
        expect(nombres.has(`${t}:${t} superadmin`), `${t} nueva`).toBe(true);
        expect(nombres.has(`${t}:${t} service_role all`), `${t} service_role`).toBe(true);
      }
      const privs = await db.query<{ t: string; del: boolean }>(
        `select t, has_table_privilege('authenticated', 'public.' || t, 'DELETE') as del
         from unnest($1::text[]) as t`,
        [TABLAS],
      );
      for (const fila of privs.rows) {
        expect(fila.del, `DELETE authenticated ${fila.t}`).toBe(false);
      }
    } finally {
      await db.close();
    }
  });

  it("support, admin sin plataforma y superadmin de otro tenant no leen ni escriben ninguna de las 7: 0 filas y RLS", async () => {
    const db = await conBase();
    try {
      for (const usuario of [SUPPORT, ADMIN_NO_PLATFORM, SUPER_OTHER, PLATFORM_NO_ADMIN]) {
        for (const tabla of TABLAS) {
          const n = await como(db, usuario, () => contar(db, tabla));
          expect(n, `${usuario} lee ${tabla}`).toBe(0);

          await expect(
            como(db, usuario, () =>
              db.exec(
                `insert into public.${tabla} (id, tenant_id, label)
                 values ('${randomUUID()}', '${TENANT_A}', 'x')`,
              ),
            ),
            `${usuario} insert ${tabla}`,
          ).rejects.toThrow(/row-level security|permission denied|violates/i);

          const fila = await como(db, usuario, () =>
            db.query<{ n: number }>(
              `with u as (update public.${tabla} set label = 'hackeado'
                          where tenant_id = '${TENANT_A}' returning 1)
               select count(*)::int as n from u`,
            ),
          );
          expect(fila.rows[0]?.n, `${usuario} update ${tabla}`).toBe(0);
        }
      }
    } finally {
      await db.close();
    }
  });

  it("el superadmin que es admin del tenant lee, inserta y actualiza las 7; DELETE directo sigue denegado", async () => {
    const db = await conBase();
    try {
      for (const tabla of TABLAS) {
        const n = await como(db, ADMIN_PLATFORM, () => contar(db, tabla));
        expect(n, `lee ${tabla}`).toBe(1);

        const id = randomUUID();
        await como(db, ADMIN_PLATFORM, () =>
          db.exec(
            `insert into public.${tabla} (id, tenant_id, label)
             values ('${id}', '${TENANT_A}', 'nuevo')`,
          ),
        );
        expect(await contar(db, tabla), `${tabla} tras insert`).toBe(2);

        await como(db, ADMIN_PLATFORM, () =>
          db.exec(
            `update public.${tabla}
             set deleted_at = now(), label = 'actualizado'
             where id = '${id}'`,
          ),
        );
        const fila = await como(db, ADMIN_PLATFORM, async () => {
          const { rows } = await db.query<{ deleted_at: string | null; label: string }>(
            `select deleted_at, label from public.${tabla} where id = '${id}'`,
          );
          return rows[0] ?? null;
        });
        expect(fila?.deleted_at, `${tabla} soft delete`).not.toBeNull();
        expect(fila?.label, `${tabla} update`).toBe("actualizado");

        await expect(
          como(db, ADMIN_PLATFORM, () =>
            db.exec(`delete from public.${tabla} where id = '${id}'`),
          ),
          `${tabla} delete directo`,
        ).rejects.toThrow(/permission denied|permission|denied/i);
      }
    } finally {
      await db.close();
    }
  });

  it("service_role conserva acceso completo", async () => {
    const db = await conBase();
    try {
      await db.exec("set role service_role;");
      try {
        for (const tabla of TABLAS) {
          expect(await contar(db, tabla), tabla).toBe(1);
        }
        await db.exec(
          `insert into public.supplier_charges (id, tenant_id, label)
           values ('30000000-0000-4000-8000-000000000001', '${TENANT_A}', 'servicio')`,
        );
        expect(await contar(db, "supplier_charges")).toBe(2);
        await db.exec(
          `delete from public.supplier_charges
           where id = '30000000-0000-4000-8000-000000000001'`,
        );
      } finally {
        await db.exec("reset role;");
      }
    } finally {
      await db.close();
    }
  });
});
