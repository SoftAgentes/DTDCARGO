-- 0577 · SDD-0071 · Contrato transaccional de recepción OC → CxP.
-- PENDIENTE. Requiere revisión y OK nominal de aplicación sobre el SQL final.
-- Ejecutar el archivo íntegro en una transacción. La instalación deja todas
-- las órdenes bajo el contrato anterior. No incluye habilitación ni backfill.
-- La columna generada almacenada reescribe purchase_orders en PostgreSQL 17.
-- Las restricciones e índices se construyen durante esta misma transacción.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- El origen canónico vive en la CxP. bill_id sigue siendo la proyección que
-- leen los consumidores existentes de purchase_orders.
-- Conservar los derechos sobre columnas anteriores. Un grant INSERT/UPDATE
-- de tabla extendería esos derechos al marcador nuevo sin que se pidiera.
do $$
declare
  v_columns text;
  v_privilege text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into v_columns
  from pg_attribute where attrelid = 'public.purchase_orders'::regclass
    and attnum > 0 and not attisdropped and attgenerated = '';
  foreach v_privilege in array array['INSERT', 'UPDATE'] loop
    if has_table_privilege('authenticated', 'public.purchase_orders', v_privilege) then
      execute format('revoke %s on public.purchase_orders from authenticated', v_privilege);
      execute format('grant %s (%s) on public.purchase_orders to authenticated', v_privilege, v_columns);
    end if;
  end loop;
end;
$$;

alter table public.purchase_orders
  add column bill_origin_ready boolean not null default false,
  add column enforced_bill_id uuid generated always as (
    case when bill_origin_ready then bill_id end
  ) stored,
  add constraint po_link_state check (
    not bill_origin_ready or (
      (status <> 'facturada' or bill_id is not null)
      and (bill_id is null or status in ('facturada', 'cerrada'))
    )
  ),
  add constraint po_link_target unique (tenant_id, id, enforced_bill_id);

alter table public.supplier_bills
  add column purchase_order_id uuid,
  add constraint bill_link_target unique (tenant_id, purchase_order_id, id);

create unique index one_bill_per_purchase_order
  on public.supplier_bills (tenant_id, purchase_order_id)
  where purchase_order_id is not null;

-- Ambas comprobaciones corren al confirmar. Una sola de las escrituras
-- produce una violación, incluso si se omite la RPC y se escribe directamente.
alter table public.supplier_bills add constraint bill_has_matching_order
  foreign key (tenant_id, purchase_order_id, id)
  references public.purchase_orders (tenant_id, id, enforced_bill_id)
  deferrable initially deferred;
alter table public.purchase_orders add constraint order_has_matching_bill
  foreign key (tenant_id, id, enforced_bill_id)
  references public.supplier_bills (tenant_id, purchase_order_id, id)
  deferrable initially deferred;

-- La CxP conserva su origen aunque se anule. El alta manual sigue con NULL.
create function public.protect_purchase_bill_origin() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.purchase_order_id is not null then
      raise exception 'PO_BILL_IMMUTABLE' using errcode = '23514';
    end if;
    return old;
  end if;
  if old.purchase_order_id is distinct from new.purchase_order_id
     or (old.purchase_order_id is not null and (
       old.id, old.tenant_id, old.supplier_id, old.expense_account_id,
       old.total_amount, old.currency, old.fx_rate, old.issue_date, old.due_date
     ) is distinct from (
       new.id, new.tenant_id, new.supplier_id, new.expense_account_id,
       new.total_amount, new.currency, new.fx_rate, new.issue_date, new.due_date
     )) then
    raise exception 'PO_BILL_IMMUTABLE' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger protect_purchase_bill_origin before update or delete on public.supplier_bills
  for each row execute function public.protect_purchase_bill_origin();

create function public.protect_posted_purchase_total() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.enforced_bill_id is not null
     and (old.total_cost_usd, old.purchase_order_code) is distinct from
         (new.total_cost_usd, new.purchase_order_code) then
    raise exception 'PO_BILL_IMMUTABLE' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger protect_posted_purchase_total
  before update of total_cost_usd, purchase_order_code on public.purchase_orders
  for each row execute function public.protect_posted_purchase_total();

-- Corre también ante un INSERT directo. El alta manual omite el origen.
create function public.validate_purchase_bill_insert() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_order public.purchase_orders%rowtype;
begin
  if new.purchase_order_id is null then
    return new;
  end if;
  select * into v_order from public.purchase_orders
  where id = new.purchase_order_id and tenant_id = new.tenant_id and deleted_at is null
  for update;
  if not found or not v_order.bill_origin_ready
     or new.total_amount is distinct from v_order.total_cost_usd
     or new.total_amount <= 0 or new.currency::text is distinct from 'USD'
     or new.fx_rate is not null or new.status is distinct from 'pendiente'
     or new.paid_amount is distinct from 0::numeric then
    raise exception 'PO_BILL_ORDER_STATE' using errcode = '23514';
  end if;

  select name into new.supplier_name from public.suppliers
  where id = new.supplier_id and tenant_id = new.tenant_id and deleted_at is null
  for share;
  if not found then
    raise exception 'PO_BILL_SUPPLIER_INVALID' using errcode = '23514';
  end if;
  perform 1 from public.accounts
  where id = new.expense_account_id and tenant_id = new.tenant_id and is_postable
    and (qbo_type in ('Cost of Goods Sold', 'Expense', 'Other Expense')
         or code like '5.%' or code like '6.%')
  for share;
  if not found then
    raise exception 'PO_BILL_ACCOUNT_INVALID' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger validate_purchase_bill_insert before insert on public.supplier_bills
  for each row execute function public.validate_purchase_bill_insert();

