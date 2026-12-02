\set ON_ERROR_STOP on

-- SDD-0719 (PR B) · contrato de la 0574: Soporte del portal por casos, la base.
--
-- Monta lo mínimo que la cadena da por sentado y aplica de verdad lo demás: 0006 (clients), 0007 y
-- 0105 (las pide la 0512), 0080 (client_users), 0106 (conversaciones, con su RLS y sus grants),
-- 0152 y 0153 (reclamos), 0217 y 0433 (la lectura del cliente del portal), 0337, 0503 y 0504
-- (catálogo de flags y espejo de Chatwoot), 0431 y 0512 (portal_post_message vigente), 0519, 0520 y
-- 0521 (el puente del portal). Después aplica la 0574 REAL y la llama como la llama cada quien:
-- el cliente del portal con su sesión (authenticated + request.jwt.claim.sub), el servidor de
-- Studio (service_role), alguien del equipo directo por PostgREST (authenticated) y anon.
--
-- Lo que este contrato no puede probar: que el candado de `portal_caso_crear` serialice dos
-- sesiones (aquí hay una sola conexión; se comprueba que el candado se toma), las policies por
-- módulo de la 0540 sobre conversations (no se montan: la tabla nueva sí lleva la suya) y nada
-- de Storage real (el depósito es una fila en un doble de storage.buckets).
--
-- CONTROL ROJO: sin la 0574 cae en la primera aserción (la columna no existe).
-- Termina siempre en ROLLBACK. Solo ids, nombres y textos sintéticos.
begin;
set local timezone = 'UTC';

do $roles$
begin
  if to_regnamespace('auth') is not null or to_regclass('public.clients') is not null then
    raise exception 'TEST 0574 requiere una base PostgreSQL desechable vacía';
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
create table auth.users (id uuid primary key, email text);

-- Doble de Storage: solo lo que la 0574 toca (la fila del depósito).
create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean not null default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text);
alter table storage.objects enable row level security;

create table public.tenants (id uuid primary key, slug text unique);
create table public.user_tenants (
  user_id uuid not null, tenant_id uuid not null, role text not null,
  disabled_at timestamptz
);
grant select on public.user_tenants to authenticated;

-- Forma de 0019 (solo las columnas que se leen).
create table public.user_profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name  text
);

-- Forma de 0042.
create table public.feature_flags (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  key         text not null,
  enabled     boolean not null,
  description text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  unique (tenant_id, key)
);

-- Copia de 0453.
create function public.get_user_tenant_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select (pg_catalog.array_agg(ut.tenant_id))[1]
  from public.user_tenants as ut
  where ut.user_id = (select auth.uid())
    and ut.disabled_at is null
  having pg_catalog.count(*) = 1;
$$;
grant execute on function public.get_user_tenant_id() to authenticated;

create function public.assert_tenant_match(p_tenant_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_tenant_id is distinct from public.get_user_tenant_id() then
    raise exception 'tenant ajeno' using errcode = '42501';
  end if;
end;
$$;

-- Copia de 0386.
create function public.is_tenant_admin() returns boolean
language sql stable security definer set search_path = public as $fn$
  select coalesce(exists (
    select 1 from public.user_tenants ut
    where ut.user_id = (select auth.uid())
      and ut.tenant_id = (select public.get_user_tenant_id())
      and ut.role = 'admin'
      and ut.disabled_at is null
  ), false);
$fn$;
grant execute on function public.is_tenant_admin() to authenticated;

-- Doble de user_has_module (firma de 0538): admin todo; «conversaciones» para commercial.
-- Filtra de verdad por el rol de la sesión.
create function public.user_has_module(p_module_id text, p_edit boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select ut.role = 'admin' or (p_module_id = 'conversaciones' and ut.role = 'commercial')
    from public.user_tenants ut
    where ut.user_id = (select auth.uid())
      and ut.tenant_id = (select public.get_user_tenant_id())
      and ut.disabled_at is null
    limit 1
  ), false);
$$;
revoke all on function public.user_has_module(text, boolean) from public, anon;
grant execute on function public.user_has_module(text, boolean) to authenticated, service_role;

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
create type public.shipment_service as enum (
  'consolidacion', 'puerta_a_puerta_DDP', 'reserva_FCL', 'transporte_terrestre'
);
create table public.rates (id uuid primary key);
-- Forma de 0002 (solo las columnas que se leen).
create table public.shipments (
  id uuid primary key, tenant_id uuid, code text, client_markbox text, deleted_at timestamptz
);
alter table public.shipments enable row level security;
create publication supabase_realtime;

-- tenants vacío evita el seed demo histórico de 0006 y 0152.
\ir ../migrations/0006_clients.sql
alter table public.clients
  add column phone_last10 text
  generated always as (
    case
      when pg_catalog.length(pg_catalog.regexp_replace(coalesce(phone, ''), '\D', '', 'g')) >= 10
      then pg_catalog."right"(pg_catalog.regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10)
    end
  ) stored;
\ir ../migrations/0007_quotes.sql
\ir ../migrations/0080_portal_cliente.sql
\ir ../migrations/0105_portal_compras.sql
\ir ../migrations/0106_conversaciones.sql
\ir ../migrations/0152_client_claims.sql
\ir ../migrations/0153_client_claims_portal.sql
\ir ../migrations/0217_portal_conversation_read.sql

-- Estado efectivo posterior a los barridos ACL 0209/0211/0276/0285 (como el contrato de la 0512).
revoke execute on function public.portal_post_message(text) from public, anon;
grant execute on function public.portal_post_message(text) to authenticated, service_role;
revoke execute on function public.next_conversation_ref(uuid) from public, anon, authenticated;
grant execute on function public.next_conversation_ref(uuid) to service_role;
\ir ../migrations/0431_portal_post_message_principal_tenant.sql
\ir ../migrations/0433_portal_conversation_realtime_principal_tenant.sql
\ir ../migrations/0512_portal_intento_sin_duplicar.sql

create function pg_temp.id(label text) returns uuid language sql immutable as $$
  select md5('0574-sintetico-' || label)::uuid
$$;

insert into public.tenants values
  (pg_temp.id('T1'), 'sintetico-1'),
  (pg_temp.id('T2'), 'sintetico-2');

\ir ../migrations/0337_feature_flags_seed_and_trigger.sql
\ir ../migrations/0503_chatwoot_bandeja.sql
\ir ../migrations/0504_chatwoot_eventos.sql

-- El equipo: AD admin de T1, CO comercial de T1 (ve Conversaciones), OP operaciones de T1 (no la
-- ve), C2 comercial de T2. Los clientes del portal: uA (cliente A), uB (cliente B) y uR (revocado)
-- en T1, y uZ (cliente Z) en T2, con el MISMO Shipping Mark que A. uM es de una ficha de T1 sin
-- Shipping Mark (vacío).
insert into auth.users (id)
select pg_temp.id(u) from unnest(array['AD', 'CO', 'OP', 'C2', 'uA', 'uB', 'uR', 'uZ', 'uM']) u;
insert into public.user_tenants values
  (pg_temp.id('AD'), pg_temp.id('T1'), 'admin', null),
  (pg_temp.id('CO'), pg_temp.id('T1'), 'commercial', null),
  (pg_temp.id('OP'), pg_temp.id('T1'), 'operations', null),
  (pg_temp.id('C2'), pg_temp.id('T2'), 'commercial', null);
insert into public.clients (id, tenant_id, markbox, name) values
  (pg_temp.id('A'), pg_temp.id('T1'), 'DTD-SA', 'Cliente A'),
  (pg_temp.id('B'), pg_temp.id('T1'), 'DTD-SB', 'Cliente B'),
  (pg_temp.id('R'), pg_temp.id('T1'), 'DTD-SR', 'Cliente revocado'),
  (pg_temp.id('M'), pg_temp.id('T1'), '  ', 'Cliente sin Shipping Mark'),
  (pg_temp.id('Z'), pg_temp.id('T2'), 'DTD-SA', 'Cliente Z, mismo Shipping Mark en otro tenant');
insert into public.client_users (auth_user_id, tenant_id, client_id, email, status) values
  (pg_temp.id('uA'), pg_temp.id('T1'), pg_temp.id('A'), 'a@example.invalid', 'active'),
  (pg_temp.id('uB'), pg_temp.id('T1'), pg_temp.id('B'), 'b@example.invalid', 'active'),
  (pg_temp.id('uR'), pg_temp.id('T1'), pg_temp.id('R'), 'r@example.invalid', 'revoked'),
  (pg_temp.id('uM'), pg_temp.id('T1'), pg_temp.id('M'), 'm@example.invalid', 'active'),
  (pg_temp.id('uZ'), pg_temp.id('T2'), pg_temp.id('Z'), 'z@example.invalid', 'active');
-- Embarques: sA de A; sB de B (mismo tenant); sZ de Z (otro tenant, mismo Shipping Mark que A);
-- sX de A, pero borrado.
insert into public.shipments (id, tenant_id, code, client_markbox, deleted_at) values
  (pg_temp.id('sA'), pg_temp.id('T1'), 'S-SINT-0001', 'DTD-SA', null),
  (pg_temp.id('sB'), pg_temp.id('T1'), 'S-SINT-0002', 'DTD-SB', null),
  (pg_temp.id('sZ'), pg_temp.id('T2'), 'S-SINT-0003', 'DTD-SA', null),
  (pg_temp.id('sX'), pg_temp.id('T1'), 'S-SINT-0004', 'DTD-SA', now());
-- Un reclamo anterior a los casos (sin título ni hilo) y un hilo de correo, los dos de A.
insert into public.client_claims (id, tenant_id, claim_code, client_id, client_markbox, client_name, claim_type, description, source, created_at)
values (pg_temp.id('viejo'), pg_temp.id('T1'), 'RC-2020-001', pg_temp.id('A'), 'DTD-SA', 'Cliente A', 'otro', 'Reclamo anterior a los casos', 'portal', '2020-03-01T12:00:00Z');
insert into public.conversations (id, tenant_id, client_id, channel, status) values
  (pg_temp.id('hE'), pg_temp.id('T1'), pg_temp.id('A'), 'email', 'abierto');

\ir ../migrations/0519_chatwoot_portal.sql
\ir ../migrations/0520_chatwoot_portal_vuelta.sql
\ir ../migrations/0521_chatwoot_portal_estado.sql

-- Lo que el desarme tiene que devolver, guardado antes de la 0574.
create temporary table antes as
select p.oid::regprocedure::text as firma, p.prosrc, p.proacl::text as acl, p.proconfig::text as config,
       obj_description(p.oid, 'pg_proc') as comentario
from pg_proc p
where p.oid in (
  'public.portal_post_message(text)'::regprocedure,
  'public.portal_post_message(text, uuid)'::regprocedure,
  'public.chatwoot_portal_estado_hilo(uuid, bigint)'::regprocedure,
  'public.feature_flag_catalog()'::regprocedure);
create temporary table antes_indice as
select pg_get_indexdef('public.conversations_client_channel_live_idx'::regclass) as def;

\ir ../migrations/0574_soporte_casos.sql

create temporary sequence assertion_count;
create function pg_temp.assert_true(p_value boolean, p_label text) returns void language plpgsql as $$
begin
  if p_value is distinct from true then raise exception 'TEST 0574: %', p_label; end if;
  perform nextval('pg_temp.assertion_count');
end;
$$;
create function pg_temp.flag(p_tenant text, p_key text, p_on boolean) returns void language sql as $$
  update public.feature_flags set enabled = p_on where tenant_id = pg_temp.id(p_tenant) and key = p_key;
$$;

-- Corre `select (<expresión>)::text` con el rol y la sesión de alguien: devuelve el texto, o
-- «ERR <sqlstate> <mensaje>». p_rol: authenticated, anon o service_role. p_actor nulo = sin sesión.
create temporary table resultados (clave text primary key, valor text);
create function pg_temp.como(p_rol text, p_actor text, p_expr text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(pg_temp.id(p_actor)::text, ''), true);
  execute format('set local role %I', p_rol);
  execute 'select (' || p_expr || ')::text' into v;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return v;
