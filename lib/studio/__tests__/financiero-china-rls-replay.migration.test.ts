// @vitest-environment node
/**
 * SDD-0683 · Reparación de replay de 0587 (migración 0597, patrón 0388).
 *
 * - 0597 sólo cambia el payload del ledger de 0587: baja el preflight
 *   operativo `platform_admins` vacía de raise exception a raise notice; el
 *   resto queda byte a byte igual; es idempotente.
 * - Replay con platform_admins VACÍA (branch efímero): el payload parcheado de
 *   0587 aplica, crea las policies superadmin y revoca DELETE. El original
 *   (control rojo) aborta en ese escenario.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const M0587 = readFileSync(
  resolve(ROOT, "supabase/migrations/0587_financiero_china_rls_superadmin.sql"),
  "utf8",
).replace(/\r\n/g, "\n");
const M0597 = readFileSync(
  resolve(ROOT, "supabase/migrations/0597_reparar_gate_0587_replay.sql"),
  "utf8",
).replace(/\r\n/g, "\n");

const TABLAS = [
  "supplier_charges",
  "supplier_credit_notes",
  "currency_conversions",
  "partner_ledger_entries",
  "supplier_claim_offsets",
  "partner_statements",
  "partner_statement_lines",
] as const;

const FIXTURE_REPLAY = `
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end;
$roles$;
grant usage on schema public to anon, authenticated, service_role;

create table public.platform_admins (user_id uuid primary key);
create function public.get_user_tenant_id() returns uuid language sql stable as $$ select null::uuid $$;
create function public.is_tenant_admin() returns boolean language sql stable as $$ select false $$;
create function public.is_platform_admin() returns boolean language sql stable as $$ select false $$;
grant execute on function public.get_user_tenant_id() to authenticated;
grant execute on function public.is_tenant_admin() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;

do $tablas$
declare t text;
begin
  foreach t in array array[
    'supplier_charges','supplier_credit_notes','currency_conversions',
    'partner_ledger_entries','supplier_claim_offsets','partner_statements',
    'partner_statement_lines'
  ] loop
    execute format('create table public.%I (id uuid primary key, tenant_id uuid, deleted_at timestamptz)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (true) with check (true)', t || ' by tenant', t);
  end loop;
end;
$tablas$;
`;

async function conLedger() {
  const db = await pgliteLimpio();
  await db.exec(`
    create schema if not exists supabase_migrations;
    create table supabase_migrations.schema_migrations (
      version text primary key,
      statements text[] not null
    );
  `);
  return db;
}

async function conReplayVacio() {
  const db = await pgliteLimpio();
  await db.exec(FIXTURE_REPLAY);
  return db;
}

async function replay(db: PGlite, sql: string) {
  await db.exec(sql);
  const { rows } = await db.query<{ n: number }>(
    `select count(*)::int as n from pg_policies
     where schemaname = 'public' and policyname like '% superadmin'`,
  );
  expect(rows[0]?.n).toBe(7);
  const privs = await db.query<{ t: string; del: boolean }>(
    `select t, has_table_privilege('authenticated', 'public.' || t, 'DELETE') as del
     from unnest($1::text[]) as t`,
    [TABLAS],
  );
  for (const f of privs.rows) expect(f.del, f.t).toBe(false);
}

describe("SDD-0683 · reparación de replay de 0587 (0597)", () => {
  it("0597 baja solo el gate operativo al notice en el ledger, preserva el resto y es idempotente", async () => {
    const db = await conLedger();
    try {
      await db.query(
        "insert into supabase_migrations.schema_migrations (version, statements) values ($1, $2)",
        ["20261221010044", [M0587]],
      );
      await db.exec(M0597);

      const { rows } = await db.query<{ statements: string[] }>(
        "select statements from supabase_migrations.schema_migrations where version = '20261221010044'",
      );
      const parcheado = rows[0].statements[0];
      expect(parcheado).not.toContain("raise exception '0587 abortado:");
      expect(parcheado).toContain("raise notice '0587 abortado:");
      expect(parcheado.replace("raise notice '0587 abortado:", "raise exception '0587 abortado:")).toBe(M0587);

      // Replay/idempotencia: correr 0597 otra vez no cambia nada.
      await db.exec(M0597);
      const { rows: rows2 } = await db.query<{ statements: string[] }>(
        "select statements from supabase_migrations.schema_migrations where version = '20261221010044'",
      );
      expect(rows2[0].statements[0]).toBe(parcheado);
    } finally {
      await db.close();
    }
  });

  it("preflight: falla si no hay entry de 0587 o si hay dos", async () => {
    const dbVacio = await conLedger();
    try {
      await expect(dbVacio.exec(M0597)).rejects.toThrow(/0597 abortada/);
    } finally {
      await dbVacio.close();
    }

    const dbDoble = await conLedger();
    try {
      await dbDoble.query(
        "insert into supabase_migrations.schema_migrations (version, statements) values ($1, $2), ($3, $4)",
        ["1", [M0587], "2", [M0587]],
      );
      await expect(dbDoble.exec(M0597)).rejects.toThrow(/0597 abortada/);
    } finally {
      await dbDoble.close();
    }
  });

  it("0597 aplicada en producción: queda sellada con la identidad exacta y fuera de pendingBelowCutoff", () => {
    const lock = JSON.parse(
      readFileSync(resolve(ROOT, "supabase/migrations.lock.json"), "utf8"),
    ) as { selladas: Record<string, unknown> };
    const baseline = JSON.parse(
      readFileSync(resolve(ROOT, "supabase/migrations-baseline.json"), "utf8"),
    ) as { pendingBelowCutoff: Record<string, string> };
    const bytes = readFileSync(
      resolve(ROOT, "supabase/migrations/0597_reparar_gate_0587_replay.sql"),
    ).length;
    expect(baseline.pendingBelowCutoff).not.toHaveProperty("0597_reparar_gate_0587_replay");
    expect(lock.selladas["0597_reparar_gate_0587_replay"]).toMatchObject({
      bytes,
      md5: "55a0945d9d933afe9500e471d7636656",
      ledger: { forma: "exacta" },
    });
  });

  it("replay con platform_admins vacía: el original de 0587 aborta (control rojo) y el parcheado aplica", async () => {
    const dbOriginal = await conReplayVacio();
    try {
      await expect(dbOriginal.exec(M0587)).rejects.toThrow(/0587 abortado/);
    } finally {
      await dbOriginal.close();
    }

    const dbLedger = await conLedger();
    let parcheado: string;
    try {
      await dbLedger.query(
        "insert into supabase_migrations.schema_migrations (version, statements) values ($1, $2)",
        ["20261221010044", [M0587]],
      );
      await dbLedger.exec(M0597);
      const { rows } = await dbLedger.query<{ statements: string[] }>(
        "select statements from supabase_migrations.schema_migrations where version = '20261221010044'",
      );
      parcheado = rows[0].statements[0];
    } finally {
      await dbLedger.close();
    }

    const dbReplay = await conReplayVacio();
    try {
      await replay(dbReplay, parcheado);
      const { rows } = await dbReplay.query<{ n: number }>(
        "select count(*)::int as n from public.platform_admins",
      );
      expect(rows[0]?.n, "no siembra platform_admins").toBe(0);
    } finally {
      await dbReplay.close();
    }
  });
});
