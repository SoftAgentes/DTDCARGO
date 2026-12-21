// @vitest-environment node
/**
 * SDD-0733 · La 0603 real sobre PostgreSQL embebido.
 *
 * Prueba el mapa aprobado de siglas por tipo, el correlativo independiente por
 * tipo y tenant, la inmutabilidad de los códigos emitidos, la exclusión de
 * demos y la RPC admin-only con validación por tenant.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const sql = readFileSync(
  path.join(process.cwd(), "supabase/migrations/0603_siglas_por_tipo_documento.sql"),
  "utf8",
);

const SLOW = 120_000;
const T1 = "10000000-0000-4000-8000-000000000001";
const T2 = "10000000-0000-4000-8000-000000000002";
const T3 = "10000000-0000-4000-8000-000000000003";
const ADMIN = "20000000-0000-4000-8000-000000000001";
const NO_ADMIN = "20000000-0000-4000-8000-000000000002";
const OTHER_ADMIN = "20000000-0000-4000-8000-000000000003";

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

  create table public.tenants (
    id uuid primary key,
    invoice_code_prefix text not null default 'NT',
    invoice_code_padding smallint not null default 4,
    invoice_footer_text text,
    invoice_terms_text text
  );
  create table public.user_tenants (
    user_id uuid not null,
    tenant_id uuid not null references public.tenants(id),
    role text,
    disabled_at timestamptz,
    created_at timestamptz not null default now(),
    primary key (user_id, tenant_id)
  );
  create function public.get_user_tenant_id() returns uuid language sql stable
  as $$ select tenant_id from public.user_tenants where user_id = auth.uid() limit 1 $$;

  create table public.quotes (tenant_id uuid not null, quote_code text not null);
  create table public.sales_orders (tenant_id uuid not null, sales_order_code text not null);
  create table public.dispatch_orders (
    id uuid primary key default gen_random_uuid(),
    tenant_id uuid not null,
    order_code text not null,
    status text,
    hub text,
    route_id uuid,
    truck_id uuid,
    driver_id uuid,
    total_kg numeric,
    total_cbm numeric,
    package_count int,
    cities_ordered text[],
    parent_od_id uuid
  );
  create table public.invoices (tenant_id uuid not null, invoice_code text not null);
  create table public.purchase_orders (tenant_id uuid not null, purchase_order_code text not null);
  create table public.payment_receipts (tenant_id uuid not null, receipt_code text not null);
  create table public.supplier_payments (tenant_id uuid not null, payment_code text not null);

  create type operario_region as enum ('cn', 've');
  create type dispatch_split_reason as enum (
    'falta_volumen', 'cliente_pidio_esperar', 'dano_caja',
    'documentacion_pendiente', 'otro'
  );
  create table public.operario_pins (
    id uuid primary key,
    tenant_id uuid,
    role text,
    region operario_region,
    active boolean
  );
  create table public.dispatch_order_packages (
    od_id uuid not null,
    package_id uuid not null,
    package_kind text,
    markbox text,
    client_name text,
    city text,
    pay text,
    description text,
    boxes_total int,
    boxes_shipped int,
    weight_kg numeric,
    cbm numeric,
    hs_code text,
    aes_code text,
    split_reason dispatch_split_reason,
    split_reason_text text,
    primary key (od_id, package_id)
  );

  create function public.append_audit_event(
    uuid, text, uuid, text, uuid, text, text, text, text,
    jsonb, jsonb, jsonb, text, integer, text
  ) returns uuid language sql as $$ select '00000000-0000-4000-8000-000000000001'::uuid $$;

  insert into public.tenants (id, invoice_code_prefix, invoice_code_padding) values
    ('${T1}', 'NT', 4),
    ('${T2}', 'ND', 2),
    ('${T3}', 'NT', 4);
  insert into public.user_tenants (user_id, tenant_id, role) values
    ('${ADMIN}', '${T1}', 'admin'),
    ('${ADMIN}', '${T2}', 'admin'),
    ('${NO_ADMIN}', '${T1}', 'support'),
    ('${OTHER_ADMIN}', '${T3}', 'admin');

  insert into public.quotes (tenant_id, quote_code) values
    ('${T1}', 'Q-2026-0001'), ('${T1}', 'EST-2026-0002'),
    ('${T2}', 'EST-2026-0009');
  insert into public.sales_orders (tenant_id, sales_order_code) values
    ('${T1}', 'OV-2026-0004');
  insert into public.dispatch_orders (tenant_id, order_code) values
    ('${T1}', 'OD-2026-0002');
  insert into public.invoices (tenant_id, invoice_code) values
    ('${T1}', 'F-2026-0015'), ('${T1}', 'F-2026-0016'),
    ('${T1}', 'F-2026-D01'), ('${T1}', 'F-2026-D02'),
    ('${T1}', 'F-2026-D03'), ('${T1}', 'F-2026-D04'),
    ('${T1}', 'F-2026-D05'),
    ('${T2}', 'F-2026-0004');
  insert into public.purchase_orders (tenant_id, purchase_order_code) values
    ('${T1}', 'CA0002'), ('${T1}', 'OC-2025-0007');
  insert into public.payment_receipts (tenant_id, receipt_code) values
    ('${T1}', 'R-2026-0012');
  insert into public.supplier_payments (tenant_id, payment_code) values
    ('${T1}', 'OP-2026-0003');
`;

async function base(): Promise<PGlite> {
  const db = await pgliteLimpio({ pgcrypto });
  await db.exec(FIXTURE);
  await db.exec(sql);
  return db;
}

async function next(db: PGlite, fn: string, tenant: string): Promise<string> {
  const r = await db.query<{ code: string }>(
    `select public.${fn}($1::uuid) as code`,
    [tenant],
  );
  return r.rows[0].code;
}

describe("SDD-0733 · migración 0603", () => {
  it("usa el mapa aprobado por tipo, sin año, tras los históricos y sin contar demos", async () => {
    const db = await base();
    try {
      // Cotización: continúa tras Q-2026-0001 y EST-2026-0002 (dos series históricas).
      expect(await next(db, "next_quote_code", T1)).toBe("PR-0003");
      expect(await next(db, "next_estimate_code", T1)).toBe("PR-0003");
      expect(await next(db, "next_sales_order_code", T1)).toBe("OR-0005");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
      expect(await next(db, "next_dispatch_order_code", T1)).toBe("OD-0003");
      // Nota de entrega: F-2026-0016 y los demos F-2026-Dnn no saltan el contador.
      expect(await next(db, "next_invoice_code", T1)).toBe("NT-0017");
      // Compra: cuenta CA#### (0208) y OC-YYYY-NNNN (0124).
      expect(await next(db, "next_purchase_order_code", T1)).toBe("OC-0008");
      expect(await next(db, "next_receipt_code", T1)).toBe("RC-0013");
      expect(await next(db, "next_payment_order_code", T1)).toBe("OP-0004");
    } finally {
      await db.close();
    }
  }, SLOW);

  it("el correlativo es independiente por tipo y por tenant", async () => {
    const db = await base();
    try {
      // T2 conserva la configuración de nota de entrega migrada de la 0601 (ND/2).
      expect(await next(db, "next_invoice_code", T2)).toBe("ND-05");
      expect(await next(db, "next_quote_code", T2)).toBe("PR-0010");
      expect(await next(db, "next_sales_order_code", T2)).toBe("OR-0001");
      expect(await next(db, "next_purchase_order_code", T2)).toBe("OC-0001");
      // T3 no tiene documentos: cada tipo arranca en su PR-0001 propio.
      expect(await next(db, "next_quote_code", T3)).toBe("PR-0001");
      expect(await next(db, "next_receipt_code", T3)).toBe("RC-0001");
      // T1 no se contamina con T2/T3.
      expect(await next(db, "next_quote_code", T1)).toBe("PR-0003");
    } finally {
      await db.close();
    }
  }, SLOW);

  it("cambiar sigla/relleno solo afecta a documentos nuevos y no renumera históricos", async () => {
    const db = await base();
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
      const r = await db.query<{ data: Record<string, unknown> }>(
        `select public.update_document_numbering_settings($1::uuid, 'quote', 'ct', 2::smallint) as data`,
        [T1],
      );
      expect(r.rows[0].data).toEqual({ doc_type: "quote", prefix: "CT", padding: 2 });
      expect(await next(db, "next_quote_code", T1)).toBe("CT-03");
      expect(await next(db, "next_estimate_code", T1)).toBe("CT-03");

      // Emitidos intactos (inmutables); el otro tenant conserva su configuración.
      const emitidos = await db.query<{ quote_code: string }>(
        "select quote_code from public.quotes where tenant_id = $1 order by quote_code",
        [T1],
      );
      expect(emitidos.rows.map((x) => x.quote_code)).toEqual(["EST-2026-0002", "Q-2026-0001"]);
      expect(await next(db, "next_quote_code", T2)).toBe("PR-0010");

      // La RPC histórica de la nota de entrega sigue funcionando y sincroniza tenants.
      const inv = await db.query<{ data: Record<string, unknown> }>(
        "select public.update_invoice_numbering_settings($1::uuid, 'NE', 3::smallint) as data",
        [T1],
      );
      expect(inv.rows[0].data).toEqual({ prefix: "NE", padding: 3 });
      expect(await next(db, "next_invoice_code", T1)).toBe("NE-017");
      const t = await db.query<{ invoice_code_prefix: string; invoice_code_padding: number }>(
        "select invoice_code_prefix, invoice_code_padding from public.tenants where id = $1::uuid",
        [T1],
      );
      expect(t.rows[0]).toEqual({ invoice_code_prefix: "NE", invoice_code_padding: 3 });
      const facturas = await db.query<{ invoice_code: string }>(
        "select invoice_code from public.invoices where tenant_id = $1 order by invoice_code limit 2",
        [T1],
      );
      expect(facturas.rows.map((x) => x.invoice_code)).toEqual(["F-2026-0015", "F-2026-0016"]);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("admin por tenant: solo edita donde es admin activo y rechaza entradas inválidas", async () => {
    const db = await base();
    try {
      // NO_ADMIN es support en T1.
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [NO_ADMIN]);
      await expect(
        db.query(
          "select public.update_document_numbering_settings($1::uuid, 'quote', 'ZZ', 2::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/permission_denied/);

      // OTHER_ADMIN es admin de T3, no de T1.
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [OTHER_ADMIN]);
      await expect(
        db.query(
          "select public.update_document_numbering_settings($1::uuid, 'quote', 'ZZ', 2::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/permission_denied/);

      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
      // ADMIN edita T2 (no el primero por orden de filas) y T1 queda intacto.
      await db.query(
        "select public.update_document_numbering_settings($1::uuid, 'sales_order', 'VEN', 1::smallint)",
        [T2],
      );
      expect(await next(db, "next_sales_order_code", T2)).toBe("VEN-1");
      expect(await next(db, "next_sales_order_code", T1)).toBe("OR-0005");

      await expect(
        db.query(
          "select public.update_document_numbering_settings($1::uuid, 'quote', '2PR', 4::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/invalid_input/);
      await expect(
        db.query(
          "select public.update_document_numbering_settings($1::uuid, 'quote', 'PR', 9::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/invalid_input/);
      await expect(
        db.query(
          "select public.update_document_numbering_settings($1::uuid, 'factura', 'FA', 4::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/invalid_input/);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("el split de despacho P2 usa el correlativo configurable y queda la espera declarada", () => {
    expect(sql).toContain(
      "v_new_code := public.next_document_code_for(v_tenant_id, 'dispatch_order');",
    );
    expect(sql).not.toContain("substring(order_code from 'OD-'");
  });
});
