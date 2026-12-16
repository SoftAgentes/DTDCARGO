\set ON_ERROR_STOP on
-- SDD-0071 §15. Este contrato aísla 0584. El ensayo nativo de scripts/qa/pago-previo-compra
-- ejecuta además el historial real de 0533, 0577, 0579 y 0582 con tres conexiones.
begin;
do $$
begin
  if to_regclass('public.supplier_bills') is not null then raise exception 'Base no vacía'; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role nologin; end if;
end;
$$;
create schema auth;
grant usage on schema auth,public to authenticated;
create function auth.uid() returns uuid language sql stable as $$ select md5(current_setting('fixture.actor'))::uuid $$;
create function public.get_user_tenant_id() returns uuid language sql stable as $$ select md5('empresa')::uuid $$;
create function public.user_has_module(text,boolean) returns boolean language sql stable as $$ select $1 = 'treasury' $$;
create function public.is_platform_admin() returns boolean language sql stable as $$ select false $$;
create function public.get_accounting_closing_date(uuid) returns date language sql stable as $$
  select nullif(current_setting('fixture.cierre',true),'')::date
$$;
create table public.user_tenants(user_id uuid, tenant_id uuid, role text, disabled_at timestamptz);
create table public.user_profiles(user_id uuid, first_name text, last_name text);
create table public.suppliers(id uuid, tenant_id uuid, deleted_at timestamptz);
create table public.accounts(id uuid,tenant_id uuid,code text,name text,qbo_type text,is_postable boolean);
create table public.purchase_orders(id uuid,tenant_id uuid,purchase_order_code text,bill_id uuid,bill_origin_ready boolean,
  status text,deleted_at timestamptz,total_cost_usd numeric);
create table public.supplier_bills(id uuid primary key,tenant_id uuid,purchase_order_id uuid,bill_code text,
  supplier_id uuid,supplier_name text,total_amount numeric,paid_amount numeric,currency text,fx_rate numeric,
  status text,issue_date date,journal_entry_id uuid,deleted_at timestamptz,unique(tenant_id,purchase_order_id,id));
create table public.supplier_payments(id uuid primary key default gen_random_uuid(),tenant_id uuid,
  bill_id uuid,payment_code text,supplier_id uuid,amount numeric,currency text,fx_rate numeric,cash_account_id uuid,
  method text,paid_at date,reference text,notes text,journal_entry_id uuid,deleted_at timestamptz);
create table public.journal_entries(id uuid primary key default gen_random_uuid(),tenant_id uuid,entry_code text,
  entry_date date,memo text,status text,source text,supplier_payment_id uuid,posted_at timestamptz,deleted_at timestamptz,
  reverses_entry_id uuid);
create table public.journal_lines(entry_id uuid,account_id uuid,debit numeric,credit numeric,line_memo text);
create function public.purchase_bill_posting_state(public.supplier_bills) returns text language sql stable as $$
  select case when $1.journal_entry_id is null then 'pending' else 'review' end
$$;
create function public.next_entry_code(uuid) returns text language sql as $$ select 'A-2026-0001'::text $$;
-- Doble del escritor invocado después de adquirir los bloqueos.
create function public.register_supplier_payment_order(uuid,numeric,uuid,text,date,text,text)
returns jsonb language plpgsql as $$
declare p_id uuid;
begin
  insert into public.supplier_payments(tenant_id,bill_id,payment_code,supplier_id,amount,currency,
    cash_account_id,method,paid_at,reference,notes)
  select tenant_id,id,'OP-2026-0001',supplier_id,$2,currency,$3,$4,$5,$6,$7 from public.supplier_bills where id=$1
  returning id into p_id;
  update public.supplier_bills set paid_amount=$2,status='pagada' where id=$1;
  return jsonb_build_object('payment_id',p_id,'paid_amount',$2,'total_amount',42,
                            'fully_paid',true,'extra','no exponer');
