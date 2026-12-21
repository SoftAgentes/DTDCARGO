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
const T2 = "10000000-0000-4000-8000-000000000002";
const T3 = "10000000-0000-4000-8000-000000000003";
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

  it("guarda prefijo/relleno siendo admin y el próximo código usa la configuración sin tocar los emitidos", async () => {
    const db = await base();
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
      const r = await db.query<{ data: { prefix: string; padding: number } }>(
        "select public.update_invoice_numbering_settings($1::uuid, 'nd', 2::smallint) as data",
        [T1],
      );
      expect(r.rows[0].data).toMatchObject({ prefix: "ND", padding: 2 });
      const next = await db.query<{ code: string }>(
        "select public.next_invoice_code($1::uuid) as code",
        [T1],
      );
      expect(next.rows[0].code).toBe("ND-17");
      // Los códigos ya emitidos no cambian al cambiar la configuración.
      const emitidos = await db.query<{ invoice_code: string }>(
        "select invoice_code from public.invoices where tenant_id = $1 order by invoice_code",
        [T1],
      );
      expect(emitidos.rows.map((x) => x.invoice_code)).toEqual(["F-2026-0015", "F-2026-0016"]);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("excluye los códigos demo F-2026-Dnn del correlativo", async () => {
    const db = await base();
    try {
      await db.query("insert into public.tenants (id) values ($1::uuid)", [T2]);
      await db.query(
        `insert into public.invoices (tenant_id, invoice_code) values
          ($1::uuid, 'F-2026-D01'), ($1::uuid, 'F-2026-D02'),
          ($1::uuid, 'F-2026-D03'), ($1::uuid, 'F-2026-D04'),
          ($1::uuid, 'F-2026-D05'), ($1::uuid, 'F-2026-0002')`,
        [T2],
      );
      const next = await db.query<{ code: string }>(
        "select public.next_invoice_code($1::uuid) as code",
        [T2],
      );
      expect(next.rows[0].code).toBe("NT-0003");
    } finally {
      await db.close();
    }
  }, SLOW);

  it("dos años con el mismo número no chocan y el consecutivo sigue tras el mayor", async () => {
    const db = await base();
    try {
      await db.query("insert into public.tenants (id) values ($1::uuid)", [T2]);
      await db.query(
        `insert into public.invoices (tenant_id, invoice_code) values
          ($1::uuid, 'F-2025-0007'), ($1::uuid, 'F-2026-0007')`,
        [T2],
      );
      const next = await db.query<{ code: string }>(
        "select public.next_invoice_code($1::uuid) as code",
        [T2],
      );
      expect(next.rows[0].code).toBe("NT-0008");
      const emitidos = await db.query<{ invoice_code: string }>(
        "select invoice_code from public.invoices where tenant_id = $1 order by invoice_code",
        [T2],
      );
      expect(emitidos.rows.map((x) => x.invoice_code)).toEqual(["F-2025-0007", "F-2026-0007"]);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("admin multi-tenant: solo edita el tenant indicado donde es admin activo", async () => {
    const db = await base();
    try {
      await db.query("insert into public.tenants (id) values ($1::uuid), ($2::uuid)", [T2, T3]);
      // ADMIN es admin activo de T1 y T2; NO_ADMIN solo de T1 (support).
      await db.query(
        `insert into public.user_tenants (user_id, tenant_id, role, created_at) values
          ($1::uuid, $2::uuid, 'admin', now() + interval '1 day'),
          ($3::uuid, $4::uuid, 'admin', now() + interval '2 days')`,
        [ADMIN, T2, NO_ADMIN, T3],
      );
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);

      // Edita T2 (no el primero por created_at) y T1 queda intacto.
      await db.query(
        "select public.update_invoice_numbering_settings($1::uuid, 'ZZ', 2::smallint)",
        [T2],
      );
      const t = await db.query<{ id: string; invoice_code_prefix: string; invoice_code_padding: number }>(
        "select id, invoice_code_prefix, invoice_code_padding from public.tenants where id in ($1::uuid, $2::uuid, $3::uuid) order by id",
        [T1, T2, T3],
      );
      expect(t.rows).toEqual([
        expect.objectContaining({ id: T1, invoice_code_prefix: "NT", invoice_code_padding: 4 }),
        expect.objectContaining({ id: T2, invoice_code_prefix: "ZZ", invoice_code_padding: 2 }),
        expect.objectContaining({ id: T3, invoice_code_prefix: "NT", invoice_code_padding: 4 }),
      ]);

      // No puede editar un tenant donde no es admin (T3 es de NO_ADMIN).
      await expect(
        db.query(
          "select public.update_invoice_numbering_settings($1::uuid, 'YY', 4::smallint)",
          [T3],
        ),
      ).rejects.toThrow(/permission_denied/);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("rechaza a quien no es admin y los prefijos/rellenos inválidos", async () => {
    const db = await base();
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [NO_ADMIN]);
      await expect(
        db.query(
          "select public.update_invoice_numbering_settings($1::uuid, 'ND', 4::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/permission_denied/);

      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
      await expect(
        db.query(
          "select public.update_invoice_numbering_settings($1::uuid, '2ND', 4::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/invalid_input/);
      await expect(
        db.query(
          "select public.update_invoice_numbering_settings($1::uuid, 'ND', 9::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/invalid_input/);
    } finally {
      await db.close();
    }
  }, SLOW);
});

it("0601 aplicada en producción: sin espera, sellada con identidad exacta y sin degradación declarada", () => {
  const NOMBRE = "0601_nota_entrega_numeracion";
  const ROOT = process.cwd();
  const lock = JSON.parse(readFileSync(path.resolve(ROOT, "supabase/migrations.lock.json"), "utf8")) as {
    selladas: Record<string, unknown>;
  };
  const baseline = JSON.parse(
    readFileSync(path.resolve(ROOT, "supabase/migrations-baseline.json"), "utf8"),
  ) as { pendingBelowCutoff: Record<string, string> };
  const declaraciones = JSON.parse(
    readFileSync(path.resolve(ROOT, "supabase/pending-migration-symbol-declarations.json"), "utf8"),
  ) as { degradations?: Array<{ migration?: string }> };
  expect(baseline.pendingBelowCutoff).not.toHaveProperty(NOMBRE);
  expect(lock.selladas[NOMBRE]).toMatchObject({
    bytes: readFileSync(path.resolve(ROOT, `supabase/migrations/${NOMBRE}.sql`)).length,
    md5: "650f476877fd7f1b78d9ab2d9f742da5",
    sha256: "145523a7afd51348ca6b189061b53490bf262b39fdc7977dffa26a4004b84aba",
    ledger: { forma: "exacta" },
  });
  expect((declaraciones.degradations ?? []).some((d) => d.migration === NOMBRE)).toBe(false);
});
