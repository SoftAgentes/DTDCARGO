begin;

do $$
begin
  if current_database() <> 'dtd_compras_lab'
     or inet_server_addr() is distinct from '127.0.0.1'::inet
     or to_regprocedure('compras_test.receive(text,text,text)') is null then
    raise exception 'La carrera requiere la base efímera de Compras en loopback';
  end if;
end;
$$;

create extension if not exists dblink;

-- Captura el constraint real en la sesión competidora sin traducirlo en el
-- cliente. El subbloque revierte la llamada completa a la RPC antes de leerlo.
create function compras_test.try_receive(p_order text) returns jsonb
language plpgsql as $$
declare
  v_state text;
  v_constraint text;
begin
  return compras_test.receive(p_order);
exception when unique_violation then
  get stacked diagnostics v_state = returned_sqlstate, v_constraint = constraint_name;
  return jsonb_build_object('state', v_state, 'constraint', v_constraint, 'message', sqlerrm);
end;
$$;
grant execute on function compras_test.try_receive(text) to authenticated;

-- Las sesiones remotas necesitan ver la función ya confirmada. Este COMMIT
-- también separa la preparación de las intercalaciones en el runner libpq.
commit;
begin;

create function pg_temp.begin_accounting(p_connection text) returns void language plpgsql as $$
begin
  perform dblink_exec(p_connection, 'begin isolation level read committed');
  perform dblink_exec(p_connection, format(
    'set local role authenticated; set local "request.jwt.claim.sub" = %L',
    compras_test.id('contabilidad')
  ));
end;
$$;

create function pg_temp.wait_blocked(p_waiting int, p_blocker int) returns void language plpgsql as $$
declare
  v_deadline timestamptz := clock_timestamp() + interval '5 seconds';
begin
  while not (p_blocker = any(pg_blocking_pids(p_waiting))) loop
    if clock_timestamp() >= v_deadline then
      raise exception 'No se observó espera del backend % por %', p_waiting, p_blocker;
    end if;
    perform pg_sleep(0.01);
  end loop;
end;
$$;

create function pg_temp.result(p_connection text) returns jsonb language plpgsql as $$
declare
  v_value jsonb;
begin
  select value into strict v_value from dblink_get_result(p_connection) as r(value jsonb);
  perform value from dblink_get_result(p_connection) as r(value jsonb);
  return v_value;
end;
$$;

do $$
declare
  v_conn text := format(
    'hostaddr=127.0.0.1 port=%s dbname=dtd_compras_lab user=postgres connect_timeout=3 options=-cstatement_timeout=15000',
    current_setting('port')
  );
  v_a int;
  v_b int;
  v_manual int;
  v_seen_code text;
  v_first jsonb;
  v_second jsonb;
  v_collision jsonb := '{"state":"23505","constraint":"supplier_bills_tenant_id_bill_code_key","message":"PO_BILL_CODE_COLLISION"}';
