\set ON_ERROR_STOP on

-- SDD-0762 · contrato formal de la migración 0606 (Reportes Memorizados en servidor).
--
-- Monta lo mínimo que la 0606 da por sentado (roles, auth.uid(), tenants,
-- user_tenants con rol activo, get_user_tenant_id, current_studio_role y
-- studio_can_read_money), aplica la migración REAL y verifica tablas, triggers,
-- helpers y RLS con identidades sintéticas:
--   * personal solo dueño; compartida abierta visible al tenant con dinero;
--   * compartición por usuario con permiso editar: el beneficiario lee su
--     propio acceso, puede editar el contenido conservando la carpeta del dueño
--     y no puede gestionar accesos ni cambiar propietario/tenant;
--   * compartición por rol accounting acotada a esa vista (no abre otras);
--   * revocar el último acceso deja la vista privada al dueño (fail-closed);
--   * rol sin lectura de dinero y otro tenant no ven nada; anon no tiene acceso;
--   * filtros con cifras/resultados y fechas inválidas se rechazan;
--   * memorias e historial no admiten DELETE/UPDATE indebidos.
--
-- CONTROL ROJO: sin la 0606 falla al resolver \ir y, con la migración presente
-- pero sin RLS/trigger, caen las aserciones de visibilidad y validación.
-- Termina siempre en ROLLBACK. Solo ids sintéticos.

begin;

do $roles$
begin
  if to_regclass('public.reportes_memorizados') is not null then
    raise exception 'Fixture 0606 rechazada: el objeto real ya existe';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end;
$roles$;

grant usage on schema public to anon, authenticated, service_role;
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable set search_path = ''
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table auth.users (id uuid primary key);

create table public.tenants (id uuid primary key);
create table public.user_tenants (
  user_id uuid not null references auth.users(id),
  tenant_id uuid not null references public.tenants(id),
  role text not null,
  disabled_at timestamptz,
  primary key (user_id, tenant_id)
);
grant select on public.user_tenants to authenticated;

-- Copia reducida de los helpers reales (0200/0156/0528) con la misma regla.
create function public.get_user_tenant_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select ut.tenant_id
  from public.user_tenants ut
  where ut.user_id = (select auth.uid())
    and ut.disabled_at is null
  limit 1;
$$;
grant execute on function public.get_user_tenant_id() to authenticated;

create function public.current_studio_role() returns text
language sql stable security definer set search_path = '' as $$
  select ut.role
  from public.user_tenants ut
  where ut.user_id = (select auth.uid())
    and ut.disabled_at is null
  limit 1;
$$;
grant execute on function public.current_studio_role() to authenticated;

create function public.studio_can_read_money() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_studio_role() in ('accounting', 'admin'), false);
$$;
grant execute on function public.studio_can_read_money() to authenticated;

insert into public.tenants values
  ('10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002');
insert into auth.users values
  ('20000000-0000-0000-0000-000000000001'), -- Ana: dueña, accounting T1
  ('20000000-0000-0000-0000-000000000002'), -- Luis: beneficiario, accounting T1
  ('20000000-0000-0000-0000-000000000003'), -- Carlos: operations T1 (sin dinero)
  ('20000000-0000-0000-0000-000000000004'), -- Otra: admin T2
  ('20000000-0000-0000-0000-000000000005'); -- User5: accounting T1 sin compartición
insert into public.user_tenants values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'accounting', null),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'accounting', null),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'operations', null),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'admin', null),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', 'accounting', null);

\ir ../migrations/0606_reportes_memorizados_servidor.sql

create temporary sequence assertion_count;
create function pg_temp.assert_true(p_value boolean, p_label text) returns void language plpgsql as $$
begin
  if p_value is distinct from true then raise exception 'TEST 0606: %', p_label; end if;
  perform nextval('pg_temp.assertion_count');
end;
$$;

create function pg_temp.como(p_rol text, p_user uuid, p_sql text) returns integer language plpgsql as $$
declare v_rows integer;
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  execute format('set local role %I', p_rol);
  execute p_sql;
  get diagnostics v_rows = row_count;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return v_rows;
exception when others then
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  raise;
end;
$$;

create function pg_temp.falla(p_rol text, p_user uuid, p_sql text) returns text language plpgsql as $$
begin
  perform pg_temp.como(p_rol, p_user, p_sql);
  return null;
exception when others then
  return sqlstate;
end;
$$;

create function pg_temp.ve_memorias(p_user uuid) returns integer language plpgsql as $$
declare v integer;
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  set local role authenticated;
  select count(*) into v from public.reportes_memorizados;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return v;
