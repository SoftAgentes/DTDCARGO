-- SDD-0739 · Gastos con CxP y bancos (Fase 1).
--
-- NO APLICADA A PRODUCCIÓN. Aplicar exige OK nominal de Sam nombrando este
-- archivo y el runbook docs/runbooks/aplicar-migraciones-prod.md.
-- Ejecutar íntegra en una transacción (set local + validaciones + DDL).
--
-- Regla contable central: un costo = UN SOLO documento contable.
--  - paid: el gasto asienta DR gasto / CR cuenta de salida (banco/caja/tarjeta).
--  - bill_created: se crea una CxP 1:1; la CxP asienta DR gasto / CR 2.1.1 y
--    el gasto NO emite asiento propio.
--  - bill_linked: solo atribución/soporte a una CxP abierta; no toca total ni
--    asiento de la CxP.
--
-- Aditivo sobre expenses: supplier_id, supplier_bill_id, billing_mode,
-- bank_account_id. supplier_bills gana expense_id (1:1 por índice parcial).
-- Se relaja el CHECK de 0580 para que expense_consolidation_id sea también
-- dimensión de contenedor/clase en shipment/external, sin romper container.

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
begin
  if pg_catalog.to_regclass('public.expenses') is null
     or pg_catalog.to_regclass('public.suppliers') is null
     or pg_catalog.to_regclass('public.supplier_bills') is null
     or pg_catalog.to_regclass('public.accounts') is null
     or pg_catalog.to_regclass('public.journal_entries') is null
     or pg_catalog.to_regclass('public.journal_lines') is null
     or pg_catalog.to_regclass('public.consolidations') is null
     or pg_catalog.to_regclass('public.clients') is null
     or pg_catalog.to_regclass('public.supplier_payments') is null then
    raise exception '0604 requiere expenses, suppliers, supplier_bills, accounts, journal_entries, journal_lines, consolidations, clients y supplier_payments';
  end if;
  if pg_catalog.to_regprocedure('public.next_bill_code(uuid)') is null
     or pg_catalog.to_regprocedure('public.next_entry_code(uuid)') is null
     or pg_catalog.to_regprocedure('public.to_usd(numeric,text,numeric)') is null
     or pg_catalog.to_regprocedure('public.get_accounting_closing_date(uuid)') is null
     or pg_catalog.to_regprocedure('public.append_audit_event(uuid,text,uuid,text,uuid,text,text,text,text,jsonb,jsonb,jsonb,text,integer,text)') is null then
    raise exception '0604 requiere next_bill_code, next_entry_code, to_usd, get_accounting_closing_date y append_audit_event';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'expenses'
      and ((column_name in ('billing_mode', 'request_ref') and data_type <> 'text')
        or (column_name in ('supplier_id', 'supplier_bill_id', 'bank_account_id') and data_type <> 'uuid'))
  ) then
    raise exception '0604: expenses ya tiene columnas de liquidación con otro tipo';
  end if;
end;
$preflight$;

-- ── Columnas aditivas ──────────────────────────────────────────────────
alter table public.expenses
  add column if not exists supplier_id uuid references public.suppliers(id) on delete restrict,
  add column if not exists supplier_bill_id uuid references public.supplier_bills(id) on delete restrict,
  add column if not exists billing_mode text not null default 'paid',
  add column if not exists bank_account_id uuid references public.accounts(id) on delete restrict,
  add column if not exists request_ref text;

do $checks$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conrelid = 'public.expenses'::regclass
       and conname = 'expenses_billing_mode_check'
  ) then
    alter table public.expenses add constraint expenses_billing_mode_check
      check (billing_mode in ('paid', 'bill_created', 'bill_linked'));
  end if;
  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conrelid = 'public.expenses'::regclass
       and conname = 'expenses_request_ref_check'
  ) then
    alter table public.expenses add constraint expenses_request_ref_check
      check (request_ref is null or request_ref ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$');
  end if;
  -- Exclusión mutua del tercero: un gasto es de un cliente o de un proveedor,
  -- nunca de ambos. Los modos CxP exigen proveedor, así que tampoco admiten
  -- cliente. Filas legadas válidas tienen a lo sumo uno de los dos.
  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conrelid = 'public.expenses'::regclass
       and conname = 'expenses_party_exclusive_check'
  ) then
    alter table public.expenses add constraint expenses_party_exclusive_check
      check (supplier_id is null or expense_client_id is null);
  end if;
end;
$checks$;