end;
$$;
-- Un registro de laboratorio previo a las guardas contiene la inconsistencia
-- de una OP ya asentada mientras su cuenta por pagar está archivada.
insert into public.purchase_orders values
  (md5('hist-oc')::uuid,md5('empresa')::uuid,'OC-H',md5('hist-cxp')::uuid,true,'facturada',null,42);
insert into public.supplier_bills values
  (md5('hist-cxp')::uuid,md5('empresa')::uuid,md5('hist-oc')::uuid,'CXP-H',md5('proveedor')::uuid,
   'Proveedor',42,42,'USD',null,'pagada','2026-12-10',null,now());
insert into public.supplier_payments
  (id,tenant_id,bill_id,payment_code,supplier_id,amount,currency,cash_account_id,method,paid_at,journal_entry_id)
  values (md5('hist-op')::uuid,md5('empresa')::uuid,md5('hist-cxp')::uuid,'OP-H',md5('proveedor')::uuid,
          42,'USD',md5('banco')::uuid,'efectivo','2026-12-12',md5('hist-asiento')::uuid);
insert into public.journal_entries
  (id,tenant_id,entry_code,entry_date,status,source,supplier_payment_id,posted_at)
  values (md5('hist-asiento')::uuid,md5('empresa')::uuid,'A-2026-0020','2026-12-12','asentado',
          'supplier_payment',md5('hist-op')::uuid,now());
insert into public.journal_lines(entry_id,account_id,debit,credit) values
  (md5('hist-asiento')::uuid,md5('pasivo')::uuid,42,0),
  (md5('hist-asiento')::uuid,md5('banco')::uuid,0,42);

\ir ../migrations/0582_cuenta_pagadora_orden_proveedor.sql
\ir ../migrations/0584_pago_previo_compra.sql

insert into pago_previo.requests
  (tenant_id,attempt_id,order_id,bill_id,supplier_id,balance,amount,currency,cash_account_id,method,paid_at,
   reason,support,requested_by,status,decided_by,payment_id,receipt)
values (md5('empresa')::uuid,md5('hist-intento')::uuid,md5('hist-oc')::uuid,md5('hist-cxp')::uuid,
        md5('proveedor')::uuid,42,42,'USD',md5('banco')::uuid,'efectivo','2026-12-12','histórico','prueba',
        md5('admin')::uuid,'paid',md5('otro')::uuid,md5('hist-op')::uuid,
        '{"paid_amount":42,"total_amount":42,"fully_paid":true}'::jsonb);

grant select,insert,update on public.supplier_payments,public.supplier_bills,public.accounts to authenticated;
grant select on public.journal_entries to authenticated;
insert into public.user_tenants values
  (md5('admin')::uuid,md5('empresa')::uuid,'admin',null),
  (md5('otro')::uuid,md5('empresa')::uuid,'admin',null);
insert into public.user_profiles values
  (md5('admin')::uuid,'Solicita','Prueba'), (md5('otro')::uuid,'Autoriza','Prueba');
insert into public.suppliers values (md5('proveedor')::uuid,md5('empresa')::uuid,null);
insert into public.accounts values
  (md5('banco')::uuid,md5('empresa')::uuid,'1.1.1','Caja',null,true),
  (md5('pasivo')::uuid,md5('empresa')::uuid,'2.1.1','Pasivo',null,true);
insert into public.purchase_orders values
  (md5('oc')::uuid,md5('empresa')::uuid,'OC',md5('cxp')::uuid,true,'facturada',null,42);
insert into public.supplier_bills values
  (md5('cxp')::uuid,md5('empresa')::uuid,md5('oc')::uuid,'CXP',md5('proveedor')::uuid,
   'Proveedor',42,0,'USD',null,'pendiente','2026-12-10',null,null);

do $$
declare p record; n integer := 0;
begin
  if has_schema_privilege('authenticated','pago_previo','usage') then raise exception 'Acceso directo'; end if;
  for p in select * from pg_proc where pronamespace='public'::regnamespace and proname in (
    'purchase_payment_context','list_purchase_payment_requests','request_purchase_payment',
    'decide_purchase_payment','execute_purchase_payment','post_purchase_payment')
  loop
    n := n + 1;
    if not p.prosecdef or not has_function_privilege('authenticated',p.oid,'execute')
       or has_function_privilege('anon',p.oid,'execute') or has_function_privilege('service_role',p.oid,'execute') then
      raise exception 'ACL %',p.proname;
    end if;
  end loop;
  if n <> 6 then raise exception 'Faltan entradas de contrato'; end if;
