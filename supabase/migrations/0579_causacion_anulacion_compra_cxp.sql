-- SDD-0071 · Causación recuperable y anulación de CxP con origen de Compras.
-- Reserva provisional 0579, pendiente de revisión y aplicación. Ejecutar en una transacción.
-- La ACL de recepción es también la barrera operativa de esta causación.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- Evita escrituras entre la revisión del contenido y la instalación de las guardas.
lock table public.supplier_bills, public.journal_entries, public.journal_lines in share row exclusive mode;

do $install_check$
begin
  if not exists (
    select 1 from pg_catalog.pg_attrdef d join pg_catalog.pg_attribute a
      on a.attrelid = d.adrelid and a.attnum = d.adnum
    where d.adrelid = 'public.purchase_orders'::regclass and a.attname = 'bill_origin_ready'
      and pg_catalog.pg_get_expr(d.adbin, d.adrelid) = 'false'
  ) then
    raise exception 'PO_BILL_POST_INSTALL_REQUIRES_DEFAULT_FALSE';
  end if;
  if exists (
    select 1 from public.supplier_bills b join public.journal_entries j on j.bill_id = b.id
    where b.purchase_order_id is not null
    group by b.id, b.tenant_id having count(*) > 1
      or bool_or(j.tenant_id is distinct from b.tenant_id or j.source is distinct from 'supplier_bill')
  ) or exists (
    select 1 from public.supplier_bills b left join public.journal_entries j on j.id = b.journal_entry_id
    where b.purchase_order_id is not null and b.journal_entry_id is not null
      and (j.bill_id is distinct from b.id or j.tenant_id is distinct from b.tenant_id
           or j.source is distinct from 'supplier_bill')
  ) then
    raise exception 'PO_BILL_POST_INSTALL_REQUIRES_EXISTING_REVIEW';
  end if;
end;
$install_check$;

-- Serializa cabeceras incluso si un escritor directo intenta usar el bill_id
-- de Compras. No repara históricos ni alcanza a las CxP sin origen de Compras.
create function public.guard_purchase_bill_journal_origin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_tenant uuid;
begin
  if tg_op = 'UPDATE' then
    if exists (select 1 from public.supplier_bills b where b.id = old.bill_id and b.purchase_order_id is not null) then
      if (pg_catalog.to_jsonb(old) - 'status' - 'updated_at') is distinct from
         (pg_catalog.to_jsonb(new) - 'status' - 'updated_at') then
        raise exception 'PO_BILL_JOURNAL_ORIGIN_IMMUTABLE' using errcode = '23514';
      end if;
      return new; -- La restricción diferida valida que el estado coincida con la CxP.
    end if;
  end if;
  if tg_op <> 'INSERT' and exists (
    select 1 from public.supplier_bills b where b.id = old.bill_id and b.purchase_order_id is not null
  ) then
    raise exception 'PO_BILL_JOURNAL_ORIGIN_IMMUTABLE' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;

  if exists (select 1 from public.journal_entries j join public.supplier_bills b on b.id = j.bill_id
    where j.id = new.reverses_entry_id and b.purchase_order_id is not null) then
    raise exception 'PO_BILL_JOURNAL_ORIGIN_CONFLICT' using errcode = '23514';
  end if;

  select b.tenant_id into v_tenant from public.supplier_bills b
  where b.id = new.bill_id and b.purchase_order_id is not null for update;
  if found then
    if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
      raise exception 'PO_BILL_POST_REQUIRES_READ_COMMITTED' using errcode = '25000';
    end if;
    if new.tenant_id is distinct from v_tenant or new.source is distinct from 'supplier_bill'
       or new.reverses_entry_id is not null or exists (
         select 1 from public.journal_entries j where j.bill_id = new.bill_id and j.id <> new.id
       ) then
      raise exception 'PO_BILL_JOURNAL_ORIGIN_CONFLICT' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_purchase_bill_journal_origin() from public, anon, authenticated, service_role;
