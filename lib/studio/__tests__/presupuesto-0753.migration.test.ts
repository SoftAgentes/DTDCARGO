// @vitest-environment node
/**
 * SDD-0753 · Contrato de la migración 0605 (PGlite, fixtures sintéticos):
 * tabla budgets, constraints, trigger de cuenta postable de resultado,
 * RLS de lectura de dinero y escritura accounting/admin, grants e
 * idempotencia (aplicar dos veces sin error ni pérdida de filas).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const sql = readFileSync(
  path.join(process.cwd(), "supabase/migrations/0605_presupuesto_finanzas_0753.sql"),
  "utf8",
);

const SLOW = 120_000;
const T1 = "10000000-0000-4000-8000-000000000001";
const T2 = "10000000-0000-4000-8000-000000000002";
const ACCOUNTING_1 = "20000000-0000-4000-8000-000000000001";
const ADMIN_1 = "20000000-0000-4000-8000-000000000002";
const SUPPORT_1 = "20000000-0000-4000-8000-000000000003";
const ACCOUNTING_2 = "20000000-0000-4000-8000-000000000004";
const ACC_INCOME_T1 = "30000000-0000-4000-8000-000000000001";
const ACC_CGS_T1 = "30000000-0000-4000-8000-000000000002";
const ACC_EXPENSE_T1 = "30000000-0000-4000-8000-000000000003";
const ACC_GROUP_T1 = "30000000-0000-4000-8000-000000000004";
const ACC_ASSET_T1 = "30000000-0000-4000-8000-000000000005";
const ACC_INCOME_T2 = "30000000-0000-4000-8000-000000000006";

const FIXTURE = `
  create extension if not exists pgcrypto;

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
  create function auth.uid()
  returns uuid language sql stable set search_path = ''
  as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated, service_role;

  create table public.tenants (id uuid primary key);
  create table public.user_tenants (
    user_id uuid not null,
    tenant_id uuid not null references public.tenants(id),
    role text,
    disabled_at timestamptz,
    primary key (user_id, tenant_id)
  );
  grant select on public.user_tenants to authenticated;

  create function public.get_user_tenant_id()
  returns uuid language sql stable security definer set search_path = ''
  as $$
    select tenant_id from public.user_tenants
     where user_id = (select auth.uid()) and disabled_at is null
     limit 1
  $$;
  create function public.current_studio_role()
  returns text language sql stable security definer set search_path = ''
  as $$
    select role from public.user_tenants
     where user_id = (select auth.uid()) and disabled_at is null
     limit 1
  $$;
  create function public.studio_can_read_money()
  returns boolean language sql stable security definer set search_path = ''
  as $$ select coalesce(public.current_studio_role() in ('accounting', 'admin'), false) $$;
  create function public.touch_updated_at()
  returns trigger language plpgsql as $$
  begin new.updated_at = now(); return new; end;
  $$;

  grant execute on function public.get_user_tenant_id() to authenticated, anon;
  grant execute on function public.current_studio_role() to authenticated, anon;
  grant execute on function public.studio_can_read_money() to authenticated, anon;

  create type public.acct_type as enum ('A', 'P', 'PT', 'I', 'CGS', 'G');
  create table public.accounts (
    id uuid primary key default gen_random_uuid(),
    tenant_id uuid not null references public.tenants(id) on delete cascade,
    code text not null,
    name text not null,
    type public.acct_type not null,
    is_postable boolean not null default true,
    parent_id uuid references public.accounts(id) on delete cascade,
    qbo_type text,
    notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (tenant_id, code)
  );

  insert into public.tenants (id) values ('${T1}'), ('${T2}');
  insert into public.user_tenants (user_id, tenant_id, role) values
    ('${ACCOUNTING_1}', '${T1}', 'accounting'),
    ('${ADMIN_1}', '${T1}', 'admin'),
    ('${SUPPORT_1}', '${T1}', 'support'),
    ('${ACCOUNTING_2}', '${T2}', 'accounting');

  insert into public.accounts (id, tenant_id, code, name, type, is_postable) values
    ('${ACC_INCOME_T1}', '${T1}', '4.1', 'Ingresos flete', 'I', true),
    ('${ACC_CGS_T1}', '${T1}', '5.1', 'Costo de ventas', 'CGS', true),
    ('${ACC_EXPENSE_T1}', '${T1}', '6.1', 'Gastos operativos', 'G', true),
    ('${ACC_GROUP_T1}', '${T1}', '6', 'Gastos', 'G', false),
    ('${ACC_ASSET_T1}', '${T1}', '1.1', 'Caja', 'A', true),
    ('${ACC_INCOME_T2}', '${T2}', '4.1', 'Ingresos T2', 'I', true);
`;

async function base(): Promise<PGlite> {
  const db = await pgliteLimpio({ pgcrypto });
  await db.exec(FIXTURE);
  await db.exec(sql);
  return db;
}

async function as(db: PGlite, userId: string): Promise<void> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
}

async function insertBudget(
  db: PGlite,
  opts: Partial<{
    tenant: string;
    account: string;
    month: string;
    amount: number;
    currency: string;
    fxRate: number | null;
    responsible: string;
    version: string;
  }> = {},
): Promise<string> {
  const r = await db.query<{ id: string }>(
    `insert into public.budgets
       (tenant_id, account_id, period_month, amount, currency, fx_rate, responsible, version)
     values ($1::uuid, $2::uuid, $3::date, $4::numeric, $5, $6::numeric, $7, $8)
     returning id`,
    [
      opts.tenant ?? T1,
      opts.account ?? ACC_EXPENSE_T1,
      opts.month ?? "2026-01-01",
      opts.amount ?? 100,
      opts.currency ?? "USD",
      opts.fxRate ?? null,
      opts.responsible ?? "Ana Contadora",
      opts.version ?? "2026-v1",
    ],
  );
  return r.rows[0].id;
}

describe("SDD-0753 · migración 0605", () => {
  it("es idempotente: aplicar dos veces no falla ni pierde filas", async () => {
    const db = await base();
    try {
      await as(db, ACCOUNTING_1);
      const id = await insertBudget(db);
      await db.exec(sql);
      const r = await db.query<{ id: string; amount: string }>(
        "select id, amount from public.budgets",
      );
      expect(r.rows).toHaveLength(1);
      expect(r.rows[0].id).toBe(id);
      const p = await db.query<{ count: string }>(
        "select count(*)::text as count from pg_catalog.pg_policies where schemaname = 'public' and tablename = 'budgets'",
      );
      expect(p.rows[0].count).toBe("4");
    } finally {
      await db.close();
    }
  }, SLOW);

  it("valida mes, monto, moneda/tasa, responsable, versión y unicidad", async () => {
    const db = await base();
    try {
      await as(db, ACCOUNTING_1);
      await expect(insertBudget(db, { month: "2026-01-15" })).rejects.toThrow();
      await expect(insertBudget(db, { amount: -1 })).rejects.toThrow();
      await expect(insertBudget(db, { amount: 1000000000000 })).rejects.toThrow();
      await expect(insertBudget(db, { currency: "EUR" })).rejects.toThrow();
      await expect(insertBudget(db, { currency: "USD", fxRate: 36 })).rejects.toThrow();
      await expect(insertBudget(db, { currency: "VES", fxRate: null })).rejects.toThrow();
      await expect(insertBudget(db, { currency: "VES", fxRate: 0 })).rejects.toThrow();
      await expect(insertBudget(db, { responsible: "  " })).rejects.toThrow();
      await expect(insertBudget(db, { responsible: " Ana " })).rejects.toThrow();
      await expect(insertBudget(db, { version: " v1 " })).rejects.toThrow();

      const ves = await insertBudget(db, {
        account: ACC_INCOME_T1,
        currency: "VES",
        fxRate: 36.5,
        version: "2026-ves",
        amount: 3650,
      });
      expect(ves).toBeTruthy();

      await insertBudget(db, { account: ACC_EXPENSE_T1, version: "2026-v1" });
      await expect(
        insertBudget(db, { account: ACC_EXPENSE_T1, version: "2026-v1" }),
      ).rejects.toThrow(/duplicate|unique/i);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("el trigger exige cuenta postable de resultado del mismo tenant y mantiene updated_at", async () => {
    const db = await base();
    try {
      await as(db, ACCOUNTING_1);
      await expect(insertBudget(db, { account: ACC_ASSET_T1 })).rejects.toThrow(/postable de resultado/);
      await expect(insertBudget(db, { account: ACC_GROUP_T1 })).rejects.toThrow(/postable de resultado/);
      await expect(insertBudget(db, { account: ACC_INCOME_T2 })).rejects.toThrow(/mismo tenant/);

      const income = await insertBudget(db, { account: ACC_INCOME_T1 });
      const cgs = await insertBudget(db, { account: ACC_CGS_T1, month: "2026-02-01" });
      expect(income).toBeTruthy();
      expect(cgs).toBeTruthy();

      const antes = await db.query<{ updated_at: string }>(
        "select updated_at::text as updated_at from public.budgets where id = $1::uuid",
        [income],
      );
      await new Promise((r) => setTimeout(r, 5));
      await db.query(
        "update public.budgets set amount = 250 where id = $1::uuid",
        [income],
      );
      const despues = await db.query<{ updated_at: string; amount: string }>(
        "select updated_at::text as updated_at, amount::text as amount from public.budgets where id = $1::uuid",
        [income],
      );
      expect(despues.rows[0].amount).toBe("250.00");
      expect(despues.rows[0].updated_at > antes.rows[0].updated_at).toBe(true);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("RLS: solo accounting/admin leen y escriben lo suyo; support no lee ni escribe; anon sin privilegios", async () => {
    const db = await base();
    try {
      await as(db, ACCOUNTING_1);
      const propia = await insertBudget(db, { version: "2026-v1" });
      await as(db, ACCOUNTING_2);
      const ajena = await insertBudget(db, {
        tenant: T2,
        account: ACC_INCOME_T2,
        version: "2026-v1",
      });

      // accounting de T1 ve solo T1 y puede editar/borrar lo suyo.
      await as(db, ACCOUNTING_1);
      await db.exec("set role authenticated");
      try {
        const visibles = await db.query<{ id: string }>("select id from public.budgets");
        expect(visibles.rows.map((r) => r.id)).toEqual([propia]);
        await expect(
          insertBudget(db, { tenant: T2, account: ACC_INCOME_T2, month: "2026-03-01" }),
        ).rejects.toThrow(/row-level security/i);
        const ajenasUpdate = await db.query(
          "update public.budgets set amount = 1 where id = $1::uuid returning id",
          [ajena],
        );
        expect(ajenasUpdate.rows).toEqual([]);
        const del = await db.query(
          "delete from public.budgets where id = $1::uuid returning id",
          [propia],
        );
        expect(del.rows).toHaveLength(1);
      } finally {
        await db.exec("reset role");
      }

      // support (sin lectura de dinero) no ve filas ni puede insertar.
      await as(db, ACCOUNTING_2);
      await insertBudget(db, {
        tenant: T2,
        account: ACC_INCOME_T2,
        month: "2026-04-01",
        version: "2026-v2",
      });
      await as(db, SUPPORT_1);
      await db.exec("set role authenticated");
      try {
        const visibles = await db.query("select id from public.budgets");
        expect(visibles.rows).toEqual([]);
        await expect(insertBudget(db, { month: "2026-05-01" })).rejects.toThrow(
          /row-level security/i,
        );
      } finally {
        await db.exec("reset role");
      }

      // admin de T1 puede insertar en T1.
      await as(db, ADMIN_1);
      await db.exec("set role authenticated");
      try {
        const id = await insertBudget(db, { month: "2026-06-01", account: ACC_CGS_T1 });
        expect(id).toBeTruthy();
      } finally {
        await db.exec("reset role");
      }

      // anon no tiene privilegios sobre la tabla.
      await db.exec("set role anon");
      try {
        await expect(db.query("select * from public.budgets")).rejects.toThrow(/permission denied/i);
      } finally {
        await db.exec("reset role");
      }

      // Privilegios esperados.
      const priv = await db.query<{ auth_select: boolean; auth_insert: boolean; anon_select: boolean }>(
        `select
           pg_catalog.has_table_privilege('authenticated', 'public.budgets', 'SELECT') as auth_select,
           pg_catalog.has_table_privilege('authenticated', 'public.budgets', 'INSERT') as auth_insert,
           pg_catalog.has_table_privilege('anon', 'public.budgets', 'SELECT') as anon_select`,
      );
      expect(priv.rows[0]).toEqual({ auth_select: true, auth_insert: true, anon_select: false });
    } finally {
      await db.close();
    }
  }, SLOW);
});
