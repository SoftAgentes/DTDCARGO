\set ON_ERROR_STOP on

-- Ejecutar con psql contra un clúster efímero previamente reconstruido desde 6e79fdcf.
select set_config('dtd.qa_data_dir', :'data_dir', false);
do $guard$
begin
  if current_database() <> 'dtd_pago_0582_lab'
     or inet_server_addr() is distinct from '127.0.0.1'::inet
     or lower(replace(current_setting('data_directory'), chr(92), '/'))
          <> lower(replace(current_setting('dtd.qa_data_dir'), chr(92), '/'))
     or to_regnamespace('compras_test') is not null
     or to_regprocedure('public.guard_supplier_payment_cash_account()') is not null
     or to_regprocedure('public.post_purchase_order_bill(uuid,uuid)') is not null then
    raise exception 'El replay 0582 necesita una base efímera nueva en loopback y su directorio exacto';
  end if;
end;
$guard$;

\i :compras_preinstalacion
begin;
\i :compras_0577
commit;
\i :compras_compatibilidad
begin;
\i :compras_0579
commit;

create temporary table acl_pago_0582 as
select p.proacl, p.prosecdef, p.prosrc, a.relacl as accounts_acl, s.relacl as payments_acl
from pg_proc p
cross join pg_class a
cross join pg_class s
where p.oid = 'public.register_supplier_payment_order(uuid,numeric,uuid,text,date,text,text)'::regprocedure
  and a.oid = 'public.accounts'::regclass and s.oid = 'public.supplier_payments'::regclass;

begin;
\i :pago_0582
commit;

select compras_test.check(
  (select count(*) = 1 from acl_pago_0582)
  and exists (select from acl_pago_0582 b join pg_proc p
    on p.oid = 'public.register_supplier_payment_order(uuid,numeric,uuid,text,date,text,text)'::regprocedure
    join pg_class a on a.oid = 'public.accounts'::regclass
    join pg_class s on s.oid = 'public.supplier_payments'::regclass
    where row(p.proacl, p.prosecdef, p.prosrc, a.relacl, s.relacl)
       is not distinct from row(b.proacl, b.prosecdef, b.prosrc, b.accounts_acl, b.payments_acl)),
  '0582_ACL_Y_ESCRITOR_VIGENTES');

select compras_test.check(not p.prosecdef
  and not has_function_privilege('authenticated', p.oid, 'EXECUTE')
  and not has_function_privilege('anon', p.oid, 'EXECUTE')
  and not has_function_privilege('service_role', p.oid, 'EXECUTE')
  and has_table_privilege('authenticated', 'public.accounts', 'SELECT')
  and has_table_privilege('authenticated', 'public.accounts', 'UPDATE'), '0582_INVOCADOR_Y_ACL')
from pg_proc p where p.oid = 'public.guard_supplier_payment_cash_account()'::regprocedure;

insert into public.accounts (id, tenant_id, code, name, type, qbo_type, is_postable) values
  (compras_test.id('cuenta-0582-control'), compras_test.id('tenant'), '2.1.1', 'Control CxP ficticio', 'P', null, true),
  (compras_test.id('cuenta-0582-banco'), compras_test.id('tenant'), '1.9.582', 'Banco ficticio', 'A', 'Bank', true),
  (compras_test.id('cuenta-0582-caja'), compras_test.id('tenant'), '1.1.1.582', 'Caja ficticia', 'A', null, true),
  (compras_test.id('cuenta-0582-ajena'), compras_test.id('otro'), '1.9.582', 'Banco ajeno ficticio', 'A', 'Bank', true);
select compras_test.ready_order('orden-0582', 'CA9582');

create function compras_test.pagar_0582(p_bill uuid, p_account text) returns jsonb language plpgsql as $$
begin
  return public.register_supplier_payment_order(p_bill, 1, compras_test.id(p_account),
    'transferencia', date '2026-12-01', null, null);
exception when others then
  return jsonb_build_object('code', sqlstate, 'message', sqlerrm);
end;
$$;

set role authenticated;
select compras_test.as_user('contabilidad');
select compras_test.receive('orden-0582')->>'bill_id' as bill_id \gset
select public.post_purchase_order_bill(compras_test.id('orden-0582'), :'bill_id'::uuid) as posteo \gset
select compras_test.check(:'posteo'::jsonb->>'outcome' = 'posted', '0582_OC_CAUSADA');
select compras_test.check(compras_test.pagar_0582(:'bill_id', 'cuenta-0582-ajena')
  = '{"code":"22023","message":"PAYMENT_CASH_ACCOUNT"}'::jsonb, '0582_BANCO_AJENO');
select compras_test.check(compras_test.pagar_0582(:'bill_id', 'costo')
  = '{"code":"22023","message":"PAYMENT_CASH_ACCOUNT"}'::jsonb, '0582_GASTO');
do $$
begin
  begin
    insert into public.supplier_payments
      (tenant_id, payment_code, bill_id, supplier_id, supplier_name, amount, cash_account_id)
    select tenant_id, 'OP-QA-0582', id, supplier_id, supplier_name, 1, compras_test.id('costo')
      from supplier_bills where purchase_order_id = compras_test.id('orden-0582');
    raise exception '0582: la escritura directa debía rechazar la cuenta de gasto';
  exception when invalid_parameter_value then
    perform compras_test.check(sqlerrm = 'PAYMENT_CASH_ACCOUNT', '0582_DML_DIRECTO_PROTEGIDO');
  end;