end;
$$;

set local role authenticated;
set local fixture.actor = 'admin';
do $$
declare
  k uuid := md5('intento')::uuid;
  b uuid := md5('cxp')::uuid;
  a uuid := md5('banco')::uuid;
  r jsonb;
  p uuid;
begin
  r := public.list_purchase_payment_requests(p_bill_id=>md5('hist-cxp')::uuid,p_pending_only=>true)->0;
  if r->>'bill_state' is distinct from 'review' or r->>'payment_state' is distinct from 'linked' then
    raise exception 'Solo pendientes ocultó la deuda archivada con pago asentado';
  end if;
  begin
    perform public.register_supplier_payment_order(b,42,a,'efectivo','2026-12-12',null,null);
    raise exception 'Se pudo pagar sin aprobación';
  exception when check_violation then if sqlerrm <> 'PAYMENT_APPROVAL_REQUIRED' then raise; end if;
  end;
  -- Si se inhabilita la cuenta después de la solicitud, solo otra persona
  -- administradora puede rechazar. La aprobación sigue bloqueada.
  r := public.request_purchase_payment(k,b,42,a,'efectivo','2026-12-12',null,null,'solicito','soporte');
  if (r->>'can_reject')::boolean is not false then raise exception 'El solicitante puede rechazar'; end if;
  update public.accounts set is_postable=false where id=a;
  begin
    perform public.decide_purchase_payment(k,'rejected','Propio');
    raise exception 'Autorrechazo';
  exception when insufficient_privilege then if sqlerrm <> 'PAYMENT_SELF_APPROVAL' then raise; end if;
  end;
  perform set_config('fixture.actor','otro',true);
  r := public.list_purchase_payment_requests(p_attempt_id=>k)->0;
  if (r->>'can_reject')::boolean is not true or (r->>'can_decide')::boolean is not false then
    raise exception 'Permisos al inhabilitar la cuenta';
  end if;
  begin
    perform public.decide_purchase_payment(k,'approved','No procede');
    raise exception 'Aprobación tras inhabilitar la cuenta';
  exception when invalid_parameter_value then if sqlerrm <> 'PAYMENT_CASH_ACCOUNT' then raise; end if;
  end;
  r := public.decide_purchase_payment(k,'rejected','Banco inhabilitado');
  if (r->>'can_reject')::boolean is not false or r->>'status' is distinct from 'rejected'
      or public.list_purchase_payment_requests(p_attempt_id=>k,p_pending_only=>true) <> '[]'::jsonb then
    raise exception 'Rechazo sin cerrar';
  end if;
  update public.accounts set is_postable=true where id=a;
  perform set_config('fixture.actor','admin',true);
  k := md5('cierre')::uuid;
  perform public.request_purchase_payment(k,b,42,a,'efectivo','2026-12-12',null,null,'motivo','soporte');
  perform set_config('fixture.actor','otro',true);
  perform set_config('fixture.cierre','2026-12-12',true);
  r := public.list_purchase_payment_requests(p_attempt_id=>k)->0;
  if (r->>'can_reject')::boolean is not true or (r->>'can_decide')::boolean is not false then
    raise exception 'Permisos tras el cierre';
  end if;
  perform public.decide_purchase_payment(k,'rejected','Período cerrado');
  perform set_config('fixture.cierre','',true);
  perform set_config('fixture.actor','admin',true);
  k := md5('cronologia')::uuid;
  perform public.request_purchase_payment(k,b,42,a,'efectivo','2026-12-12',null,'nota privada','solicito','soporte');
  perform set_config('fixture.actor','otro',true);
  perform public.decide_purchase_payment(k,'approved','Primer motivo');
  perform public.decide_purchase_payment(k,'revoked','Motivo de revocación');
  r := public.list_purchase_payment_requests(p_attempt_id=>k)->0;
  if r#>>'{events,0,actor_name}' is distinct from 'Solicita Prueba'
      or r#>>'{events,1,reason}' is distinct from 'Primer motivo'
      or r#>>'{events,2,reason}' is distinct from 'Motivo de revocación'
      or r#>>'{events,2,actor_name}' is distinct from 'Autoriza Prueba'
      or jsonb_array_length(r->'events') <> 3 or r::text like '%nota privada%'
      or r#>'{events,1}' ?| array['actor_id','user_id','notes','event_id'] then
    raise exception 'La cronología no conserva las decisiones o muestra información de más';
  end if;
  perform set_config('fixture.actor','admin',true);
  k := md5('pagada')::uuid;
  r := public.request_purchase_payment(k,b,42,a,'efectivo','2026-12-12',null,null,'motivo','soporte');
  if (r->>'can_decide')::boolean is not false then raise exception 'El solicitante puede aprobar'; end if;
  begin
    perform public.decide_purchase_payment(k,'approved','Yo');
    raise exception 'Autoaprobación';
  exception when insufficient_privilege then if sqlerrm <> 'PAYMENT_SELF_APPROVAL' then raise; end if;
  end;
  perform set_config('fixture.actor','otro',true);
  perform public.decide_purchase_payment(k,'approved','Revisado');
  r := public.execute_purchase_payment(k);
  p := (r->>'payment_id')::uuid;
  if p is null or (r->>'current_balance')::numeric <> 0 or
     public.execute_purchase_payment(k)->>'payment_id' is distinct from p::text then
    raise exception 'Recibo o saldo incorrecto';
  end if;
  if r->'receipt' is distinct from '{"paid_amount":42,"total_amount":42,"fully_paid":true}'::jsonb
     or public.list_purchase_payment_requests(p_bill_id=>b)->0->'events' is distinct from '[]'::jsonb then
    raise exception 'Comprobante incorrecto o historial excesivo';
  end if;
  begin
    update public.supplier_bills set deleted_at=now() where id=b;
    raise exception 'Archivo con pago activo';
  exception when check_violation then if sqlerrm <> 'PAYMENT_BILL_HAS_ACTIVE_PAYMENTS' then raise; end if;
  end;
  perform set_config('fixture.cierre','2026-12-31',true);
  if public.post_purchase_payment(k)->>'payment_state' is distinct from 'period_closed' then
    raise exception 'El pago cerrado no se derivó a revisión';
  end if;
  perform set_config('fixture.cierre','',true);
  r := public.post_purchase_payment(k);
  if r->>'payment_state' is distinct from 'linked' or r->>'bill_state' is distinct from 'pending'
     or public.post_purchase_payment(k)->>'payment_state' is distinct from 'linked'
     or (select count(*) from public.journal_entries where supplier_payment_id = p) <> 1
     or public.list_purchase_payment_requests(p_attempt_id=>k)->0->>'payment_id' is distinct from p::text then
    raise exception 'No se conservó el seguimiento de la deuda saldada';
  end if;
end;
$$;
set constraints all immediate;
reset role;
-- Representar una fila histórica incoherente en memoria, sin alterar el historial.
do $$
declare b public.supplier_bills%rowtype;
begin
  select * into strict b from public.supplier_bills where id=md5('cxp')::uuid;
  b.deleted_at := now();
  b.paid_amount := 0;
  if pago_previo.bill_state(b) is distinct from 'review' then
    raise exception 'Deuda archivada con OP viva y saldo desactualizado';
  end if;
  b.deleted_at := null;
  b.status := 'anulada';
  b.id := md5('sin-orden')::uuid;
  b.paid_amount := 1;
  if pago_previo.bill_state(b) is distinct from 'review' then
    raise exception 'Deuda anulada con pago informado';
  end if;
  b.paid_amount := 0;
  if pago_previo.bill_state(b) is distinct from 'void' then raise exception 'Anulación válida perdida'; end if;
end;
$$;
rollback;