exception when others then
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return 'ERR ' || sqlstate || ' ' || sqlerrm;
end;
$$;
-- Lo mismo, como cliente del portal, y guarda el resultado con una clave.
create function pg_temp.portal(p_clave text, p_actor text, p_expr text) returns text language plpgsql as $$
declare v text := pg_temp.como('authenticated', p_actor, p_expr);
begin
  insert into resultados values (p_clave, v) on conflict (clave) do update set valor = excluded.valor;
  return v;
end;
$$;
-- El resultado como jsonb; nulo si fue un error, para que caiga la aserción y no el cast.
create function pg_temp.j(p_clave text) returns jsonb language sql as $$
  select case when valor like 'ERR %' then null else valor::jsonb end from resultados where clave = p_clave;
$$;
-- Una sentencia directa (sin `select (...)`), con rol y sesión: «ok» o «ERR <sqlstate> <mensaje>».
create function pg_temp.directo(p_rol text, p_actor text, p_sql text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(pg_temp.id(p_actor)::text, ''), true);
  execute format('set local role %I', p_rol);
  execute p_sql;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return 'ok';
exception when others then
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  return 'ERR ' || sqlstate || ' ' || sqlerrm;
end;
$$;
-- Como superusuario: el SQLSTATE y el nombre de lo que chocó, o «ok».
create function pg_temp.choque(p_sql text) returns text language plpgsql as $$
declare v_nombre text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_nombre = constraint_name;
  return sqlstate || ' ' || coalesce(nullif(v_nombre, ''), sqlerrm);
end;
$$;

create function pg_temp.sql_crear(p_titulo text, p_tipo text, p_desc text, p_embarque text, p_intento text, p_acuse boolean default true)
returns text language sql as $$
  select format('public.portal_caso_crear(%L, %L, %L, %L, %L, %L)',
    p_titulo, p_tipo, p_desc,
    case when p_embarque is null then null else pg_temp.id(p_embarque) end,
    case when p_intento is null then null else pg_temp.id(p_intento) end,
    p_acuse);
$$;
create function pg_temp.sql_responder(p_caso uuid, p_cuerpo text, p_intento text, p_archivos boolean default false)
returns text language sql as $$
  select format('public.portal_caso_responder(%L, %L, %L, %L)',
    p_caso, p_cuerpo, case when p_intento is null then null else pg_temp.id(p_intento) end, p_archivos);
$$;
create function pg_temp.sql_mensaje(p_cuerpo text, p_intento text) returns text language sql as $$
  select format('public.portal_post_message(%L, %L::uuid)', p_cuerpo, pg_temp.id(p_intento));
$$;
create function pg_temp.espejo(p_tenant text, p_conv bigint, p_status text) returns void language sql as $$
  insert into public.chatwoot_conversations (tenant_id, conversation_id, inbox_id, status, source_updated_at)
  values (pg_temp.id(p_tenant), p_conv, 9, p_status, 1)
  on conflict (tenant_id, conversation_id) do update set status = excluded.status;
$$;
create function pg_temp.estado(p_tenant text, p_conv bigint) returns text language sql as $$
  select pg_temp.como('service_role', null, format(
    '(select r.resultado || ''/'' || coalesce(r.estado, ''-'') from public.chatwoot_portal_estado_hilo(%L, %s) r)',
    pg_temp.id(p_tenant), p_conv));
$$;
-- plpgsql y no sql: sin la 0574 la columna no existe, y el control rojo tiene que caer en la
-- primera aserción, no al crear este ayudante.
create function pg_temp.casos() returns bigint language plpgsql as $$
begin
  return (select count(*) from public.client_claims where case_title is not null);
end;
$$;
create function pg_temp.mensajes() returns bigint language sql as $$
  select count(*) from public.conversation_messages;
$$;

-- ── §1 · La estructura ──────────────────────────────────────────────────────
do $estructura$
begin
  perform pg_temp.assert_true(exists (
    select 1 from pg_attribute a where a.attrelid = 'public.client_claims'::regclass and a.attname = 'case_title'
      and a.atttypid = 'text'::regtype and not a.attnotnull and not a.attisdropped
  ), 'existe client_claims.case_title, texto y nulo permitido');
  perform pg_temp.assert_true((
    select count(*) = 2 from pg_attribute a where a.attrelid = 'public.conversations'::regclass
      and ((a.attname = 'case_claim_id' and a.atttypid = 'uuid'::regtype)
        or (a.attname = 'last_resolved_at' and a.atttypid = 'timestamptz'::regtype))
      and not a.attnotnull and not a.attisdropped
  ), 'conversations tiene case_claim_id y last_resolved_at, nulos');
  perform pg_temp.assert_true(
    pg_get_indexdef('public.conversations_client_channel_live_idx'::regclass)
      like 'CREATE UNIQUE INDEX %(tenant_id, client_id, channel) WHERE ((deleted_at IS NULL) AND (case_claim_id IS NULL))',
    'el índice de un hilo vivo por cliente y canal vale solo para los hilos sin caso');
  perform pg_temp.assert_true(
    pg_get_indexdef('public.conversations_case_claim_uidx'::regclass) like 'CREATE UNIQUE INDEX %(case_claim_id) WHERE (case_claim_id IS NOT NULL)',
    'case_claim_id es único cuando no es nulo');
  perform pg_temp.assert_true((
    select c.confrelid = 'public.client_claims'::regclass and c.confdeltype = 'a'
    from pg_constraint c where c.conname = 'conversations_case_claim_id_fkey'
  ), 'case_claim_id apunta a client_claims y no borra en cascada');

  -- El título: nulo o de 3 a 120.
  perform pg_temp.assert_true(pg_temp.choque(format('update public.client_claims set case_title = %L where id = %L', 'ab', pg_temp.id('viejo')))
    = '23514 client_claims_case_title_largo', 'un título de 2 caracteres no entra en la tabla');
  perform pg_temp.assert_true(pg_temp.choque(format('update public.client_claims set case_title = %L where id = %L', '  ab  ', pg_temp.id('viejo')))
    = '23514 client_claims_case_title_largo', 'los espacios no cuentan para el mínimo');
  perform pg_temp.assert_true(pg_temp.choque(format('update public.client_claims set case_title = %L where id = %L', repeat('x', 121), pg_temp.id('viejo')))
    = '23514 client_claims_case_title_largo', 'un título de 121 caracteres no entra en la tabla');
  perform pg_temp.assert_true(pg_temp.choque(format('update public.client_claims set case_title = %L where id = %L', 'abc', pg_temp.id('viejo'))) = 'ok'
    and pg_temp.choque(format('update public.client_claims set case_title = %L where id = %L', repeat('x', 120), pg_temp.id('viejo'))) = 'ok'
    and pg_temp.choque(format('update public.client_claims set case_title = null where id = %L', pg_temp.id('viejo'))) = 'ok',
    'entran 3, 120 y nulo');

  -- El interruptor: en el catálogo y sembrado apagado en los dos tenants.
  perform pg_temp.assert_true((select count(*) = 25 from public.feature_flag_catalog())
    and (select not c.enabled from public.feature_flag_catalog() c where c.key = 'soporte_casos')
    and (select count(*) = 24 from public.feature_flag_catalog() c join antes a on a.firma = 'feature_flag_catalog()' where c.key <> 'soporte_casos'),
    'el catálogo tiene 25 flags, con soporte_casos apagado y los 24 de antes');
  perform pg_temp.assert_true((
    select count(*) = 2 and bool_and(not f.enabled) from public.feature_flags f where f.key = 'soporte_casos'
  ), 'soporte_casos quedó sembrado apagado en cada tenant');
  perform pg_temp.assert_true((
    select count(*) = 23 from public.feature_flags f where f.tenant_id = pg_temp.id('T1') and f.key not in ('soporte_casos', 'chatwoot_portal')
  ), 'los flags de antes siguen ahí');

  -- El depósito.
  perform pg_temp.assert_true((
    select not b.public and b.file_size_limit = 50 * 1024 * 1024
      and b.allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
                                       'application/pdf', 'video/mp4', 'video/quicktime', 'video/webm']
    from storage.buckets b where b.id = 'soporte-adjuntos'
  ), 'el depósito soporte-adjuntos es privado, de 50 MB y con sus nueve tipos');
  perform pg_temp.assert_true(not exists (
    select 1 from pg_policies p where p.schemaname = 'storage'
  ), 'la 0574 no crea ninguna policy de storage');
end;
$estructura$;

-- ── §2 · Con el interruptor apagado nada cambia ─────────────────────────────
do $apagado$
declare v text;
begin
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('Caja rota', 'dano', 'Llegó rota', null, 'i-off'));
  perform pg_temp.assert_true(v = 'ERR SC001 SOPORTE_CASOS_APAGADO', 'apagado: crear un caso rechaza con SC001 (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(pg_temp.id('viejo'), 'hola', 'i-off-2'));
  perform pg_temp.assert_true(v = 'ERR SC001 SOPORTE_CASOS_APAGADO', 'apagado: responder rechaza con SC001 (' || v || ')');
  v := pg_temp.portal('x', 'uA', '(select count(*) from public.portal_casos_listar())');
  perform pg_temp.assert_true(v = 'ERR SC001 SOPORTE_CASOS_APAGADO', 'apagado: listar rechaza con SC001 (' || v || ')');
  perform pg_temp.assert_true(pg_temp.casos() = 0 and not exists (select 1 from public.conversations where case_claim_id is not null),
    'apagado: no se creó ningún caso ni ningún hilo de caso');

  -- El chat abierto, como hoy: la firma con identificador y la vieja.
  v := pg_temp.portal('chat-1', 'uA', pg_temp.sql_mensaje('  primer mensaje  ', 'm-1'));
  perform pg_temp.assert_true((pg_temp.j('chat-1') ->> 'replayed')::boolean = false, 'apagado: el chat abierto recibe el mensaje (' || v || ')');
  perform pg_temp.assert_true((
    select count(*) = 1 and bool_and(m.body = 'primer mensaje' and m.direction = 'in' and m.author_name = 'Cliente A'
      and m.external_msg_id = 'portal:' || pg_temp.id('A') || ':' || pg_temp.id('m-1'))
    from public.conversation_messages m
  ), 'apagado: el mensaje entra normalizado y con su identificador, como en la 0512');
  perform pg_temp.assert_true((
    select count(*) = 1 and bool_and(c.case_claim_id is null and c.unread_count = 1 and c.status = 'abierto' and not c.is_case
      and c.client_id = pg_temp.id('A') and c.last_resolved_at is null)
    from public.conversations c where c.channel = 'portal'
  ), 'apagado: crea el hilo del portal del cliente, sin caso, con un no leído');
  v := pg_temp.portal('chat-1b', 'uA', pg_temp.sql_mensaje('otro texto', 'm-1'));
  perform pg_temp.assert_true((pg_temp.j('chat-1b') ->> 'replayed')::boolean and pg_temp.mensajes() = 1,
    'apagado: el reintento sigue respondiendo repetido y no duplica');
  update public.conversations set status = 'resuelto' where channel = 'portal' and client_id = pg_temp.id('A');
  v := pg_temp.portal('chat-2', 'uA', format('public.portal_post_message(%L)', 'desde la firma vieja'));
  perform pg_temp.assert_true(v = pg_temp.j('chat-1') ->> 'conversation_id' and pg_temp.mensajes() = 2,
    'apagado: la firma vieja escribe en el mismo hilo (' || v || ')');
  perform pg_temp.assert_true((
    select c.status = 'abierto' and c.unread_count = 2 from public.conversations c where c.id = (pg_temp.j('chat-1') ->> 'conversation_id')::uuid
  ), 'apagado: el chat abierto reabre un hilo resuelto sin mirar plazo, como hoy');
  v := pg_temp.portal('x', 'uR', pg_temp.sql_mensaje('bloqueado', 'm-r'));
  perform pg_temp.assert_true(v like 'ERR 42501 %', 'apagado: un vínculo revocado sigue fallando con 42501');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_mensaje('   ', 'm-vacio'));
  perform pg_temp.assert_true(v like 'ERR P0001 %', 'apagado: el cuerpo vacío sigue rechazado');
