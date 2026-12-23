// @vitest-environment node
/**
 * SDD-0739 · Contrato de la migración 0604 (PGlite, fixtures sintéticos):
 * columnas aditivas, CHECK relajado de 0580, triggers de coherencia y banco,
 * alta atómica gasto+CxP y anulación gobernada por modo de liquidación.
 */
import { readFileSync } from "node:fs";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { afterEach, describe, expect, it } from "vitest";

const sqlRoot = new URL("../../../supabase/", import.meta.url);
const readMigration = () => readFileSync(new URL("migrations/0604_gastos_bills_bancos_0739.sql", sqlRoot), "utf8");

const T = "00000000-0000-4000-8000-000000000001";
const ACCOUNTING = "00000000-0000-4000-8000-000000000002";
const OPERATIONS = "00000000-0000-4000-8000-000000000003";
const SUPPLIER = "00000000-0000-4000-8000-000000000004";
const EXP_ACCOUNT = "00000000-0000-4000-8000-000000000005";
const BANK_ACCOUNT = "00000000-0000-4000-8000-000000000006";
const CARD_ACCOUNT = "00000000-0000-4000-8000-000000000007";
const CONTAINER = "00000000-0000-4000-8000-000000000008";
const SHIPMENT = "00000000-0000-4000-8000-000000000009";
const AP_ACCOUNT = "00000000-0000-4000-8000-000000000011";
const CLIENT = "00000000-0000-4000-8000-000000000012";
const OTHER_CLIENT = "00000000-0000-4000-8000-000000000013";