comment on column public.expenses.billing_mode is
  'SDD-0739: paid (asiento directo con banco/caja/tarjeta), bill_created (CxP 1:1, sin asiento propio del gasto) o bill_linked (soporte a CxP abierta, no toca total ni asiento).';
comment on column public.expenses.supplier_id is
  'SDD-0739: proveedor del gasto/CxP (mismo tenant).';
comment on column public.expenses.supplier_bill_id is
  'SDD-0739: CxP creada 1:1 o CxP abierta vinculada; con billing_mode paid debe ser null.';
comment on column public.expenses.bank_account_id is
  'SDD-0739: cuenta de salida (postable Bank/1.1.1% o Credit Card/2.1.2%) que manda el haber del gasto pagado. No aplica en bill_created/bill_linked.';
comment on column public.expenses.request_ref is
  'SDD-0739: clave de idempotencia del alta (bill_created). Única parcial por tenant; el reintento devuelve el mismo gasto/CxP.';

alter table public.supplier_bills
  add column if not exists expense_id uuid
    references public.expenses(id) on delete set null deferrable initially deferred;

comment on column public.supplier_bills.expense_id is
  'SDD-0739: gasto que originó esta CxP 1:1 (billing_mode bill_created). Único parcial.';

-- Evita doble CxP para el mismo gasto (doble submit / reintento).
create unique index if not exists supplier_bills_one_per_expense
  on public.supplier_bills (expense_id)
  where expense_id is not null;

-- SDD-0739: clave idempotente real del alta gasto+CxP. Un mismo request_ref
-- por tenant no puede producir dos gastos ni dos CxP.
create unique index if not exists expenses_request_ref_unique
  on public.expenses (tenant_id, request_ref)
  where request_ref is not null;

create index if not exists expenses_supplier_idx
  on public.expenses (tenant_id, supplier_id)
  where supplier_id is not null;

create index if not exists expenses_supplier_bill_idx
  on public.expenses (tenant_id, supplier_bill_id)
  where supplier_bill_id is not null;

create index if not exists expenses_bank_account_idx
  on public.expenses (tenant_id, bank_account_id)
  where bank_account_id is not null;

-- ── Relax CHECK de 0580 (contenedor/cliente como atributos) ────────────
alter table public.expenses drop constraint if exists expenses_scope_destination_check;
alter table public.expenses add constraint expenses_scope_destination_check check (
  (scope::text = 'container' and shipment_id is null and expense_consolidation_id is not null and not billable)
  or
  (scope::text in ('shipment', 'external') and (scope::text = 'external' or shipment_id is not null))
) not valid;
alter table public.expenses validate constraint expenses_scope_destination_check;

-- ── Guarda de cuenta de salida ─────────────────────────────────────────
create or replace function public.guard_expense_bank_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.billing_mode in ('bill_created', 'bill_linked') and new.bank_account_id is not null then
    raise exception 'EXPENSE_BANK_ACCOUNT_NOT_APPLICABLE' using errcode = '22023';
  end if;

  if new.bank_account_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and new.tenant_id is not distinct from old.tenant_id
     and new.bank_account_id is not distinct from old.bank_account_id then
    return new;
  end if;

  perform 1
    from public.accounts a
   where a.id = new.bank_account_id
     and a.tenant_id = new.tenant_id
     and a.is_postable
     and (a.qbo_type = 'Bank' or a.code like '1.1.1%'
       or a.qbo_type = 'Credit Card' or a.code like '2.1.2%')
   for share;
  if not found then
    raise exception 'EXPENSE_BANK_ACCOUNT' using errcode = '22023';
  end if;
  return new;
end;
$function$;

revoke all on function public.guard_expense_bank_account()
  from public, anon, authenticated, service_role;

drop trigger if exists expenses_bank_account_guard on public.expenses;
create trigger expenses_bank_account_guard
before insert or update of tenant_id, bank_account_id, billing_mode on public.expenses
for each row execute function public.guard_expense_bank_account();

-- ── Coherencia de liquidación (tenant/proveedor/CxP/modo) ──────────────
create or replace function public.guard_expense_settlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_bill public.supplier_bills%rowtype;
  v_old_bill public.supplier_bills%rowtype;
  v_old_bill_live boolean := false;