end;
$apagado$;

-- ── §3 · Encendido: el chat abierto ya no recibe ────────────────────────────
do $chat$
declare v text;
begin
  perform pg_temp.flag('T1', 'soporte_casos', true);

  v := pg_temp.portal('x', 'uA', pg_temp.sql_mensaje('mensaje nuevo', 'm-2'));
  perform pg_temp.assert_true(v = 'ERR SC002 SOPORTE_POR_CASOS', 'encendido: el chat abierto rechaza el mensaje nuevo con SC002 (' || v || ')');
  v := pg_temp.portal('x', 'uA', format('public.portal_post_message(%L)', 'por la firma vieja'));
  perform pg_temp.assert_true(v = 'ERR SC002 SOPORTE_POR_CASOS', 'encendido: la firma vieja también rechaza con SC002 (' || v || ')');
  perform pg_temp.assert_true(pg_temp.mensajes() = 2, 'encendido: los mensajes rechazados no se escriben');
  v := pg_temp.portal('chat-1c', 'uA', pg_temp.sql_mensaje('primer mensaje', 'm-1'));
  perform pg_temp.assert_true((pg_temp.j('chat-1c') ->> 'replayed')::boolean,
    'encendido: el reintento de un mensaje que ya había entrado sigue respondiendo repetido (' || v || ')');
  -- El interruptor es por tenant: T2 sigue con su chat.
  v := pg_temp.portal('chat-z', 'uZ', pg_temp.sql_mensaje('desde el otro tenant', 'm-z'));
  perform pg_temp.assert_true((pg_temp.j('chat-z') ->> 'replayed')::boolean = false, 'el interruptor de un tenant no apaga el chat de otro (' || v || ')');
end;
$chat$;

-- ── §4 · Crear un caso ──────────────────────────────────────────────────────
do $crear$
declare
  v       text;
  v_caso  uuid;
  v_hilo  uuid;
  v_anio  text := to_char(now(), 'YYYY');
begin
  v := pg_temp.portal('c1', 'uA', pg_temp.sql_crear('   Caja   rota en la   entrega ', 'dano', '  Llegó una caja rota.  ', 'sA', 'i-1'));
  perform pg_temp.assert_true(left(v, 3) <> 'ERR' and (pg_temp.j('c1') ->> 'replayed')::boolean = false, 'el cliente crea un caso (' || v || ')');
  v_caso := (pg_temp.j('c1') ->> 'claim_id')::uuid;
  v_hilo := (pg_temp.j('c1') ->> 'conversation_id')::uuid;

  perform pg_temp.assert_true(pg_temp.j('c1') ->> 'claim_code' ~ ('^RC-' || v_anio || '-\d{3}$')
    and pg_temp.j('c1') ->> 'claim_code' = 'RC-' || v_anio || '-001',
    'el caso recibe el número RC-AAAA-NNN del año, el primero libre');
  perform pg_temp.assert_true((
    select k.tenant_id = pg_temp.id('T1') and k.client_id = pg_temp.id('A') and k.client_markbox = 'DTD-SA'
      and k.client_name = 'Cliente A' and k.case_title = 'Caja rota en la entrega' and k.claim_type = 'dano'
      and k.description = 'Llegó una caja rota.' and k.claim_code = pg_temp.j('c1') ->> 'claim_code'
    from public.client_claims k where k.id = v_caso
  ), 'el reclamo queda con el cliente y el tenant de la sesión, y con el título y la descripción limpios');
  perform pg_temp.assert_true((
    select k.status = 'reportado' and k.amount_usd = 0 and not k.insured and k.source = 'portal'
      and k.created_by = pg_temp.id('uA') and k.client_request_id = pg_temp.id('i-1')
    from public.client_claims k where k.id = v_caso
  ), 'el estado, el monto, el seguro y el origen los fija la función: reportado, 0, sin seguro, portal');
  perform pg_temp.assert_true((
    select k.shipment_id = pg_temp.id('sA') and k.shipment_code = 'S-SINT-0001' from public.client_claims k where k.id = v_caso
  ), 'un embarque del propio cliente queda vinculado, con su código');
  perform pg_temp.assert_true((
    select c.tenant_id = pg_temp.id('T1') and c.client_id = pg_temp.id('A') and c.channel = 'portal' and c.is_case
      and c.case_claim_id = v_caso and c.status = 'abierto' and c.deleted_at is null and c.ref is not null
      and c.subject = (pg_temp.j('c1') ->> 'claim_code') || ' · Caja rota en la entrega'
    from public.conversations c where c.id = v_hilo
  ), 'el caso tiene su hilo: del portal, is_case, con case_claim_id y «código · título»');
  perform pg_temp.assert_true((
    select m.id = (pg_temp.j('c1') ->> 'message_id')::uuid and m.direction = 'in' and m.body = 'Llegó una caja rota.'
      and m.author_name = 'Cliente A' and m.tenant_id = pg_temp.id('T1')
      and m.external_msg_id = 'portal:' || pg_temp.id('A') || ':' || pg_temp.id('i-1')
    from public.conversation_messages m where m.conversation_id = v_hilo and m.direction = 'in'
  ), 'el primer mensaje es del cliente, con la descripción y el identificador del intento');

  -- El acuse.
  perform pg_temp.assert_true((
    select count(*) = 1 and bool_and(m.author_name = 'DTD Cargo' and m.author_user_id is null
      and m.external_msg_id = 'acuse:' || v_caso
      and m.body = 'Recibimos tu caso. Este es tu número de caso: ' || (pg_temp.j('c1') ->> 'claim_code') || '. Nuestro equipo ya lo tiene y te respondemos aquí mismo en horario de oficina. Te avisamos cuando haya respuesta.')
    from public.conversation_messages m where m.conversation_id = v_hilo and m.direction = 'out'
  ), 'el acuse queda como mensaje del sistema: «DTD Cargo», sin usuario, acuse:<caso>, con el texto fijo y el número puesto');
  perform pg_temp.assert_true((
    select a.sent_at > e.sent_at and a.sent_at - e.sent_at <= interval '1 second'
    from public.conversation_messages a, public.conversation_messages e
    where a.conversation_id = v_hilo and a.direction = 'out' and e.conversation_id = v_hilo and e.direction = 'in'
  ), 'el acuse va un instante después del mensaje del cliente');
  perform pg_temp.assert_true((
    select c.unread_count = 1 and c.last_message_at = (select e.sent_at from public.conversation_messages e where e.conversation_id = v_hilo and e.direction = 'in')
    from public.conversations c where c.id = v_hilo
  ), 'el acuse no baja el no leído ni mueve la fecha del último mensaje');

  -- El candado del correlativo se tomó (una sola conexión: no se puede probar que serialice).
  perform pg_temp.assert_true(exists (
    select 1 from pg_locks l
    where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.objsubid = 2
      and l.classid::bigint = (hashtext('soporte_casos')::bigint & 4294967295)
      and l.objid::bigint = (hashtext(pg_temp.id('T1')::text)::bigint & 4294967295)
  ), 'crear un caso toma el candado del tenant');

  -- El reintento: el mismo caso, sin nada nuevo, aunque el formulario llegue distinto.
  v := pg_temp.portal('c1r', 'uA', pg_temp.sql_crear('Otro título', 'otro', 'Otra descripción', null, 'i-1', false));
  perform pg_temp.assert_true((pg_temp.j('c1r') ->> 'replayed')::boolean
    and pg_temp.j('c1r') - 'replayed' = pg_temp.j('c1') - 'replayed',
    'el reintento devuelve el mismo caso, hilo y mensaje, con replayed (' || v || ')');
  perform pg_temp.assert_true(pg_temp.casos() = 1 and (select count(*) = 1 from public.conversations where case_claim_id is not null)
    and (select count(*) = 2 from public.conversation_messages where conversation_id = v_hilo)
    and (select case_title = 'Caja rota en la entrega' from public.client_claims where id = v_caso),
    'el reintento no crea otro caso, otro hilo ni otro mensaje, y no cambia el primero');

  -- Otro caso del mismo cliente: otro hilo. El embarque de otro cliente se ignora; sin acuse.
  v := pg_temp.portal('c2', 'uA', pg_temp.sql_crear('Faltan dos cajas', 'faltante', 'No llegaron dos cajas.', 'sB', 'i-2', false));
  perform pg_temp.assert_true((pg_temp.j('c2') ->> 'replayed')::boolean = false
    and pg_temp.j('c2') ->> 'claim_code' = 'RC-' || v_anio || '-002'
    and pg_temp.j('c2') ->> 'conversation_id' <> pg_temp.j('c1') ->> 'conversation_id',
    'el segundo caso del mismo cliente tiene el número siguiente y su propio hilo (' || v || ')');
  perform pg_temp.assert_true((
    select k.shipment_id is null and k.shipment_code is null from public.client_claims k where k.id = (pg_temp.j('c2') ->> 'claim_id')::uuid
  ), 'el embarque de otro cliente del mismo tenant se ignora');
  perform pg_temp.assert_true((
    select count(*) = 1 and bool_and(m.direction = 'in') from public.conversation_messages m
    where m.conversation_id = (pg_temp.j('c2') ->> 'conversation_id')::uuid
  ), 'con p_acuse falso, el hilo nace solo con el mensaje del cliente');
  v := pg_temp.portal('c3', 'uA', pg_temp.sql_crear('Entrega tardía', 'retraso', 'Llegó tarde.', 'sZ', 'i-3', null));
  perform pg_temp.assert_true((
    select k.shipment_id is null from public.client_claims k where k.id = (pg_temp.j('c3') ->> 'claim_id')::uuid
  ), 'el embarque de otro tenant con el mismo Shipping Mark se ignora (' || v || ')');
  perform pg_temp.assert_true((
    select count(*) = 2 and count(*) filter (where m.direction = 'out' and m.author_name = 'DTD Cargo') = 1
    from public.conversation_messages m where m.conversation_id = (pg_temp.j('c3') ->> 'conversation_id')::uuid
  ), 'con p_acuse nulo el acuse va');
  v := pg_temp.portal('c4', 'uA', pg_temp.sql_crear('Otro asunto', 'otro', 'Otra cosa.', 'sX', 'i-4'));
  perform pg_temp.assert_true((
    select k.shipment_id is null from public.client_claims k where k.id = (pg_temp.j('c4') ->> 'claim_id')::uuid
  ), 'un embarque propio pero borrado se ignora (' || v || ')');

  -- Varios hilos de caso y el hilo sin caso, todos vivos; pero no dos hilos SIN caso.
  perform pg_temp.assert_true((
    select count(*) filter (where c.case_claim_id is not null) = 4 and count(*) filter (where c.case_claim_id is null) = 1
    from public.conversations c
    where c.client_id = pg_temp.id('A') and c.channel = 'portal' and c.deleted_at is null
  ), 'el cliente tiene cuatro hilos de caso y su hilo sin caso, todos vivos');
  perform pg_temp.assert_true(pg_temp.choque(format(
    'insert into public.conversations (tenant_id, client_id, channel) values (%L, %L, ''portal'')', pg_temp.id('T1'), pg_temp.id('A')))
    = '23505 conversations_client_channel_live_idx', 'el índice sigue impidiendo dos hilos vivos sin caso por cliente y canal');
  perform pg_temp.assert_true(pg_temp.choque(format(
    'insert into public.conversations (tenant_id, client_id, channel, case_claim_id) values (%L, %L, ''portal'', %L)', pg_temp.id('T1'), pg_temp.id('A'), v_caso))
    = '23505 conversations_case_claim_uidx', 'un caso no tiene dos hilos');
  perform pg_temp.assert_true(pg_temp.choque(format(
    'update public.conversations set deleted_at = now() where id = %L', v_hilo)) = 'ok'
    and pg_temp.choque(format(
    'insert into public.conversations (tenant_id, client_id, channel, case_claim_id) values (%L, %L, ''portal'', %L)', pg_temp.id('T1'), pg_temp.id('A'), v_caso))
    = '23505 conversations_case_claim_uidx'
    and pg_temp.choque(format('update public.conversations set deleted_at = null where id = %L', v_hilo)) = 'ok',
    'ni archivando el primero: un hilo por caso, siempre');
