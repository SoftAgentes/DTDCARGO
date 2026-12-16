\set ON_ERROR_STOP on
-- SDD-0719, PR D. Una purga no debe borrar en cascada el adjunto que se confirma
-- mientras espera por el mensaje. Dos sesiones reales y las migraciones completas
-- en una base propia del clúster desechable del runner de contratos SQL.
begin;

do $guard$
begin
  if exists (select from pg_roles where rolname in ('anon', 'authenticated', 'service_role'))
      or to_regnamespace('auth') is not null or to_regclass('public.clients') is not null then
    raise exception 'TEST 0576 carrera requiere un clúster desechable sin roles de Supabase';
  end if;
end;
$guard$;
create extension dblink;

-- Mismo fixture que el contrato secuencial hasta el primer caso. Si cambia su forma
-- o falta una migración, falla antes de intentar crear la base.
create function pg_temp.fixture_0576() returns text language plpgsql as $fn$
declare
  v_sql text := replace(pg_read_file('/sb/tests/0576_soporte_casos_puente.test.sql'), chr(13), '');
  v_linea text;
begin
  if strpos(v_sql, E'begin;\nset local timezone') = 0
      or strpos(v_sql, 'create temporary table tomados') = 0 then
    raise exception 'TEST 0576 carrera no encontró los límites del fixture';
  end if;
  v_sql := split_part(substr(v_sql, strpos(v_sql, E'begin;\nset local timezone')), 'create temporary table tomados', 1);
  foreach v_linea in array string_to_array(v_sql, E'\n') loop
    if v_linea ~ '^\\ir \.\./migrations/[0-9a-z_]+\.sql$' then
      v_sql := replace(v_sql, v_linea, pg_read_file('/sb/' || substr(v_linea, 8)));
    end if;
  end loop;
  if strpos(v_sql, 'create function public.soporte_casos_purgar_vacios(') = 0 then
    raise exception 'TEST 0576 carrera no cargó la migración real';
  end if;
  return v_sql || $fixture$
    select pg_temp.portal('c1', 'uA', pg_temp.sql_crear('Caja rota', 'La caja llegó abierta.', 'i-c1'));
    commit;
  $fixture$;
end;
$fn$;

do $carrera$
declare
  v_fixture text := pg_temp.fixture_0576();
  v_base text := 'dtd_carrera_0576_' || pg_backend_pid();
  v_local text := format('host=%s port=%s user=%s dbname=',
    coalesce(nullif(split_part(current_setting('unix_socket_directories'), ',', 1), ''), '127.0.0.1'),
    current_setting('port'), current_user);
  v_tenant uuid;
  v_hilo uuid;
  v_mensaje uuid;
  v_a integer;
  v_b integer;
  v_limite timestamptz;
  v_registro text;
  v_purga text := 'select public.soporte_casos_purgar_vacios()';
  v_primera text;
  v_segunda text;
  v_mensajes integer;
  v_adjuntos integer;
  v_error text;
begin
  perform dblink_exec(v_local || 'postgres', 'create database ' || v_base);
  begin
    perform dblink_connect('a0576', v_local || v_base);
    perform dblink_exec('a0576', v_fixture);
    select * into strict v_tenant, v_hilo from dblink('a0576',
      $q$select pg_temp.id('T1'), (pg_temp.j('c1') ->> 'conversation_id')::uuid$q$) as c(t uuid, h uuid);
    perform dblink_connect('b0576', v_local || v_base);
    select pid into strict v_a from dblink('a0576', 'select pg_backend_pid()') as s(pid int);
    select pid into strict v_b from dblink('b0576', 'select pg_backend_pid()') as s(pid int);
    perform dblink_exec('b0576',
      $$set default_transaction_isolation = 'read committed'; set statement_timeout = '15s'; set role service_role$$);

    for i in 1..3 loop
      v_mensaje := gen_random_uuid();
      perform dblink_exec('a0576', format($q$
        insert into public.conversation_messages (id, tenant_id, conversation_id, direction, body, external_msg_id, sent_at)
        values (%L, %L, %L, %L, '', %L, now() - interval '25 hours')
      $q$, v_mensaje, v_tenant, v_hilo, case when i = 3 then 'in' else 'out' end,
           case when i <> 3 then 'chatwoot:' || i end));
      v_registro := format($q$
        select public.chatwoot_portal_adjunto_registrar(%L, %s, %s, %L, 'prueba.pdf', 'application/pdf', 123, 'documento')
      $q$, v_tenant, i, i + 10, format('%s/%s/%s/%s.pdf', v_tenant, v_hilo, v_mensaje, gen_random_uuid()));

      -- El portal inserta por la tabla. Solo la clave foránea protege el mensaje.
      if i = 3 then
        v_registro := format($q$
          insert into public.conversation_message_attachments
            (tenant_id, message_id, storage_path, file_name, content_type, size_bytes, kind, origin)
          values (%L, %L, %L, 'prueba.pdf', 'application/pdf', 123, 'documento', 'portal')
          returning 'registrado'
        $q$, v_tenant, v_mensaje, format('%s/%s/%s/%s.pdf', v_tenant, v_hilo, v_mensaje, gen_random_uuid()));
      end if;

      -- En la segunda vuelta la purga llega primero.
      perform dblink_exec('a0576', 'begin isolation level read committed; set local role service_role');
      select r into strict v_primera
        from dblink('a0576', case when i <> 2 then v_registro else v_purga end) as t(r text);
      if dblink_send_query('b0576', case when i <> 2 then v_purga else v_registro end) <> 1 then
        raise exception 'TEST 0576 carrera % no envió la segunda llamada', i;
      end if;
      v_limite := clock_timestamp() + interval '5 seconds';
      while not (v_a = any(pg_blocking_pids(v_b))) loop
        if dblink_is_busy('b0576') = 0 or clock_timestamp() > v_limite then
          raise exception 'TEST 0576 carrera % sin espera observable', i;
        end if;
        perform pg_sleep(0.02);
      end loop;
      perform dblink_exec('a0576', 'commit');
      select r into strict v_segunda from dblink_get_result('b0576') as t(r text);
      perform * from dblink_get_result('b0576') as t(r text);
      select * into strict v_mensajes, v_adjuntos from dblink('a0576', format($q$
        select (select count(*) from public.conversation_messages where id = %L),
               (select count(*) from public.conversation_message_attachments where message_id = %L)
      $q$, v_mensaje, v_mensaje)) as t(m integer, a integer);

      if (i <> 2 and (v_primera, v_segunda, v_mensajes, v_adjuntos) is distinct from ('registrado', '0', 1, 1))
          or (i = 2 and (v_primera, v_segunda, v_mensajes, v_adjuntos) is distinct from ('1', 'sin_mensaje', 0, 0)) then
        raise exception 'TEST 0576 carrera % devolvió % y %, quedaron % mensajes y % adjuntos',
          i, v_primera, v_segunda, v_mensajes, v_adjuntos;
      end if;
    end loop;
  exception when others then
    v_error := sqlerrm;
  end;

  if 'a0576' = any(dblink_get_connections()) then perform dblink_disconnect('a0576'); end if;
  if 'b0576' = any(dblink_get_connections()) then perform dblink_disconnect('b0576'); end if;
  perform dblink_exec(v_local || 'postgres', 'drop database ' || v_base || ' with (force)');
  perform dblink_exec(v_local || 'postgres', 'drop role if exists anon, authenticated, service_role');
  if v_error is not null then raise exception '%', v_error; end if;
  raise notice 'TEST 0576 carrera OK, ambos órdenes y alta del portal con bloqueo observado';
end;
$carrera$;
rollback;