begin
  -- Un gasto anulado conserva su historia; las guardas aplican a filas vivas.
  if new.deleted_at is not null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.supplier_bill_id is not null and old.billing_mode <> 'paid' then
      select * into v_old_bill
        from public.supplier_bills b
       where b.id = old.supplier_bill_id
         and b.tenant_id = old.tenant_id;
      if found and v_old_bill.deleted_at is null and v_old_bill.status <> 'anulada' then
        v_old_bill_live := true;
      end if;
    end if;
    if v_old_bill_live and (
      new.amount is distinct from old.amount
      or new.currency is distinct from old.currency
      or new.fx_rate is distinct from old.fx_rate
      or new.supplier_id is distinct from old.supplier_id
      or new.account_id is distinct from old.account_id
      or new.scope is distinct from old.scope
      or new.shipment_id is distinct from old.shipment_id
      or new.expense_consolidation_id is distinct from old.expense_consolidation_id
      or new.expense_client_id is distinct from old.expense_client_id
      or new.billing_mode is distinct from old.billing_mode
      or new.supplier_bill_id is distinct from old.supplier_bill_id
      or new.bank_account_id is distinct from old.bank_account_id
      or new.request_ref is distinct from old.request_ref
    ) then
      raise exception 'EXPENSE_BILL_LOCKED' using errcode = '23514';
    end if;
  end if;

  if new.supplier_id is not null and new.expense_client_id is not null then
    raise exception 'EXPENSE_PARTY_EXCLUSIVE' using errcode = '23514';
  end if;
  if new.billing_mode in ('bill_created', 'bill_linked') and new.expense_client_id is not null then
    raise exception 'EXPENSE_PARTY_EXCLUSIVE' using errcode = '23514';
  end if;

  if new.expense_consolidation_id is not null then
    perform 1
      from public.consolidations c
     where c.id = new.expense_consolidation_id
       and c.tenant_id = new.tenant_id
       and c.deleted_at is null;
    if not found then
      raise exception 'EXPENSE_CONSOLIDATION' using errcode = '23514';
    end if;
  end if;

  if new.expense_client_id is not null then
    perform 1
      from public.clients cl
     where cl.id = new.expense_client_id
       and cl.tenant_id = new.tenant_id
       and cl.deleted_at is null;
    if not found then
      raise exception 'EXPENSE_CLIENT' using errcode = '23514';
    end if;
  end if;

  if new.supplier_id is not null then
    perform 1
      from public.suppliers s
     where s.id = new.supplier_id
       and s.tenant_id = new.tenant_id
       and s.deleted_at is null;
    if not found then
      raise exception 'EXPENSE_SUPPLIER' using errcode = '23514';
    end if;
  end if;

  if new.billing_mode = 'paid' then
    if new.supplier_bill_id is not null then
      raise exception 'EXPENSE_PAID_WITH_BILL' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.billing_mode not in ('bill_created', 'bill_linked') then
    raise exception 'EXPENSE_BILLING_MODE' using errcode = '23514';
  end if;

  if new.supplier_id is null or new.supplier_bill_id is null then
    raise exception 'EXPENSE_BILL_REQUIRED' using errcode = '23514';
  end if;

  select * into v_bill
    from public.supplier_bills b
   where b.id = new.supplier_bill_id
     and b.tenant_id = new.tenant_id
   for share;
  if not found or v_bill.deleted_at is not null or v_bill.status = 'anulada' then
    raise exception 'EXPENSE_BILL_NOT_LIVE' using errcode = '23514';
  end if;
  if v_bill.supplier_id is distinct from new.supplier_id then
    raise exception 'EXPENSE_BILL_SUPPLIER' using errcode = '23514';
  end if;
  if v_bill.currency::text is distinct from new.currency::text then
    raise exception 'EXPENSE_BILL_CURRENCY' using errcode = '23514';
  end if;

  if new.billing_mode = 'bill_created' then
    if v_bill.expense_id is distinct from new.id then
      raise exception 'EXPENSE_BILL_ORIGIN' using errcode = '23514';
    end if;
  else
    if v_bill.status not in ('pendiente', 'parcial') then
      raise exception 'EXPENSE_BILL_LINK_NOT_OPEN' using errcode = '23514';
    end if;
    if new.amount > (v_bill.total_amount - v_bill.paid_amount) then
      raise exception 'EXPENSE_BILL_LINK_EXCEEDS_BALANCE' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function public.guard_expense_settlement()
  from public, anon, authenticated, service_role;

drop trigger if exists expenses_settlement_guard on public.expenses;
create trigger expenses_settlement_guard
before insert or update of tenant_id, supplier_id, supplier_bill_id, billing_mode,
  bank_account_id, amount, currency, fx_rate, account_id, scope, shipment_id,
  expense_consolidation_id, expense_client_id, request_ref, deleted_at
on public.expenses
for each row execute function public.guard_expense_settlement();