const FIXTURE = `
create extension if not exists pgcrypto;

do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end;
$roles$;

create schema auth;
create function auth.uid()
returns uuid language sql stable set search_path = ''
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create type public.expense_currency as enum ('USD', 'VES', 'CNY');
create type public.expense_category as enum (
  'taxi', 'comida', 'hotel', 'vuelo', 'peaje', 'combustible', 'aduana', 'cliente', 'otro',
  'op_rent', 'op_utilities', 'op_salaries', 'op_supplies', 'op_equipment', 'op_local_transport', 'op_customs_local'
);
create type public.expense_method as enum ('cash', 'card', 'transfer', 'usdt');
create type public.expense_scope as enum ('shipment', 'container', 'external');
create type public.invoice_currency as enum ('USD', 'VES', 'USDT', 'CNY');

create table public.tenants (id uuid primary key);
create table public.user_tenants (
  user_id uuid not null,
  tenant_id uuid not null,
  role text not null,
  disabled_at timestamptz
);
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  supplier_code text not null,
  name text not null,
  type text not null default 'proveedor_cn',
  country text not null default 'CN',
  deleted_at timestamptz
);
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  code text not null,
  name text not null,
  type text not null default 'A',
  is_postable boolean not null default true,
  qbo_type text
);
create table public.consolidations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  ref text,
  deleted_at timestamptz
);
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  markbox text not null default 'DTD-0000',
  name text not null default 'Cliente',
  deleted_at timestamptz
);
create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  code text,
  deleted_at timestamptz
);
create table public.consolidation_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  consolidation_id uuid not null,
  shipment_id uuid not null
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid not null,
  expense_code text not null,
  amount numeric not null,
  currency public.expense_currency not null default 'USD',
  amount_usd numeric,
  fx_rate numeric,
  category public.expense_category not null,
  scope public.expense_scope not null,
  method public.expense_method not null default 'cash',
  shipment_id uuid,
  expense_consolidation_id uuid,
  expense_client_id uuid,
  note text,
  location text,
  billable boolean not null default false,
  receipt_path text,
  receipt_document_id uuid,
  account_id uuid,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint expenses_scope_destination_check check (
    (scope::text = 'container' and shipment_id is null and expense_consolidation_id is not null and not billable)
    or
    (scope::text in ('shipment', 'external') and expense_consolidation_id is null and expense_client_id is null
      and (scope::text = 'external' or shipment_id is not null))
  ),
  unique (tenant_id, expense_code)
);
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  expense_id uuid,
  bill_id uuid,
  entry_code text not null default 'A-2026-0001',
  entry_date date not null default '2026-12-22',
  memo text,
  source text not null default 'expense',
  status text not null default 'asentado',
  deleted_at timestamptz,
  posted_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (tenant_id, entry_code)
);
create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null,
  account_id uuid not null,
  debit numeric(14,2) not null default 0,
  credit numeric(14,2) not null default 0,
  line_memo text
);
create table public.supplier_bills (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  bill_code text not null,
  supplier_id uuid not null,
  supplier_name text not null,
  concept text,
  expense_account_id uuid not null,
  currency public.invoice_currency not null default 'USD',
  fx_rate numeric(20,8),
  total_amount numeric(14,2) not null,
  paid_amount numeric(14,2) not null default 0,
  status text not null default 'pendiente',
  issue_date date not null default current_date,
  due_date date not null,
  reference text,
  shipment_id uuid,
  journal_entry_id uuid,
  notes text,
  consolidation_id uuid,
  cost_category text,
  purchase_order_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (tenant_id, bill_code)
);
create table public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  bill_id uuid not null,
  payment_code text not null,
  amount numeric not null,
  deleted_at timestamptz
);
create table public.accounting_settings (
  tenant_id uuid primary key,
  closing_date date
);
create table public.entity_audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  entity_type text not null,
  entity_id uuid not null,
  actor_type text not null,
  actor_id uuid,
  event_type text not null,
  source text not null,
  result text not null,
  reason text,
  before_data jsonb,
  after_data jsonb,
  payload jsonb not null default '{}',
  correlation_id text,
  schema_version integer not null,
  sensitivity text not null
);

create function public.get_accounting_closing_date(p_tenant_id uuid)
returns date language sql stable security definer set search_path = ''
as $$ select closing_date from public.accounting_settings where tenant_id = p_tenant_id $$;

create function public.append_audit_event(
  p_tenant_id uuid, p_entity_type text, p_entity_id uuid, p_actor_type text,
  p_actor_id uuid, p_event_type text, p_source text, p_result text default 'succeeded',
  p_reason text default null, p_before_data jsonb default null, p_after_data jsonb default null,
  p_payload jsonb default '{}'::jsonb, p_correlation_id text default null,
  p_schema_version integer default 1, p_sensitivity text default 'internal'
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  insert into public.entity_audit_log (
    tenant_id, entity_type, entity_id, actor_type, actor_id, event_type,
    source, result, reason, before_data, after_data, payload, correlation_id,
    schema_version, sensitivity
  ) values (
    p_tenant_id, p_entity_type, p_entity_id, p_actor_type, p_actor_id,
    p_event_type, p_source, p_result, p_reason, p_before_data, p_after_data,
    p_payload, p_correlation_id, p_schema_version, p_sensitivity
  ) returning id into v_id;
  return v_id;
end $$;

create function public.next_bill_code(p_tenant_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare v_count int;
begin
  select count(*)::int into v_count from public.supplier_bills where tenant_id = p_tenant_id;
  return 'CXP-2026-' || lpad((v_count + 1)::text, 4, '0');
end $$;

create function public.next_entry_code(p_tenant_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare v_count int;
begin
  select count(*)::int into v_count from public.journal_entries where tenant_id = p_tenant_id;
  return 'A-2026-' || lpad((v_count + 1)::text, 4, '0');
end $$;

create function public.to_usd(p_amount numeric, p_currency text, p_rate numeric)
returns numeric language plpgsql immutable set search_path = ''
as $$
begin
  if p_amount is null or p_amount >= 1000000000000 or p_amount <= -1000000000000 then
    raise exception 'FX_AMOUNT_INVALID' using errcode = '22023';
  end if;
  if p_currency in ('USD', 'USDT') then return pg_catalog.round(p_amount, 2); end if;
  if p_currency in ('VES', 'CNY') then
    if p_rate is null or p_rate <= 0 then raise exception 'FX_RATE_MISSING' using errcode = '22023'; end if;
    return pg_catalog.round(p_amount / p_rate, 2);
  end if;
  raise exception 'FX_CURRENCY_UNKNOWN' using errcode = '22023';
end $$;
`;

const SEED = `
insert into public.tenants (id) values ('${T}');
insert into public.user_tenants (user_id, tenant_id, role) values
  ('${ACCOUNTING}', '${T}', 'accounting'),
  ('${OPERATIONS}', '${T}', 'operations');
insert into public.suppliers (id, tenant_id, supplier_code, name, type, country)
  values ('${SUPPLIER}', '${T}', 'PRV-0001', 'Proveedor de prueba', 'proveedor_cn', 'CN');
insert into public.accounts (id, tenant_id, code, name, type, is_postable, qbo_type) values
  ('${EXP_ACCOUNT}', '${T}', '5.5', 'Aduana', 'G', true, 'Expense'),
  ('${AP_ACCOUNT}', '${T}', '2.1.1', 'Cuentas por pagar', 'P', true, 'Accounts payable (A/P)'),
  ('${BANK_ACCOUNT}', '${T}', '1.1.1.2', 'Banco', 'A', true, 'Bank'),
  ('${CARD_ACCOUNT}', '${T}', '2.1.2', 'Tarjeta', 'P', true, 'Credit Card');
insert into public.clients (id, tenant_id, markbox, name) values
  ('${CLIENT}', '${T}', 'DTD-CLI', 'Cliente de prueba');
insert into public.consolidations (id, tenant_id, ref) values ('${CONTAINER}', '${T}', 'CONT-1');
insert into public.shipments (id, tenant_id, code) values ('${SHIPMENT}', '${T}', 'SHIP-1');
insert into public.consolidation_items (tenant_id, consolidation_id, shipment_id)
  values ('${T}', '${CONTAINER}', '${SHIPMENT}');
insert into public.accounting_settings (tenant_id, closing_date) values ('${T}', null);
`;