create trigger guard_purchase_bill_journal_origin before insert or update or delete on public.journal_entries
for each row execute function public.guard_purchase_bill_journal_origin();

-- Columna computada de PostgREST con las lecturas RLS del invocador.
create function public.purchase_bill_posting_state(p_bill public.supplier_bills)
returns text language plpgsql stable security invoker set search_path = '' as $$
declare
  v_entry public.journal_entries%rowtype;
  v_amount numeric;
  v_count bigint;
begin
  if p_bill.purchase_order_id is null then return null; end if;
  select count(*) into v_count from public.journal_entries j where j.bill_id = p_bill.id;
  if v_count = 0 and p_bill.journal_entry_id is null then return 'pending'; end if;
  if v_count <> 1 or p_bill.journal_entry_id is null then return 'review'; end if;
  select * into v_entry from public.journal_entries j where j.id = p_bill.journal_entry_id
    and j.tenant_id = p_bill.tenant_id and j.bill_id = p_bill.id and j.source = 'supplier_bill'
    and j.deleted_at is null and j.reverses_entry_id is null and j.entry_date = p_bill.issue_date
    and j.posted_at is not null and j.entry_code ~ '^A-[0-9]{4}-[0-9]{4,}$'
    and j.status::text = case when p_bill.status = 'anulada' then 'anulado' else 'asentado' end;
  if not found or exists (select 1 from public.journal_entries j where j.reverses_entry_id = v_entry.id) then
    return 'review';
  end if;
  begin
    v_amount := public.to_usd(p_bill.total_amount, p_bill.currency::text, p_bill.fx_rate);
  exception when invalid_parameter_value then
    return 'review';
  end;
  if v_amount is null or v_amount <= 0 or not (
    select count(*) = 2
      and count(*) filter (where l.account_id = p_bill.expense_account_id and a.tenant_id = p_bill.tenant_id
        and l.debit = v_amount and l.credit = 0) = 1
      and count(*) filter (where a.code = '2.1.1' and a.tenant_id = p_bill.tenant_id
        and l.account_id <> p_bill.expense_account_id and l.debit = 0 and l.credit = v_amount) = 1
    from public.journal_lines l join public.accounts a on a.id = l.account_id where l.entry_id = v_entry.id
  ) then return 'review'; end if;
  return 'linked';
end;
$$;

revoke all on function public.purchase_bill_posting_state(public.supplier_bills) from public, anon, authenticated, service_role;
grant execute on function public.purchase_bill_posting_state(public.supplier_bills) to authenticated;

-- Valida el resultado al confirmar la transacción. El asiento necesita existir
-- antes que sus líneas y su puntero; ningún valor de configuración abre una excepción.
create function public.check_purchase_bill_journal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_bill public.supplier_bills%rowtype;
  v_id uuid;
begin
  case tg_table_name
    when 'journal_entries' then v_id := new.bill_id;
    when 'journal_lines' then select j.bill_id into v_id from public.journal_entries j where j.id = new.entry_id;
    else v_id := new.id;
  end case;
  select * into v_bill from public.supplier_bills b where b.id = v_id and b.purchase_order_id is not null for update;
  if found and public.purchase_bill_posting_state(v_bill) = 'review' then
    raise exception 'PO_BILL_JOURNAL_INCOMPLETE' using errcode = '23514';
  end if;
  return null;
end;
$$;

revoke all on function public.check_purchase_bill_journal() from public, anon, authenticated, service_role;
create constraint trigger check_purchase_bill_journal after insert or update on public.journal_entries
deferrable initially deferred for each row execute function public.check_purchase_bill_journal();
create constraint trigger check_purchase_bill_lines after insert on public.journal_lines
deferrable initially deferred for each row execute function public.check_purchase_bill_journal();
create constraint trigger check_purchase_bill_pointer after update of journal_entry_id, status on public.supplier_bills
deferrable initially deferred for each row when (new.purchase_order_id is not null
  and (new.journal_entry_id is distinct from old.journal_entry_id
    or (new.status is distinct from old.status and (new.status = 'anulada' or old.status = 'anulada'))))