-- ── Alta atómica gasto + CxP 1:1 (bill_created) ────────────────────────
create or replace function public.create_expense_with_supplier_bill_0739(
  p_tenant_id uuid,
  p_expense_code text,
  p_amount numeric,
  p_currency public.expense_currency,
  p_amount_usd numeric,
  p_fx_rate numeric,
  p_category public.expense_category,
  p_scope public.expense_scope,
  p_method public.expense_method,
  p_shipment_id uuid,
  p_expense_consolidation_id uuid,
  p_expense_client_id uuid,
  p_note text,
  p_location text,
  p_billable boolean,
  p_receipt_path text,
  p_occurred_at timestamptz,
  p_account_id uuid,
  p_supplier_id uuid,
  p_due_date date,
  p_concept text,
  p_cost_category text,
  p_request_ref text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_supplier_name text;
  v_issue_date date;
  v_due_date date;
  v_bill_code text;
  v_bill_id uuid;
  v_expense_id uuid;
  v_closing date;
  v_nota text;
  v_existing public.expenses%rowtype;
  v_existing_bill public.supplier_bills%rowtype;
  v_ap_account uuid;
  v_amount_usd numeric;
  v_entry_id uuid;
  v_entry_code text;
  v_try integer;
  v_schema text;
  v_table text;
  v_constraint text;
begin
  if v_actor is null then
    raise exception 'expenses: autenticación requerida' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.user_tenants ut
     where ut.user_id = v_actor
       and ut.tenant_id = p_tenant_id
       and ut.role in ('accounting', 'admin')
       and ut.disabled_at is null
  ) then
    raise exception 'expenses: solo contabilidad o administración pueden crear CxP' using errcode = '42501';
  end if;
  if p_request_ref is null
     or p_request_ref !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$' then
    raise exception 'expenses: referencia de idempotencia inválida' using errcode = '22023';
  end if;
  if p_tenant_id is null or p_account_id is null or p_supplier_id is null
     or p_expense_code is null or pg_catalog.btrim(p_expense_code) = ''
     or p_amount is null or p_amount <= 0
     or p_occurred_at is null then
    raise exception 'expenses: datos incompletos para crear la CxP' using errcode = '22023';
  end if;
  if p_currency is null then
    raise exception 'expenses: moneda inválida' using errcode = '22023';
  end if;
  if p_supplier_id is not null and p_expense_client_id is not null then
    raise exception 'EXPENSE_PARTY_EXCLUSIVE' using errcode = '23514';
  end if;

  -- Serializa el doble submit/reintento del mismo alta antes de mirar o escribir.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'expense-bill-create:' || p_tenant_id::text || ':' || p_request_ref,
      243
    )
  );

  select e.* into v_existing
    from public.expenses e
   where e.tenant_id = p_tenant_id
     and e.request_ref = p_request_ref
   for update;
  if found then
    if v_existing.billing_mode <> 'bill_created' or v_existing.supplier_bill_id is null
       or v_existing.deleted_at is not null then
      raise exception 'EXPENSE_REQUEST_CONFLICT' using errcode = '23505';
    end if;
    select b.* into v_existing_bill
      from public.supplier_bills b
     where b.id = v_existing.supplier_bill_id
       and b.tenant_id = p_tenant_id;
    if not found or v_existing_bill.status = 'anulada' then
      raise exception 'EXPENSE_REQUEST_CONFLICT' using errcode = '23505';
    end if;
    return pg_catalog.jsonb_build_object(
      'expense_id', v_existing.id,
      'expense_code', v_existing.expense_code,
      'bill_id', v_existing_bill.id,
      'bill_code', v_existing_bill.bill_code,
      'issue_date', v_existing_bill.issue_date,
      'due_date', v_existing_bill.due_date,
      'receipt_path', v_existing.receipt_path,
      'entry_id', v_existing_bill.journal_entry_id,
      'replayed', true
    );
  end if;

  select s.name into v_supplier_name
    from public.suppliers s
   where s.id = p_supplier_id
     and s.tenant_id = p_tenant_id
     and s.deleted_at is null;
  if not found then
    raise exception 'expenses: proveedor no disponible' using errcode = 'P0002';
  end if;

  perform 1 from public.accounts a
   where a.id = p_account_id
     and a.tenant_id = p_tenant_id
     and a.is_postable
   for share;
  if not found then
    raise exception 'expenses: cuenta de gasto inválida para la CxP' using errcode = '22023';
  end if;

  select a.id into v_ap_account
    from public.accounts a
   where a.tenant_id = p_tenant_id
     and a.code = '2.1.1'
     and a.is_postable
   order by a.id
   limit 1
   for share;
  if v_ap_account is null or v_ap_account = p_account_id then
    raise exception 'EXPENSE_AP_ACCOUNT' using errcode = '23514';
  end if;

  v_amount_usd := public.to_usd(p_amount, p_currency::text, p_fx_rate);
  if v_amount_usd is null or v_amount_usd <= 0 then
    raise exception 'EXPENSE_BILL_AMOUNT_INVALID' using errcode = '22023';
  end if;

  v_issue_date := (p_occurred_at at time zone 'America/Caracas')::date;
  v_due_date := coalesce(p_due_date, v_issue_date);

  v_closing := public.get_accounting_closing_date(p_tenant_id);
  if v_closing is not null and v_issue_date <= v_closing then
    raise exception 'expenses: período contable cerrado' using errcode = '23514';
  end if;

  v_expense_id := pg_catalog.gen_random_uuid();
  v_bill_id := pg_catalog.gen_random_uuid();
  v_bill_code := public.next_bill_code(p_tenant_id);
  v_nota := coalesce(nullif(pg_catalog.btrim(p_concept), ''), 'Gasto ' || p_expense_code);

  -- Gasto + CxP + asiento en UNA transacción. La FK diferida de expensa_id se
  -- valida al confirmar; cualquier fallo revierte las tres escrituras.
  begin
    insert into public.supplier_bills (
      id, tenant_id, bill_code, supplier_id, supplier_name, concept,
      expense_account_id, currency, fx_rate, total_amount, paid_amount, status,
      issue_date, due_date, reference, shipment_id, expense_id,
      consolidation_id, cost_category, notes
    ) values (
      v_bill_id, p_tenant_id, v_bill_code, p_supplier_id, v_supplier_name, v_nota,
      p_account_id, p_currency::text::public.invoice_currency, p_fx_rate,
      p_amount, 0, 'pendiente',
      v_issue_date, v_due_date, p_expense_code, p_shipment_id, v_expense_id,
      p_expense_consolidation_id, coalesce(nullif(pg_catalog.btrim(p_cost_category), ''), 'other'),
      p_note
    );

    insert into public.expenses (
      id, tenant_id, user_id, expense_code, amount, currency, amount_usd, fx_rate,
      category, scope, method, shipment_id, expense_consolidation_id,
      expense_client_id, note, location, billable, receipt_path, account_id,
      supplier_id, supplier_bill_id, billing_mode, bank_account_id, occurred_at,
      request_ref
    ) values (
      v_expense_id, p_tenant_id, v_actor, p_expense_code, p_amount, p_currency,
      p_amount_usd, p_fx_rate, p_category, p_scope, p_method, p_shipment_id,
      p_expense_consolidation_id, p_expense_client_id, p_note, p_location,
      coalesce(p_billable, false), p_receipt_path, p_account_id,
      p_supplier_id, v_bill_id, 'bill_created', null, p_occurred_at,
      p_request_ref
    );
  exception when unique_violation then
    -- Backstop real si otro camino directo ganó la carrera del request_ref.
    get stacked diagnostics v_schema = schema_name, v_table = table_name, v_constraint = constraint_name;
    if v_schema = 'public' and v_table = 'expenses'
       and v_constraint = 'expenses_request_ref_unique' then
      select e.* into v_existing
        from public.expenses e
       where e.tenant_id = p_tenant_id
         and e.request_ref = p_request_ref;
      if found and v_existing.billing_mode = 'bill_created'
         and v_existing.supplier_bill_id is not null
         and v_existing.deleted_at is null then
        select b.* into v_existing_bill
          from public.supplier_bills b
         where b.id = v_existing.supplier_bill_id
           and b.tenant_id = p_tenant_id;
        if found and v_existing_bill.status <> 'anulada' then
          return pg_catalog.jsonb_build_object(
            'expense_id', v_existing.id,
            'expense_code', v_existing.expense_code,
            'bill_id', v_existing_bill.id,
            'bill_code', v_existing_bill.bill_code,
            'issue_date', v_existing_bill.issue_date,
            'due_date', v_existing_bill.due_date,
            'receipt_path', v_existing.receipt_path,
            'entry_id', v_existing_bill.journal_entry_id,
            'replayed', true
          );
        end if;
      end if;
    end if;
    raise;
  end;

  -- Asiento de causación de la CxP: DR gasto / CR 2.1.1, misma transacción.
  for v_try in 1..3 loop
    begin
      v_entry_code := public.next_entry_code(p_tenant_id);
      insert into public.journal_entries (
        tenant_id, entry_code, entry_date, memo, status, source, bill_id, posted_at
      ) values (
        p_tenant_id, v_entry_code, v_issue_date, 'Causación CxP ' || v_bill_code,
        'asentado', 'supplier_bill', v_bill_id, pg_catalog.clock_timestamp()
      ) returning id into v_entry_id;
      insert into public.journal_lines (entry_id, account_id, debit, credit, line_memo) values
        (v_entry_id, p_account_id, v_amount_usd, 0, 'Costo / gasto causado'),
        (v_entry_id, v_ap_account, 0, v_amount_usd, 'Cuenta por pagar al proveedor');
      update public.supplier_bills
         set journal_entry_id = v_entry_id
       where id = v_bill_id
         and tenant_id = p_tenant_id;
      if not found then
        raise exception 'EXPENSE_BILL_POINTER' using errcode = '23514';
      end if;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_schema = schema_name, v_table = table_name, v_constraint = constraint_name;
      if v_schema is distinct from 'public' or v_table is distinct from 'journal_entries'
         or v_constraint is distinct from 'journal_entries_tenant_id_entry_code_key'
         or v_try = 3 then
        raise;
      end if;
    end;
  end loop;

  return pg_catalog.jsonb_build_object(
    'expense_id', v_expense_id,
    'expense_code', p_expense_code,
    'bill_id', v_bill_id,
    'bill_code', v_bill_code,
    'issue_date', v_issue_date,
    'due_date', v_due_date,
    'receipt_path', p_receipt_path,
    'entry_id', v_entry_id,
    'entry_code', v_entry_code,
    'replayed', false
  );
