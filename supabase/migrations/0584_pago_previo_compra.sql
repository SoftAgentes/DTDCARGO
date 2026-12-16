-- 0584 · SDD-0071 §15 y SDD-0489. Excepciones de pago contra CxP de Compras.
-- Instalar en una transacción. No habilita la cohorte de 0577 ni altera el legado.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $$
begin
  if pg_catalog.to_regprocedure('public.purchase_bill_posting_state(public.supplier_bills)') is null
     or pg_catalog.to_regprocedure('public.register_supplier_payment_order(uuid,numeric,uuid,text,date,text,text)') is null
     or not exists (select from pg_catalog.pg_trigger where tgrelid = 'public.supplier_payments'::regclass
                      and tgname = 'supplier_payment_cash_account_guard' and tgenabled in ('O','A')) then
    raise exception '0584 requiere el escritor de 0468/0533 y los controles de 0579 y 0582';
  end if;
end;
$$;

create schema pago_previo;
revoke all on schema pago_previo from public, anon, authenticated, service_role;

-- Un intento representa una orden de pago, incluso si la misma deuda tiene varios abonos.
-- El permiso interno de escritura solo existe dentro de la transacción de la RPC.
-- No depende de un parámetro de sesión o de una marca aportada por el cliente.
create table pago_previo.requests (
  tenant_id uuid not null,
  attempt_id uuid not null,
  order_id uuid not null,
  bill_id uuid not null,
  supplier_id uuid not null,
  balance numeric(14,2) not null,
  amount numeric(14,2) not null check (amount > 0 and amount <= balance),
  currency text not null,
  fx_rate numeric(14,4),
  cash_account_id uuid not null,
  method text not null,
  paid_at date not null,
  reference text,
  notes text,
  reason text not null,
  support text not null,
  requested_by uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  status text not null default 'requested' check (status in ('requested','approved','rejected','revoked','paid')),
  decided_by uuid,
  decided_at timestamptz,
  decision_reason text,
  executed_by uuid,
  executed_at timestamptz,
  payment_id uuid unique references public.supplier_payments(id),
  receipt jsonb,
  writing text check (writing in ('payment','journal')),
  primary key (tenant_id, attempt_id),
  foreign key (tenant_id, order_id, bill_id) references public.supplier_bills(tenant_id, purchase_order_id, id),
  check (status not in ('approved','paid') or (decided_by is not null and decided_by <> requested_by)),
  check ((status = 'paid') = (payment_id is not null) and (payment_id is null) = (receipt is null))
);
create index purchase_payment_queue on pago_previo.requests (tenant_id, created_at desc, attempt_id);
create index purchase_payment_by_bill on pago_previo.requests (bill_id, status);

create table pago_previo.events (
  event_id bigint generated always as identity primary key,
  tenant_id uuid not null,
  attempt_id uuid not null,
  actor_id uuid,
  action text not null,
  reason text,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, attempt_id) references pago_previo.requests(tenant_id, attempt_id)
);
create index purchase_payment_events on pago_previo.events (tenant_id, attempt_id, event_id);
revoke all on all tables in schema pago_previo from public, anon, authenticated, service_role;

create function pago_previo.actor(p_edit boolean)
returns text language plpgsql set search_path = '' as $$
declare
  v_role text;
begin
  if p_edit then
    if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
      raise exception 'PAYMENT_REQUIRES_READ_COMMITTED' using errcode = '25000';
    end if;
    perform 1 from public.user_tenants u where u.tenant_id = public.get_user_tenant_id()
      and u.user_id = auth.uid() and u.disabled_at is null for share;
  end if;
  select u.role::text into v_role from public.user_tenants u
    where u.tenant_id = public.get_user_tenant_id() and u.user_id = auth.uid() and u.disabled_at is null;
  if v_role is null or not coalesce(public.user_has_module('treasury', p_edit), false)
    or (v_role not in ('admin','accounting') and (p_edit or not coalesce(public.is_platform_admin(), false))) then
    raise exception 'PAYMENT_FORBIDDEN' using errcode = '42501';
  end if;
  return v_role;
end;
$$;

-- En todos los escritores de la excepción el orden de bloqueo es OC, CxP, intento.
create function pago_previo.lock_bill(p_bill_id uuid)
returns public.supplier_bills language plpgsql set search_path = '' as $$
declare
  b public.supplier_bills%rowtype;
  v_tenant uuid := public.get_user_tenant_id();
begin
  perform 1 from public.purchase_orders o join public.supplier_bills s
    on s.tenant_id = o.tenant_id and s.purchase_order_id = o.id
    where s.tenant_id = v_tenant and s.id = p_bill_id for share of o;
  select * into b from public.supplier_bills where tenant_id = v_tenant and id = p_bill_id for update;
  if not found then raise exception 'PAYMENT_BILL_NOT_FOUND' using errcode = 'PT404'; end if;
  return b;
end;
$$;