execute function public.check_purchase_bill_journal();

create function public.guard_purchase_bill_journal_lines() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_pointer uuid;
begin
  if tg_op <> 'INSERT' and exists (select 1 from public.journal_entries j join public.supplier_bills b on b.id = j.bill_id
      where j.id = old.entry_id and b.purchase_order_id is not null) then
    raise exception 'PO_BILL_JOURNAL_LINES_IMMUTABLE' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  select b.journal_entry_id into v_pointer
  from public.journal_entries j join public.supplier_bills b on b.id = j.bill_id
  where j.id = new.entry_id and b.purchase_order_id is not null for update of b;
  if found and (tg_op <> 'INSERT' or v_pointer is not null) then
    raise exception 'PO_BILL_JOURNAL_LINES_IMMUTABLE' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_purchase_bill_journal_lines() from public, anon, authenticated, service_role;
create trigger guard_purchase_bill_journal_lines before insert or update or delete on public.journal_lines
for each row execute function public.guard_purchase_bill_journal_lines();

create function public.post_purchase_order_bill(p_order_id uuid, p_bill_id uuid)
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_tenant uuid := public.get_user_tenant_id();
  v_order public.purchase_orders%rowtype;
  v_bill public.supplier_bills%rowtype;
  v_posted_bill public.supplier_bills%rowtype;
  v_entry public.journal_entries%rowtype;
  v_pending jsonb := pg_catalog.jsonb_build_object('bill_id', p_bill_id, 'purchase_order_id', p_order_id, 'outcome', 'pending');
  v_amount numeric;
  v_expense uuid;
  v_ap uuid;
  v_closing date;
  v_count integer;
  v_entry_id uuid;
  v_entry_code text;
  v_reason text;
  v_schema text;
  v_table text;
  v_constraint text;
  v_audit_reason text := pg_catalog.current_setting('dtd.audit_reason', true);