end;
$function$;

alter function public.create_expense_with_supplier_bill_0739(
  uuid, text, numeric, public.expense_currency, numeric, numeric,
  public.expense_category, public.expense_scope, public.expense_method,
  uuid, uuid, uuid, text, text, boolean, text, timestamptz,
  uuid, uuid, date, text, text, text
) owner to postgres;

revoke all on function public.create_expense_with_supplier_bill_0739(
  uuid, text, numeric, public.expense_currency, numeric, numeric,
  public.expense_category, public.expense_scope, public.expense_method,
  uuid, uuid, uuid, text, text, boolean, text, timestamptz,
  uuid, uuid, date, text, text, text
) from public, anon, authenticated, service_role;

grant execute on function public.create_expense_with_supplier_bill_0739(
  uuid, text, numeric, public.expense_currency, numeric, numeric,
  public.expense_category, public.expense_scope, public.expense_method,
  uuid, uuid, uuid, text, text, boolean, text, timestamptz,
  uuid, uuid, date, text, text, text
) to authenticated;

comment on function public.create_expense_with_supplier_bill_0739(
  uuid, text, numeric, public.expense_currency, numeric, numeric,
  public.expense_category, public.expense_scope, public.expense_method,
  uuid, uuid, uuid, text, text, boolean, text, timestamptz,
  uuid, uuid, date, text, text, text
) is
  'SDD-0739: crea gasto + CxP 1:1 + asiento de causación en una transacción (billing_mode bill_created), idempotente por request_ref. Solo accounting/admin, mismo tenant/proveedor; copia moneda/fx del gasto sin recalcular; issue_date = fecha Caracas de occurred_at; due_date del formulario o igual a issue_date.';