end;
$crear$;

-- ── §5 · Lo que crear un caso rechaza ───────────────────────────────────────
do $rechazos$
declare
  v       text;
  v_antes bigint := (select count(*) from public.client_claims);
  v_hilos bigint := (select count(*) from public.conversations);
  v_msgs  bigint := pg_temp.mensajes();
begin
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('ab', 'dano', 'Texto', null, 'r-1'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_TITULO_INVALIDO', 'un título de 2 caracteres se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('  a    b  ', 'dano', 'Texto', null, 'r-1'));
  perform pg_temp.assert_true(left(v, 3) <> 'ERR', 'un título de 3 caracteres con espacios de más entra, limpio (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('   a   ', 'dano', 'Texto', null, 'r-2'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_TITULO_INVALIDO', 'los espacios no cuentan para el mínimo del título (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear(repeat('x', 121), 'dano', 'Texto', null, 'r-3'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_TITULO_INVALIDO', 'un título de 121 caracteres se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear(null, 'dano', 'Texto', null, 'r-4'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_TITULO_INVALIDO', 'sin título se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('Título válido', 'pagado', 'Texto', null, 'r-5'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_TIPO_INVALIDO', 'un tipo que no existe se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('Título válido', 'dano', '   ', null, 'r-6'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_DESCRIPCION_INVALIDA', 'sin descripción se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('Título válido', 'dano', repeat('x', 2001), null, 'r-7'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_DESCRIPCION_INVALIDA', 'una descripción de 2001 caracteres se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, null));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_SIN_INTENTO', 'sin identificador del intento se rechaza (' || v || ')');
  -- Todo o nada: el identificador «m-1» ya lo usó un mensaje del chat de este cliente, así que el
  -- primer mensaje choca DESPUÉS de crear el reclamo y el hilo. Tiene que deshacerlo todo.
  v := pg_temp.portal('x', 'uA', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'm-1'));
  perform pg_temp.assert_true(v like 'ERR 23505 %conversation_messages_external_idx%', 'un fallo después de crear el reclamo y el hilo sale como error (' || v || ')');
  perform pg_temp.assert_true((select count(*) from public.client_claims) = v_antes + 1
    and (select count(*) from public.conversations) = v_hilos + 1 and pg_temp.mensajes() = v_msgs + 2,
    'todo o nada: los rechazos no dejan reclamo, hilo ni mensaje (solo entró el título de 3 caracteres, con su acuse)');
  -- El texto del acuse no lo pone quien llama: el parámetro es un sí o un no.
  v := pg_temp.portal('x', 'uA', format('public.portal_caso_crear(%L, %L, %L, null, %L, %L)',
    'Título válido', 'dano', 'Texto', pg_temp.id('r-8'), 'Te devolvemos todo el dinero'));
  perform pg_temp.assert_true(v like 'ERR 22P02 %', 'un texto en lugar del sí o no del acuse se rechaza (' || v || ')');
  perform pg_temp.assert_true(not exists (select 1 from public.conversation_messages m where m.body like '%devolvemos%')
    and (select count(*) from public.client_claims) = v_antes + 1,
    'y no queda ningún mensaje con un texto puesto por quien llama');
  perform pg_temp.assert_true((select case_title = 'a b' from public.client_claims where client_request_id = pg_temp.id('r-1')),
    'el título guarda un solo espacio entre palabras');

  -- Quién no puede.
  v := pg_temp.portal('x', 'uR', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-9'));
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'un vínculo revocado no crea casos (' || v || ')');
  v := pg_temp.portal('x', 'CO', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-10'));
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'alguien del equipo no es un cliente del portal (' || v || ')');
  -- Una ficha sin Shipping Mark: el caso se guarda y se lista por él, así que nacería invisible.
  v := pg_temp.portal('x', 'uM', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-m'));
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'una ficha sin Shipping Mark no crea casos (' || v || ')');
  v := pg_temp.portal('x', 'uM', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-m'));
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'y su reintento responde lo mismo, sin chocar (' || v || ')');
  v := pg_temp.portal('x', 'uM', '(select count(*) from public.portal_casos_listar())');
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'ni lista (' || v || ')');
  v := pg_temp.portal('x', null, pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-11'));
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'sin sesión no se crea nada (' || v || ')');
  v := pg_temp.como('anon', 'uA', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-12'));
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'anon no ejecuta portal_caso_crear (' || v || ')');
  v := pg_temp.como('service_role', 'uA', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-13'));
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'la credencial de servicio no ejecuta portal_caso_crear (' || v || ')');
  -- El interruptor es por tenant: el cliente de T2 sigue sin casos.
  v := pg_temp.portal('x', 'uZ', pg_temp.sql_crear('Título válido', 'dano', 'Texto', null, 'r-14'));
  perform pg_temp.assert_true(v = 'ERR SC001 SOPORTE_CASOS_APAGADO', 'en un tenant con el interruptor apagado no se crean casos (' || v || ')');
  perform pg_temp.assert_true((select count(*) from public.client_claims) = v_antes + 1, 'ninguno de ellos creó nada');
end;
$rechazos$;

-- ── §6 · Responder, y el aislamiento entre clientes y tenants ───────────────
do $responder$
declare
  v       text;
  v_caso  uuid := (pg_temp.j('c1') ->> 'claim_id')::uuid;
  v_hilo  uuid := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_msgs  bigint;
begin
  v := pg_temp.portal('r1', 'uA', pg_temp.sql_responder(v_caso, '  Adjunto más detalles.  ', 'p-1'));
  perform pg_temp.assert_true((pg_temp.j('r1') ->> 'replayed')::boolean = false and (pg_temp.j('r1') ->> 'reabierto')::boolean = false
    and pg_temp.j('r1') ->> 'conversation_id' = v_hilo::text, 'el cliente responde en su caso (' || v || ')');
  perform pg_temp.assert_true((
    select m.direction = 'in' and m.body = 'Adjunto más detalles.' and m.conversation_id = v_hilo and m.author_name = 'Cliente A'
      and m.external_msg_id = 'portal:' || pg_temp.id('A') || ':' || pg_temp.id('p-1')
    from public.conversation_messages m where m.id = (pg_temp.j('r1') ->> 'message_id')::uuid
  ), 'la respuesta entra en el hilo del caso, como mensaje del cliente');
  perform pg_temp.assert_true((select c.unread_count = 2 and c.status = 'abierto' from public.conversations c where c.id = v_hilo),
    'la respuesta suma un no leído');

  v := pg_temp.portal('r1r', 'uA', pg_temp.sql_responder(v_caso, 'Texto cambiado', 'p-1'));
  perform pg_temp.assert_true((pg_temp.j('r1r') ->> 'replayed')::boolean
    and pg_temp.j('r1r') ->> 'message_id' = pg_temp.j('r1') ->> 'message_id'
    and (select c.unread_count = 2 from public.conversations c where c.id = v_hilo),
    'el reintento de una respuesta devuelve la misma, sin sumar (' || v || ')');

  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, '   ', 'p-2'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_MENSAJE_VACIO', 'un mensaje sin texto y sin archivos se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, null, 'p-2', null));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_MENSAJE_VACIO', 'p_con_archivos nulo es sin archivos (' || v || ')');
  v := pg_temp.portal('r2', 'uA', pg_temp.sql_responder(v_caso, '   ', 'p-2', true));
  perform pg_temp.assert_true((
    select m.body = '' and m.direction = 'in' from public.conversation_messages m where m.id = (pg_temp.j('r2') ->> 'message_id')::uuid
  ), 'un mensaje sin texto entra si lleva archivos (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, repeat('x', 4001), 'p-3'));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_MENSAJE_LARGO', 'un mensaje de 4001 caracteres se rechaza (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, 'Texto', null));
  perform pg_temp.assert_true(v = 'ERR 22023 CASO_SIN_INTENTO', 'responder sin identificador del intento se rechaza (' || v || ')');

  -- Otro cliente del mismo tenant, el de otro tenant (mismo Shipping Mark) y un caso que no existe:
  -- la misma respuesta, y nada escrito.
  v_msgs := pg_temp.mensajes();
  v := pg_temp.portal('x', 'uB', pg_temp.sql_responder(v_caso, 'Me meto en un caso ajeno', 'p-b'));
  perform pg_temp.assert_true(v = 'ERR SC004 CASO_NO_ENCONTRADO', 'otro cliente del mismo tenant no responde en un caso ajeno (' || v || ')');
  v := pg_temp.portal('x', 'uZ', pg_temp.sql_responder(v_caso, 'Desde otro tenant', 'p-z'));
  perform pg_temp.assert_true(v = 'ERR SC001 SOPORTE_CASOS_APAGADO', 'el cliente de otro tenant, con su interruptor apagado, no pasa (' || v || ')');
  perform pg_temp.flag('T2', 'soporte_casos', true);
  v := pg_temp.portal('x', 'uZ', pg_temp.sql_responder(v_caso, 'Desde otro tenant', 'p-z'));
  perform pg_temp.assert_true(v = 'ERR SC004 CASO_NO_ENCONTRADO', 'el cliente de otro tenant con el mismo Shipping Mark no responde en un caso ajeno (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(pg_temp.id('no-existe'), 'Nada', 'p-n'));
  perform pg_temp.assert_true(v = 'ERR SC004 CASO_NO_ENCONTRADO', 'un caso que no existe responde igual que uno ajeno (' || v || ')');
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(pg_temp.id('viejo'), 'Al reclamo viejo', 'p-v'));
  perform pg_temp.assert_true(v = 'ERR SC004 CASO_NO_ENCONTRADO', 'un reclamo sin hilo no recibe respuestas (' || v || ')');
  v := pg_temp.portal('x', 'uR', pg_temp.sql_responder(v_caso, 'Revocado', 'p-r'));
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'un vínculo revocado no responde (' || v || ')');
  v := pg_temp.como('anon', 'uA', pg_temp.sql_responder(v_caso, 'Anon', 'p-a'));
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'anon no ejecuta portal_caso_responder (' || v || ')');
  perform pg_temp.assert_true(pg_temp.mensajes() = v_msgs, 'ninguno de ellos escribió un mensaje');

  -- Un hilo archivado o un reclamo borrado no reciben respuestas.
  update public.conversations set deleted_at = now() where id = v_hilo;
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, 'Al archivado', 'p-arch'));
  perform pg_temp.assert_true(v = 'ERR SC004 CASO_NO_ENCONTRADO', 'un caso con el hilo archivado no recibe respuestas (' || v || ')');
  update public.conversations set deleted_at = null where id = v_hilo;
  update public.client_claims set deleted_at = now() where id = v_caso;
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, 'Al borrado', 'p-borr'));
  perform pg_temp.assert_true(v = 'ERR SC004 CASO_NO_ENCONTRADO', 'un caso borrado no recibe respuestas (' || v || ')');
  update public.client_claims set deleted_at = null where id = v_caso;

  -- Ver: la lista de cada quien, con su sesión.
  v := pg_temp.portal('x', 'uB', '(select count(*) from public.portal_casos_listar())');
  perform pg_temp.assert_true(v = '0', 'otro cliente del mismo tenant no ve ningún caso ajeno en su lista (' || v || ')');
  v := pg_temp.portal('x', 'uZ', '(select count(*) from public.portal_casos_listar())');
  perform pg_temp.assert_true(v = '0', 'el cliente de otro tenant con el mismo Shipping Mark no ve ningún caso ajeno (' || v || ')');
  v := pg_temp.portal('x', 'CO', '(select count(*) from public.portal_casos_listar())');
  perform pg_temp.assert_true(v like 'ERR 42501 No autorizado%', 'alguien del equipo no lista casos del portal (' || v || ')');
  v := pg_temp.como('anon', 'uA', '(select count(*) from public.portal_casos_listar())');
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'anon no ejecuta portal_casos_listar (' || v || ')');
  perform pg_temp.flag('T2', 'soporte_casos', false);

  -- Ver, directo sobre las tablas (lo que alcanza PostgREST y Realtime con la sesión del portal).
  v := pg_temp.portal('x', 'uB', format('(select count(*) from public.conversation_messages where conversation_id = %L)', v_hilo));
  perform pg_temp.assert_true(v = '0', 'otro cliente no lee los mensajes de un caso ajeno (' || v || ')');
  v := pg_temp.portal('x', 'uZ', format('(select count(*) from public.conversation_messages where conversation_id = %L)', v_hilo));
  perform pg_temp.assert_true(v = '0', 'el cliente de otro tenant no lee los mensajes de un caso ajeno (' || v || ')');
  v := pg_temp.portal('x', 'uB', '(select count(*) from public.conversations where case_claim_id is not null)');
  perform pg_temp.assert_true(v = '0', 'otro cliente no lee los hilos de caso (' || v || ')');
  v := pg_temp.portal('x', 'uA', format('(select count(*) from public.conversation_messages where conversation_id = %L)', v_hilo));
  perform pg_temp.assert_true(v = '4', 'el dueño sí lee los mensajes de su caso, para el tiempo real (' || v || ')');