begin
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'PO_BILL_POST_REQUIRES_READ_COMMITTED' using errcode = '25000';
  end if;
  if not pg_catalog.has_function_privilege(current_user,
       'public.receive_purchase_order_and_create_bill(uuid,uuid,uuid,date)', 'EXECUTE')
     or not exists (
       select 1 from public.user_tenants where user_id = (select auth.uid()) and tenant_id = v_tenant
         and disabled_at is null and role in ('admin', 'accounting')
     ) or not coalesce(public.user_has_module('purchase-orders', true), false) then
    raise exception 'PO_BILL_POST_FORBIDDEN' using errcode = '42501';
  end if;

  -- Orden y luego CxP, en el mismo orden de bloqueos que la recepción.
  select * into v_order from public.purchase_orders o where o.tenant_id = v_tenant and o.id = p_order_id
    and o.bill_origin_ready and o.bill_id = p_bill_id and o.deleted_at is null for share;
  if not found then raise exception 'PO_BILL_POST_NOT_FOUND' using errcode = 'PT404'; end if;

  select * into v_bill from public.supplier_bills b where b.tenant_id = v_tenant and b.id = p_bill_id
    and b.purchase_order_id = v_order.id for update;
  if not found then raise exception 'PO_BILL_POST_NOT_FOUND' using errcode = 'PT404'; end if;
  if v_order.status::text not in ('facturada', 'cerrada') or v_bill.deleted_at is not null
     or v_bill.status::text not in ('pendiente', 'parcial', 'pagada') then
    return v_pending || '{"reason":"bill_not_postable"}'::jsonb;
  end if;
  if v_bill.issue_date is null or not pg_catalog.isfinite(v_bill.issue_date)
     or v_bill.issue_date not between date '0001-01-01' and date '9999-12-31' then
    return v_pending || '{"reason":"invalid_issue_date"}'::jsonb;
  end if;
  begin
    v_amount := public.to_usd(v_bill.total_amount, v_bill.currency::text, v_bill.fx_rate);
  exception when invalid_parameter_value then
    get stacked diagnostics v_reason = message_text;
    if v_reason = 'FX_RATE_MISSING' then return v_pending || '{"reason":"invalid_rate"}'::jsonb; end if;
    if v_reason in ('FX_AMOUNT_INVALID', 'FX_CURRENCY_UNKNOWN') then
      return v_pending || '{"reason":"invalid_amount"}'::jsonb;
    end if;
    raise;
  end;
  if v_amount is null or v_amount <= 0 or v_amount is distinct from v_order.total_cost_usd then
    return v_pending || '{"reason":"invalid_amount"}'::jsonb;
  end if;

  perform a.id from public.accounts a where a.tenant_id = v_tenant
    and (a.id = v_bill.expense_account_id or a.code = '2.1.1') order by a.id for share;
  select a.id into v_expense from public.accounts a where a.tenant_id = v_tenant
    and a.id = v_bill.expense_account_id and a.is_postable
    and (a.qbo_type in ('Cost of Goods Sold', 'Expense', 'Other Expense') or a.code like '5.%' or a.code like '6.%');
  select a.id into v_ap from public.accounts a where a.tenant_id = v_tenant and a.code = '2.1.1' and a.is_postable;
  if v_expense is null or v_ap is null or v_expense = v_ap then
    return v_pending || '{"reason":"missing_accounts"}'::jsonb;
  end if;

  perform j.id from public.journal_entries j where j.bill_id = v_bill.id order by j.id for update;
  select count(*) into v_count from public.journal_entries j where j.bill_id = v_bill.id;
  if v_count > 0 then
    if v_count <> 1 then return v_pending || '{"reason":"existing_requires_review"}'::jsonb; end if;
    select * into v_entry from public.journal_entries j where j.bill_id = v_bill.id;
    v_posted_bill := v_bill;
    v_posted_bill.journal_entry_id := coalesce(v_bill.journal_entry_id, v_entry.id);
    if public.purchase_bill_posting_state(v_posted_bill) is distinct from 'linked' then
      return v_pending || '{"reason":"existing_requires_review"}'::jsonb;
    end if;
    if v_bill.journal_entry_id is null then
      update public.supplier_bills set journal_entry_id = v_entry.id where id = v_bill.id and tenant_id = v_tenant;
      if not found then raise exception 'PO_BILL_POST_POINTER_FAILED' using errcode = '23514'; end if;
    end if;
    return pg_catalog.jsonb_build_object('outcome', 'already_posted', 'purchase_order_id', p_order_id,
      'bill_id', p_bill_id, 'entry_id', v_entry.id, 'entry_code', v_entry.entry_code);
  end if;
  if v_bill.journal_entry_id is not null then
    return v_pending || '{"reason":"existing_requires_review"}'::jsonb;
  end if;
  v_closing := public.get_accounting_closing_date(v_tenant);
  if v_closing is not null and v_bill.issue_date <= v_closing then
    return v_pending || '{"reason":"period_closed"}'::jsonb;
  end if;

  for v_try in 1..3 loop
    begin
      perform pg_catalog.set_config('dtd.audit_reason', '', true);
      v_entry_code := public.next_entry_code(v_tenant);
      insert into public.journal_entries (tenant_id, entry_code, entry_date, memo, status, source, bill_id, posted_at)
      values (v_tenant, v_entry_code, v_bill.issue_date, 'Causación CxP ' || v_bill.bill_code,
              'asentado', 'supplier_bill', v_bill.id, pg_catalog.clock_timestamp()) returning id into v_entry_id;
      insert into public.journal_lines (entry_id, account_id, debit, credit, line_memo) values
        (v_entry_id, v_expense, v_amount, 0, 'Costo / gasto causado'),
        (v_entry_id, v_ap, 0, v_amount, 'Cuenta por pagar al proveedor');
      update public.supplier_bills set journal_entry_id = v_entry_id where id = v_bill.id and tenant_id = v_tenant;
      if not found then raise exception 'PO_BILL_POST_POINTER_FAILED' using errcode = '23514'; end if;
      perform pg_catalog.set_config('dtd.audit_reason', coalesce(v_audit_reason, ''), true);
      return pg_catalog.jsonb_build_object('outcome', 'posted', 'purchase_order_id', p_order_id,
        'bill_id', p_bill_id, 'entry_id', v_entry_id, 'entry_code', v_entry_code);
    exception when unique_violation then
      get stacked diagnostics v_schema = schema_name, v_table = table_name, v_constraint = constraint_name;
      if v_schema is distinct from 'public' or v_table is distinct from 'journal_entries'
         or v_constraint is distinct from 'journal_entries_tenant_id_entry_code_key' or v_try = 3 then raise; end if;
    end;
  end loop;
  raise exception 'PO_BILL_POST_NOT_CONFIRMED' using errcode = '40001';
