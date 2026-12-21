// @vitest-environment node
/**
 * SDD-0728 · La 0601 real sobre PostgreSQL embebido.
 *
 * Prueba el correlativo sin año que continúa desde los F-AAAA-NNNN históricos,
 * el prefijo/relleno configurable y la RPC admin-only con su validación.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const sql = readFileSync(
  path.join(process.cwd(), "supabase/migrations/0601_nota_entrega_numeracion.sql"),
  "utf8",
);

const SLOW = 120_000;
const T1 = "10000000-0000-4000-8000-000000000001";
const ADMIN = "20000000-0000-4000-8000-000000000001";
const NO_ADMIN = "20000000-0000-4000-8000-000000000002";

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

  create table public.tenants (id uuid primary key);
  create table public.user_tenants (
    user_id uuid not null,
    tenant_id uuid not null references public.tenants(id),
    role text,
    disabled_at timestamptz,
    created_at timestamptz not null default now(),
    primary key (user_id, tenant_id)
  );
  create table public.invoices (
    id uuid primary key default gen_random_uuid(),
    tenant_id uuid not null references public.tenants(id),
    invoice_code text not null
  );

  create function public.append_audit_event(
    uuid, text, uuid, text, uuid, text, text, text, text,
    jsonb, jsonb, jsonb, text, integer, text
  ) returns uuid language sql as $$ select '00000000-0000-4000-8000-000000000001'::uuid $$;

  insert into public.tenants (id) values ('${T1}');
  insert into public.user_tenants (user_id, tenant_id, role) values
    ('${ADMIN}', '${T1}', 'admin'),
    ('${NO_ADMIN}', '${T1}', 'support');
  insert into public.invoices (tenant_id, invoice_code) values
    ('${T1}', 'F-2026-0015'),
    ('${T1}', 'F-2026-0016');
`;

async function base(): Promise<PGlite> {
  const db = await pgliteLimpio({ pgcrypto });
  await db.exec(FIXTURE);
  await db.exec(sql);
  return db;
}

describe("SDD-0728 · migración 0601", () => {
  it("sigue el correlativo desde los F históricos, sin año, con NT y 4 dígitos por defecto", async () => {
    const db = await base();
    try {
      const r = await db.query<{ code: string }>(
        "select public.next_invoice_code($1::uuid) as code",
        [T1],
      );
      expect(r.rows[0].code).toBe("NT-0017");
    } finally {
      await db.close();
    }
  }, SLOW);

  it("guarda prefijo/relleno siendo admin y el próximo código usa la configuración", async () => {
    const db = await base();
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
      const r = await db.query<{ data: { prefix: string; padding: number } }>(
        "select public.update_invoice_numbering_settings('nd', 2::smallint) as data",
      );
      expect(r.rows[0].data).toMatchObject({ prefix: "ND", padding: 2 });
      const next = await db.query<{ code: string }>(
        "select public.next_invoice_code($1::uuid) as code",
        [T1],
      );
      expect(next.rows[0].code).toBe("ND-17");
    } finally {
      await db.close();
    }
  }, SLOW);

  it("rechaza a quien no es admin y los prefijos/rellenos inválidos", async () => {
    const db = await base();
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [NO_ADMIN]);
      await expect(
        db.query("select public.update_invoice_numbering_settings('ND', 4::smallint)"),
      ).rejects.toThrow(/permission_denied/);

      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
      await expect(
        db.query("select public.update_invoice_numbering_settings('2ND', 4::smallint)"),
      ).rejects.toThrow(/invalid_input/);
      await expect(
        db.query("select public.update_invoice_numbering_settings('ND', 9::smallint)"),
      ).rejects.toThrow(/invalid_input/);
    } finally {
      await db.close();
    }
  }, SLOW);
});