end;
$$;

create function pg_temp.ve_accesos(p_user uuid) returns integer language plpgsql as $$
declare v integer;
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  set local role authenticated;
  select count(*) into v from public.reportes_memorizados_accesos;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return v;
end;
$$;

create function pg_temp.cuenta(p_user uuid, p_sql text) returns bigint language plpgsql as $$
declare v bigint;
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  set local role authenticated;
  execute p_sql into v;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return v;
exception when others then
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  raise;
end;
$$;

do $contrato$
declare
  t1 constant uuid := '10000000-0000-0000-0000-000000000001';
  t2 constant uuid := '10000000-0000-0000-0000-000000000002';
  ana constant uuid := '20000000-0000-0000-0000-000000000001';
  luis constant uuid := '20000000-0000-0000-0000-000000000002';
  carlos constant uuid := '20000000-0000-0000-0000-000000000003';
  otra constant uuid := '20000000-0000-0000-0000-000000000004';
  user5 constant uuid := '20000000-0000-0000-0000-000000000005';
  v_carpeta text;
  v_nombre text;
  v_visibilidad text;
  v_solo boolean;
  v_cuenta bigint;
begin
  -- Estructura, RLS y funciones.
  perform pg_temp.assert_true(to_regclass('public.reportes_memorizados') is not null, 'existe reportes_memorizados');
  perform pg_temp.assert_true(to_regclass('public.reportes_memorizados_carpetas') is not null, 'existe carpetas');
  perform pg_temp.assert_true(to_regclass('public.reportes_memorizados_accesos') is not null, 'existe accesos');
  perform pg_temp.assert_true(to_regclass('public.reportes_memorizados_historial') is not null, 'existe historial');
  perform pg_temp.assert_true(
    (select count(*) from pg_catalog.pg_class c
      where c.oid in (to_regclass('public.reportes_memorizados'),
                      to_regclass('public.reportes_memorizados_carpetas'),
                      to_regclass('public.reportes_memorizados_accesos'),
                      to_regclass('public.reportes_memorizados_historial'))
        and c.relrowsecurity) = 4,
    'las cuatro tablas tienen RLS activa');
  perform pg_temp.assert_true(to_regprocedure('public.reportes_memorizados_puede_ver(text, uuid)') is not null, 'existe puede_ver');
  perform pg_temp.assert_true(to_regprocedure('public.reportes_memorizados_puede_editar(text, uuid)') is not null, 'existe puede_editar');
  perform pg_temp.assert_true(to_regprocedure('public.reportes_memorizados_puede_gestionar(text, uuid)') is not null, 'existe puede_gestionar');
  perform pg_temp.assert_true(to_regprocedure('public.reportes_memorizados_validate()') is not null, 'existe validate');

  -- El dueño crea carpeta y vista compartida abierta.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$insert into public.reportes_memorizados_carpetas (id, tenant_id, propietario_id, nombre)
         values ('car-1', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000001', 'Finanzas')$q$) = 1,
    'la dueña crea su carpeta');
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, filtros,
            orden, columnas, agrupacion, moneda, comparacion, carpeta_id, visibilidad,
            solo_destinatarios, autor)
         values ('mem-1', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000001', 'Resultados', 'estado-resultados',
                 '/studio/reportes/estado-resultados',
                 '{"tipo":"relativo","preset":"mes-anterior"}'::jsonb,
                 '{"cliente":"DTD-0001"}'::jsonb,
                 '{"campo":"fecha","direccion":"desc"}'::jsonb,
                 array['fecha','monto'], 'ruta', 'USD', true, 'car-1', 'compartida', false, 'Ana')$q$) = 1,
    'la dueña crea una vista compartida abierta');

  -- Abierta: la ve el tenant con lectura de dinero; no sin dinero ni otro tenant.
  perform pg_temp.assert_true(pg_temp.ve_memorias(ana) = 1, 'la dueña ve su vista');
  perform pg_temp.assert_true(pg_temp.ve_memorias(luis) = 1, 'compartida abierta se ve en el tenant (accounting)');
  perform pg_temp.assert_true(pg_temp.ve_memorias(user5) = 1, 'compartida abierta se ve en el tenant (accounting sin grant)');
  perform pg_temp.assert_true(pg_temp.ve_memorias(carlos) = 0, 'sin lectura de dinero no ve memorizados');
  perform pg_temp.assert_true(pg_temp.ve_memorias(otra) = 0, 'otro tenant no ve memorizados');

  -- Sin compartición explícita, el compañero no puede editar.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', luis,
      $q$update public.reportes_memorizados set nombre = 'Intruso' where id = 'mem-1'$q$) = 0,
    'sin compartición, el compañero no edita');

  -- Restringir a destinatarios y compartir con Luis (editar) y con rol accounting en otra vista.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$update public.reportes_memorizados set solo_destinatarios = true where id = 'mem-1'$q$) = 1,
    'la dueña restringe la vista a destinatarios');
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$insert into public.reportes_memorizados_accesos
           (id, tenant_id, memoria_id, sujeto_tipo, sujeto_id, permiso, otorgado_por)
         values ('acc-1', '10000000-0000-0000-0000-000000000001', 'mem-1',
                 'usuario', '20000000-0000-0000-0000-000000000002', 'editar', 'Ana')$q$) = 1,
    'la dueña comparte con Luis con permiso editar');

  -- Restringida: solo dueña + beneficiario activo; ni todo accounting ni operations ni otro tenant.
  perform pg_temp.assert_true(pg_temp.ve_memorias(ana) = 1, 'la dueña sigue viendo la vista restringida');
  perform pg_temp.assert_true(pg_temp.ve_memorias(luis) = 1, 'el beneficiario activo ve la vista restringida');
  perform pg_temp.assert_true(pg_temp.ve_memorias(user5) = 0, 'otro accounting del tenant no ve la vista restringida');
  perform pg_temp.assert_true(pg_temp.ve_memorias(carlos) = 0, 'operations no ve la vista restringida');
  perform pg_temp.assert_true(pg_temp.ve_memorias(otra) = 0, 'otro tenant no ve la vista restringida');

  -- Accesos: el dueño ve los suyos; el beneficiario solo su acceso activo; nadie más.
  perform pg_temp.assert_true(pg_temp.ve_accesos(ana) = 1, 'la dueña lee sus comparticiones');
  perform pg_temp.assert_true(pg_temp.ve_accesos(luis) = 1, 'el beneficiario lee su propia compartición activa');
  perform pg_temp.assert_true(pg_temp.ve_accesos(user5) = 0, 'un tercero del tenant no lee comparticiones ajenas');
  perform pg_temp.assert_true(pg_temp.ve_accesos(carlos) = 0, 'sin dinero no lee comparticiones');
  perform pg_temp.assert_true(pg_temp.ve_accesos(otra) = 0, 'otro tenant no lee comparticiones');

  -- El beneficiario con editar modifica el contenido conservando la carpeta del dueño.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', luis,
      $q$update public.reportes_memorizados set nombre = 'Editada por beneficiario' where id = 'mem-1'$q$) = 1,
    'el beneficiario con editar actualiza el contenido');
  select nombre, carpeta_id into v_nombre, v_carpeta
    from public.reportes_memorizados where id = 'mem-1';
  perform pg_temp.assert_true(v_nombre = 'Editada por beneficiario', 'el nombre quedó actualizado');
  perform pg_temp.assert_true(v_carpeta = 'car-1', 'la carpeta del dueño se conserva');

  -- Endurecimiento: un beneficiario con editar NO puede cambiar por UPDATE directo
  -- carpeta, visibilidad ni solo_destinatarios (solo el propietario).
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', luis,
      $q$update public.reportes_memorizados set carpeta_id = null where id = 'mem-1'$q$) = '42501',
    'un beneficiario con editar no cambia la carpeta por UPDATE directo');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', luis,
      $q$update public.reportes_memorizados set visibilidad = 'personal' where id = 'mem-1'$q$) = '42501',
    'un beneficiario con editar no cambia la visibilidad por UPDATE directo');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', luis,
      $q$update public.reportes_memorizados set solo_destinatarios = false where id = 'mem-1'$q$) = '42501',
    'un beneficiario con editar no cambia solo_destinatarios por UPDATE directo');
  select visibilidad, solo_destinatarios, carpeta_id
    into v_visibilidad, v_solo, v_carpeta
    from public.reportes_memorizados where id = 'mem-1';
  perform pg_temp.assert_true(v_visibilidad = 'compartida', 'la visibilidad quedó intacta');
  perform pg_temp.assert_true(v_solo is true, 'solo_destinatarios quedó intacto');
  perform pg_temp.assert_true(v_carpeta = 'car-1', 'la carpeta quedó intacta tras intentos directos');

  -- El beneficiario registra historial mientras tiene editar, pero no gestiona accesos ni cambia dueño/tenant.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', luis,
      $q$insert into public.reportes_memorizados_historial
           (tenant_id, memoria_id, autor, accion, detalle)
         values ('10000000-0000-0000-0000-000000000001', 'mem-1', 'Luis', 'editada', 'Cambio del beneficiario')$q$) = 1,
    'el beneficiario con editar registra historial');
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', luis,
      $q$update public.reportes_memorizados_accesos set permiso = 'ver' where id = 'acc-1'$q$) = 0,
    'el beneficiario no modifica comparticiones');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', luis,
      $q$insert into public.reportes_memorizados_accesos
           (id, tenant_id, memoria_id, sujeto_tipo, sujeto_id, permiso, otorgado_por)
         values ('acc-x', '10000000-0000-0000-0000-000000000001', 'mem-1',
                 'usuario', '20000000-0000-0000-0000-000000000005', 'ver', 'Luis')$q$) = '42501',
    'el beneficiario no puede otorgar comparticiones');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', luis,
      $q$update public.reportes_memorizados set propietario_id = '20000000-0000-0000-0000-000000000002' where id = 'mem-1'$q$) = '23514',
    'el propietario es inmutable');

  -- Compartición por rol acotada a una vista (mem-2), sin abrir otras.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, filtros,
            moneda, comparacion, visibilidad, solo_destinatarios, autor)
         values ('mem-2', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000001', 'Vista por rol', 'posicion-iva',
                 '/studio/reportes/posicion-iva',
                 '{"tipo":"relativo","preset":"mes-actual"}'::jsonb, '{}'::jsonb,
                 'USD', false, 'compartida', true, 'Ana')$q$) = 1,
    'la dueña crea otra vista restringida');
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$insert into public.reportes_memorizados_accesos
           (id, tenant_id, memoria_id, sujeto_tipo, sujeto_id, permiso, otorgado_por)
         values ('acc-rol', '10000000-0000-0000-0000-000000000001', 'mem-2',
                 'rol', 'accounting', 'ver', 'Ana')$q$) = 1,
    'la dueña comparte mem-2 con el rol accounting');
  perform pg_temp.assert_true(pg_temp.ve_memorias(user5) = 1, 'user5 ve solo mem-2 por rol accounting');
  -- user5 no ve mem-1 (restringida a Luis) pero sí mem-2 (rol accounting).
  v_cuenta := pg_temp.cuenta(user5, $q$select count(*) from public.reportes_memorizados where id = 'mem-1'$q$);
  perform pg_temp.assert_true(v_cuenta = 0, 'user5 no ve mem-1');
  v_cuenta := pg_temp.cuenta(user5, $q$select count(*) from public.reportes_memorizados where id = 'mem-2'$q$);
  perform pg_temp.assert_true(v_cuenta = 1, 'user5 ve mem-2 por rol accounting');

  -- Revocar el último acceso de mem-1: queda privada a la dueña, nunca pública al tenant.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$update public.reportes_memorizados_accesos
         set revocado_en = now(), revocado_por = 'Ana', motivo_revocacion = 'Fin del acceso'
         where id = 'acc-1'$q$) = 1,
    'la dueña revoca el acceso de Luis');
  v_cuenta := pg_temp.cuenta(luis, $q$select count(*) from public.reportes_memorizados where id = 'mem-1'$q$);
  perform pg_temp.assert_true(v_cuenta = 0, 'revocado el último acceso, Luis no ve mem-1');
  perform pg_temp.assert_true(pg_temp.ve_memorias(user5) = 1, 'user5 sigue viendo solo mem-2, no mem-1');
  v_cuenta := pg_temp.cuenta(user5, $q$select count(*) from public.reportes_memorizados where id = 'mem-1'$q$);
  perform pg_temp.assert_true(v_cuenta = 0, 'revocar el último acceso no vuelve pública la vista');
  perform pg_temp.assert_true(pg_temp.ve_memorias(ana) = 2, 'la dueña conserva sus vistas');
  perform pg_temp.assert_true(pg_temp.ve_accesos(luis) = 1, 'Luis solo ve su acceso al rol accounting de mem-2 (no el revocado)');

  -- Sin permiso no se edita ni se registra historial en mem-1.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', luis,
      $q$update public.reportes_memorizados set nombre = 'Otra vez' where id = 'mem-1'$q$) = 0,
    'tras revocar, el beneficiario no edita');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', luis,
      $q$insert into public.reportes_memorizados_historial
           (tenant_id, memoria_id, autor, accion, detalle)
         values ('10000000-0000-0000-0000-000000000001', 'mem-1', 'Luis', 'editada', 'No debe poder')$q$) = '42501',
    'tras revocar, el historial rechaza al beneficiario');

  -- Validación de configuración: rechaza cifras/resultados en filtros y fechas inválidas.
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', ana,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, filtros, autor)
         values ('mem-mala', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000001', 'Mala', 'estado-resultados',
                 '/studio/reportes/estado-resultados',
                 '{"tipo":"relativo","preset":"mes-anterior"}'::jsonb,
                 '{"cifras":"123456"}'::jsonb, 'Ana')$q$) = '23514',
    'los filtros no pueden guardar cifras');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', ana,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, autor)
         values ('mem-fecha', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000001', 'Mala fecha', 'estado-resultados',
                 '/studio/reportes/estado-resultados',
                 '{"tipo":"fijo","desde":"2026-02-30","hasta":"2026-03-01"}'::jsonb, 'Ana')$q$) = '22008',
    'rechaza una fecha fija inexistente');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', ana,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, autor)
         values ('mem-ruta', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000001', 'Ruta mala', 'estado-resultados',
                 'https://evil.example/x',
                 '{"tipo":"relativo","preset":"mes-anterior"}'::jsonb, 'Ana')$q$) = '23514',
    'rechaza rutas externas');

  -- Sin DELETE en memorizados/historial/accesos; anon sin acceso.
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', ana, 'delete from public.reportes_memorizados') = '42501',
    'authenticated no puede borrar físicamente memorizados');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', ana, 'delete from public.reportes_memorizados_historial') = '42501',
    'authenticated no puede borrar historial');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', ana, 'update public.reportes_memorizados_historial set detalle = ''x''') = '42501',
    'authenticated no puede editar historial');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', ana, 'delete from public.reportes_memorizados_accesos where id = ''acc-1''') = '42501',
    'accesos sin borrado físico');
  perform pg_temp.assert_true(
    pg_temp.falla('anon', null, 'select count(*) from public.reportes_memorizados') = '42501',
    'anon no lee memorizados');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', carlos,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, autor)
         values ('mem-op', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000003', 'Op', 'estado-resultados',
                 '/studio/reportes/estado-resultados',
                 '{"tipo":"relativo","preset":"mes-anterior"}'::jsonb, 'Carlos')$q$) = '42501',
    'operations no puede crear memorizados (sin lectura de dinero)');
  perform pg_temp.assert_true(
    pg_temp.falla('authenticated', otra,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, autor)
         values ('mem-t2', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000004', 'T2', 'estado-resultados',
                 '/studio/reportes/estado-resultados',
                 '{"tipo":"relativo","preset":"mes-anterior"}'::jsonb, 'Otra')$q$) = '42501',
    'nadie escribe en un tenant ajeno');

  -- Baja lógica: la vista eliminada no aparece en lecturas (RLS y consultas),
  -- aunque la fila tombstone se conserve en la tabla para rastro.
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$insert into public.reportes_memorizados
           (id, tenant_id, propietario_id, nombre, reporte_id, ruta_base, periodo, autor)
         values ('mem-baja', '10000000-0000-0000-0000-000000000001',
                 '20000000-0000-0000-0000-000000000001', 'Para baja', 'estado-resultados',
                 '/studio/reportes/estado-resultados',
                 '{"tipo":"relativo","preset":"mes-anterior"}'::jsonb, 'Ana')$q$) = 1,
    'la dueña crea una vista para dar de baja');
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', ana,
      $q$update public.reportes_memorizados
         set eliminada_en = now(), eliminada_por = 'Ana'
         where id = 'mem-baja'$q$) = 1,
    'la dueña da de baja lógica la vista');
  v_cuenta := pg_temp.cuenta(ana, $q$select count(*) from public.reportes_memorizados where id = 'mem-baja'$q$);
  perform pg_temp.assert_true(v_cuenta = 0, 'la vista con eliminada_en no aparece para la dueña');
  v_cuenta := pg_temp.cuenta(luis, $q$select count(*) from public.reportes_memorizados where id = 'mem-baja'$q$);
  perform pg_temp.assert_true(v_cuenta = 0, 'la vista con eliminada_en no aparece para el tenant');
  perform pg_temp.assert_true(pg_temp.ve_memorias(ana) = 2, 'la baja lógica no suma a las vistas visibles');
  select count(*) into v_cuenta from public.reportes_memorizados where id = 'mem-baja' and eliminada_en is not null;
  perform pg_temp.assert_true(v_cuenta = 1, 'la fila tombstone se conserva para rastro');
end;
$contrato$;

select 'TEST 0606 GREEN: ' || currval('pg_temp.assertion_count') || ' aserciones' as resultado;

rollback;