-- ── Anulación gobernada: bill_linked desvincula; bill_created anula ambos ─
create or replace function public.void_expense_governed(
  p_expense_id uuid,
  p_reason text,
  p_request_ref text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_reason text := nullif(pg_catalog.btrim(p_reason), '');
  v_request_ref text := nullif(pg_catalog.btrim(p_request_ref), '');
  v_expense public.expenses%rowtype;
  v_journal public.journal_entries%rowtype;
  v_bill public.supplier_bills%rowtype;
  v_bill_found boolean := false;
  v_bill_code text;
  v_bill_unlinked boolean := false;
  v_bill_voided boolean := false;
  v_correlation text;
  v_closing_date date;
begin
  if v_actor is null then
    raise exception 'expenses: autenticación requerida' using errcode = '42501';
  end if;
  if p_expense_id is null then
    raise exception 'expenses: identificador inválido' using errcode = '22023';
  end if;
  if v_reason is null or pg_catalog.char_length(v_reason) not between 4 and 1000 then
    raise exception 'expenses: motivo inválido' using errcode = '22023';
  end if;
  if v_request_ref is null
     or v_request_ref !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$' then
    raise exception 'expenses: referencia inválida' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('expense-void:' || v_request_ref, 243)
  );

  select e.* into v_expense
  from public.expenses e
  join public.user_tenants ut
    on ut.tenant_id = e.tenant_id
   and ut.user_id = v_actor
   and ut.role in ('accounting', 'admin')
   and ut.disabled_at is null
  where e.id = p_expense_id
  for update of e;

  if not found then
    raise exception 'expenses: gasto no disponible' using errcode = 'P0002';
  end if;

  if v_expense.deleted_at is not null then
    if exists (
      select 1
      from public.entity_audit_log l
      where l.tenant_id = v_expense.tenant_id
        and l.entity_type = 'expense'
        and l.entity_id = v_expense.id
        and l.event_type = 'expense_voided'
        and l.payload ->> 'request_ref' = v_request_ref
    ) then
      return 'replayed';
    end if;
    raise exception 'expenses: el gasto ya fue anulado' using errcode = '40001';
  end if;

  v_closing_date := public.get_accounting_closing_date(v_expense.tenant_id);
  if v_closing_date is not null
     and v_expense.occurred_at at time zone 'America/Caracas' <= v_closing_date then
    raise exception 'expenses: período contable cerrado' using errcode = '23514';
  end if;

  select j.* into v_journal
  from public.journal_entries j
  where j.tenant_id = v_expense.tenant_id
    and j.expense_id = v_expense.id
    and j.status = 'asentado'
    and j.deleted_at is null
  order by j.id
  limit 1
  for update;

  if found then
    v_correlation := pg_catalog.concat(
      'd2:journal_entries:', v_journal.id::text, ':',
      pg_catalog.txid_current()::text
    );
  else
    v_correlation := pg_catalog.concat(
      'expense:', v_expense.id::text, ':',
      pg_catalog.txid_current()::text
    );
  end if;

  perform pg_catalog.set_config('dtd.audit_reason', v_reason, true);
  perform pg_catalog.set_config('dtd.expense_void', v_request_ref, true);

  if v_expense.billing_mode = 'bill_created' and v_expense.supplier_bill_id is not null then
    select b.* into v_bill
      from public.supplier_bills b
     where b.id = v_expense.supplier_bill_id
       and b.tenant_id = v_expense.tenant_id
     for update;
    if not found then
      raise exception 'expenses: la CxP del gasto no está disponible' using errcode = 'P0002';
    end if;
    v_bill_found := true;
    v_bill_code := v_bill.bill_code;

    if v_bill.purchase_order_id is not null then
      raise exception 'expenses: la CxP tiene origen de Compras y se anula desde allá' using errcode = '55000';
    end if;
    if v_bill.paid_amount <> 0 or exists (
      select 1 from public.supplier_payments sp
       where sp.bill_id = v_bill.id
         and sp.tenant_id = v_expense.tenant_id
         and sp.deleted_at is null
    ) then
      raise exception 'expenses: la CxP del gasto tiene pagos' using errcode = '55000';
    end if;

    if v_bill.status <> 'anulada' then
      update public.supplier_bills
         set status = 'anulada',
             updated_at = pg_catalog.statement_timestamp()
       where id = v_bill.id
         and tenant_id = v_expense.tenant_id;
      v_bill_voided := true;
    end if;

    update public.journal_entries
       set status = 'anulado'
     where tenant_id = v_expense.tenant_id
       and status = 'asentado'
       and deleted_at is null
       and (expense_id = v_expense.id
         or (bill_id = v_bill.id and source = 'supplier_bill'));

    update public.expenses
       set deleted_at = pg_catalog.statement_timestamp(),
           updated_at = pg_catalog.statement_timestamp()
     where id = v_expense.id
       and tenant_id = v_expense.tenant_id
       and deleted_at is null;
    if not found then
      raise exception 'expenses: conflicto al anular el gasto' using errcode = '40001';
    end if;
  elsif v_expense.billing_mode = 'bill_linked' then
    -- Solo desvincula: la CxP sigue viva y no se toca su total ni su asiento.
    v_bill_code := null;
    if v_expense.supplier_bill_id is not null then
      select b.bill_code into v_bill_code
        from public.supplier_bills b
       where b.id = v_expense.supplier_bill_id
         and b.tenant_id = v_expense.tenant_id;
    end if;
    update public.journal_entries
       set status = 'anulado'
     where tenant_id = v_expense.tenant_id
       and expense_id = v_expense.id
       and status = 'asentado'
       and deleted_at is null;

    update public.expenses
       set deleted_at = pg_catalog.statement_timestamp(),
           updated_at = pg_catalog.statement_timestamp(),
           supplier_bill_id = null
     where id = v_expense.id
       and tenant_id = v_expense.tenant_id
       and deleted_at is null;
    if not found then
      raise exception 'expenses: conflicto al anular el gasto' using errcode = '40001';
    end if;
    v_bill_unlinked := true;
  else
    update public.journal_entries
       set status = 'anulado'
     where tenant_id = v_expense.tenant_id
       and expense_id = v_expense.id
       and status = 'asentado'
       and deleted_at is null;

    update public.expenses
       set deleted_at = pg_catalog.statement_timestamp(),
           updated_at = pg_catalog.statement_timestamp()
     where id = v_expense.id
       and tenant_id = v_expense.tenant_id
       and deleted_at is null;
    if not found then
      raise exception 'expenses: conflicto al anular el gasto' using errcode = '40001';
    end if;
  end if;

  perform public.append_audit_event(
    v_expense.tenant_id,
    'expense',
    v_expense.id,
    'user',
    v_actor,
    'expense_voided',
    'rpc',
    'succeeded',
    v_reason,
    pg_catalog.jsonb_build_object(
      'expense_code', v_expense.expense_code,
      'deleted_at', v_expense.deleted_at,
      'receipt_path', v_expense.receipt_path,
      'receipt_document_id', v_expense.receipt_document_id,
      'billing_mode', v_expense.billing_mode,
      'supplier_bill_id', v_expense.supplier_bill_id
    ),
    pg_catalog.jsonb_build_object(
      'expense_code', v_expense.expense_code,
      'deleted_at', pg_catalog.statement_timestamp(),
      'receipt_path', v_expense.receipt_path,
      'receipt_document_id', v_expense.receipt_document_id,
      'billing_mode', v_expense.billing_mode,
      'supplier_bill_id', case when v_bill_unlinked then null else v_expense.supplier_bill_id end
    ),
    pg_catalog.jsonb_build_object(
      'request_ref', v_request_ref,
      'permanence', 'P3',
      'journal_entry_id', v_journal.id,
      'bill_id', case when v_bill_found then v_bill.id else v_expense.supplier_bill_id end,
      'bill_code', v_bill_code,
      'bill_unlinked', v_bill_unlinked,
      'bill_voided', v_bill_voided
    ),
    v_correlation,
    1,
    'restricted'
  );

  return 'voided';