end;
$responder$;

-- ── §7 · La lista y el estado derivado ──────────────────────────────────────
do $listar$
declare
  v       text;
  v_caso  uuid := (pg_temp.j('c1') ->> 'claim_id')::uuid;
  v_hilo  uuid := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_fila  jsonb;
begin
  v := pg_temp.portal('lista', 'uA', '(select jsonb_agg(to_jsonb(l)) from public.portal_casos_listar() l)');
  perform pg_temp.assert_true(jsonb_array_length(pg_temp.j('lista')) = 6,
    'el cliente ve sus cinco casos y su reclamo anterior (' || left(v, 80) || ')');

  select e into v_fila from jsonb_array_elements(pg_temp.j('lista')) e where e ->> 'claim_id' = v_caso::text;
  perform pg_temp.assert_true(v_fila ->> 'claim_code' = pg_temp.j('c1') ->> 'claim_code' and v_fila ->> 'title' = 'Caja rota en la entrega'
    and v_fila ->> 'claim_type' = 'dano' and v_fila ->> 'claim_status' = 'reportado'
    and v_fila ->> 'conversation_id' = v_hilo::text and v_fila ->> 'hilo_estado' = 'abierto' and v_fila ->> 'resolved_at' is null,
    'la lista trae el número, el título, el tipo, el estado del reclamo y el del hilo');
  perform pg_temp.assert_true(v_fila ->> 'ultimo_mensaje_dir' = 'in' and (v_fila ->> 'equipo_respondio')::boolean = false
    and (v_fila ->> 'ultimo_mensaje_at')::timestamptz = (select max(m.sent_at) from public.conversation_messages m where m.conversation_id = v_hilo and m.direction = 'in'),
    'con solo el acuse, el equipo no ha respondido y el último mensaje es del cliente');

  -- Un caso recién creado CON acuse: el acuse es el mensaje más nuevo del hilo y aun así no cuenta.
  v := pg_temp.portal('c5', 'uA', pg_temp.sql_crear('Con acuse', 'otro', 'Texto.', null, 'i-5'));
  perform pg_temp.assert_true((
    select m.body = 'Recibimos tu caso. Este es tu número de caso: ' || (pg_temp.j('c5') ->> 'claim_code') || '. Nuestro equipo ya lo tiene y te respondemos aquí mismo en horario de oficina. Te avisamos cuando haya respuesta.' and pg_temp.j('c5') ->> 'claim_code' <> pg_temp.j('c1') ->> 'claim_code'
    from public.conversation_messages m where m.external_msg_id = 'acuse:' || (pg_temp.j('c5') ->> 'claim_id')
  ), 'cada acuse lleva el número de su propio caso');
  v := pg_temp.portal('lista', 'uA', '(select jsonb_agg(to_jsonb(l)) from public.portal_casos_listar() l)');
  select e into v_fila from jsonb_array_elements(pg_temp.j('lista')) e where e ->> 'claim_id' = pg_temp.j('c5') ->> 'claim_id';
  perform pg_temp.assert_true(v_fila ->> 'ultimo_mensaje_dir' = 'in' and (v_fila ->> 'equipo_respondio')::boolean = false,
    'el acuse, aunque sea el más nuevo, no es el último movimiento ni una respuesta del equipo');

  -- El reclamo anterior a los casos: sin hilo.
  select e into v_fila from jsonb_array_elements(pg_temp.j('lista')) e where e ->> 'claim_id' = pg_temp.id('viejo')::text;
  perform pg_temp.assert_true(v_fila ->> 'title' is null and v_fila ->> 'conversation_id' is null and v_fila ->> 'hilo_estado' is null
    and v_fila ->> 'ultimo_mensaje_at' is null and (v_fila ->> 'equipo_respondio')::boolean = false,
    'un reclamo anterior a los casos sale sin título y sin hilo');

  -- Una respuesta de verdad del equipo (la vuelta de la 0520) sí cuenta. Todo el contrato corre en
  -- una transacción, así que los mensajes tienen la misma hora: se llevan una hora atrás para que la
  -- respuesta del agente sea de verdad la más nueva.
  update public.conversation_messages set sent_at = sent_at - interval '1 hour';
  perform pg_temp.flag('T1', 'chatwoot_portal', true);
  insert into public.chatwoot_portal_hilos (conversation_id, tenant_id, chatwoot_conversation_id) values (v_hilo, pg_temp.id('T1'), 500);
  v := pg_temp.como('service_role', null, format(
    '(select r.resultado from public.chatwoot_portal_respuesta(%L, 500, 9001, %L, now(), null) r)', pg_temp.id('T1'), 'Ya lo estamos revisando.'));
  perform pg_temp.assert_true(v = 'insertado', 'la respuesta del agente entra en el hilo del caso (' || v || ')');
  v := pg_temp.portal('lista', 'uA', '(select jsonb_agg(to_jsonb(l)) from public.portal_casos_listar() l)');
  select e into v_fila from jsonb_array_elements(pg_temp.j('lista')) e where e ->> 'claim_id' = v_caso::text;
  perform pg_temp.assert_true(v_fila ->> 'ultimo_mensaje_dir' = 'out' and (v_fila ->> 'equipo_respondio')::boolean,
    'después de una respuesta del agente, el equipo respondió y el último mensaje es suyo');
  perform pg_temp.assert_true(pg_temp.j('lista') -> 0 ->> 'claim_id' = v_caso::text,
    'la lista va por el último movimiento, el más reciente primero');
  -- La respuesta del agente no se le cruza a otro caso del mismo cliente.
  perform pg_temp.assert_true((
    select count(*) = 0 from public.conversation_messages m
    where m.direction = 'out' and m.external_msg_id like 'chatwoot:%' and m.conversation_id <> v_hilo
  ), 'la respuesta del agente queda solo en el hilo de su caso');
end;
$listar$;

-- ── §8 · El cierre y la regla de los 7 días ─────────────────────────────────
do $plazo$
declare
  v       text;
  v_caso  uuid := (pg_temp.j('c1') ->> 'claim_id')::uuid;
  v_hilo  uuid := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_chat  uuid := (pg_temp.j('chat-1') ->> 'conversation_id')::uuid;
  v_sello timestamptz;
  v_msgs  bigint;