create function public.check_purchase_link_start() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.bill_origin_ready and old.bill_id is null and new.bill_id is not null
     and old.status not in ('confirmada', 'recibida') then
    raise exception 'PO_BILL_ORDER_STATE' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger check_purchase_link_start before update of bill_id on public.purchase_orders
  for each row execute function public.check_purchase_link_start();

create function public.receive_purchase_order_and_create_bill(
  p_order_id uuid,
  p_supplier_id uuid,
  p_expense_account_id uuid,
  p_due_date date default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_tenant uuid := public.get_user_tenant_id();
  v_order public.purchase_orders%rowtype;
  v_bill public.supplier_bills%rowtype;
  v_constraint text;
  v_issue_date date := (current_timestamp at time zone 'America/Caracas')::date;
begin
  if not exists (
    select 1 from public.user_tenants
    where user_id = (select auth.uid()) and tenant_id = v_tenant
      and disabled_at is null and role in ('admin', 'accounting')
  ) or not coalesce(public.user_has_module('purchase-orders', true), false) then
    raise exception 'PO_BILL_FORBIDDEN' using errcode = '42501';
  end if;

  select * into v_order from public.purchase_orders
  where id = p_order_id and tenant_id = v_tenant and deleted_at is null
  for update;
  if not found then
    raise exception 'PO_BILL_ORDER_NOT_FOUND' using errcode = 'PT404';
  end if;
  if not v_order.bill_origin_ready then
    raise exception 'PO_BILL_LEGACY_REVIEW' using errcode = '23514';
  end if;

  -- Leer el origen persistido después de obtener el bloqueo de la orden.
  select * into v_bill from public.supplier_bills
  where tenant_id = v_tenant and purchase_order_id = v_order.id
  for share;
  if found then
    if v_bill.id is distinct from v_order.bill_id
       or v_bill.supplier_id is distinct from p_supplier_id
       or v_bill.expense_account_id is distinct from p_expense_account_id
       or (p_due_date is not null and p_due_date <> v_bill.due_date) then
      raise exception 'PO_BILL_CONFLICT' using errcode = '23514';
    end if;
    if v_bill.deleted_at is not null or v_bill.status = 'anulada' then
      raise exception 'PO_BILL_VOIDED' using errcode = '23514';
    end if;
    return jsonb_build_object(
      'result', 'already_linked', 'purchase_order_id', v_order.id,
      'bill_id', v_bill.id, 'bill_code', v_bill.bill_code
    );
  end if;

  if v_order.bill_id is not null or v_order.status not in ('confirmada', 'recibida')
     or v_order.total_cost_usd <= 0 then
    raise exception 'PO_BILL_ORDER_STATE' using errcode = '23514';
  end if;

  begin
    insert into public.supplier_bills (
      tenant_id, purchase_order_id, bill_code, supplier_id,
      expense_account_id, currency, total_amount, issue_date, due_date, reference,
      concept, notes
    ) values (
      v_tenant, v_order.id, public.next_bill_code(v_tenant), p_supplier_id,
      p_expense_account_id, 'USD', v_order.total_cost_usd, v_issue_date,
      coalesce(p_due_date, v_issue_date), v_order.purchase_order_code,
      'Compra asistida · ' || v_order.purchase_order_code,
      'Cuenta por pagar generada al recibir la orden ' || v_order.purchase_order_code || ' (SDD-0071).'
    ) returning * into v_bill;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'supplier_bills_tenant_id_bill_code_key' then
      raise exception 'PO_BILL_CODE_COLLISION' using errcode = '23505', constraint = v_constraint;
    end if;
    raise;
  end;

  update public.purchase_orders
  set bill_id = v_bill.id, status = 'facturada'
  where id = v_order.id and tenant_id = v_tenant;
  if not found then
    raise exception 'PO_BILL_LINK_FAILED' using errcode = '23514';
  end if;

  return jsonb_build_object(
    'result', 'created', 'purchase_order_id', v_order.id,
    'bill_id', v_bill.id, 'bill_code', v_bill.bill_code
  );
end;
$$;

revoke all on function public.receive_purchase_order_and_create_bill(uuid, uuid, uuid, date)
  from public, anon, service_role;
grant execute on function public.receive_purchase_order_and_create_bill(uuid, uuid, uuid, date)
  to authenticated;

-- Si el rol heredara algún grant de tabla, el REVOKE directo no protegería
-- las columnas nuevas. Abortar la instalación completa en ese caso.
do $install_check$
begin
  if has_column_privilege('authenticated', 'public.purchase_orders', 'bill_origin_ready', 'INSERT')
     or has_column_privilege('authenticated', 'public.purchase_orders', 'bill_origin_ready', 'UPDATE')
     or has_column_privilege('authenticated', 'public.purchase_orders', 'enforced_bill_id', 'INSERT')
     or has_column_privilege('authenticated', 'public.purchase_orders', 'enforced_bill_id', 'UPDATE') then
    raise exception 'PO_BILL_INSTALL_UNEXPECTED_ACL';
  end if;
end;
$install_check$;