type Db = Awaited<ReturnType<typeof fixture>>;
async function fixture() {
  const db = await pgliteLimpio({ pgcrypto });
  try {
    await db.exec(FIXTURE);
    await db.exec("begin;\n" + readMigration() + "\ncommit;");
    await db.exec(SEED);
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function become(db: Db, userId: string) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.exec("set role authenticated");
}

async function asPostgres(db: Db) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
}

async function createBillFromExpense(
  db: Db,
  opts: {
    userId?: string; code?: string; amount?: number; currency?: string; fx?: number;
    category?: string; scope?: string; shipment?: string | null; container?: string | null;
    due?: string | null; occurredAt?: string; requestRef?: string; client?: string | null;
  } = {},
) {
  const userId = opts.userId ?? ACCOUNTING;
  const code = opts.code ?? "EXP-2026-0001";
  const amount = opts.amount ?? 100;
  const currency = opts.currency ?? "USD";
  const fx = opts.fx ?? 1;
  const category = opts.category ?? "aduana";
  const scope = opts.scope ?? "external";
  const shipment = opts.shipment === undefined ? null : opts.shipment;
  const container = opts.container === undefined ? null : opts.container;
  const due = opts.due === undefined ? null : opts.due;
  const occurredAt = opts.occurredAt ?? "2026-12-23T02:00:00Z";
  const requestRef = opts.requestRef ?? `req-${code}`;
  const client = opts.client === undefined ? null : opts.client;
  await become(db, userId);
  try {
    const result = await db.query<{ bill: Record<string, string> }>(
      `select public.create_expense_with_supplier_bill_0739(
        $1, $2, $3, $4::public.expense_currency, $3, $5, $6::public.expense_category,
        $7::public.expense_scope, 'cash'::public.expense_method, $8, $9, $14,
        'Concepto sintético', 'Yiwu', false, null, $10::timestamptz,
        $11, $12, $13::date, 'Concepto de prueba', 'customs', $15
      ) as bill`,
      [T, code, amount, currency, fx, category, scope, shipment, container, occurredAt,
        EXP_ACCOUNT, SUPPLIER, due, client, requestRef],
    );
    return result.rows[0].bill;
  } finally {
    await asPostgres(db);
  }
}

const opened: Db[] = [];
afterEach(async () => {
  while (opened.length > 0) await opened.pop()!.close();
});
async function openFixture() {
  const db = await fixture();
  opened.push(db);
  return db;
}