begin
  perform pg_temp.assert_true((select last_resolved_at is null from public.conversations where id = v_hilo), 'un caso abierto no tiene fecha de cierre');

  -- Chatwoot resuelve: el hilo queda resuelto y con la hora.
  perform pg_temp.espejo('T1', 500, 'resolved');
  perform pg_temp.assert_true(pg_temp.estado('T1', 500) = 'actualizado/resuelto', 'resolver en Chatwoot cierra el caso');
  perform pg_temp.assert_true((
    select c.status = 'resuelto' and c.last_resolved_at = now() from public.conversations c where c.id = v_hilo
  ), 'al pasar a resuelto queda sellado last_resolved_at');
  perform pg_temp.assert_true(pg_temp.estado('T1', 500) = 'igual/resuelto', 'el mismo estado otra vez no escribe');

  -- Día 6: entra y reabre. La fecha del cierre no se borra.
  update public.conversations set last_resolved_at = now() - interval '6 days' where id = v_hilo;
  v := pg_temp.portal('d6', 'uA', pg_temp.sql_responder(v_caso, 'Sigue pasando.', 'p-d6'));
  perform pg_temp.assert_true((pg_temp.j('d6') ->> 'reabierto')::boolean and (pg_temp.j('d6') ->> 'replayed')::boolean = false,
    'a los 6 días la respuesta entra y dice que reabrió (' || v || ')');
  perform pg_temp.assert_true((
    select c.status = 'abierto' and c.last_resolved_at = now() - interval '6 days' from public.conversations c where c.id = v_hilo
  ), 'el caso queda abierto y conserva cuándo se cerró');

  -- Chatwoot lo mueve sin resolver: la fecha sigue. Al resolver otra vez, se sella de nuevo.
  perform pg_temp.espejo('T1', 500, 'pending');
  perform pg_temp.assert_true(pg_temp.estado('T1', 500) = 'actualizado/pendiente', 'Chatwoot lo deja en seguimiento');
  perform pg_temp.assert_true((select c.last_resolved_at = now() - interval '6 days' from public.conversations c where c.id = v_hilo),
    'salir de resuelto no borra last_resolved_at');
  perform pg_temp.espejo('T1', 500, 'resolved');
  perform pg_temp.assert_true(pg_temp.estado('T1', 500) = 'actualizado/resuelto', 'el equipo cierra otra vez un caso reabierto');
  perform pg_temp.assert_true((select c.last_resolved_at = now() from public.conversations c where c.id = v_hilo),
    'la fecha de cierre es la del cierre nuevo');

  -- Justo 7 días: todavía entra. Un segundo más: ya no.
  update public.conversations set last_resolved_at = now() - interval '7 days' where id = v_hilo;
  v := pg_temp.portal('d7', 'uA', pg_temp.sql_responder(v_caso, 'Justo a tiempo.', 'p-d7'));
  perform pg_temp.assert_true((pg_temp.j('d7') ->> 'reabierto')::boolean, 'a los 7 días justos todavía entra (' || v || ')');
  update public.conversations set status = 'resuelto' where id = v_hilo;
  update public.conversations set last_resolved_at = now() - interval '7 days 1 second' where id = v_hilo;
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, 'Un segundo tarde.', 'p-d7s'));
  perform pg_temp.assert_true(v = 'ERR SC003 CASO_CERRADO_FUERA_DE_PLAZO', 'un segundo después de los 7 días ya no entra (' || v || ')');

  -- Día 8: no entra, y no cambia nada.
  update public.conversations set last_resolved_at = now() - interval '8 days' where id = v_hilo;
  v_msgs := pg_temp.mensajes();
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, 'Ya es tarde.', 'p-d8'));
  perform pg_temp.assert_true(v = 'ERR SC003 CASO_CERRADO_FUERA_DE_PLAZO', 'a los 8 días la respuesta se rechaza con SC003 (' || v || ')');
  perform pg_temp.assert_true(pg_temp.mensajes() = v_msgs
    and (select c.status = 'resuelto' and c.last_resolved_at = now() - interval '8 days' from public.conversations c where c.id = v_hilo),
    'fuera de plazo no se escribe el mensaje ni se reabre el caso');
  -- Un mensaje que ya había entrado sigue respondiendo «repetido» aunque el plazo haya vencido.
  v := pg_temp.portal('d6r', 'uA', pg_temp.sql_responder(v_caso, 'Sigue pasando.', 'p-d6'));
  perform pg_temp.assert_true((pg_temp.j('d6r') ->> 'replayed')::boolean and pg_temp.j('d6r') ->> 'message_id' = pg_temp.j('d6') ->> 'message_id',
    'el reintento de un mensaje ya aceptado no se vuelve un error por llegar tarde (' || v || ')');
  -- Un resuelto sin sello se reabre: no hay fecha que pruebe que venció.
  update public.conversations set last_resolved_at = null where id = v_hilo;
  v := pg_temp.portal('dn', 'uA', pg_temp.sql_responder(v_caso, 'Sin sello.', 'p-dn'));
  perform pg_temp.assert_true((pg_temp.j('dn') ->> 'reabierto')::boolean, 'un caso resuelto sin fecha de cierre se reabre (' || v || ')');
  -- En seguimiento (pendiente) la respuesta entra y no cambia el estado.
  update public.conversations set status = 'pendiente' where id = v_hilo;
  v := pg_temp.portal('dp', 'uA', pg_temp.sql_responder(v_caso, 'Dato extra.', 'p-dp'));
  perform pg_temp.assert_true((pg_temp.j('dp') ->> 'reabierto')::boolean = false
    and (select c.status = 'pendiente' from public.conversations c where c.id = v_hilo),
    'en un caso en seguimiento la respuesta entra sin cambiar el estado (' || v || ')');

  -- El sello es de los hilos de caso: el del chat de antes se resuelve sin sello.
  insert into public.chatwoot_portal_hilos (conversation_id, tenant_id, chatwoot_conversation_id) values (v_chat, pg_temp.id('T1'), 501);
  perform pg_temp.espejo('T1', 501, 'resolved');
  perform pg_temp.assert_true(pg_temp.estado('T1', 501) = 'actualizado/resuelto', 'el hilo sin caso también se resuelve desde Chatwoot');
  perform pg_temp.assert_true((select c.status = 'resuelto' and c.last_resolved_at is null from public.conversations c where c.id = v_chat),
    'el hilo sin caso no lleva sello de cierre');
  -- Con chatwoot_portal apagado, el estado sigue sin tocar nada.
  perform pg_temp.flag('T1', 'chatwoot_portal', false);
  perform pg_temp.espejo('T1', 500, 'resolved');
  select last_resolved_at into v_sello from public.conversations where id = v_hilo;
  perform pg_temp.assert_true(pg_temp.estado('T1', 500) = 'apagado/-', 'con chatwoot_portal apagado el estado responde apagado');
  perform pg_temp.assert_true((select c.status = 'pendiente' and c.last_resolved_at is not distinct from v_sello from public.conversations c where c.id = v_hilo),
    'con chatwoot_portal apagado el estado no toca el hilo ni su fecha');

  -- Con chatwoot_portal apagado el equipo cierra desde Studio, directo (PostgREST): también sella.
  update public.conversations set last_resolved_at = now() - interval '30 days' where id = v_hilo;
  v := pg_temp.directo('authenticated', 'AD', format('update public.conversations set status = %L where id = %L', 'resuelto', v_hilo));
  perform pg_temp.assert_true(v = 'ok' and (select c.status = 'resuelto' and c.last_resolved_at = now() from public.conversations c where c.id = v_hilo),
    'cerrar el caso por update directo sella last_resolved_at (' || v || ')');
  -- Poner resuelto sobre resuelto no mueve el sello.
  update public.conversations set last_resolved_at = now() - interval '2 days' where id = v_hilo;
  v := pg_temp.directo('authenticated', 'AD', format('update public.conversations set status = %L where id = %L', 'resuelto', v_hilo));
  perform pg_temp.assert_true(v = 'ok' and (select c.last_resolved_at = now() - interval '2 days' from public.conversations c where c.id = v_hilo),
    'resuelto sobre resuelto no mueve el sello (' || v || ')');
  -- Reabrir por update directo no lo borra; el segundo cierre lo actualiza.
  v := pg_temp.directo('authenticated', 'AD', format('update public.conversations set status = %L where id = %L', 'abierto', v_hilo));
  perform pg_temp.assert_true(v = 'ok' and (select c.status = 'abierto' and c.last_resolved_at = now() - interval '2 days' from public.conversations c where c.id = v_hilo),
    'reabrir por update directo no borra el sello (' || v || ')');
  v := pg_temp.directo('authenticated', 'AD', format('update public.conversations set status = %L where id = %L', 'resuelto', v_hilo));
  perform pg_temp.assert_true(v = 'ok' and (select c.last_resolved_at = now() from public.conversations c where c.id = v_hilo),
    'el segundo cierre actualiza el sello (' || v || ')');
  -- Y la regla de los 7 días lee ese sello: cerrado desde Studio hace 8 días, no entra.
  update public.conversations set last_resolved_at = now() - interval '8 days' where id = v_hilo;
  v := pg_temp.portal('x', 'uA', pg_temp.sql_responder(v_caso, 'Tarde, cerrado desde Studio.', 'p-studio'));
  perform pg_temp.assert_true(v = 'ERR SC003 CASO_CERRADO_FUERA_DE_PLAZO', 'un caso cerrado desde Studio hace 8 días tampoco se reabre (' || v || ')');
  update public.conversations set status = 'pendiente' where id = v_hilo;
  perform pg_temp.flag('T1', 'chatwoot_portal', true);
end;
$plazo$;

-- ── §9 · La cola de la ida: el acuse no sale a Chatwoot ─────────────────────
do $cola$
declare
  v_hilo   uuid := (pg_temp.j('c5') ->> 'conversation_id')::uuid;
  v_t1     uuid := pg_temp.id('T1');
  v_a      uuid := pg_temp.id('A');
  v_acuse  uuid;
  v_tomado record;
  v_ids    uuid[] := '{}';
  v_vuelta integer := 0;
  v_ok     boolean;
begin
  select m.id into v_acuse from public.conversation_messages m
  where m.conversation_id = v_hilo and m.external_msg_id = 'acuse:' || (pg_temp.j('c5') ->> 'claim_id');

  -- La configuración real: soporte_casos y chatwoot_portal encendidos a la vez. Con chatwoot_portal
  -- encendido la guarda de la 0521 no deja que authenticated escriba salientes ni cree hilos del
  -- portal; la función (security definer) tiene que pasar igual, con su acuse.
  perform pg_temp.assert_true((
    select count(*) = 2 and bool_and(ff.enabled) from public.feature_flags ff
    where ff.tenant_id = pg_temp.id('T1') and ff.key in ('soporte_casos', 'chatwoot_portal')
  ), 'los dos interruptores están encendidos');
  perform pg_temp.portal('c6', 'uA', pg_temp.sql_crear('Con Chatwoot encendido', 'otro', 'Texto.', null, 'i-6'));
  perform pg_temp.assert_true((pg_temp.j('c6') ->> 'replayed')::boolean = false and (
    select count(*) = 2 and count(*) filter (where m.direction = 'out' and m.author_name = 'DTD Cargo') = 1
    from public.conversation_messages m where m.conversation_id = (pg_temp.j('c6') ->> 'conversation_id')::uuid
  ), 'con chatwoot_portal encendido se crea el caso, con su hilo, su mensaje y su acuse');
  perform pg_temp.portal('r6', 'uA', pg_temp.sql_responder((pg_temp.j('c6') ->> 'claim_id')::uuid, 'Sigo aquí.', 'p-6'));
  perform pg_temp.assert_true((pg_temp.j('r6') ->> 'replayed')::boolean = false, 'y el cliente responde en él');
  insert into public.chatwoot_portal_estado (tenant_id, corte) values (pg_temp.id('T1'), now() - interval '1 day')
  on conflict (tenant_id) do update set corte = excluded.corte;

  -- Se vacía la cola del hilo: tomar, marcar enviado, y otra vez, hasta que no dé nada.
  loop
    v_vuelta := v_vuelta + 1;
    set local role service_role;
    select t.mensaje_id, t.intento, t.cuerpo into v_tomado
    from public.chatwoot_portal_tomar(v_t1, 20, v_hilo) t;
    reset role;
    exit when v_tomado.mensaje_id is null or v_vuelta > 5;
    v_ids := v_ids || v_tomado.mensaje_id;
    set local role service_role;
    perform public.chatwoot_portal_marcar(v_t1, v_tomado.mensaje_id, v_tomado.intento, true, 7000 + v_vuelta);
    reset role;
  end loop;
  perform pg_temp.assert_true(v_ids = array[(pg_temp.j('c5') ->> 'message_id')::uuid],
    'la cola toma del hilo del caso el mensaje del cliente y nada más');
  perform pg_temp.assert_true(v_acuse is not null and not (v_acuse = any (v_ids))
    and not exists (select 1 from public.chatwoot_portal_salida s where s.message_id = v_acuse),
    'el acuse nunca entra a la cola de Chatwoot');
  -- Dos casos del mismo cliente: cada hilo da su mensaje, y la ficha tiene un solo contacto.
  set local role service_role;
  select count(*) = count(distinct t.hilo_id) and count(*) >= 2 and count(distinct t.identificador) = 1 into v_ok
  from public.chatwoot_portal_tomar(v_t1, 20, null) t
  join public.conversations c on c.id = t.hilo_id
  where c.client_id = v_a;
  reset role;
  perform pg_temp.assert_true(v_ok, 'con varios hilos por cliente la cola da uno por hilo, todos con el mismo identificador de contacto');
  perform pg_temp.assert_true((select count(*) = 1 from public.chatwoot_portal_contactos k where k.client_id = pg_temp.id('A')),
    'un contacto por ficha, aunque tenga varios casos');
end;
$cola$;

-- ── §10 · Los archivos: quién los lee y qué entra ───────────────────────────
do $archivos$
declare
  v       text;
  v_hilo  uuid := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_msg   uuid := (pg_temp.j('c1') ->> 'message_id')::uuid;
  v_msg2  uuid := (pg_temp.j('r2') ->> 'message_id')::uuid;
  v_msgz  uuid;
  v_base  text := pg_temp.id('T1')::text || '/' || (pg_temp.j('c1') ->> 'conversation_id') || '/' || (pg_temp.j('c1') ->> 'message_id') || '/';
  v_ins   text := 'insert into public.conversation_message_attachments (tenant_id, message_id, storage_path, file_name, content_type, size_bytes, kind, origin, chatwoot_attachment_id) values (%L, %L, %L, %L, %L, %s, %L, %L, %s)';