end;
$function$;

alter function public.void_expense_governed(uuid, text, text) owner to postgres;
revoke all on function public.void_expense_governed(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.void_expense_governed(uuid, text, text)
  to authenticated;

comment on function public.void_expense_governed(uuid, text, text) is
  'SDD-0243 + SDD-0739: anula gasto y asiento atómicamente; bill_linked solo desvincula; bill_created sin pagos anula gasto, CxP y su asiento en una transacción; con pagos rechaza (55000). accounting/admin, motivo, replay, período y auditoría obligatorios; no toca Storage.';

do $postflight$
begin
  if (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'expenses'
         and column_name in ('supplier_id', 'supplier_bill_id', 'billing_mode', 'bank_account_id', 'request_ref')) <> 5 then
    raise exception '0604: faltan columnas de liquidación en expenses';
  end if;
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'supplier_bills'
       and column_name = 'expense_id'
  ) then
    raise exception '0604: falta supplier_bills.expense_id';
  end if;
  if not exists (select 1 from pg_catalog.pg_trigger
                  where tgrelid = 'public.expenses'::regclass
                    and tgname = 'expenses_settlement_guard'
                    and not tgisinternal)
     or not exists (select 1 from pg_catalog.pg_trigger
                  where tgrelid = 'public.expenses'::regclass
                    and tgname = 'expenses_bank_account_guard'
                    and not tgisinternal) then
    raise exception '0604: faltan triggers de gastos';
  end if;
  if pg_catalog.has_function_privilege('anon',
       'public.create_expense_with_supplier_bill_0739(uuid,text,numeric,public.expense_currency,numeric,numeric,public.expense_category,public.expense_scope,public.expense_method,uuid,uuid,uuid,text,text,boolean,text,timestamptz,uuid,uuid,date,text,text,text)', 'EXECUTE')
     or not pg_catalog.has_function_privilege('authenticated',
       'public.create_expense_with_supplier_bill_0739(uuid,text,numeric,public.expense_currency,numeric,numeric,public.expense_category,public.expense_scope,public.expense_method,uuid,uuid,uuid,text,text,boolean,text,timestamptz,uuid,uuid,date,text,text,text)', 'EXECUTE') then
    raise exception '0604: ACL inválida en create_expense_with_supplier_bill_0739';
  end if;
end;
$postflight$;