end;
$$;
select compras_test.as_user('comercial');
select compras_test.check(compras_test.pagar_0582(:'bill_id', 'cuenta-0582-banco')
  = '{"code":"42501","message":"PAYMENT_FORBIDDEN"}'::jsonb, '0582_COMERCIAL_DENEGADO');
select compras_test.as_user('suspendido');
select compras_test.check(compras_test.pagar_0582(:'bill_id', 'cuenta-0582-banco')->>'code' = '42501',
  '0582_SUSPENDIDO_DENEGADO');
reset role;

-- INICIO CARRERAS PSQL
create extension if not exists dblink with schema extensions;
create function pg_temp.ver_espera(espera integer, bloquea integer) returns void language plpgsql as $$
declare limite timestamptz := clock_timestamp() + interval '5 seconds';
begin
  loop
    if bloquea = any(pg_blocking_pids(espera)) then return; end if;
    if clock_timestamp() >= limite then raise exception '0582: no se observó la espera esperada'; end if;
    perform pg_sleep(0.02);
  end loop;
end;
$$;

select format('hostaddr=127.0.0.1 port=%s dbname=%s user=%s connect_timeout=2 sslmode=disable',
  inet_server_port(), current_database(), current_user) as conninfo \gset
select extensions.dblink_connect('admin0582', :'conninfo');
select extensions.dblink_connect('conta0582', :'conninfo');
select extensions.dblink_exec('admin0582', format('set role authenticated; set request.jwt.claim.sub = %L; set statement_timeout = %L',
  compras_test.id('admin'), '15s'));
select extensions.dblink_exec('conta0582', format('set role authenticated; set request.jwt.claim.sub = %L; set statement_timeout = %L',
  compras_test.id('contabilidad'), '15s'));
select pid as admin_pid from extensions.dblink('admin0582', 'select pg_backend_pid()') as r(pid int) \gset
select pid as conta_pid from extensions.dblink('conta0582', 'select pg_backend_pid()') as r(pid int) \gset
select format('select compras_test.pagar_0582(%L, %L)', :'bill_id', 'cuenta-0582-banco') as pagar \gset
select format('update public.accounts set is_postable = false where id = %L',
  compras_test.id('cuenta-0582-banco')) as reclasificar \gset

-- Clasificación primero. El pago espera y relee la condición de la cuenta.
select extensions.dblink_exec('admin0582', 'begin');
select compras_test.check(extensions.dblink_exec('admin0582', :'reclasificar') = 'UPDATE 1', '0582_ADMIN_RECLASIFICA');
select compras_test.check(extensions.dblink_send_query('conta0582', :'pagar') = 1, '0582_ENVIA_PAGO');
select pg_temp.ver_espera(:conta_pid, :admin_pid);
select extensions.dblink_exec('admin0582', 'commit');
select compras_test.check((select result from extensions.dblink_get_result('conta0582') as r(result jsonb))
  = '{"code":"22023","message":"PAYMENT_CASH_ACCOUNT"}'::jsonb, '0582_PAGO_RELEE_CLASIFICACION');
select * from extensions.dblink_get_result('conta0582') as r(agotado jsonb);
select compras_test.check((select paid_amount = 0 from supplier_bills where id = :'bill_id')
  and not exists (select from supplier_payments where bill_id = :'bill_id'), '0582_RECHAZO_CONSERVA_SALDO');

-- Pago primero. La clasificación concurrente espera al COMMIT de la orden.
update public.accounts set is_postable = true where id = compras_test.id('cuenta-0582-banco');
select extensions.dblink_exec('conta0582', 'begin');
select result->>'payment_id' as payment_id from extensions.dblink('conta0582', :'pagar') as r(result jsonb) \gset
select compras_test.check(:'payment_id'::uuid is not null, '0582_CONTABILIDAD_PAGA_BANCO');
select compras_test.check(extensions.dblink_send_query('admin0582', :'reclasificar' || ' returning id') = 1,
  '0582_ENVIA_RECLASIFICACION');
select pg_temp.ver_espera(:admin_pid, :conta_pid);
select extensions.dblink_exec('conta0582', 'commit');
select id as cuenta_reclasificada from extensions.dblink_get_result('admin0582') as r(id uuid) \gset
select * from extensions.dblink_get_result('admin0582') as r(agotado uuid);
select compras_test.check(:'cuenta_reclasificada'::uuid = compras_test.id('cuenta-0582-banco'), '0582_RECLASIFICA_TRAS_PAGO');
select extensions.dblink_disconnect('conta0582');
select extensions.dblink_disconnect('admin0582');
-- FIN CARRERAS PSQL

set role authenticated;
select compras_test.as_user('admin');
select compras_test.check((compras_test.pagar_0582(:'bill_id', 'cuenta-0582-caja')->>'payment_id')::uuid is not null,
  '0582_ADMIN_PAGA_CAJA');
select compras_test.check((select paid_amount = 2 and status = 'parcial'
    and journal_entry_id = (:'posteo'::jsonb->>'entry_id')::uuid
    and purchase_bill_posting_state(b) = 'linked' from supplier_bills b where id = :'bill_id')
  and (select count(*) = 2 from supplier_payments where bill_id = :'bill_id' and deleted_at is null),
  '0582_COMPATIBLE_TRAS_CAUSACION');
select public.void_supplier_payment_order(:'payment_id', 'Corrección de prueba ficticia');
select compras_test.check((select paid_amount = 1 and status = 'parcial' from supplier_bills where id = :'bill_id')
  and (select deleted_at is not null from supplier_payments where id = :'payment_id'),
  '0582_RECUPERA_ORDEN_HISTORICA_RECLASIFICADA');
reset role;

\echo REPLAY_0582_OK