begin
  perform dblink_connect('a', v_conn);
  perform dblink_connect('b', v_conn);
  perform dblink_connect('manual', v_conn);
  select pid into strict v_a from dblink('a', 'select pg_backend_pid()') as r(pid int);
  select pid into strict v_b from dblink('b', 'select pg_backend_pid()') as r(pid int);
  select pid into strict v_manual from dblink('manual', 'select pg_backend_pid()') as r(pid int);
  perform compras_test.check(v_a <> v_b and v_manual not in (v_a, v_b), 'BACKENDS_DISTINTOS');

  perform pg_temp.begin_accounting('a');
  perform pg_temp.begin_accounting('b');
  perform id from dblink('a', 'select id from purchase_orders where id = compras_test.id(''carrera-misma'') for update') as r(id uuid);
  perform compras_test.check(dblink_send_query('b', 'select compras_test.receive(''carrera-misma'')') = 1, 'SEGUNDO_INTENTO_INICIADO');
  perform pg_temp.wait_blocked(v_b, v_a);
  select value into strict v_first from dblink('a', 'select compras_test.receive(''carrera-misma'')') as r(value jsonb);
  perform compras_test.check(
    v_first->>'result' = 'created' and v_first->>'bill_id' is not null
    and not exists (select 1 from supplier_bills where purchase_order_id = compras_test.id('carrera-misma')),
    'PRIMERA_OBLIGACION_AUN_NO_VISIBLE'
  );
  perform dblink_exec('a', 'commit');
  v_second := pg_temp.result('b');
  perform dblink_exec('b', 'commit');
  perform compras_test.check(v_second = jsonb_set(v_first, '{result}', '"already_linked"'), 'MISMO_ID');
  perform compras_test.check(
    (select count(*) = 1 from supplier_bills where purchase_order_id = compras_test.id('carrera-misma'))
    and (select bill_id = (v_first->>'bill_id')::uuid and status = 'facturada'
         from purchase_orders where id = compras_test.id('carrera-misma')), 'VINCULO_UNICO'
  );
  raise notice 'MISMA_OC_OK backends % y %, bloqueo observado, mismo ID, una CxP', v_a, v_b;

  -- Reproduce los dos requests del alta manual. Genera el código y confirma
  -- la lectura, luego INSERT en otro request retenido hasta observar las esperas.
  perform pg_temp.begin_accounting('manual');
  select code into strict v_seen_code from dblink('manual', format(
    'select next_bill_code(%L::uuid)', compras_test.id('tenant')
  )) as r(code text);
  perform dblink_exec('manual', 'commit');
  perform pg_temp.begin_accounting('manual');
  perform id from dblink('manual', format(
    'select compras_test.manual_bill(''manual-colision'', %L, ''CA9005'')', v_seen_code
  )) as r(id uuid);
  perform pg_temp.begin_accounting('a');
  perform pg_temp.begin_accounting('b');
  perform compras_test.check(dblink_send_query('a', 'select compras_test.try_receive(''carrera-una'')') = 1, 'OC_A_INICIADA');
  perform compras_test.check(dblink_send_query('b', 'select compras_test.try_receive(''carrera-dos'')') = 1, 'OC_B_INICIADA');
  perform pg_temp.wait_blocked(v_a, v_manual);
  perform pg_temp.wait_blocked(v_b, v_manual);
  perform dblink_exec('manual', 'commit');
  v_first := pg_temp.result('a');
  v_second := pg_temp.result('b');
  perform dblink_exec('a', 'commit');
  perform dblink_exec('b', 'commit');
  perform compras_test.check(v_first = v_collision and v_second = v_collision, 'CONSTRAINT_EXACTO_DOS_OC');
  perform compras_test.check(
    (select count(*) = 2 from purchase_orders
     where id in (compras_test.id('carrera-una'), compras_test.id('carrera-dos'))
       and status = 'recibida' and bill_id is null)
    and not exists (select 1 from supplier_bills
                    where purchase_order_id in (compras_test.id('carrera-una'), compras_test.id('carrera-dos')))
    and (select purchase_order_id is null and bill_code = v_seen_code
         from supplier_bills where id = compras_test.id('manual-colision')),
    'ROLLBACK_INTEGRO_DOS_OC_Y_MANUAL_CONFIRMADA'
  );

  perform pg_temp.begin_accounting('a');
  select value into strict v_first from dblink('a', 'select compras_test.receive(''carrera-una'')') as r(value jsonb);
  perform dblink_exec('a', 'commit');
  perform pg_temp.begin_accounting('b');
  select value into strict v_second from dblink('b', 'select compras_test.receive(''carrera-dos'')') as r(value jsonb);
  perform dblink_exec('b', 'commit');
  perform compras_test.check(
    v_first->>'result' = 'created' and v_second->>'result' = 'created'
    and v_first->>'bill_code' <> v_second->>'bill_code'
    and (select count(*) = 2 from purchase_orders o join supplier_bills b
         on b.id = o.bill_id and b.tenant_id = o.tenant_id and b.purchase_order_id = o.id
         where o.id in (compras_test.id('carrera-una'), compras_test.id('carrera-dos'))
           and o.status = 'facturada'),
    'REINTENTO_DE_AMBAS_OC'
  );
  raise notice 'COLISION_OK backends %, %, %: alta manual gana, dos 23505 del constraint esperado, dos rollbacks y dos reintentos confirmados',
    v_a, v_b, v_manual;

  perform dblink_disconnect('a');
  perform dblink_disconnect('b');
  perform dblink_disconnect('manual');
end;
$$;
commit;