-- Verificar ambos indicios permite detectar un saldo histórico desactualizado.
create function pago_previo.has_active_payment(b public.supplier_bills)
returns boolean language sql stable set search_path = '' as $$
  select b.paid_amount > 0 or exists (
    select from public.supplier_payments p where p.tenant_id = b.tenant_id
      and p.bill_id = b.id and p.deleted_at is null
  )
$$;

create function pago_previo.bill_state(b public.supplier_bills)
returns text language plpgsql stable set search_path = '' as $$
declare
  v_state text;
begin
  if b.purchase_order_id is null then return 'ordinary'; end if;
  if b.deleted_at is not null or b.status = 'anulada' then
    return case when pago_previo.has_active_payment(b) then 'review' else 'void' end;
  end if;
  if b.status not in ('pendiente','parcial','pagada') or not exists (
    select from public.purchase_orders o where o.tenant_id = b.tenant_id and o.id = b.purchase_order_id
      and o.bill_id = b.id and o.bill_origin_ready and o.status in ('facturada','cerrada')
      and o.deleted_at is null and o.total_cost_usd = b.total_amount and b.currency::text = 'USD'
      and b.fx_rate is null
  ) then return 'review'; end if;
  v_state := public.purchase_bill_posting_state(b);
  if v_state = 'pending' and b.issue_date <= public.get_accounting_closing_date(b.tenant_id) then
    return 'period_closed';
  end if;
  return coalesce(v_state, 'review');
end;
$$;

create function pago_previo.payment_state(p public.supplier_payments)
returns text language plpgsql stable set search_path = '' as $$
declare
  j public.journal_entries%rowtype;
begin
  if p.id is null then return null; end if;
  if p.journal_entry_id is null then
    if exists (select from public.journal_entries where supplier_payment_id = p.id) then return 'review'; end if;
    if p.deleted_at is not null then return 'void'; end if;
    if p.paid_at <= public.get_accounting_closing_date(p.tenant_id) then return 'period_closed'; end if;
    return 'pending';
  end if;
  select * into j from public.journal_entries e where e.id = p.journal_entry_id
    and e.supplier_payment_id = p.id and e.tenant_id = p.tenant_id and e.source = 'supplier_payment'
    and e.entry_date = p.paid_at and e.posted_at is not null and e.deleted_at is null
    and e.reverses_entry_id is null and e.entry_code ~ '^A-[0-9]{4}-[0-9]{4,}$';
  if not found or exists (select from public.journal_entries e where
       (e.supplier_payment_id = p.id and e.id <> j.id) or e.reverses_entry_id = j.id)
     or not (select count(*) = 2
         and count(*) filter (where a.tenant_id = p.tenant_id and a.code = '2.1.1'
           and l.account_id <> p.cash_account_id and l.credit = 0 and l.debit = p.amount) = 1
         and count(*) filter (where a.tenant_id = p.tenant_id and l.account_id = p.cash_account_id
           and l.debit = 0 and l.credit = p.amount) = 1
       from public.journal_lines l join public.accounts a on a.id = l.account_id where l.entry_id = j.id)
  then return 'review'; end if;
  if p.deleted_at is not null and j.status = 'anulado' then return 'void'; end if;
  if p.deleted_at is null and j.status = 'asentado' then return 'linked'; end if;
  return 'review';
end;
$$;

