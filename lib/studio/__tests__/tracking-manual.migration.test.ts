// @vitest-environment node
/**
 * SDD-0721 · La 0599 real sobre PostgreSQL embebido.
 *
 * No basta la Server Action: se prueban escritura directa, RPC, same-tenant,
 * autor de sesión y atomicidad plan + bitácora cuando la historia falla.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const sql = readFileSync(
  path.join(process.cwd(), "supabase/migrations/0599_consolidation_tracking_plans.sql"),
  "utf8",
);

const T1 = "10000000-0000-4000-8000-000000000001";
const T2 = "10000000-0000-4000-8000-000000000002";
const U1 = "20000000-0000-4000-8000-000000000001";
const U2 = "20000000-0000-4000-8000-000000000002";
const U_DISABLED = "20000000-0000-4000-8000-000000000003";
const C1 = "30000000-0000-4000-8000-000000000001";
const C2 = "30000000-0000-4000-8000-000000000002";
const SLOW = 120_000;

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
    role text,
    disabled_at timestamptz,
    primary key (user_id, tenant_id)
  );
  create table public.consolidations (
    id uuid primary key,
    tenant_id uuid not null references public.tenants(id),
    deleted_at timestamptz
  );

  create or replace function public.get_user_tenant_id() returns uuid
  language sql stable security definer set search_path = '' as $$
    select (pg_catalog.array_agg(ut.tenant_id))[1]
    from public.user_tenants ut
    where ut.user_id = (select auth.uid()) and ut.disabled_at is null
    having pg_catalog.count(*) = 1;
  $$;
  grant execute on function public.get_user_tenant_id() to authenticated;

  create or replace function public.consolidation_in_tenant(p_consolidation uuid, p_tenant uuid)
  returns boolean language plpgsql stable security definer set search_path = '' as $$
  begin
    if p_consolidation is null then return true; end if;
    return exists (
      select 1 from public.consolidations c
      where c.id = p_consolidation and c.tenant_id = p_tenant and c.deleted_at is null
    );
  end;
  $$;

  create or replace function public.touch_updated_at() returns trigger
  language plpgsql set search_path = '' as $$
  begin
    new.updated_at = pg_catalog.now();
    return new;
  end;
  $$;

  insert into public.tenants (id) values ('${T1}'), ('${T2}');
  insert into auth.users (id) values ('${U1}'), ('${U2}'), ('${U_DISABLED}');
  insert into public.user_tenants (user_id, tenant_id, role, disabled_at) values
    ('${U1}', '${T1}', 'support', null),
    ('${U2}', '${T2}', 'admin', null),
    ('${U_DISABLED}', '${T1}', 'support', pg_catalog.now());
  insert into public.consolidations (id, tenant_id) values ('${C1}', '${T1}'), ('${C2}', '${T2}');
`;

async function base(): Promise<PGlite> {
  const db = await pgliteLimpio({ pgcrypto });
  await db.exec(FIXTURE);
  await db.exec(sql);
  return db;
}

async function como<T>(db: PGlite, usuario: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${usuario}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role;");
  }
}

async function guardar(db: PGlite, consolidation = C1, arrival = "2026-12-25") {
  return db.query<{
    tenant_id: string;
    consolidation_id: string;
    updated_by: string;
    arrival_date: string;
    published: boolean;
  }>(
    `select * from public.save_consolidation_tracking_plan(
      $1::uuid, '2026-10-20'::date, 67, $2::date, 10, 2, 2, true
    )`,
    [consolidation, arrival],
  );
}

async function contar(db: PGlite, tabla: "consolidation_tracking_plans" | "consolidation_tracking_plan_history") {
  const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.${tabla}`);
  return rows[0]?.n ?? -1;
}

describe("SDD-0721 · contrato estático de 0599", () => {
  it("crea plan y bitácora con RLS y defensa same-tenant en ambas tablas", () => {
    expect(sql).toContain("create table if not exists public.consolidation_tracking_plans");
    expect(sql).toContain("create table if not exists public.consolidation_tracking_plan_history");
    expect(sql).toMatch(/alter table public\.consolidation_tracking_plans enable row level security/i);
    expect(sql).toMatch(/alter table public\.consolidation_tracking_plan_history enable row level security/i);
    expect(sql).toContain("tenant_id = public.get_user_tenant_id()");
    expect(sql.match(/before insert or update of tenant_id, consolidation_id/g)).toHaveLength(2);
    expect(sql).toContain("public.consolidation_in_tenant(new.consolidation_id, new.tenant_id)");
  });

  it("no publica ni siembra contenedores y retira la escritura directa", () => {
    expect(sql).toMatch(/published\s+boolean not null default false/i);
    expect(sql).not.toMatch(/'64'|"64"|2026-12-25/);
    expect(sql).toContain("revoke insert, update, delete on public.consolidation_tracking_plans from authenticated");
    expect(sql).toContain("revoke insert, update, delete on public.consolidation_tracking_plan_history from authenticated");
    expect(sql).toContain("grant select on public.consolidation_tracking_plans to authenticated");
    expect(sql).toContain("grant select on public.consolidation_tracking_plan_history to authenticated");
    expect(sql).not.toContain("grant select, insert on public.consolidation_tracking_plan_history to authenticated");
  });

  it("concentra el guardado y los autores en una RPC transaccional", () => {
    expect(sql).toContain("create or replace function public.save_consolidation_tracking_plan(");
    expect(sql).toContain("v_actor uuid := (select auth.uid())");
    expect(sql).toContain("and ut.disabled_at is null");
    expect(sql).toContain("pg_catalog.to_jsonb(v_previous)");
    expect(sql).toContain("pg_catalog.to_jsonb(v_plan)");
    expect(sql).toContain("for update;");
  });
});

describe("SDD-0721 · 0599 en PostgreSQL embebido", () => {
  it("rechaza escritura cruzada y no permite suplantar autor por PostgREST", async () => {
    const db = await base();
    try {
      expect(await contar(db, "consolidation_tracking_plans")).toBe(0);
      expect(await contar(db, "consolidation_tracking_plan_history")).toBe(0);

      await expect(db.query(
        `insert into public.consolidation_tracking_plans (tenant_id, consolidation_id, updated_by)
         values ($1, $2, $3)`,
        [T1, C2, U1],
      )).rejects.toMatchObject({ code: "42501" });
      await expect(db.query(
        `insert into public.consolidation_tracking_plan_history (tenant_id, consolidation_id, changed_by, next)
         values ($1, $2, $3, '{}'::jsonb)`,
        [T1, C2, U1],
      )).rejects.toMatchObject({ code: "42501" });

      await expect(como(db, U1, () => db.query(
        `insert into public.consolidation_tracking_plans (tenant_id, consolidation_id, updated_by)
         values ($1, $2, $3)`,
        [T1, C1, U2],
      ))).rejects.toMatchObject({ code: "42501" });
      await expect(como(db, U1, () => db.query(
        `insert into public.consolidation_tracking_plan_history (tenant_id, consolidation_id, changed_by, next)
         values ($1, $2, $3, '{"changed_by":"otro"}'::jsonb)`,
        [T1, C1, U2],
      ))).rejects.toMatchObject({ code: "42501" });
      await expect(como(db, U1, () => guardar(db, C2))).rejects.toMatchObject({ code: "42501" });

      expect(await contar(db, "consolidation_tracking_plans")).toBe(0);
      expect(await contar(db, "consolidation_tracking_plan_history")).toBe(0);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("la RPC toma tenant y autor de la sesión y registra previous/next", async () => {
    const db = await base();
    try {
      const saved = await como(db, U1, () => guardar(db));
      expect(saved.rows).toHaveLength(1);
      expect(saved.rows[0]).toMatchObject({
        tenant_id: T1,
        consolidation_id: C1,
        updated_by: U1,
        published: true,
      });

      const history = await como(db, U1, () => db.query<{
        changed_by: string;
        previous: unknown;
        publicado: string;
        autor: string;
      }>(
        `select changed_by, previous, next->>'published' as publicado, next->>'updated_by' as autor
         from public.consolidation_tracking_plan_history`,
      ));
      expect(history.rows).toHaveLength(1);
      expect(history.rows[0]).toMatchObject({
        changed_by: U1,
        previous: null,
        publicado: "true",
        autor: U1,
      });

      await expect(como(db, U_DISABLED, () => guardar(db))).rejects.toMatchObject({ code: "42501" });
      expect(await contar(db, "consolidation_tracking_plan_history")).toBe(1);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("si la bitácora falla, revierte la edición del plan y conserva la historia anterior", async () => {
    const db = await base();
    try {
      await como(db, U1, () => guardar(db));
      await db.exec(`
        create or replace function public.fail_tracking_history_for_test() returns trigger
        language plpgsql set search_path = '' as $$
        begin
          raise exception 'falla de bitacora forzada';
        end;
        $$;
        create trigger fail_tracking_history_for_test
          before insert on public.consolidation_tracking_plan_history
          for each row execute function public.fail_tracking_history_for_test();
      `);

      await expect(como(db, U1, () => guardar(db, C1, "2027-01-01")))
        .rejects.toMatchObject({ code: "P0001", message: "falla de bitacora forzada" });

      const plan = await db.query<{ arrival_date: string; updated_by: string }>(
        "select arrival_date::text as arrival_date, updated_by from public.consolidation_tracking_plans",
      );
      expect(plan.rows).toHaveLength(1);
      expect(plan.rows[0]).toMatchObject({ arrival_date: "2026-12-25", updated_by: U1 });
      expect(await contar(db, "consolidation_tracking_plan_history")).toBe(1);
    } finally {
      await db.close();
    }
  }, SLOW);
});