describe("SDD-0739 · migración 0604", () => {
  it("relaja 0580: shipment/external aceptan expense_consolidation_id como dimensión", async () => {
    const db = await openFixture();
    await db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        shipment_id, expense_consolidation_id, occurred_at
      ) values ($1, $2, 'EXP-DIM-1', 50, 'USD', 'aduana', 'shipment', 'cash', $3, $4, now())`,
      [T, ACCOUNTING, SHIPMENT, CONTAINER],
    );
    const row = await db.query<{ expense_consolidation_id: string; scope: string }>(
      "select expense_consolidation_id, scope::text as scope from public.expenses where expense_code = 'EXP-DIM-1'",
    );
    expect(row.rows).toEqual([{ expense_consolidation_id: CONTAINER, scope: "shipment" }]);

    // El gasto general de contenedor sigue exigiendo su contenedor.
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method, occurred_at
      ) values ($1, $2, 'EXP-CONT-SIN', 10, 'USD', 'aduana', 'container', 'cash', now())`,
      [T, ACCOUNTING],
    )).rejects.toMatchObject({ code: "23514" });
  });

  it("valida banco/caja/tarjeta y oculta el banco en modos con CxP", async () => {
    const db = await openFixture();
    const insertPaid = (code: string, account: string) => db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        bank_account_id, occurred_at
      ) values ($1, $2, $3, 10, 'USD', 'taxi', 'external', 'cash', $4, now())`,
      [T, ACCOUNTING, code, account],
    );

    await expect(insertPaid("EXP-BANK-OK", BANK_ACCOUNT)).resolves.toBeTruthy();
    await expect(insertPaid("EXP-CARD-OK", CARD_ACCOUNT)).resolves.toBeTruthy();
    await expect(insertPaid("EXP-BANK-BAD", EXP_ACCOUNT)).rejects.toMatchObject({
      code: "22023", message: "EXPENSE_BANK_ACCOUNT",
    });

    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        billing_mode, bank_account_id, occurred_at
      ) values ($1, $2, 'EXP-BILL-BANK', 10, 'USD', 'taxi', 'external', 'cash', 'bill_created', $3, now())`,
      [T, ACCOUNTING, BANK_ACCOUNT],
    )).rejects.toMatchObject({ code: "22023" });
  });

  it("alta atómica bill_created: crea gasto+CxP, copia moneda/fx y fechas Caracas", async () => {
    const db = await openFixture();
    const bill = await createBillFromExpense(db, {
      code: "EXP-2026-0001",
      amount: 7180,
      currency: "CNY",
      fx: 7.18,
      due: "2027-01-15",
      occurredAt: "2026-12-23T02:00:00Z", // 22-dic 22:00 en Caracas
      scope: "shipment",
      shipment: SHIPMENT,
      container: CONTAINER,
    });
    expect(bill.bill_code).toBe("CXP-2026-0001");
    expect(bill.issue_date).toBe("2026-12-22");
    expect(bill.due_date).toBe("2027-01-15");

    const exp = await db.query<Record<string, string | null>>(
      `select billing_mode, supplier_id, supplier_bill_id, bank_account_id, expense_consolidation_id
         from public.expenses where expense_code = 'EXP-2026-0001'`,
    );
    expect(exp.rows[0]).toMatchObject({
      billing_mode: "bill_created",
      supplier_id: SUPPLIER,
      supplier_bill_id: bill.bill_id,
      bank_account_id: null,
      expense_consolidation_id: CONTAINER,
    });
    const cxp = await db.query<Record<string, unknown>>(
      `select supplier_id, expense_id, currency::text as currency, fx_rate::text as fx_rate,
              total_amount::text as total_amount, status, expense_account_id, concept, cost_category
         from public.supplier_bills where id = $1`,
      [bill.bill_id],
    );
    expect(cxp.rows[0]).toMatchObject({
      supplier_id: SUPPLIER,
      expense_id: exp.rows[0] ? (await db.query<{ id: string }>(
        "select id from public.expenses where expense_code = 'EXP-2026-0001'",
      )).rows[0].id : null,
      currency: "CNY",
      fx_rate: "7.18000000",
      total_amount: "7180.00",
      status: "pendiente",
      expense_account_id: EXP_ACCOUNT,
      concept: "Concepto de prueba",
      cost_category: "customs",
    });

    // El asiento de causación (DR gasto / CR 2.1.1) nace en la misma transacción.
    expect(typeof bill.entry_id).toBe("string");
    const entry = await db.query<{
      id: string; status: string; source: string; bill_id: string; entry_date: string;
    }>(
      `select id, status, source, bill_id, entry_date::text as entry_date
         from public.journal_entries where bill_id = $1`,
      [bill.bill_id],
    );
    expect(entry.rows).toEqual([{
      id: bill.entry_id,
      status: "asentado",
      source: "supplier_bill",
      bill_id: bill.bill_id,
      entry_date: "2026-12-22",
    }]);
    const lines = await db.query<{
      account_id: string; debit: string; credit: string;
    }>(
      `select account_id, debit::text as debit, credit::text as credit
         from public.journal_lines where entry_id = $1 order by debit desc`,
      [bill.entry_id],
    );
    // 7180 CNY / 7.18 = 1000 USD: DR cuenta de gasto / CR 2.1.1.
    expect(lines.rows).toEqual([
      { account_id: EXP_ACCOUNT, debit: "1000.00", credit: "0.00" },
      { account_id: AP_ACCOUNT, debit: "0.00", credit: "1000.00" },
    ]);
    const pointer = await db.query<{ journal_entry_id: string }>(
      "select journal_entry_id from public.supplier_bills where id = $1",
      [bill.bill_id],
    );
    expect(pointer.rows[0].journal_entry_id).toBe(bill.entry_id);

    // due_date omitida = issue_date
    const second = await createBillFromExpense(db, { code: "EXP-2026-0002", occurredAt: "2026-12-22T15:00:00Z" });
    expect(second.issue_date).toBe("2026-12-22");
    expect(second.due_date).toBe("2026-12-22");
  });

  it("falla cerrado si el proveedor no es del tenant o el rol no es accounting/admin", async () => {
    const db = await openFixture();
    await expect(createBillFromExpense(db, { userId: OPERATIONS, code: "EXP-OP" }))
      .rejects.toMatchObject({ code: "42501" });
    await asPostgres(db);
    await expect(createBillFromExpense(db, { code: "EXP-2026-0009", scope: "external" }))
      .resolves.toMatchObject({ bill_code: "CXP-2026-0001" });

    await db.query("update public.suppliers set deleted_at = now() where id = $1", [SUPPLIER]);
    await expect(createBillFromExpense(db, { code: "EXP-2026-0010" }))
      .rejects.toMatchObject({ code: "P0002" });
    const count = await db.query<{ n: number }>(
      "select count(*)::int as n from public.expenses where expense_code in ('EXP-OP', 'EXP-2026-0010')",
    );
    expect(count.rows[0].n).toBe(0);
  });

  it("coherencia: paid no lleva CxP y bill_linked exige mismo proveedor, abierta y saldo", async () => {
    const db = await openFixture();
    const bill = await createBillFromExpense(db, { code: "EXP-BASE" });
    await asPostgres(db);
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        billing_mode, supplier_bill_id, occurred_at
      ) values ($1, $2, 'EXP-PAID-BILL', 10, 'USD', 'taxi', 'external', 'cash', 'paid', $3, now())`,
      [T, ACCOUNTING, bill.bill_id],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_PAID_WITH_BILL" });

    // bill_linked válido: mismo proveedor, CxP pendiente y monto <= saldo.
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        billing_mode, supplier_id, supplier_bill_id, occurred_at
      ) values ($1, $2, 'EXP-LINK-OK', 100, 'USD', 'taxi', 'external', 'cash',
                'bill_linked', $3, $4, now())`,
      [T, ACCOUNTING, SUPPLIER, bill.bill_id],
    )).resolves.toBeTruthy();

    // supera saldo / moneda distinta / otro proveedor se rechazan en la base.
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        billing_mode, supplier_id, supplier_bill_id, occurred_at
      ) values ($1, $2, 'EXP-LINK-OVER', 100.01, 'USD', 'taxi', 'external', 'cash',
                'bill_linked', $3, $4, now())`,
      [T, ACCOUNTING, SUPPLIER, bill.bill_id],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_BILL_LINK_EXCEEDS_BALANCE" });

    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        billing_mode, supplier_id, supplier_bill_id, occurred_at
      ) values ($1, $2, 'EXP-LINK-CUR', 10, 'CNY', 'taxi', 'external', 'cash',
                'bill_linked', $3, $4, now())`,
      [T, ACCOUNTING, SUPPLIER, bill.bill_id],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_BILL_CURRENCY" });

    await db.query(
      `insert into public.suppliers (id, tenant_id, supplier_code, name)
       values ('00000000-0000-4000-8000-000000000010', $1, 'PRV-0002', 'Otro')`,
      [T],
    );
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        billing_mode, supplier_id, supplier_bill_id, occurred_at
      ) values ($1, $2, 'EXP-LINK-SUP', 10, 'USD', 'taxi', 'external', 'cash',
                'bill_linked', '00000000-0000-4000-8000-000000000010', $3, now())`,
      [T, ACCOUNTING, bill.bill_id],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_BILL_SUPPLIER" });
  });

  it("índice único parcial impide dos CxP para el mismo gasto", async () => {
    const db = await openFixture();
    const bill = await createBillFromExpense(db, { code: "EXP-UNIQ" });
    const expense = await db.query<{ id: string }>(
      "select id from public.expenses where expense_code = 'EXP-UNIQ'",
    );
    await asPostgres(db);
    await expect(db.query(
      `insert into public.supplier_bills (
        tenant_id, bill_code, supplier_id, supplier_name, expense_account_id,
        total_amount, due_date, expense_id
      ) values ($1, 'CXP-DUP', $2, 'Proveedor', $3, 10, '2026-12-22', $4)`,
      [T, SUPPLIER, EXP_ACCOUNT, expense.rows[0].id],
    )).rejects.toMatchObject({ code: "23505" });
    expect(bill.bill_code).toBe("CXP-2026-0001");
  });

  it("anular bill_created sin pagos anula gasto, CxP y asientos; con pagos rechaza", async () => {
    const db = await openFixture();
    const bill = await createBillFromExpense(db, { code: "EXP-VOID" });
    const expense = await db.query<{ id: string }>(
      "select id from public.expenses where expense_code = 'EXP-VOID'",
    );
    const expenseId = expense.rows[0].id;
    const je = await db.query<{ id: string }>(
      `insert into public.journal_entries (tenant_id, bill_id, source, status, entry_code)
       values ($1, $2, 'supplier_bill', 'asentado', 'A-2026-9001') returning id`,
      [T, bill.bill_id],
    );
    const entryId = je.rows[0].id;
    await db.query("update public.supplier_bills set journal_entry_id = $1 where id = $2", [entryId, bill.bill_id]);

    await become(db, ACCOUNTING);
    const voided = await db.query<{ result: string }>(
      "select public.void_expense_governed($1, 'Gasto duplicado de prueba', 'expense-void:test-1') as result",
      [expenseId],
    );
    expect(voided.rows[0].result).toBe("voided");
    await asPostgres(db);
    const after = await db.query<{ deleted_at: string | null; bill_id: string }>(
      `select e.deleted_at, e.supplier_bill_id as bill_id
         from public.expenses e where e.id = $1`,
      [expenseId],
    );
    expect(after.rows[0].deleted_at).not.toBeNull();
    const billAfter = await db.query<{ status: string; paid_amount: string }>(
      "select status, paid_amount::text as paid_amount from public.supplier_bills where id = $1",
      [bill.bill_id],
    );
    expect(billAfter.rows[0]).toEqual({ status: "anulada", paid_amount: "0.00" });
    const entryAfter = await db.query<{ status: string }>(
      "select status from public.journal_entries where id = $1",
      [entryId],
    );
    expect(entryAfter.rows[0].status).toBe("anulado");

    // Con pagos: rechaza y no anula nada.
    const bill2 = await createBillFromExpense(db, { code: "EXP-VOID-PAY" });
    const expense2 = await db.query<{ id: string }>(
      "select id from public.expenses where expense_code = 'EXP-VOID-PAY'",
    );
    await db.query(
      `insert into public.supplier_payments (tenant_id, bill_id, payment_code, amount)
       values ($1, $2, 'OP-2026-0001', 10)`,
      [T, bill2.bill_id],
    );
    await db.query("update public.supplier_bills set paid_amount = 10, status = 'parcial' where id = $1", [bill2.bill_id]);
    await become(db, ACCOUNTING);
    await expect(db.query(
      "select public.void_expense_governed($1, 'Intento con pagos', 'expense-void:test-2')",
      [expense2.rows[0].id],
    )).rejects.toMatchObject({ code: "55000" });
    await asPostgres(db);
    const still = await db.query<{ deleted_at: string | null; status: string }>(
      `select e.deleted_at, b.status
         from public.expenses e join public.supplier_bills b on b.id = e.supplier_bill_id
        where e.id = $1`,
      [expense2.rows[0].id],
    );
    expect(still.rows[0]).toEqual({ deleted_at: null, status: "parcial" });
  });

  it("anular bill_linked solo desvincula: la CxP sigue viva y sin cambios", async () => {
    const db = await openFixture();
    const bill = await createBillFromExpense(db, { code: "EXP-ORIGEN" });
    await asPostgres(db);
    const linked = await db.query<{ id: string }>(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        billing_mode, supplier_id, supplier_bill_id, occurred_at
      ) values ($1, $2, 'EXP-LINK-VOID', 40, 'USD', 'taxi', 'external', 'cash',
                'bill_linked', $3, $4, now()) returning id`,
      [T, ACCOUNTING, SUPPLIER, bill.bill_id],
    );
    const linkedId = linked.rows[0].id;
    await become(db, ACCOUNTING);
    const res = await db.query<{ result: string }>(
      "select public.void_expense_governed($1, 'Soporte mal vinculado', 'expense-void:test-3') as result",
      [linkedId],
    );
    expect(res.rows[0].result).toBe("voided");
    await asPostgres(db);
    const exp = await db.query<{ deleted_at: string | null; supplier_bill_id: string | null }>(
      "select deleted_at, supplier_bill_id from public.expenses where id = $1",
      [linkedId],
    );
    expect(exp.rows[0].deleted_at).not.toBeNull();
    expect(exp.rows[0].supplier_bill_id).toBeNull();
    const cxp = await db.query<{ status: string; total_amount: string; paid_amount: string; deleted_at: string | null }>(
      "select status, total_amount::text as total_amount, paid_amount::text as paid_amount, deleted_at from public.supplier_bills where id = $1",
      [bill.bill_id],
    );
    expect(cxp.rows[0]).toEqual({
      status: "pendiente", total_amount: "100.00", paid_amount: "0.00", deleted_at: null,
    });
  });

  it("idempotencia: reintento con mismo request_ref devuelve el mismo gasto/CxP sin duplicar", async () => {
    const db = await openFixture();
    const first = await createBillFromExpense(db, {
      code: "EXP-IDEM", requestRef: "req-idem-0001",
    });
    const retry = await createBillFromExpense(db, {
      code: "EXP-IDEM-RETRY", requestRef: "req-idem-0001",
    });
    expect(retry).toMatchObject({
      expense_id: first.expense_id,
      expense_code: "EXP-IDEM",
      bill_id: first.bill_id,
      bill_code: first.bill_code,
      replayed: true,
    });
    await asPostgres(db);
    const counts = await db.query<{ expenses: number; bills: number; entries: number }>(
      `select
         (select count(*)::int from public.expenses where request_ref = 'req-idem-0001') as expenses,
         (select count(*)::int from public.supplier_bills where expense_account_id = $1) as bills,
         (select count(*)::int from public.journal_entries where bill_id = $2) as entries`,
      [EXP_ACCOUNT, first.bill_id],
    );
    expect(counts.rows[0]).toEqual({ expenses: 1, bills: 1, entries: 1 });

    // La restricción única real es el backstop de la carrera.
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        occurred_at, request_ref
      ) values ($1, $2, 'EXP-IDEM-DUP', 10, 'USD', 'taxi', 'external', 'cash', now(), 'req-idem-0001')`,
      [T, ACCOUNTING],
    )).rejects.toMatchObject({ code: "23505" });
  });

  it("doble submit concurrente con el mismo request_ref crea un solo gasto/CxP/asiento", async () => {
    const db = await openFixture();
    await become(db, ACCOUNTING);
    const sql = `select public.create_expense_with_supplier_bill_0739(
      $1, $2, $3, $4::public.expense_currency, $3, $5, $6::public.expense_category,
      $7::public.expense_scope, 'cash'::public.expense_method, null, null, null,
      'Doble submit', 'Yiwu', false, null, $8::timestamptz,
      $9, $10, null, 'Concepto concurrente', 'customs', $11
    ) as bill`;
    const params = [
      T, "EXP-CONCURRENT", 100, "USD", 1, "aduana", "external",
      "2026-12-23T02:00:00Z", EXP_ACCOUNT, SUPPLIER, "req-concurrente-1",
    ];
    const [a, b] = await Promise.all([
      db.query<{ bill: Record<string, unknown> }>(sql, params),
      db.query<{ bill: Record<string, unknown> }>(sql, params),
    ]);
    const first = a.rows[0].bill;
    const second = b.rows[0].bill;
    expect(String(first.expense_id)).toBe(String(second.expense_id));
    expect(String(first.bill_id)).toBe(String(second.bill_id));
    expect([first.replayed, second.replayed].sort()).toEqual([false, true]);
    await asPostgres(db);
    const counts = await db.query<{ expenses: number; bills: number; entries: number; lines: number }>(
      `select
         (select count(*)::int from public.expenses) as expenses,
         (select count(*)::int from public.supplier_bills) as bills,
         (select count(*)::int from public.journal_entries) as entries,
         (select count(*)::int from public.journal_lines) as lines`,
    );
    expect(counts.rows[0]).toEqual({ expenses: 1, bills: 1, entries: 1, lines: 2 });
  });

  it("alta atómica: falla en el asiento o en el gasto no deja CxP, gasto ni asiento a medias", async () => {
    const db = await openFixture();
    await db.query("update public.accounts set is_postable = false where id = $1", [AP_ACCOUNT]);
    await expect(createBillFromExpense(db, { code: "EXP-SIN-AP", requestRef: "req-sin-ap" }))
      .rejects.toMatchObject({ code: "23514", message: "EXPENSE_AP_ACCOUNT" });
    await asPostgres(db);
    const afterAp = await db.query<{ expenses: number; bills: number; entries: number; lines: number }>(
      `select
         (select count(*)::int from public.expenses) as expenses,
         (select count(*)::int from public.supplier_bills) as bills,
         (select count(*)::int from public.journal_entries) as entries,
         (select count(*)::int from public.journal_lines) as lines`,
    );
    expect(afterAp.rows[0]).toEqual({ expenses: 0, bills: 0, entries: 0, lines: 0 });

    await db.query("update public.accounts set is_postable = true where id = $1", [AP_ACCOUNT]);
    // Falla en el INSERT del gasto (después de insertar la CxP): el CHECK de
    // destino rechaza scope shipment sin shipment_id y revierte todo.
    await expect(createBillFromExpense(db, {
      code: "EXP-GASTO-MALO", requestRef: "req-gasto-malo", scope: "shipment", shipment: null,
    })).rejects.toMatchObject({ code: "23514" });
    await asPostgres(db);
    const afterExpense = await db.query<{ expenses: number; bills: number; entries: number; lines: number }>(
      `select
         (select count(*)::int from public.expenses) as expenses,
         (select count(*)::int from public.supplier_bills) as bills,
         (select count(*)::int from public.journal_entries) as entries,
         (select count(*)::int from public.journal_lines) as lines`,
    );
    expect(afterExpense.rows[0]).toEqual({ expenses: 0, bills: 0, entries: 0, lines: 0 });
  });

  it("bloquea con CxP viva cambios de scope, embarque, contenedor y cliente; el cliente se persiste", async () => {
    const db = await openFixture();
    const bill = await createBillFromExpense(db, {
      code: "EXP-LOCK",
      scope: "shipment",
      shipment: SHIPMENT,
      container: CONTAINER,
    });
    const expense = await db.query<{ id: string }>(
      "select id from public.expenses where expense_code = 'EXP-LOCK'",
    );
    const expenseId = expense.rows[0].id;
    await db.query(
      `insert into public.shipments (id, tenant_id, code)
       values ('00000000-0000-4000-8000-000000000014', $1, 'SHIP-2')`,
      [T],
    );
    await asPostgres(db);
    await expect(db.query(
      "update public.expenses set scope = 'external', shipment_id = null where id = $1",
      [expenseId],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_BILL_LOCKED" });
    await expect(db.query(
      "update public.expenses set shipment_id = '00000000-0000-4000-8000-000000000014' where id = $1",
      [expenseId],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_BILL_LOCKED" });
    await expect(db.query(
      "update public.expenses set expense_consolidation_id = null where id = $1",
      [expenseId],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_BILL_LOCKED" });
    await expect(db.query(
      "update public.expenses set expense_client_id = $2 where id = $1",
      [expenseId, CLIENT],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_BILL_LOCKED" });

    // Cliente en shipment/external: se persiste y valida mismo tenant.
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        shipment_id, expense_client_id, occurred_at
      ) values ($1, $2, 'EXP-CLIENT-OK', 10, 'USD', 'taxi', 'shipment', 'cash', $3, $4, now())`,
      [T, ACCOUNTING, SHIPMENT, CLIENT],
    )).resolves.toBeTruthy();
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        expense_client_id, occurred_at
      ) values ($1, $2, 'EXP-CLIENT-BAD', 10, 'USD', 'taxi', 'external', 'cash', $3, now())`,
      [T, ACCOUNTING, OTHER_CLIENT],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_CLIENT" });

    // Exclusión cliente↔proveedor: un gasto no puede tener ambos, ni por
    // INSERT directo ni creando CxP desde gasto con cliente.
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        supplier_id, expense_client_id, occurred_at
      ) values ($1, $2, 'EXP-PARTY-BOTH', 10, 'USD', 'taxi', 'external', 'cash', $3, $4, now())`,
      [T, ACCOUNTING, SUPPLIER, CLIENT],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_PARTY_EXCLUSIVE" });
    await expect(db.query(
      `insert into public.expenses (
        tenant_id, user_id, expense_code, amount, currency, category, scope, method,
        supplier_id, expense_client_id, occurred_at
      ) values ($1, $2, 'EXP-PAID-BOTH', 10, 'USD', 'taxi', 'external', 'cash', $3, $4, now())`,
      [T, ACCOUNTING, SUPPLIER, CLIENT],
    )).rejects.toMatchObject({ code: "23514", message: "EXPENSE_PARTY_EXCLUSIVE" });
    await expect(createBillFromExpense(db, {
      code: "EXP-BILL-CLIENT", requestRef: "req-bill-client", client: CLIENT,
    })).rejects.toMatchObject({ code: "23514", message: "EXPENSE_PARTY_EXCLUSIVE" });

    // Cada tipo por separado se persiste correctamente: el bill_created de
    // arriba conserva proveedor y no cliente; el gasto shipment conserva cliente.
    await asPostgres(db);
    const persistedBillExp = await db.query<{
      supplier_id: string | null; expense_client_id: string | null; billing_mode: string;
    }>(
      "select supplier_id, expense_client_id, billing_mode from public.expenses where id = $1",
      [expenseId],
    );
    expect(persistedBillExp.rows[0]).toEqual({
      supplier_id: SUPPLIER,
      expense_client_id: null,
      billing_mode: "bill_created",
    });
    const persistedClient = await db.query<{
      supplier_id: string | null; expense_client_id: string | null;
    }>(
      "select supplier_id, expense_client_id from public.expenses where expense_code = 'EXP-CLIENT-OK'",
    );
    expect(persistedClient.rows[0]).toEqual({
      supplier_id: null,
      expense_client_id: CLIENT,
    });
    expect(bill.bill_id).toBeTruthy();
  });
});