begin
  select m.id into v_msgz from public.conversation_messages m
  where m.conversation_id = (pg_temp.j('chat-z') ->> 'conversation_id')::uuid limit 1;

  -- El servidor registra una foto y un PDF del mensaje del cliente.
  v := pg_temp.directo('service_role', null, format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'a.jpg', 'foto.jpg', 'image/jpeg', 10485760, 'foto', 'portal', 'null'));
  perform pg_temp.assert_true(v = 'ok', 'el servidor registra una foto de 10 MB (' || v || ')');
  v := pg_temp.directo('service_role', null, format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'b.pdf', 'doc.pdf', 'application/pdf', 2048, 'documento', 'chatwoot', '41'));
  perform pg_temp.assert_true(v = 'ok', 'el servidor registra un PDF que vino de Chatwoot (' || v || ')');

  -- Quién lee.
  v := pg_temp.como('anon', null, '(select count(*) from public.conversation_message_attachments)');
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'anon no lee la tabla de archivos (' || v || ')');
  v := pg_temp.como('authenticated', 'C2', '(select count(*) from public.conversation_message_attachments)');
  perform pg_temp.assert_true(v = '0', 'alguien del equipo de otro tenant no lee ningún archivo (' || v || ')');
  v := pg_temp.como('authenticated', 'OP', '(select count(*) from public.conversation_message_attachments)');
  perform pg_temp.assert_true(v = '0', 'alguien del equipo sin Conversaciones no lee ningún archivo (' || v || ')');
  v := pg_temp.como('authenticated', 'CO', '(select count(*) from public.conversation_message_attachments)');
  perform pg_temp.assert_true(v = '2', 'el equipo del tenant con Conversaciones lee los archivos (' || v || ')');
  v := pg_temp.como('authenticated', 'uA', '(select count(*) from public.conversation_message_attachments)');
  perform pg_temp.assert_true(v = '0', 'el cliente del portal no lee la tabla directo, ni lo suyo (' || v || ')');
  v := pg_temp.como('authenticated', 'uB', '(select count(*) from public.conversation_message_attachments)');
  perform pg_temp.assert_true(v = '0', 'otro cliente del portal tampoco (' || v || ')');
  v := pg_temp.como('authenticated', null, '(select count(*) from public.conversation_message_attachments)');
  perform pg_temp.assert_true(v = '0', 'authenticated sin sesión no lee nada (' || v || ')');

  -- Quién escribe: solo el servidor.
  v := pg_temp.directo('authenticated', 'AD', format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'c.jpg', 'c.jpg', 'image/jpeg', 10, 'foto', 'portal', 'null'));
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'ni el admin del tenant registra archivos directo (' || v || ')');
  v := pg_temp.directo('authenticated', 'AD', 'update public.conversation_message_attachments set purged_at = now()');
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'ni los marca como vencidos (' || v || ')');
  v := pg_temp.directo('authenticated', 'AD', 'delete from public.conversation_message_attachments');
  perform pg_temp.assert_true(v like 'ERR 42501 permission denied%', 'ni los borra (' || v || ')');
  perform pg_temp.assert_true((
    select count(*) = 2 and count(*) filter (where p.cmd = 'SELECT' and p.roles = array['authenticated']::name[]) = 1
      and count(*) filter (where p.cmd = 'ALL' and p.roles = array['service_role']::name[]) = 1
    from pg_policies p where p.schemaname = 'public' and p.tablename = 'conversation_message_attachments'
  ), 'la tabla tiene dos policies: lectura del equipo y todo para el servidor');

  -- Qué entra (spec §4.3).
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'a.jpg', 'otra.jpg', 'image/jpeg', 10, 'foto', 'portal', 'null'))
    = '23505 conversation_message_attachments_storage_path_key', 'la ruta del depósito es única');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'd.pdf', 'd.pdf', 'application/pdf', 10, 'documento', 'chatwoot', '41'))
    = '23505 conversation_message_attachments_chatwoot_uidx', 'un adjunto de Chatwoot se registra una sola vez por tenant');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, pg_temp.id('T2')::text || '/x/y/e.jpg', 'e.jpg', 'image/jpeg', 10, 'foto', 'portal', 'null'))
    = '23514 conversation_message_attachments_ruta_del_tenant', 'la ruta tiene que empezar por el tenant de la fila');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'f.jpg', 'f.jpg', 'image/jpeg', 10485761, 'foto', 'portal', 'null'))
    = '23514 conversation_message_attachments_clase', 'una foto de más de 10 MB no entra');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'g.pdf', 'g.pdf', 'application/pdf', 10, 'foto', 'portal', 'null'))
    = '23514 conversation_message_attachments_clase', 'un PDF no entra como foto');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'h.exe', 'h.exe', 'application/x-msdownload', 10, 'documento', 'portal', 'null'))
    = '23514 conversation_message_attachments_clase', 'un tipo que no está en la lista no entra');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'i.mp4', 'i.mp4', 'video/mp4', 52428801, 'video', 'portal', 'null'))
    = '23514 conversation_message_attachments_clase', 'un video de más de 50 MB no entra');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'j.jpg', 'j.jpg', 'image/jpeg', 10, 'foto', 'studio', 'null'))
    = '23514 conversation_message_attachments_origin_check', 'el origen es portal o chatwoot');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T2'), v_msg, pg_temp.id('T2')::text || '/x/y/k.jpg', 'k.jpg', 'image/jpeg', 10, 'foto', 'portal', 'null'))
    = '23514 El archivo no es del mismo tenant que su mensaje.', 'un archivo no se cuelga de un mensaje de otro tenant');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msgz, v_base || 'l.jpg', 'l.jpg', 'image/jpeg', 10, 'foto', 'portal', 'null'))
    = '23514 El archivo no es del mismo tenant que su mensaje.', 'ni al revés');

  -- Por mensaje: hasta 5, y un solo video.
  perform pg_temp.assert_true(
    pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'v1.mp4', 'v1.mp4', 'video/mp4', 52428800, 'video', 'portal', 'null')) = 'ok'
    and pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'v2.mov', 'v2.mov', 'video/quicktime', 10, 'video', 'portal', 'null'))
      = '23514 Un mensaje lleva un solo video.',
    'entra un video de 50 MB y el segundo video del mismo mensaje no');
  perform pg_temp.assert_true(
    pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'n4.webp', 'n4.webp', 'image/webp', 10, 'foto', 'portal', 'null')) = 'ok'
    and pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'n5.heic', 'n5.heic', 'image/heic', 10, 'foto', 'portal', 'null')) = 'ok'
    and pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg, v_base || 'n6.png', 'n6.png', 'image/png', 10, 'foto', 'portal', 'null'))
      = '23514 Un mensaje lleva hasta 5 archivos.',
    'entran cinco archivos en un mensaje y el sexto no');
  perform pg_temp.assert_true(pg_temp.choque(format(v_ins, pg_temp.id('T1'), v_msg2, v_base || 'otro.webm', 'otro.webm', 'video/webm', 10, 'video', 'portal', 'null')) = 'ok',
    'el tope es por mensaje: otro mensaje lleva su propio video');

  -- La purga marca y la fila queda; borrar el mensaje se lleva sus archivos.
  v := pg_temp.directo('service_role', null, format('update public.conversation_message_attachments set purged_at = now() where storage_path = %L', v_base || 'a.jpg'));
  perform pg_temp.assert_true(v = 'ok' and (select count(*) = 1 from public.conversation_message_attachments where purged_at is not null),
    'el servidor marca un archivo como vencido y la fila queda (' || v || ')');
  delete from public.conversation_messages where id = v_msg2;
  perform pg_temp.assert_true(not exists (select 1 from public.conversation_message_attachments where message_id = v_msg2),
    'borrar el mensaje borra las filas de sus archivos');
end;
$archivos$;

-- ── §11 · El vínculo hilo ↔ caso no se fuerza ───────────────────────────────
do $guarda$
declare
  v       text;
  v_caso  uuid := (pg_temp.j('c1') ->> 'claim_id')::uuid;
  v_hilo  uuid := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_chat  uuid := (pg_temp.j('chat-1') ->> 'conversation_id')::uuid;
begin
  -- El equipo, directo: ni lo pone, ni lo cambia, ni lo quita. Sí cambia lo demás.
  v := pg_temp.directo('authenticated', 'AD', format('update public.conversations set case_claim_id = %L where id = %L', pg_temp.id('viejo'), v_chat));
  perform pg_temp.assert_true(v like 'ERR 42501 El hilo de un caso solo lo crea el portal.%', 'el equipo no convierte un hilo en el de un caso (' || v || ')');
  v := pg_temp.directo('authenticated', 'AD', format('update public.conversations set case_claim_id = null where id = %L', v_hilo));
  perform pg_temp.assert_true(v like 'ERR 42501 El hilo de un caso solo lo crea el portal.%', 'el equipo no le quita el caso a un hilo (' || v || ')');
  v := pg_temp.directo('authenticated', 'AD', format(
    'insert into public.conversations (tenant_id, client_id, channel, case_claim_id) values (%L, %L, ''email'', %L)', pg_temp.id('T1'), pg_temp.id('B'), pg_temp.id('viejo')));
  perform pg_temp.assert_true(v like 'ERR 42501 El hilo de un caso solo lo crea el portal.%', 'el equipo no crea un hilo con caso (' || v || ')');
  v := pg_temp.directo('authenticated', 'AD', format('update public.conversations set is_case = false, case_claim_id = case_claim_id where id = %L', v_hilo));
  perform pg_temp.assert_true(v = 'ok' and (select case_claim_id = v_caso from public.conversations where id = v_hilo),
    'escribir el mismo case_claim_id no es un cambio: el equipo sigue editando lo demás (' || v || ')');
  update public.conversations set is_case = true where id = v_hilo;

  -- Para el servidor: el caso tiene que ser del mismo tenant y cliente, y el hilo, del portal.
  perform pg_temp.assert_true(pg_temp.choque(format(
    'insert into public.conversations (tenant_id, client_id, channel, case_claim_id) values (%L, %L, ''portal'', %L)', pg_temp.id('T1'), pg_temp.id('B'), pg_temp.id('viejo')))
    = '23514 El caso no es del mismo tenant y cliente que el hilo.', 'un hilo no lleva el caso de otro cliente');
  perform pg_temp.assert_true(pg_temp.choque(format(
    'insert into public.conversations (tenant_id, client_id, channel, case_claim_id) values (%L, %L, ''portal'', %L)', pg_temp.id('T2'), pg_temp.id('Z'), pg_temp.id('viejo')))
    = '23514 El caso no es del mismo tenant y cliente que el hilo.', 'ni el caso de otro tenant');
  perform pg_temp.assert_true(pg_temp.choque(format(
    'update public.conversations set case_claim_id = %L where id = %L', pg_temp.id('viejo'), pg_temp.id('hE')))
    = '23514 conversations_caso_es_portal', 'un hilo de correo no es el de un caso');
  perform pg_temp.assert_true(pg_temp.choque(format('delete from public.client_claims where id = %L', v_caso))
    like '23503 %', 'un reclamo con hilo no se borra físico');
end;
$guarda$;

-- ── §12 · El chat abierto nunca escribe en el hilo de un caso ───────────────
do $nunca$
declare
  v       text;
  v_chat  uuid := (pg_temp.j('chat-1') ->> 'conversation_id')::uuid;
  v_nuevo uuid;
begin
  -- Apagado otra vez (una vuelta atrás del interruptor): el cliente tiene hilos de caso vivos y
  -- su chat archivado. El mensaje tiene que abrir un hilo sin caso, no caer en uno de caso.
  perform pg_temp.flag('T1', 'soporte_casos', false);
  update public.conversations set deleted_at = now() where id = v_chat;
  v := pg_temp.portal('n1', 'uA', pg_temp.sql_mensaje('después de apagar', 'm-n1'));
  v_nuevo := (pg_temp.j('n1') ->> 'conversation_id')::uuid;
  perform pg_temp.assert_true((select c.case_claim_id is null and c.id <> v_chat from public.conversations c where c.id = v_nuevo)
    and (select m.conversation_id = v_nuevo from public.conversation_messages m where m.external_msg_id = 'portal:' || pg_temp.id('A') || ':' || pg_temp.id('m-n1')),
    'la firma con identificador abre un hilo sin caso y no escribe en uno de caso (' || v || ')');
  update public.conversations set deleted_at = now() where id = v_nuevo;
  v := pg_temp.portal('n2', 'uA', format('public.portal_post_message(%L)', 'por la firma vieja, apagado'));
  perform pg_temp.assert_true((select c.case_claim_id is null and c.id not in (v_chat, v_nuevo) from public.conversations c where c.id = v::uuid)
    and (select m.conversation_id = v::uuid from public.conversation_messages m where m.body = 'por la firma vieja, apagado'),
    'la firma vieja también (' || v || ')');
  perform pg_temp.assert_true(not exists (
    select 1 from public.conversation_messages m join public.conversations c on c.id = m.conversation_id
    where c.case_claim_id is not null and m.body in ('después de apagar', 'por la firma vieja, apagado')
  ), 'ningún mensaje del chat abierto quedó en el hilo de un caso');
  perform pg_temp.flag('T1', 'soporte_casos', true);
end;
$nunca$;

-- ── §12b · La lista con el hilo archivado ───────────────────────────────────
do $archivado$
declare
  v      text;
  v_fila jsonb;
  v_hilo uuid := (pg_temp.j('c2') ->> 'conversation_id')::uuid;
begin
  update public.conversations set deleted_at = now() where id = v_hilo;
  v := pg_temp.portal('lista-a', 'uA', '(select jsonb_agg(to_jsonb(l)) from public.portal_casos_listar() l)');
  select e into v_fila from jsonb_array_elements(pg_temp.j('lista-a')) e where e ->> 'claim_id' = pg_temp.j('c2') ->> 'claim_id';
  perform pg_temp.assert_true(v_fila is not null and v_fila ->> 'conversation_id' is null and v_fila ->> 'hilo_estado' is null
    and v_fila ->> 'ultimo_mensaje_at' is null and (v_fila ->> 'equipo_respondio')::boolean = false,
    'un caso con el hilo archivado sigue en la lista, sin hilo (como responde portal_caso_responder: no tiene hilo vivo)');
  update public.conversations set deleted_at = null where id = v_hilo;