create function public.purchase_payment_context(p_bill_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_role text := pago_previo.actor(false);
  b public.supplier_bills%rowtype;
  v_state text;
begin
  select * into b from public.supplier_bills where id = p_bill_id and tenant_id = public.get_user_tenant_id();
  if not found then raise exception 'PAYMENT_BILL_NOT_FOUND' using errcode = 'PT404'; end if;
  v_state := pago_previo.bill_state(b);
  if v_state = 'linked' then v_state := 'ordinary'; end if;
  if v_state = 'void' or b.status = 'pagada' or b.deleted_at is not null or b.status = 'anulada' then
    v_state := 'review';
  end if;
  return pg_catalog.jsonb_build_object('state',v_state,'order_id',b.purchase_order_id,
    'can_request',v_state = 'pending' and v_role in ('admin','accounting')
      and public.user_has_module('treasury',true));
end;
$$;

-- La constancia original y el saldo actual son datos distintos. Esta lectura
-- parte del intento, sin excluir liquidaciones, anulaciones o períodos cerrados.
create function pago_previo.describe_request(
  r pago_previo.requests, p_role text, p_detail boolean default true
)
returns jsonb language sql stable set search_path = '' as $$
  select pg_catalog.jsonb_build_object(
    'attempt_id',r.attempt_id,'order_id',r.order_id,'bill_id',r.bill_id,'supplier_name',b.supplier_name,
    'amount',r.amount,'balance',r.balance,'currency',r.currency,'paid_at',r.paid_at,'method',r.method,
    'reference',r.reference,'reason',r.reason,'support',r.support,'status',r.status,'created_at',r.created_at,
    'decided_at',r.decided_at,'decision_reason',r.decision_reason,'executed_at',r.executed_at,'payment_id',r.payment_id,
    'executed_by_name',nullif(pg_catalog.btrim(pg_catalog.concat_ws(' ',x.first_name,x.last_name)),''),
    'order_code',o.purchase_order_code,'bill_code',b.bill_code,
    'cash_account_name',a.name,'payment_code',p.payment_code,
    'requested_by_name',nullif(pg_catalog.btrim(pg_catalog.concat_ws(' ',u.first_name,u.last_name)),''),
    'decided_by_name',nullif(pg_catalog.btrim(pg_catalog.concat_ws(' ',v.first_name,v.last_name)),''),
    'current_balance',b.total_amount - b.paid_amount,
    -- El saldo puede haber cambiado desde el abono. Mostrar únicamente los
    -- campos de su constancia original y la cronología de este intento.
    'receipt',case when r.receipt is not null then pg_catalog.jsonb_build_object(
      'paid_amount',r.receipt->'paid_amount','total_amount',r.receipt->'total_amount',
      'fully_paid',r.receipt->'fully_paid') end,
    'events',case when p_detail then coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'action',e.action,'created_at',e.created_at,'reason',e.reason,
        'actor_name',nullif(pg_catalog.btrim(pg_catalog.concat_ws(' ',f.first_name,f.last_name)),'')
      ) order by e.event_id) from pago_previo.events e
      left join public.user_profiles f on f.user_id = e.actor_id and exists (
        select from public.user_tenants ut where ut.tenant_id = e.tenant_id
          and ut.user_id = e.actor_id and ut.disabled_at is null)
      where e.tenant_id = r.tenant_id and e.attempt_id = r.attempt_id
    ),'[]'::jsonb) else '[]'::jsonb end,
    'bill_state',s.bs,'payment_state',s.ps,
    'payment_status',case when p.id is null then null when p.deleted_at is null then 'active' else 'void' end,
    'can_decide',r.status = 'requested' and s.bs = 'pending' and s.valid and p_role = 'admin'
      and r.requested_by <> auth.uid() and s.editor,
    -- El rechazo no mueve dinero. Permite cerrar una solicitud cuya cuenta o período cambió.
    'can_reject',r.status = 'requested' and p_role = 'admin' and r.requested_by <> auth.uid() and s.editor,
    'can_execute',r.status = 'approved' and s.bs = 'pending' and s.valid and s.editor,
    'can_revoke',r.status = 'approved' and p_role = 'admin' and r.requested_by <> auth.uid() and s.editor,
    'can_post',coalesce(r.status = 'paid' and s.ps = 'pending' and s.editor,false))
  from public.supplier_bills b
  join public.purchase_orders o on o.id = r.order_id and o.tenant_id = b.tenant_id
  left join public.supplier_payments p on p.id = r.payment_id and p.tenant_id = b.tenant_id
  left join public.accounts a on a.id = r.cash_account_id and a.tenant_id = b.tenant_id
  left join public.user_profiles u on u.user_id = r.requested_by and exists
    (select from public.user_tenants ut where ut.tenant_id = b.tenant_id and ut.user_id = u.user_id)
  left join public.user_profiles v on v.user_id = r.decided_by and exists
    (select from public.user_tenants ut where ut.tenant_id = b.tenant_id and ut.user_id = v.user_id)
  left join public.user_profiles x on x.user_id = r.executed_by and exists
    (select from public.user_tenants ut where ut.tenant_id = b.tenant_id and ut.user_id = x.user_id)
  cross join lateral (select pago_previo.bill_state(b) bs, pago_previo.payment_state(p) ps,
    coalesce(a.is_postable and (a.qbo_type = 'Bank' or a.code like '1.1.1%') and a.code <> '2.1.1'
      and b.total_amount - b.paid_amount = r.balance
      and (r.paid_at <= public.get_accounting_closing_date(r.tenant_id)) is not true
      and exists (select from public.suppliers s where s.id = r.supplier_id and s.tenant_id = r.tenant_id
                 and s.deleted_at is null),false) valid,
    (p_role in ('accounting','admin') and public.user_has_module('treasury',true)) editor) s
  where b.tenant_id = r.tenant_id and b.id = r.bill_id
$$;

