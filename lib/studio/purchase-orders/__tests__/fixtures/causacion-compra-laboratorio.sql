-- Propuesta SDD-0071. Solo laboratorio después de 0577, sin numeración.
-- La ACL de recepción es también la barrera operativa de esta causación.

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
    if (old.bill_id, old.tenant_id, old.source, old.reverses_entry_id) is not distinct from
       (new.bill_id, new.tenant_id, new.source, new.reverses_entry_id) then
      return new;
    end if;
  end if;
  if tg_op <> 'INSERT' and exists (
    select 1 from public.supplier_bills b where b.id = old.bill_id and b.purchase_order_id is not null
  ) then
    raise exception 'PO_BILL_JOURNAL_ORIGIN_IMMUTABLE' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;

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

create function public.post_purchase_order_bill(p_order_id uuid, p_bill_id uuid)
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_tenant uuid := public.get_user_tenant_id();
  v_order public.purchase_orders%rowtype;
  v_bill public.supplier_bills%rowtype;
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
    if v_entry.tenant_id is distinct from v_tenant or v_entry.source is distinct from 'supplier_bill'
       or v_entry.status::text is distinct from 'asentado' or v_entry.deleted_at is not null
       or v_entry.entry_date is distinct from v_bill.issue_date or v_entry.posted_at is null
       or v_entry.reverses_entry_id is not null or v_entry.entry_code !~ '^A-[0-9]{4}-[0-9]{4,}$'
       or (v_bill.journal_entry_id is not null and v_bill.journal_entry_id <> v_entry.id)
       or exists (select 1 from public.journal_entries j where j.reverses_entry_id = v_entry.id)
       or not (
         select count(*) = 2
           and count(*) filter (where l.account_id = v_expense and l.debit = v_amount and l.credit = 0) = 1
           and count(*) filter (where l.account_id = v_ap and l.debit = 0 and l.credit = v_amount) = 1
         from public.journal_lines l where l.entry_id = v_entry.id
       ) then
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