end;
$archivado$;

-- ── §12c · El correlativo: después del 999 y con un choque ──────────────────
-- En T2, para no mover los números de T1. Un reclamo con el 999 del año, puesto por otro camino.
select pg_temp.flag('T2', 'soporte_casos', true);
insert into public.client_claims (tenant_id, claim_code, client_markbox, claim_type, description)
values (pg_temp.id('T2'), 'RC-' || to_char(now(), 'YYYY') || '-999', 'DTD-OTRO', 'otro', 'El 999 del año');

do $mil$
declare
  v      text;
  v_anio text := to_char(now(), 'YYYY');
begin
  v := pg_temp.portal('k1000', 'uZ', pg_temp.sql_crear('El caso mil', 'otro', 'Texto.', null, 'i-1000'));
  perform pg_temp.assert_true(pg_temp.j('k1000') ->> 'claim_code' = 'RC-' || v_anio || '-1000',
    'después del 999 viene el 1000, entero (' || v || ')');
  v := pg_temp.portal('k1001', 'uZ', pg_temp.sql_crear('El caso mil uno', 'otro', 'Texto.', null, 'i-1001'));
  perform pg_temp.assert_true(pg_temp.j('k1001') ->> 'claim_code' = 'RC-' || v_anio || '-1001',
    'y después el 1001: el correlativo no se queda chocando (' || v || ')');
end;
$mil$;

-- El choque: otro camino toma el mismo código justo cuando la función inserta. Con una sola conexión
-- se arma con un trigger del contrato, que la primera vez inserta un reclamo con ese código. El
-- insert de la función choca (23505 en la restricción del código), deshace el intento y vuelve a
-- mirar. La secuencia no se deshace: cuenta cuántas veces se intentó.
create temporary sequence choque_seq;
create function pg_temp.roba_codigo() returns trigger language plpgsql as $$
begin
  if nextval('pg_temp.choque_seq') = 1 then
    insert into public.client_claims (tenant_id, claim_code, client_markbox, claim_type, description)
    values (new.tenant_id, new.claim_code, 'DTD-OTRO', 'otro', 'Tomado por otro camino');
  end if;
  return new;
end;
$$;
create trigger zz_roba_codigo before insert on public.client_claims
  for each row execute function pg_temp.roba_codigo();

do $choque$
declare
  v      text;
  v_anio text := to_char(now(), 'YYYY');
begin
  v := pg_temp.portal('kchoque', 'uZ', pg_temp.sql_crear('Con choque de código', 'otro', 'Texto.', null, 'i-choque'));
  perform pg_temp.assert_true((pg_temp.j('kchoque') ->> 'replayed')::boolean = false
    and pg_temp.j('kchoque') ->> 'claim_code' = 'RC-' || v_anio || '-1002',
    'si otro camino toma el código, la función vuelve a intentar y crea el caso (' || v || ')');
  perform pg_temp.assert_true(currval('pg_temp.choque_seq') = 3,
    'el primer intento chocó de verdad: el robo, su propio insert y el reintento');
  perform pg_temp.assert_true((
    select count(*) = 1 from public.conversations c where c.case_claim_id = (pg_temp.j('kchoque') ->> 'claim_id')::uuid
  ) and (select count(*) = 1 from public.client_claims k where k.client_request_id = pg_temp.id('i-choque')),
    'el intento que chocó no dejó nada: un caso y un hilo');
end;
$choque$;
drop trigger zz_roba_codigo on public.client_claims;
select pg_temp.flag('T2', 'soporte_casos', false);

-- ── §13 · Acceso ────────────────────────────────────────────────────────────
do $acceso$
declare v_firma text;
begin
  foreach v_firma in array array[
    'public.portal_caso_crear(text, text, text, uuid, uuid, boolean)',
    'public.portal_caso_responder(uuid, text, uuid, boolean)',
    'public.portal_casos_listar()'] loop
    perform pg_temp.assert_true(
      not has_function_privilege('anon', v_firma, 'EXECUTE') and has_function_privilege('authenticated', v_firma, 'EXECUTE')
      and not has_function_privilege('service_role', v_firma, 'EXECUTE')
      and not exists (
        select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where p.oid = to_regprocedure(v_firma) and a.grantee = 0 and a.privilege_type = 'EXECUTE'),
      'solo de authenticated: ' || v_firma);
    perform pg_temp.assert_true((select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
      where p.oid = to_regprocedure(v_firma)), 'security definer con search_path vacío: ' || v_firma);
  end loop;
  foreach v_firma in array array[
    'public.soporte_casos_principal()',
    'public.conversations_caso_guarda()',
    'public.conversations_sello_cierre()',
    'public.conversation_message_attachments_coherente()'] loop
    perform pg_temp.assert_true(
      not has_function_privilege('anon', v_firma, 'EXECUTE') and not has_function_privilege('authenticated', v_firma, 'EXECUTE')
      and not has_function_privilege('service_role', v_firma, 'EXECUTE'), 'interna, sin EXECUTE para nadie: ' || v_firma);
  end loop;
  perform pg_temp.assert_true(
    pg_temp.como('authenticated', 'uA', '(select o_client_id from public.soporte_casos_principal())') like 'ERR 42501 permission denied%',
    'el cliente del portal no llama directo a la función del principal');
  perform pg_temp.assert_true(
    not has_function_privilege('anon', 'public.portal_post_message(text, uuid)', 'EXECUTE')
    and has_function_privilege('authenticated', 'public.portal_post_message(text, uuid)', 'EXECUTE')
    and has_function_privilege('service_role', 'public.portal_post_message(text, uuid)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.portal_post_message(text)', 'EXECUTE')
    and has_function_privilege('authenticated', 'public.portal_post_message(text)', 'EXECUTE')
    and (select count(*) = 2 from antes a join pg_proc p on p.oid::regprocedure::text = a.firma
         where a.firma like 'portal_post_message%' and p.proacl::text = a.acl and p.proconfig::text = a.config),
    'portal_post_message conserva su acceso y su search_path');
  perform pg_temp.assert_true(
    not has_function_privilege('anon', 'public.chatwoot_portal_estado_hilo(uuid, bigint)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.chatwoot_portal_estado_hilo(uuid, bigint)', 'EXECUTE')
    and has_function_privilege('service_role', 'public.chatwoot_portal_estado_hilo(uuid, bigint)', 'EXECUTE'),
    'chatwoot_portal_estado_hilo sigue siendo solo de service_role');
  perform pg_temp.assert_true((
    select p.prosrc = a.prosrc and obj_description(p.oid, 'pg_proc') = a.comentario
    from antes a join pg_proc p on p.oid::regprocedure::text = a.firma where a.firma like 'chatwoot_portal_estado_hilo%'
  ), 'la 0574 no toca chatwoot_portal_estado_hilo');
  perform pg_temp.assert_true(
    not has_table_privilege('anon', 'public.conversation_message_attachments', 'SELECT')
    and has_table_privilege('authenticated', 'public.conversation_message_attachments', 'SELECT')
    and not has_table_privilege('authenticated', 'public.conversation_message_attachments', 'INSERT')
    and not has_table_privilege('authenticated', 'public.conversation_message_attachments', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.conversation_message_attachments', 'DELETE')
    and (select relrowsecurity from pg_class where oid = 'public.conversation_message_attachments'::regclass),
    'la tabla de archivos: RLS, lectura para authenticated y nada para anon');
end;
$acceso$;

-- ── §14 · El desarme ────────────────────────────────────────────────────────
-- Hay casos, títulos y archivos: el desarme se niega salvo que se acepte la pérdida (la negativa
-- la prueba el envoltorio de Vitest, quitando esta línea).
create temporary table antes_desarme as
select (select count(*) from public.client_claims) as reclamos,
       (select count(*) from public.conversation_messages) as mensajes,
       (select count(*) from public.conversations) as hilos,
       (select count(*) from public.conversations where case_claim_id is not null) as de_caso;
-- Con el interruptor encendido también se niega, y eso no se acepta con nada: se apaga primero.
select pg_temp.flag('T1', 'soporte_casos', false);
set local dtd.desarme_0574_perder_casos = 'si';
\ir ../desarmes/0574_desarme.sql

do $desarme$
declare v text;
begin
  perform pg_temp.assert_true(not exists (
    select 1 from pg_attribute a where not a.attisdropped
      and ((a.attrelid = 'public.client_claims'::regclass and a.attname = 'case_title')
        or (a.attrelid = 'public.conversations'::regclass and a.attname in ('case_claim_id', 'last_resolved_at')))
  ) and to_regclass('public.conversation_message_attachments') is null
    and to_regclass('public.conversations_case_claim_uidx') is null,
    'desarme: no quedan las columnas, la tabla de archivos ni el índice del caso');
  perform pg_temp.assert_true(not exists (
    select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
      and p.proname in ('portal_caso_crear', 'portal_caso_responder', 'portal_casos_listar', 'soporte_casos_principal',
                        'conversations_caso_guarda', 'conversations_sello_cierre', 'conversation_message_attachments_coherente')
  ) and not exists (select 1 from pg_trigger t where t.tgname in ('conversations_caso_guarda', 'conversations_sello_cierre')),
    'desarme: no queda ninguna función ni guarda de la 0574');
  perform pg_temp.assert_true(
    pg_get_indexdef('public.conversations_client_channel_live_idx'::regclass) = (select def from antes_indice),
    'desarme: el índice de un hilo vivo por cliente y canal vuelve a ser el de la 0106');
  perform pg_temp.assert_true((
    select count(*) = 4 from antes a join pg_proc p on p.oid::regprocedure::text = a.firma
    where p.prosrc = a.prosrc and p.proacl::text is not distinct from a.acl and p.proconfig::text is not distinct from a.config
      and obj_description(p.oid, 'pg_proc') = a.comentario
  ), 'desarme: las tres funciones redefinidas vuelven a su cuerpo, acceso y comentario anteriores, y la del estado sigue igual');
  perform pg_temp.assert_true(not exists (select 1 from public.feature_flags where key = 'soporte_casos')
    and (select count(*) = 24 from public.feature_flag_catalog()),
    'desarme: el interruptor sale del catálogo y de los tenants');
  perform pg_temp.assert_true((
    select a.reclamos = (select count(*) from public.client_claims) and a.mensajes = (select count(*) from public.conversation_messages)
      and a.hilos = (select count(*) from public.conversations)
      and a.de_caso > 0 and a.de_caso <= (select count(*) from public.conversations where deleted_at is not null)
    from antes_desarme a
  ), 'desarme: no borra reclamos, hilos ni mensajes; los hilos de caso quedan archivados');
  perform pg_temp.assert_true((
    select count(*) <= 1 from public.conversations c
    where c.client_id = pg_temp.id('A') and c.channel = 'portal' and c.deleted_at is null
  ), 'desarme: el cliente vuelve a tener a lo sumo un hilo vivo del portal');
  perform pg_temp.assert_true(exists (select 1 from storage.buckets where id = 'soporte-adjuntos'),
    'desarme: el depósito no se borra por SQL');
  -- El chat abierto vuelve a recibir, sin interruptor que mirar.
  v := pg_temp.portal('post', 'uA', pg_temp.sql_mensaje('después del desarme', 'm-post'));
  perform pg_temp.assert_true((pg_temp.j('post') ->> 'replayed')::boolean = false, 'desarme: el chat abierto vuelve a recibir mensajes (' || v || ')');
end;
$desarme$;

-- Repetirlo no falla.
\ir ../desarmes/0574_desarme.sql
select pg_temp.assert_true(to_regclass('public.conversation_message_attachments') is null
  and (select count(*) = 24 from public.feature_flag_catalog()), 'desarme: repetirlo no falla ni cambia nada');

select 'TEST 0574 GREEN: ' || currval('pg_temp.assertion_count') || ' aserciones' as resultado;
rollback;