end;
$$;

revoke all on function public.post_purchase_order_bill(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.post_purchase_order_bill(uuid, uuid) to authenticated;

-- El UPDATE de CxP de 0470 ya obtiene el mismo bloqueo de fila del posteo.
-- Se consume el puntero de NEW, después de que PostgreSQL revalide la fila.
-- La corrección alcanza también la RPC booleana vigente y las pestañas antiguas.
create function public.void_purchase_bill_journal() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_reason text := nullif(pg_catalog.btrim(pg_catalog.current_setting('dtd.audit_reason', true)), '');
  v_entry public.journal_entries%rowtype;
begin
  if v_reason is null or pg_catalog.char_length(v_reason) not between 4 and 1000 then
    raise exception 'audit: reason debe tener entre 4 y 1000 caracteres' using errcode = '22023';
  end if;
  if old.paid_amount <> 0 or new.paid_amount <> 0 or new.deleted_at is not null
     or new.journal_entry_id is distinct from old.journal_entry_id then
    raise exception 'PO_BILL_VOID_STATE' using errcode = '23514';
  end if;

  if new.journal_entry_id is null then
    if exists (select 1 from public.journal_entries j where j.bill_id = new.id) then
      raise exception 'PO_BILL_VOID_REVIEW' using errcode = '23514';
    end if;
    return new;
  end if;

  select * into v_entry from public.journal_entries j
  where j.id = new.journal_entry_id and j.tenant_id = new.tenant_id and j.bill_id = new.id
  for update;
  if not found or public.purchase_bill_posting_state(old) is distinct from 'linked' then
    raise exception 'PO_BILL_VOID_REVIEW' using errcode = '23514';
  end if;
  if not public.void_journal_entry_with_audit_reason(v_entry.id, v_reason) then
    raise exception 'PO_BILL_VOID_ENTRY_FAILED' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.void_purchase_bill_journal() from public, anon, authenticated, service_role;
create trigger void_purchase_bill_journal after update of status on public.supplier_bills
for each row when (new.purchase_order_id is not null and old.status is distinct from new.status
  and new.status = 'anulada') execute function public.void_purchase_bill_journal();

-- Entrada explícita de la web nueva. Sostiene la fila hasta terminar la RPC
-- vigente, cuyo contrato booleano y camino manual quedan intactos.
create function public.void_purchase_order_bill_with_audit_reason(p_id uuid, p_reason text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform public.assert_studio_role(array['accounting', 'admin']);
  perform 1 from public.supplier_bills b where b.id = p_id
    and b.tenant_id = public.get_user_tenant_id() and b.purchase_order_id is not null for update;
  if not found then return false; end if;
  return public.void_supplier_bill_with_audit_reason(p_id, p_reason);
end;
$$;

revoke all on function public.void_purchase_order_bill_with_audit_reason(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.void_purchase_order_bill_with_audit_reason(uuid, text) to authenticated;
