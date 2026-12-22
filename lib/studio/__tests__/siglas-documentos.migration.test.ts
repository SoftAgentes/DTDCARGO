// @vitest-environment node
/**
 * SDD-0733 · La 0603 real sobre PostgreSQL embebido.
 *
 * Prueba el mapa aprobado de siglas por tipo, el correlativo independiente por
 * tipo y tenant, la inmutabilidad de los códigos emitidos, la exclusión de
 * demos, el aislamiento por tenant (assert_tenant_match), la RPC admin-only con
 * auditoría, RLS/grants/unique reales, idempotencia de la migración, ejecución
 * de bodeguero_split_p2 y el lock de serialización.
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
const USER_T2 = "20000000-0000-4000-8000-000000000004";
const OD_ID = "40000000-0000-4000-8000-000000000001";
const PKG_ID = "40000000-0000-4000-8000-000000000002";
const OP_ID = "40000000-0000-4000-8000-000000000003";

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
  grant select on public.user_tenants to authenticated;
  create function public.get_user_tenant_id() returns uuid language sql stable
  as $$ select tenant_id from public.user_tenants where user_id = auth.uid() limit 1 $$;
  create function public.assert_tenant_match(p_tenant_id uuid)
  returns void language plpgsql security definer set search_path = public
  as $$
  declare
    v_caller_tenant uuid := public.get_user_tenant_id();
  begin
    if p_tenant_id is null then
      raise exception 'Tenant ID required' using errcode = '42501';
    end if;
    if v_caller_tenant is null then
      raise exception 'Authenticated tenant required for this operation' using errcode = '42501';
    end if;
    if p_tenant_id <> v_caller_tenant then
      raise exception 'Tenant mismatch: caller does not belong to tenant %', p_tenant_id
        using errcode = '42501';
    end if;
  end;
  $$;
  grant execute on function public.assert_tenant_match(uuid) to authenticated;

  create table public.quotes (
    tenant_id uuid not null, quote_code text not null,
    unique (tenant_id, quote_code)
  );
  create table public.sales_orders (
    tenant_id uuid not null, sales_order_code text not null,
    unique (tenant_id, sales_order_code)
  );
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
    parent_od_id uuid,
    unique (tenant_id, order_code)
  );
  create table public.invoices (
    tenant_id uuid not null, invoice_code text not null,
    unique (tenant_id, invoice_code)
  );
  create table public.purchase_orders (
    tenant_id uuid not null, purchase_order_code text not null,
    unique (tenant_id, purchase_order_code)
  );
  create table public.payment_receipts (
    tenant_id uuid not null, receipt_code text not null,
    unique (tenant_id, receipt_code)
  );
  create table public.supplier_payments (
    tenant_id uuid not null, payment_code text not null,
    unique (tenant_id, payment_code)
  );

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

  create table public.audit_calls (
    id bigserial primary key,
    tenant_id uuid,
    entity_type text,
    entity_id uuid,
    actor_type text,
    actor_id uuid,
    event_type text,
    source text,
    outcome text,
    description text,
    before_state jsonb,
    after_state jsonb,
    metadata jsonb,
    actor_note text,
    version int,
    visibility text
  );
  create function public.append_audit_event(
    p_tenant uuid, p_entity_type text, p_entity_id uuid, p_actor_type text,
    p_actor_id uuid, p_event_type text, p_source text, p_outcome text,
    p_description text, p_before jsonb, p_after jsonb, p_metadata jsonb,
    p_actor_note text, p_version int, p_visibility text
  ) returns uuid language plpgsql as $$
  begin
    insert into public.audit_calls (
      tenant_id, entity_type, entity_id, actor_type, actor_id, event_type,
      source, outcome, description, before_state, after_state, metadata,
      actor_note, version, visibility
    ) values (
      p_tenant, p_entity_type, p_entity_id, p_actor_type, p_actor_id,
      p_event_type, p_source, p_outcome, p_description, p_before, p_after,
      p_metadata, p_actor_note, p_version, p_visibility
    );
    return gen_random_uuid();
  end;
  $$;

  insert into public.tenants (id, invoice_code_prefix, invoice_code_padding) values
    ('${T1}', 'NT', 4),
    ('${T2}', 'ND', 2),
    ('${T3}', 'NT', 4);
  insert into public.user_tenants (user_id, tenant_id, role) values
    ('${ADMIN}', '${T1}', 'admin'),
    ('${ADMIN}', '${T2}', 'admin'),
    ('${NO_ADMIN}', '${T1}', 'support'),
    ('${OTHER_ADMIN}', '${T3}', 'admin'),
    ('${USER_T2}', '${T2}', 'admin');

  insert into public.quotes (tenant_id, quote_code) values
    ('${T1}', 'Q-2026-0001'), ('${T1}', 'EST-2026-0002'),
    ('${T2}', 'EST-2026-0009');
  insert into public.sales_orders (tenant_id, sales_order_code) values
    ('${T1}', 'OV-2026-0004');
  insert into public.dispatch_orders (id, tenant_id, order_code) values
    ('${OD_ID}', '${T1}', 'OD-2026-0002');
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

async function as(db: PGlite, userId: string): Promise<void> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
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
      // Presupuesto: continúa tras Q-2026-0001 y EST-2026-0002 (dos series históricas).
      await as(db, NO_ADMIN);
      expect(await next(db, "next_quote_code", T1)).toBe("PR-0003");
      expect(await next(db, "next_estimate_code", T1)).toBe("PR-0003");
      expect(await next(db, "next_sales_order_code", T1)).toBe("OR-0005");
      await as(db, ADMIN);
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

  it("un tenant no puede numerar ni leer correlativos de otro", async () => {
    const db = await base();
    try {
      await as(db, NO_ADMIN); // solo pertenece a T1
      await expect(next(db, "next_quote_code", T2)).rejects.toThrow(/Tenant mismatch/);
      await expect(next(db, "next_quote_code", T3)).rejects.toThrow(/Tenant mismatch/);
      expect(await next(db, "next_quote_code", T1)).toBe("PR-0003");

      await as(db, NO_ADMIN);
      await db.exec("set role authenticated");
      try {
        const propias = await db.query<{ tenant_id: string }>(
          "select tenant_id from public.tenant_document_numbering",
        );
        expect(propias.rows).toEqual([{ tenant_id: T1 }]);
        await as(db, OTHER_ADMIN); // T3 no ve la fila de T1
        const ajenas = await db.query<{ tenant_id: string }>(
          "select tenant_id from public.tenant_document_numbering",
        );
        expect(ajenas.rows).toEqual([{ tenant_id: T3 }]);
      } finally {
        await db.exec("reset role");
      }
    } finally {
      await db.close();
    }
  }, SLOW);

  it("el correlativo es independiente por tipo y por tenant", async () => {
    const db = await base();
    try {
      // T2 conserva la configuración de nota de entrega migrada de la 0601 (ND/2).
      expect(await next(db, "next_invoice_code", T2)).toBe("ND-05");
      await as(db, USER_T2);
      expect(await next(db, "next_quote_code", T2)).toBe("PR-0010");
      expect(await next(db, "next_sales_order_code", T2)).toBe("OR-0001");
      expect(await next(db, "next_purchase_order_code", T2)).toBe("OC-0001");
      // T3 no tiene documentos: cada tipo arranca en su PR-0001 propio.
      await as(db, OTHER_ADMIN);
      expect(await next(db, "next_quote_code", T3)).toBe("PR-0001");
      expect(await next(db, "next_receipt_code", T3)).toBe("RC-0001");
      // T1 no se contamina con T2/T3.
      await as(db, NO_ADMIN);
      expect(await next(db, "next_quote_code", T1)).toBe("PR-0003");
    } finally {
      await db.close();
    }
  }, SLOW);

  it("cambiar sigla/relleno solo afecta a documentos nuevos, no renumera históricos y audita", async () => {
    const db = await base();
    try {
      await as(db, ADMIN);
      const r = await db.query<{ data: Record<string, unknown> }>(
        `select public.update_document_numbering_settings($1::uuid, 'quote', 'ct', 2::smallint) as data`,
        [T1],
      );
      expect(r.rows[0].data).toEqual({ doc_type: "quote", prefix: "CT", padding: 2 });
      await as(db, NO_ADMIN);
      expect(await next(db, "next_quote_code", T1)).toBe("CT-03");
      expect(await next(db, "next_estimate_code", T1)).toBe("CT-03");

      // Emitidos intactos (inmutables); el otro tenant conserva su configuración.
      const emitidos = await db.query<{ quote_code: string }>(
        "select quote_code from public.quotes where tenant_id = $1 order by quote_code",
        [T1],
      );
      expect(emitidos.rows.map((x) => x.quote_code)).toEqual(["EST-2026-0002", "Q-2026-0001"]);
      await as(db, USER_T2);
      expect(await next(db, "next_quote_code", T2)).toBe("PR-0010");

      // La RPC histórica de la nota de entrega sigue funcionando y sincroniza tenants.
      await as(db, ADMIN);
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

      const audits = await db.query<{
        tenant_id: string;
        entity_type: string;
        entity_id: string;
        actor_type: string;
        actor_id: string;
        event_type: string;
        source: string;
        outcome: string;
        description: string;
        before_state: Record<string, unknown>;
        after_state: Record<string, unknown>;
      }>("select * from public.audit_calls order by id");
      expect(audits.rows).toHaveLength(2);
      expect(audits.rows[0]).toMatchObject({
        tenant_id: T1,
        entity_type: "tenant",
        entity_id: T1,
        actor_type: "user",
        actor_id: ADMIN,
        event_type: "document_numbering_updated",
        source: "rpc",
        outcome: "succeeded",
        before_state: { doc_type: "quote", prefix: "PR", padding: 4 },
        after_state: { doc_type: "quote", prefix: "CT", padding: 2 },
      });
      expect(audits.rows[0].description).toContain("numeración de documentos");
      expect(audits.rows[1]).toMatchObject({
        tenant_id: T1,
        event_type: "document_numbering_updated",
        before_state: { doc_type: "invoice", prefix: "NT", padding: 4 },
        after_state: { doc_type: "invoice", prefix: "NE", padding: 3 },
      });
    } finally {
      await db.close();
    }
  }, SLOW);

  it("admin por tenant: solo edita donde es admin activo y rechaza entradas inválidas", async () => {
    const db = await base();
    try {
      // NO_ADMIN es support en T1.
      await as(db, NO_ADMIN);
      await expect(
        db.query(
          "select public.update_document_numbering_settings($1::uuid, 'quote', 'ZZ', 2::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/permission_denied/);

      // OTHER_ADMIN es admin de T3, no de T1.
      await as(db, OTHER_ADMIN);
      await expect(
        db.query(
          "select public.update_document_numbering_settings($1::uuid, 'quote', 'ZZ', 2::smallint)",
          [T1],
        ),
      ).rejects.toThrow(/permission_denied/);

      await as(db, ADMIN);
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

  it("RLS, grants y unique reales de 0603", async () => {
    const db = await base();
    try {
      const priv = await db.query<Record<string, boolean>>(`
        select
          has_table_privilege('authenticated', 'public.tenant_document_numbering', 'SELECT') as auth_select,
          has_table_privilege('authenticated', 'public.tenant_document_numbering', 'INSERT') as auth_insert,
          has_table_privilege('authenticated', 'public.tenant_document_numbering', 'UPDATE') as auth_update,
          has_table_privilege('authenticated', 'public.tenant_document_numbering', 'DELETE') as auth_delete,
          has_table_privilege('anon', 'public.tenant_document_numbering', 'SELECT') as anon_select,
          has_function_privilege('authenticated', 'public.next_quote_code(uuid)', 'EXECUTE') as auth_next_quote,
          has_function_privilege('anon', 'public.next_quote_code(uuid)', 'EXECUTE') as anon_next_quote,
          has_function_privilege('authenticated', 'public.next_document_code_for(uuid,text)', 'EXECUTE') as auth_internal,
          has_function_privilege('authenticated', 'public.update_document_numbering_settings(uuid,text,text,smallint)', 'EXECUTE') as auth_update_fn,
          has_function_privilege('anon', 'public.update_document_numbering_settings(uuid,text,text,smallint)', 'EXECUTE') as anon_update_fn
      `);
      expect(priv.rows[0]).toEqual({
        auth_select: true,
        auth_insert: false,
        auth_update: false,
        auth_delete: false,
        anon_select: false,
        auth_next_quote: true,
        anon_next_quote: false,
        auth_internal: false,
        auth_update_fn: true,
        anon_update_fn: false,
      });

      // RLS real: authenticated solo ve las filas de su tenant y no puede escribir.
      await as(db, NO_ADMIN);
      await db.exec("set role authenticated");
      try {
        await expect(
          db.query(
            "insert into public.tenant_document_numbering (tenant_id, doc_type, prefix, padding) values ($1::uuid, 'quote', 'ZZ', 1)",
            [T1],
          ),
        ).rejects.toThrow(/permission denied/);
        await expect(
          db.query("update public.tenant_document_numbering set prefix = 'ZZ'"),
        ).rejects.toThrow(/permission denied/);
        await expect(
          db.query("delete from public.tenant_document_numbering"),
        ).rejects.toThrow(/permission denied/);
        const visibles = await db.query<{ tenant_id: string; doc_type: string }>(
          "select tenant_id, doc_type from public.tenant_document_numbering",
        );
        expect(visibles.rows).toEqual([{ tenant_id: T1, doc_type: "invoice" }]);
      } finally {
        await db.exec("reset role");
      }
      await db.exec("set role anon");
      try {
        await expect(
          db.query("select * from public.tenant_document_numbering"),
        ).rejects.toThrow(/permission denied/);
      } finally {
        await db.exec("reset role");
      }

      // Unique reales: duplicar el código de cada tipo choca con 23505.
      const cases: Array<[string, string, string]> = [
        ["quotes", "quote_code", "Q-2026-0001"],
        ["sales_orders", "sales_order_code", "OV-2026-0004"],
        ["dispatch_orders", "order_code", "OD-2026-0002"],
        ["invoices", "invoice_code", "F-2026-0016"],
        ["purchase_orders", "purchase_order_code", "CA0002"],
        ["payment_receipts", "receipt_code", "R-2026-0012"],
        ["supplier_payments", "payment_code", "OP-2026-0003"],
      ];
      for (const [table, column, code] of cases) {
        await expect(
          db.query(
            `insert into public.${table} (tenant_id, ${column}) values ($1::uuid, $2)`,
            [T1, code],
          ),
        ).rejects.toThrow(/duplicate key|unique/i);
      }
    } finally {
      await db.close();
    }
  }, SLOW);

  it("es idempotente: re-aplicar 0603 no falla ni pierde configuración o filas", async () => {
    const db = await base();
    try {
      await as(db, ADMIN);
      await db.query(
        "select public.update_document_numbering_settings($1::uuid, 'quote', 'CT', 2::smallint)",
        [T1],
      );
      const before = await db.query<{ n: number }>(
        "select count(*)::int as n from public.tenant_document_numbering",
      );
      const auditsBefore = await db.query<{ n: number }>(
        "select count(*)::int as n from public.audit_calls",
      );

      await db.exec(sql);

      const after = await db.query<{ n: number }>(
        "select count(*)::int as n from public.tenant_document_numbering",
      );
      const auditsAfter = await db.query<{ n: number }>(
        "select count(*)::int as n from public.audit_calls",
      );
      expect(after.rows[0].n).toBe(before.rows[0].n);
      expect(auditsAfter.rows[0].n).toBe(auditsBefore.rows[0].n);
      await as(db, NO_ADMIN);
      expect(await next(db, "next_quote_code", T1)).toBe("CT-03");
      const cfg = await db.query<{ prefix: string; padding: number }>(
        "select prefix, padding from public.tenant_document_numbering where tenant_id = $1::uuid and doc_type = 'quote'",
        [T1],
      );
      expect(cfg.rows).toEqual([{ prefix: "CT", padding: 2 }]);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("ejecuta bodeguero_split_p2 con el correlativo configurable y serializa con advisory lock", async () => {
    const db = await base();
    try {
      await as(db, ADMIN);
      await db.query(
        "select public.update_document_numbering_settings($1::uuid, 'dispatch_order', 'DS', 2::smallint)",
        [T1],
      );
      await db.query(
        `insert into public.operario_pins (id, tenant_id, role, region, active)
         values ($1::uuid, $2::uuid, 'bodeguero', 've', true)`,
        [OP_ID, T1],
      );
      await db.query(
        `insert into public.dispatch_order_packages (
           od_id, package_id, package_kind, markbox, client_name, city, pay,
           description, boxes_total, boxes_shipped, weight_kg, cbm, hs_code, aes_code
         ) values ($1::uuid, $2::uuid, 'warehouse_receipt_cn', 'DTD-9001',
           'Cliente Sintético', 'Caracas', 'pendiente', 'Caja', 5, 0, 10, 2, null, null)`,
        [OD_ID, PKG_ID],
      );

      const r = await db.query<{ id: string }>(
        `select public.bodeguero_split_p2(
           $1::uuid, $2::uuid, $3::uuid, 2, 'falta_volumen'::dispatch_split_reason, 'prueba'
         ) as id`,
        [OP_ID, OD_ID, PKG_ID],
      );
      const newId = r.rows[0].id;
      expect(newId).toBeTruthy();

      const nueva = await db.query<{ order_code: string; parent_od_id: string; status: string }>(
        "select order_code, parent_od_id, status from public.dispatch_orders where id = $1::uuid",
        [newId],
      );
      expect(nueva.rows[0]).toEqual({
        order_code: "DS-03",
        parent_od_id: OD_ID,
        status: "creada",
      });
      const original = await db.query<{ boxes_shipped: number }>(
        "select boxes_shipped from public.dispatch_order_packages where od_id = $1::uuid and package_id = $2::uuid",
        [OD_ID, PKG_ID],
      );
      expect(original.rows[0].boxes_shipped).toBe(2);
      const nuevaPkg = await db.query<{ boxes_total: number; boxes_shipped: number }>(
        "select boxes_total, boxes_shipped from public.dispatch_order_packages where od_id = $1::uuid",
        [newId],
      );
      expect(nuevaPkg.rows[0]).toEqual({ boxes_total: 3, boxes_shipped: 3 });

      // El lock consultivo por tenant+tipo queda tomado dentro de la transacción.
      await as(db, NO_ADMIN);
      await db.exec("begin");
      try {
        await db.query("select public.next_quote_code($1::uuid)", [T1]);
        const locks = await db.query<{ classid: number; granted: boolean }>(
          "select classid, granted from pg_locks where locktype = 'advisory' and classid = 733",
        );
        expect(locks.rows.length).toBeGreaterThan(0);
        expect(locks.rows.every((l) => l.granted)).toBe(true);
      } finally {
        await db.exec("rollback");
      }
    } finally {
      await db.close();
    }
  }, SLOW);

  it("el SQL usa el split con correlativo configurable y declara el lock", () => {
    expect(sql).toContain(
      "v_new_code := public.next_document_code_for(v_tenant_id, 'dispatch_order');",
    );
    expect(sql).not.toContain("substring(order_code from 'OD-'");
    expect(sql).toContain("pg_catalog.pg_advisory_xact_lock(");
    expect(sql).toContain("733,");
    expect(sql).toContain("perform public.assert_tenant_match(p_tenant_id);");
  });
});

it("0603 aplicada en producción: sin espera, sellada con identidad exacta y sin degradación declarada", () => {
  const NOMBRE = "0603_siglas_por_tipo_documento";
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
    md5: "3cf1e7e15d78cc1270dbb9eec059a5a1",
    sha256: "893227fff89c39c786d07e83aeec52cb2fc8e829914ca147020c76d6a5146074",
    ledger: { forma: "exacta" },
  });
  expect((declaraciones.degradations ?? []).some((d) => d.migration === NOMBRE)).toBe(false);
});