create function public.list_purchase_payment_requests(
  p_bill_id uuid default null, p_offset integer default 0, p_limit integer default 100, p_attempt_id uuid default null,
  p_pending_only boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_role text := pago_previo.actor(false);
  v_tenant uuid := public.get_user_tenant_id();
begin
  return coalesce((select pg_catalog.jsonb_agg(pago_previo.describe_request(t.row_value,v_role,p_attempt_id is not null)
          order by t.created_at desc,t.attempt_id)
    from (select r as row_value, r.created_at, r.attempt_id from pago_previo.requests r
       join public.supplier_bills b on b.tenant_id = r.tenant_id and b.id = r.bill_id
       left join public.supplier_payments p on p.tenant_id = r.tenant_id and p.id = r.payment_id
       where r.tenant_id = v_tenant and (p_bill_id is null or r.bill_id = p_bill_id)
         and (p_attempt_id is null or r.attempt_id = p_attempt_id)
         and (not coalesce(p_pending_only,false) or r.status in ('requested','approved')
           or (r.status = 'paid' and (pago_previo.bill_state(b) not in ('linked','void')
             or coalesce(pago_previo.payment_state(p),'review') not in ('linked','void'))))
       order by r.created_at desc, r.attempt_id
       limit least(greatest(coalesce(p_limit,100),1),100) offset greatest(coalesce(p_offset,0),0)
    ) t), '[]'::jsonb);
end;
$$;

create function pago_previo.validate_pending(
  b public.supplier_bills, p_cash_account_id uuid, p_paid_at date
) returns void language plpgsql set search_path = '' as $$
declare
  v_state text := pago_previo.bill_state(b);
begin
  if v_state = 'period_closed' or p_paid_at <= public.get_accounting_closing_date(b.tenant_id) then
    raise exception 'PAYMENT_PERIOD_CLOSED' using errcode = '23514';
  end if;
  if v_state = 'review' then raise exception 'PAYMENT_REVIEW' using errcode = '23514'; end if;
  if v_state <> 'pending' or b.status not in ('pendiente','parcial') or b.total_amount <= b.paid_amount then
    raise exception 'PAYMENT_REQUEST_STALE' using errcode = '23514';
  end if;
  perform 1 from public.suppliers s where s.id = b.supplier_id and s.tenant_id = b.tenant_id
    and s.deleted_at is null for share;
  if not found then raise exception 'PAYMENT_REVIEW' using errcode = '23514'; end if;
  perform 1 from public.accounts a where a.id = p_cash_account_id and a.tenant_id = b.tenant_id
    and a.is_postable and (a.qbo_type = 'Bank' or a.code like '1.1.1%') and a.code <> '2.1.1' for share;
  if not found then raise exception 'PAYMENT_CASH_ACCOUNT' using errcode = '22023'; end if;
end;
$$;

create function public.request_purchase_payment(
  p_attempt_id uuid, p_bill_id uuid, p_amount numeric, p_cash_account_id uuid, p_method text,
  p_paid_at date, p_reference text, p_notes text, p_reason text, p_support text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_role text := pago_previo.actor(true);
  b public.supplier_bills%rowtype;
  r pago_previo.requests%rowtype;
  v_actor uuid := auth.uid();
  v_tenant uuid := public.get_user_tenant_id();
begin
  p_method := pg_catalog.btrim(p_method);
  p_reference := nullif(pg_catalog.btrim(p_reference),'');
  p_notes := nullif(pg_catalog.btrim(p_notes),'');
  p_reason := nullif(pg_catalog.btrim(p_reason),'');
  p_support := nullif(pg_catalog.btrim(p_support),'');
  if p_attempt_id is null or p_bill_id is null or p_cash_account_id is null
     or p_amount is null or p_amount <= 0 or p_amount >= 'Infinity'::numeric
     or p_amount <> pg_catalog.round(p_amount,2)
     or p_paid_at is null or p_paid_at not between date '0001-01-01' and date '9999-12-31'
     or p_method is null or p_method not in ('transferencia','efectivo','zelle','usdt','alipay','remesa_china','otro')
     or p_reason is null or pg_catalog.char_length(p_reason) > 500
     or p_support is null or pg_catalog.char_length(p_support) > 500 then
    raise exception 'PAYMENT_INPUT' using errcode = '22023';
  end if;

  b := pago_previo.lock_bill(p_bill_id);
  select * into r from pago_previo.requests where tenant_id = v_tenant and attempt_id = p_attempt_id;
  if not found then
    perform pago_previo.validate_pending(b,p_cash_account_id,p_paid_at);
    if p_amount > b.total_amount - b.paid_amount then
      raise exception 'PAYMENT_EXCEEDS_BALANCE' using errcode = '23514';
    end if;
    insert into pago_previo.requests (tenant_id, attempt_id, order_id, bill_id, supplier_id, balance,
      amount, currency, fx_rate, cash_account_id, method, paid_at, reference, notes, reason, support, requested_by)
    values (v_tenant, p_attempt_id, b.purchase_order_id, b.id, b.supplier_id, b.total_amount - b.paid_amount,
      p_amount, b.currency::text, b.fx_rate, p_cash_account_id, p_method, p_paid_at, p_reference, p_notes,
      p_reason, p_support, v_actor)
    on conflict (tenant_id, attempt_id) do nothing returning * into r;
    if found then
      insert into pago_previo.events (tenant_id,attempt_id,actor_id,action,reason)
        values (v_tenant,p_attempt_id,v_actor,'requested',p_reason);
    else
      select * into strict r from pago_previo.requests where tenant_id = v_tenant and attempt_id = p_attempt_id;
    end if;
  end if;
  if (r.requested_by,r.bill_id,r.amount,r.cash_account_id,r.method,r.paid_at,r.reference,r.notes,r.reason,r.support)
     is distinct from
     (v_actor,p_bill_id,p_amount,p_cash_account_id,p_method,p_paid_at,p_reference,p_notes,p_reason,p_support) then
    raise exception 'PAYMENT_REQUEST_CONFLICT' using errcode = '23514';
  end if;
  return pago_previo.describe_request(r,v_role);
end;
$$;

create function pago_previo.lock_request(p_attempt_id uuid)
returns pago_previo.requests language plpgsql set search_path = '' as $$
declare
  v_tenant uuid := public.get_user_tenant_id();
  v_bill_id uuid;
  r pago_previo.requests%rowtype;
begin
  select bill_id into v_bill_id from pago_previo.requests where tenant_id = v_tenant and attempt_id = p_attempt_id;
  if not found then raise exception 'PAYMENT_REQUEST_NOT_FOUND' using errcode = 'PT404'; end if;
  perform pago_previo.lock_bill(v_bill_id);
  select * into strict r from pago_previo.requests where tenant_id = v_tenant and attempt_id = p_attempt_id for update;
  return r;
end;
$$;

create function public.decide_purchase_payment(p_attempt_id uuid, p_decision text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_role text := pago_previo.actor(true);
  v_actor uuid := auth.uid();
  r pago_previo.requests%rowtype;
  b public.supplier_bills%rowtype;
begin
  if v_role <> 'admin' then raise exception 'PAYMENT_FORBIDDEN' using errcode = '42501'; end if;
  p_reason := nullif(pg_catalog.btrim(p_reason),'');
  if p_decision is null or p_decision not in ('approved','rejected','revoked')
    or p_reason is null or pg_catalog.char_length(p_reason) > 500 then
    raise exception 'PAYMENT_INPUT' using errcode = '22023';
  end if;
  r := pago_previo.lock_request(p_attempt_id);
  if r.requested_by = v_actor then raise exception 'PAYMENT_SELF_APPROVAL' using errcode = '42501'; end if;
  if r.status = p_decision and r.decided_by = v_actor and r.decision_reason = p_reason then
    return pago_previo.describe_request(r,v_role);
  end if;
  if r.status <> (case when p_decision = 'revoked' then 'approved' else 'requested' end) then
    raise exception 'PAYMENT_REQUEST_STATE' using errcode = '23514';
  end if;
  if p_decision = 'approved' then
    select * into strict b from public.supplier_bills where tenant_id = r.tenant_id and id = r.bill_id;
    perform pago_previo.validate_pending(b,r.cash_account_id,r.paid_at);
    if r.balance <> b.total_amount - b.paid_amount then
      raise exception 'PAYMENT_REQUEST_STALE' using errcode = '23514';
    end if;
  end if;
  update pago_previo.requests set status = p_decision, decided_at = pg_catalog.clock_timestamp(),
    decided_by = v_actor, decision_reason = p_reason
    where tenant_id = r.tenant_id and attempt_id = p_attempt_id returning * into r;
  insert into pago_previo.events (tenant_id,attempt_id,actor_id,action,reason)
    values (r.tenant_id,r.attempt_id,v_actor,p_decision,p_reason);
  return pago_previo.describe_request(r,v_role);
end;
$$;

-- Si cambia la deuda, cerrar solicitudes sin usar antes de liberar la CxP.
-- La anulación posterior de una OP no revive autorizaciones anteriores.
create function pago_previo.watch_bill() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_action text;
begin
  -- También alcanza un cambio aislado de deleted_at anterior a la causación.
  if (new.deleted_at is not null or new.status = 'anulada') and
      pago_previo.has_active_payment(new) then
    raise exception 'PAYMENT_BILL_HAS_ACTIVE_PAYMENTS' using errcode = '23514';
  end if;
  if (new.paid_amount,new.status) is distinct from (old.paid_amount,old.status) and
      (new.paid_amount is distinct from
        (select coalesce(sum(p.amount),0) from public.supplier_payments p
          where p.bill_id = new.id and p.tenant_id = new.tenant_id and p.deleted_at is null)
       or new.paid_amount not between 0 and new.total_amount
       or (new.status <> 'anulada' and new.status is distinct from
           (case when new.paid_amount = 0 then 'pendiente' when new.paid_amount = new.total_amount
                 then 'pagada' else 'parcial' end))) then
    raise exception 'PAYMENT_BALANCE_MISMATCH' using errcode = '23514';
  end if;
  v_action := case when new.status = 'anulada' or new.deleted_at is not null then 'bill_void'
                   when new.journal_entry_id is not null then 'bill_posted' else 'balance_changed' end;
  with changed as (
    update pago_previo.requests set status = 'revoked', decision_reason = v_action,
      decided_by = auth.uid(), decided_at = pg_catalog.clock_timestamp()
    where bill_id = new.id and status in ('requested','approved') and writing is null
    returning tenant_id, attempt_id
  )
  insert into pago_previo.events(tenant_id,attempt_id,actor_id,action,reason)
    select tenant_id,attempt_id,auth.uid(),'revoked',v_action from changed;
  if v_action in ('bill_void','bill_posted') and
      (new.journal_entry_id,new.deleted_at,new.status = 'anulada') is distinct from
      (old.journal_entry_id,old.deleted_at,old.status = 'anulada') then
    insert into pago_previo.events(tenant_id,attempt_id,actor_id,action)
      select tenant_id,attempt_id,auth.uid(),v_action from pago_previo.requests
      where bill_id = new.id and status = 'paid';
  end if;
  return new;
end;
$$;
create trigger watch_purchase_payment_balance after update of paid_amount,status,journal_entry_id,deleted_at
on public.supplier_bills for each row when (new.purchase_order_id is not null and
  (new.paid_amount,new.status,new.journal_entry_id,new.deleted_at) is distinct from
  (old.paid_amount,old.status,old.journal_entry_id,old.deleted_at))
execute function pago_previo.watch_bill();

-- El escritor de 0533 se conserva. La guarda se aplica también a pestañas
-- antiguas y escrituras por tabla. Una CxP manual conserva el régimen anterior.
create function pago_previo.guard_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  b public.supplier_bills%rowtype;
  v_state text;
begin
  if tg_op <> 'INSERT' then
    if exists (select from public.supplier_bills where id = old.bill_id and purchase_order_id is not null) then
      if tg_op = 'DELETE' or
        (pg_catalog.to_jsonb(old) - 'deleted_at' - 'journal_entry_id') is distinct from
        (pg_catalog.to_jsonb(new) - 'deleted_at' - 'journal_entry_id')
        or (old.deleted_at is not null and new.deleted_at is distinct from old.deleted_at) then
        raise exception 'PAYMENT_IMMUTABLE' using errcode = '23514';
      end if;
      if new.journal_entry_id is distinct from old.journal_entry_id and exists (
        select from pago_previo.requests where payment_id = old.id and writing is distinct from 'journal'
      ) then raise exception 'PAYMENT_IMMUTABLE' using errcode = '23514'; end if;
      if old.deleted_at is null and new.deleted_at is not null then
        perform pago_previo.actor(true);
        if coalesce(pg_catalog.length(pg_catalog.btrim(pg_catalog.current_setting('dtd.audit_reason',true))),0)
           not between 4 and 1000 then
          raise exception 'PAYMENT_VOID_REASON' using errcode = '22023';
        end if;
      end if;
      return new;
    end if;
    if tg_op = 'DELETE' then return old; end if;
    if exists (select from public.supplier_bills where id = new.bill_id and purchase_order_id is not null) then
      raise exception 'PAYMENT_IMMUTABLE' using errcode = '23514';
    end if;
    return new;
  end if;

  select * into b from public.supplier_bills where id = new.bill_id and purchase_order_id is not null for update;
  if not found then return new; end if;
  perform pago_previo.actor(true);
  if new.tenant_id is distinct from b.tenant_id or new.tenant_id is distinct from public.get_user_tenant_id()
     or new.supplier_id is distinct from b.supplier_id or new.currency is distinct from b.currency
     or new.fx_rate is distinct from b.fx_rate or new.amount <= 0 or new.amount > b.total_amount - b.paid_amount
     or new.deleted_at is not null or new.journal_entry_id is not null then
    raise exception 'PAYMENT_REVIEW' using errcode = '23514';
  end if;
  v_state := pago_previo.bill_state(b);
  if v_state = 'linked' then return new; end if;
  if v_state in ('review','void') then raise exception 'PAYMENT_REVIEW' using errcode = '23514'; end if;
  if v_state = 'period_closed' then raise exception 'PAYMENT_PERIOD_CLOSED' using errcode = '23514'; end if;
  if not exists (select from pago_previo.requests r where r.bill_id = b.id and r.tenant_id = b.tenant_id
       and r.writing = 'payment' and r.status = 'approved' and r.executed_by = auth.uid()
       and (r.amount,r.cash_account_id,r.method,r.paid_at,r.reference,r.notes) is not distinct from
           (new.amount,new.cash_account_id,new.method,new.paid_at,new.reference,new.notes)) then
    raise exception 'PAYMENT_APPROVAL_REQUIRED' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger guard_prepaid_purchase before insert or update or delete on public.supplier_payments
  for each row execute function pago_previo.guard_payment();

-- La anulación de una OP requiere también el ajuste del saldo por la RPC 0468.
create function pago_previo.check_balance() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  b public.supplier_bills%rowtype;
begin
  select * into b from public.supplier_bills where id = new.bill_id and purchase_order_id is not null for update;
  if found and b.paid_amount is distinct from (select coalesce(sum(p.amount),0) from public.supplier_payments p
       where p.bill_id = b.id and p.tenant_id = b.tenant_id and p.deleted_at is null) then
    raise exception 'PAYMENT_BALANCE_MISMATCH' using errcode = '23514';
  end if;
  return null;
end;
$$;
create constraint trigger check_prepaid_purchase_balance after insert or update of deleted_at on public.supplier_payments
  deferrable initially deferred for each row execute function pago_previo.check_balance();

create function public.execute_purchase_payment(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_role text := pago_previo.actor(true);
  r pago_previo.requests%rowtype;
  b public.supplier_bills%rowtype;
  v_result jsonb;
begin
  r := pago_previo.lock_request(p_attempt_id);
  if r.status = 'paid' then return pago_previo.describe_request(r,v_role); end if;
  if r.status <> 'approved' then raise exception 'PAYMENT_APPROVAL_REQUIRED' using errcode = '23514'; end if;
  select * into strict b from public.supplier_bills where id = r.bill_id and tenant_id = r.tenant_id;
  if (r.supplier_id,r.order_id,r.balance,r.currency,r.fx_rate) is distinct from
     (b.supplier_id,b.purchase_order_id,b.total_amount - b.paid_amount,b.currency::text,b.fx_rate) then
    raise exception 'PAYMENT_REQUEST_STALE' using errcode = '23514';
  end if;
  perform 1 from public.user_tenants u where u.user_id = r.decided_by and u.tenant_id = r.tenant_id
    and u.role = 'admin' and u.disabled_at is null for share;
  if not found then raise exception 'PAYMENT_REQUEST_STALE' using errcode = '23514'; end if;
  perform pago_previo.validate_pending(b,r.cash_account_id,r.paid_at);
  update pago_previo.requests set writing = 'payment', executed_by = auth.uid()
    where tenant_id = r.tenant_id and attempt_id = r.attempt_id;
  v_result := public.register_supplier_payment_order(r.bill_id,r.amount,r.cash_account_id,
    r.method,r.paid_at,r.reference,r.notes);
  update pago_previo.requests set writing = null, status = 'paid', receipt = v_result,
    payment_id = (v_result->>'payment_id')::uuid, executed_at = pg_catalog.clock_timestamp()
    where tenant_id = r.tenant_id and attempt_id = r.attempt_id returning * into strict r;
  insert into pago_previo.events(tenant_id,attempt_id,actor_id,action)
    values (r.tenant_id,r.attempt_id,auth.uid(),'paid');
  return pago_previo.describe_request(r,v_role);
end;
$$;

-- El asiento del pago es una fase recuperable distinta de la causación de la CxP.
-- Solo la RPC puede iniciar la cabecera y completar sus líneas y su vínculo.
create function pago_previo.guard_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and old.supplier_payment_id is not null
     and exists (select from pago_previo.requests where payment_id = old.supplier_payment_id) then
    if tg_op = 'DELETE' or (pg_catalog.to_jsonb(new) - 'status' - 'updated_at') is distinct from
       (pg_catalog.to_jsonb(old) - 'status' - 'updated_at') or (new.status is distinct from old.status and
         (old.status <> 'asentado' or new.status <> 'anulado' or not exists (
           select from public.supplier_payments p where p.id = old.supplier_payment_id
             and p.journal_entry_id = old.id and p.deleted_at is not null
         ))) then
      raise exception 'PAYMENT_JOURNAL_IMMUTABLE' using errcode = '23514';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.supplier_payment_id is not null and exists (select from pago_previo.requests
      where payment_id = new.supplier_payment_id and (tg_op <> 'INSERT' or writing is distinct from 'journal')) then
    raise exception 'PAYMENT_JOURNAL_IMMUTABLE' using errcode = '23514';
  end if;
  if new.reverses_entry_id is not null and exists (select from public.journal_entries j
        join pago_previo.requests r on r.payment_id = j.supplier_payment_id where j.id = new.reverses_entry_id) then
    raise exception 'PAYMENT_JOURNAL_IMMUTABLE' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger guard_prepaid_purchase_entry before insert or update or delete on public.journal_entries
  for each row execute function pago_previo.guard_entry();

create function pago_previo.guard_lines() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and exists (select from public.journal_entries j
       join pago_previo.requests r on r.payment_id = j.supplier_payment_id where j.id = old.entry_id) then
    raise exception 'PAYMENT_JOURNAL_IMMUTABLE' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if exists (select from public.journal_entries j join pago_previo.requests r on r.payment_id = j.supplier_payment_id
      where j.id = new.entry_id and (tg_op <> 'INSERT' or r.writing is distinct from 'journal')) then
    raise exception 'PAYMENT_JOURNAL_IMMUTABLE' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger guard_prepaid_purchase_lines before insert or update or delete on public.journal_lines
  for each row execute function pago_previo.guard_lines();

create function public.post_purchase_payment(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_role text := pago_previo.actor(true);
  v_tenant uuid := public.get_user_tenant_id();
  r pago_previo.requests%rowtype;
  p public.supplier_payments%rowtype;
  v_state text;
  v_ap uuid;
  v_entry uuid;
  v_constraint text;
begin
  select * into r from pago_previo.requests where tenant_id = v_tenant and attempt_id = p_attempt_id;
  if not found then raise exception 'PAYMENT_REQUEST_NOT_FOUND' using errcode = 'PT404'; end if;
  if r.payment_id is null then raise exception 'PAYMENT_REQUEST_STATE' using errcode = '23514'; end if;
  -- No tomamos CxP ni OC aquí. Se serializa por OP, igual que la anulación.
  select * into strict p from public.supplier_payments where id = r.payment_id and tenant_id = v_tenant for update;
  v_state := pago_previo.payment_state(p);
  if v_state = 'review' then raise exception 'PAYMENT_REVIEW' using errcode = '23514'; end if;
  if v_state <> 'pending' then return pago_previo.describe_request(r,v_role); end if;
  if (p.bill_id,p.amount,p.currency::text,p.fx_rate,p.cash_account_id,p.paid_at) is distinct from
     (r.bill_id,r.amount,'USD'::text,r.fx_rate,r.cash_account_id,r.paid_at) then
    raise exception 'PAYMENT_REVIEW' using errcode = '23514';
  end if;

  perform a.id from public.accounts a where a.tenant_id = v_tenant and
    (a.code = '2.1.1' or a.id = p.cash_account_id) order by a.id for share;
  select id into v_ap from public.accounts where tenant_id = v_tenant and code = '2.1.1' and is_postable;
  if v_ap is null or v_ap = p.cash_account_id or not exists (select from public.accounts where
     tenant_id = v_tenant and id = p.cash_account_id and is_postable and (qbo_type = 'Bank' or code like '1.1.1%')) then
    raise exception 'PAYMENT_CASH_ACCOUNT' using errcode = '22023';
  end if;
  update pago_previo.requests set writing = 'journal' where tenant_id = v_tenant and attempt_id = p_attempt_id;
  for i in 1..3 loop
    begin
      insert into public.journal_entries(tenant_id, entry_code, entry_date, memo, status, source, supplier_payment_id, posted_at)
      values (v_tenant,public.next_entry_code(v_tenant),p.paid_at,'Pago ' || p.payment_code,
              'asentado','supplier_payment',p.id,pg_catalog.clock_timestamp()) returning id into v_entry;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint <> 'journal_entries_tenant_id_entry_code_key' or i = 3 then raise; end if;
    end;
  end loop;
  insert into public.journal_lines (entry_id, account_id, debit, credit, line_memo) values
    (v_entry,v_ap,p.amount,0,'Cancelación de cuenta por pagar'),
    (v_entry,p.cash_account_id,0,p.amount,'Salida de caja / banco por pago');
  update public.supplier_payments set journal_entry_id = v_entry
    where id = p.id and tenant_id = v_tenant returning * into strict p;
  if pago_previo.payment_state(p) is distinct from 'linked' then
    raise exception 'PAYMENT_JOURNAL_INCOMPLETE' using errcode = '23514';
  end if;
  update pago_previo.requests set writing = null where tenant_id = v_tenant and attempt_id = p_attempt_id;
  insert into pago_previo.events(tenant_id,attempt_id,actor_id,action)
    values (v_tenant,p_attempt_id,auth.uid(),'payment_posted');
  return pago_previo.describe_request(r,v_role);
end;
$$;

-- El asiento de la OP excepcional se anula en la misma transacción de 0468,
-- sin permitir que una anulación desde Diario deje un pago activo sin respaldo.
create function pago_previo.void_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r pago_previo.requests%rowtype;
begin
  select * into r from pago_previo.requests where payment_id = new.id;
  if not found then return new; end if;
  if new.journal_entry_id is not null then
    update public.journal_entries set status = 'anulado'
      where id = new.journal_entry_id and supplier_payment_id = new.id and tenant_id = new.tenant_id
        and status = 'asentado' and deleted_at is null;
    if not found then raise exception 'PAYMENT_REVIEW' using errcode = '23514'; end if;
  end if;
  if pago_previo.payment_state(new) <> 'void' then
    raise exception 'PAYMENT_REVIEW' using errcode = '23514';
  end if;
  insert into pago_previo.events(tenant_id,attempt_id,actor_id,action,reason)
    values (r.tenant_id,r.attempt_id,auth.uid(),'payment_void',pg_catalog.current_setting('dtd.audit_reason',true));
  return new;
end;
$$;
create trigger void_prepaid_purchase_entry after update of deleted_at on public.supplier_payments
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function pago_previo.void_entry();

revoke all on all functions in schema pago_previo from public, anon, authenticated, service_role;
revoke all on function public.purchase_payment_context(uuid),
  public.list_purchase_payment_requests(uuid,integer,integer,uuid,boolean),
  public.request_purchase_payment(uuid,uuid,numeric,uuid,text,date,text,text,text,text),
  public.decide_purchase_payment(uuid,text,text),
  public.execute_purchase_payment(uuid),
  public.post_purchase_payment(uuid) from public, anon, authenticated, service_role;
grant execute on function public.purchase_payment_context(uuid),
  public.list_purchase_payment_requests(uuid,integer,integer,uuid,boolean),
  public.request_purchase_payment(uuid,uuid,numeric,uuid,text,date,text,text,text,text),
  public.decide_purchase_payment(uuid,text,text),
  public.execute_purchase_payment(uuid),
  public.post_purchase_payment(uuid) to authenticated;
