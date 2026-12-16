\set ON_ERROR_STOP on

-- SDD-0719 (PR D) · contrato de la 0576: Soporte del portal por casos, el puente con Chatwoot.
--
-- Monta la misma base que el contrato de la 0574 (lo mínimo que la cadena da por sentado y, de
-- verdad, 0006, 0007, 0080, 0105, 0106, 0152, 0153, 0217, 0431, 0433, 0512, 0337, 0503, 0504, 0519,
-- 0520 y 0521), más la 0361 (merge_clients vigente) con dobles de las tablas que su cuerpo toca, y
-- aplica la 0574 y la 0576 REALES. Después llama cada función como la llama el servidor de Studio
-- (service_role), el cliente del portal con su sesión y alguien del equipo.
--
-- Lo que este contrato no puede probar: Storage real (storage.objects es un doble con nombre, depósito
-- y fecha), dos sesiones a la vez (el candado del registro de adjuntos se toma, no se prueba la
-- espera) y las tablas reales que merge_clients toca además de clientes, hilos y reclamos.
--
-- CONTROL ROJO: sin la 0576 cae en la primera aserción.
-- Termina siempre en ROLLBACK. Solo ids, nombres y textos sintéticos.
begin;
set local timezone = 'UTC';

do $roles$
begin
  if to_regnamespace('auth') is not null or to_regclass('public.clients') is not null then
    raise exception 'TEST 0576 requiere una base PostgreSQL desechable vacía';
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

-- Doble de Storage: el depósito (0574) y los objetos con su fecha (la purga de la 0576).
create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean not null default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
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
  select md5('0576-sintetico-' || label)::uuid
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

-- La fusión de fichas (0361) y lo que su cuerpo toca: dobles con solo las columnas que lee.
alter table public.clients
  add column if not exists merged_into_client_id uuid,
  add column if not exists address_reference text,
  add column if not exists doc_kind text,
  add column if not exists contact_name text,
  add column if not exists cedula_photo_path text,
  add column if not exists facade_photo_url text,
  add column if not exists avatar_path text,
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists person_id uuid,
  add column if not exists advisor_id uuid,
  add column if not exists kommo_lead_id bigint,
  add column if not exists kommo_contact_id bigint,
  add column if not exists portal_approved_at timestamptz,
  add column if not exists email_marketing_optin_at timestamptz,
  add column if not exists email_optin_source text,
  add column if not exists whatsapp_marketing_optin_at timestamptz;
create table public.client_delivery_addresses (client_id uuid, is_default boolean, deleted_at timestamptz);
create table public.conversation_monthly_digests (client_id uuid);
create table public.client_notification_rules (client_id uuid, tenant_id uuid, trigger_event text);
create table public.client_change_requests (client_id uuid, status text);
create table public.bitacora_meetings (client_id uuid);
create table public.bitacora_tasks (client_id uuid);
create table public.currency_conversions (client_id uuid);
create table public.inspection_reports (client_id uuid);
create table public.supplier_claim_offsets (client_id uuid);
create table public.referrals (referrer_client_id uuid, referred_client_id uuid);
-- Doble de assert_studio_role (SDD-0251): el rol de la sesión tiene que estar en la lista.
create function public.assert_studio_role(p_roles text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.user_tenants ut
    where ut.user_id = (select auth.uid()) and ut.disabled_at is null and ut.role = any (p_roles)
  ) then
    raise exception 'rol no permitido' using errcode = '42501';
  end if;
end;
$$;
\ir ../migrations/0361_merge_clients_conserva_kommo_contact.sql

\ir ../migrations/0574_soporte_casos.sql

-- Lo que el desarme tiene que devolver, guardado antes de la 0576.
create temporary table antes as
select p.oid::regprocedure::text as firma, p.prosrc, p.proacl::text as acl, p.proconfig::text as config,
       obj_description(p.oid, 'pg_proc') as comentario
from pg_proc p
where p.oid in (
  'public.chatwoot_portal_tomar(uuid, integer, uuid)'::regprocedure,
  'public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint)'::regprocedure,
  'public.chatwoot_portal_rezagados(uuid)'::regprocedure,
  'public.merge_clients(uuid, uuid)'::regprocedure,
  'public.chatwoot_portal_estado_hilo(uuid, bigint)'::regprocedure,
  'public.portal_casos_listar()'::regprocedure);

\ir ../migrations/0576_soporte_casos_puente.sql

create temporary sequence assertion_count;
create function pg_temp.assert_true(p_value boolean, p_label text) returns void language plpgsql as $$
begin
  if p_value is distinct from true then raise exception 'TEST 0576: %', p_label; end if;
  perform nextval('pg_temp.assertion_count');
end;
$$;
create function pg_temp.flag(p_tenant text, p_key text, p_on boolean) returns void language sql as $$
  update public.feature_flags set enabled = p_on where tenant_id = pg_temp.id(p_tenant) and key = p_key;
$$;

-- Corre `select (<expresión>)::text` con el rol y la sesión de alguien: devuelve el texto, o
-- «ERR <sqlstate> <mensaje>». p_actor nulo = sin sesión.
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
create function pg_temp.portal(p_clave text, p_actor text, p_expr text) returns text language plpgsql as $$
declare v text := pg_temp.como('authenticated', p_actor, p_expr);
begin
  insert into resultados values (p_clave, v) on conflict (clave) do update set valor = excluded.valor;
  return v;
end;
$$;
create function pg_temp.j(p_clave text) returns jsonb language sql as $$
  select case when valor like 'ERR %' then null else valor::jsonb end from resultados where clave = p_clave;
$$;
create function pg_temp.sql_crear(p_titulo text, p_desc text, p_intento text) returns text language sql as $$
  select format('public.portal_caso_crear(%L, %L, %L, null, %L, true)', p_titulo, 'otro', p_desc, pg_temp.id(p_intento));
$$;
create function pg_temp.sql_responder(p_caso uuid, p_cuerpo text, p_intento text, p_archivos boolean default false)
returns text language sql as $$
  select format('public.portal_caso_responder(%L, %L, %L, %L)', p_caso, p_cuerpo, pg_temp.id(p_intento), p_archivos);
$$;
-- La vuelta, como el servidor: «resultado|acepta|adjuntos_ya|hay mensaje|hay hilo».
create function pg_temp.vuelta(p_conv bigint, p_msg bigint, p_cuerpo text, p_archivos integer) returns text language sql as $$
  select pg_temp.como('service_role', null, format(
    '(select r.resultado || ''|'' || coalesce(r.acepta_archivos::text, ''-'') || ''|'' || coalesce(r.adjuntos_ya::text, ''-'')'
    ' || ''|'' || (r.mensaje_id is not null)::text || ''|'' || (r.hilo_id is not null)::text'
    ' from public.chatwoot_portal_respuesta(%L, %s, %s, %L, now(), null, %s) r)',
    pg_temp.id('T1'), p_conv, p_msg, p_cuerpo, p_archivos));
$$;
-- El registro de un adjunto de Chatwoot, como el servidor.
create function pg_temp.registrar(p_msg bigint, p_adjunto bigint, p_ruta text, p_kind text, p_tipo text, p_peso bigint default 1000)
returns text language sql as $$
  select pg_temp.como('service_role', null, format(
    'public.chatwoot_portal_adjunto_registrar(%L, %s, %s, %L, %L, %L, %s, %L)',
    pg_temp.id('T1'), p_msg, p_adjunto, p_ruta, 'archivo.bin', p_tipo, p_peso, p_kind));
$$;
-- La ruta definitiva de un archivo del mensaje de Chatwoot `p_msg`.
create function pg_temp.ruta_de(p_msg bigint, p_archivo text) returns text language sql as $$
  select m.tenant_id::text || '/' || m.conversation_id::text || '/' || m.id::text || '/' || pg_temp.id(p_archivo)::text || '.jpg'
  from public.conversation_messages m where m.external_msg_id = 'chatwoot:' || p_msg;
$$;
-- Un archivo del portal colgado de un mensaje, como lo registra la PR C.
create function pg_temp.archivo(p_mensaje uuid, p_kind text, p_tipo text, p_creado timestamptz default now())
returns uuid language sql as $$
  insert into public.conversation_message_attachments (tenant_id, message_id, storage_path, file_name, content_type, size_bytes, kind, origin, created_at)
  select m.tenant_id, m.id, m.tenant_id::text || '/' || m.conversation_id::text || '/' || m.id::text || '/' || gen_random_uuid()::text || '.bin',
         'archivo.bin', p_tipo, 1000, p_kind, 'portal', p_creado
  from public.conversation_messages m where m.id = p_mensaje
  returning id;
$$;

-- ── §1 · Firmas y acceso ────────────────────────────────────────────────────
do $acceso$
declare
  v_firma text;
begin
  perform pg_temp.assert_true(to_regprocedure('public.chatwoot_portal_tomar(uuid, integer, uuid)') is null
    and to_regprocedure('public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint)') is null,
    'las firmas viejas de la cola y de la vuelta ya no existen');
  foreach v_firma in array array[
    'public.chatwoot_portal_tomar(uuid, integer, uuid, integer)',
    'public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer)',
    'public.chatwoot_portal_rezagados(uuid)',
    'public.chatwoot_portal_adjunto_registrar(uuid, bigint, bigint, text, text, text, bigint, text)',
    'public.soporte_casos_purgar_vacios(interval, integer)',
    'public.soporte_adjuntos_vencidos(integer)',
    'public.soporte_adjuntos_sellar(uuid[])',
    'public.soporte_adjuntos_por_barrer(integer)',
    'public.soporte_adjuntos_siguen_sobrando(text[])',
    'public.chatwoot_portal_adjunto_fallo(uuid, bigint, text)'
  ] loop
    perform pg_temp.assert_true(
      not has_function_privilege('anon', v_firma, 'EXECUTE')
      and not has_function_privilege('authenticated', v_firma, 'EXECUTE')
      and has_function_privilege('service_role', v_firma, 'EXECUTE'),
      v_firma || ' es solo de service_role');
  end loop;
  perform pg_temp.assert_true(pg_temp.como('authenticated', 'uA', format('public.soporte_casos_purgar_vacios(%L, 10)', '24 hours'))
    like 'ERR 42501 %', 'un cliente del portal no purga mensajes');
  perform pg_temp.assert_true(pg_temp.como('authenticated', 'AD', 'public.soporte_adjuntos_por_barrer(10)')
    like 'ERR 42501 %', 'ni el admin del equipo lista objetos del depósito');
  perform pg_temp.assert_true(
    has_function_privilege('authenticated', 'public.merge_clients(uuid, uuid)', 'EXECUTE')
    and has_function_privilege('service_role', 'public.merge_clients(uuid, uuid)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.merge_clients(uuid, uuid)', 'EXECUTE'),
    'merge_clients conserva su acceso');
  perform pg_temp.assert_true(
    (select c.relrowsecurity from pg_class c where c.oid = 'public.chatwoot_portal_adjunto_intentos'::regclass)
    and not has_table_privilege('anon', 'public.chatwoot_portal_adjunto_intentos', 'SELECT')
    and not has_table_privilege('authenticated', 'public.chatwoot_portal_adjunto_intentos', 'SELECT')
    and has_table_privilege('service_role', 'public.chatwoot_portal_adjunto_intentos', 'INSERT'),
    'los intentos de descarga: RLS y solo service_role');
end;
$acceso$;

-- ── §2 · La cola de la ida ──────────────────────────────────────────────────
-- Los dos interruptores encendidos en T1 y el corte de la cola ayer.
select pg_temp.flag('T1', 'soporte_casos', true);
select pg_temp.flag('T1', 'chatwoot_portal', true);
insert into public.chatwoot_portal_estado (tenant_id, corte) values (pg_temp.id('T1'), now() - interval '1 day')
on conflict (tenant_id) do update set corte = excluded.corte;

create temporary table tomados (n integer, mensaje_id uuid, hilo_id uuid, cuerpo text, intento integer,
  con_archivos boolean, con_video boolean, primero boolean, caso_codigo text, caso_titulo text);
grant select, insert, delete on tomados to service_role;
-- Toma del hilo (o de todo el tenant) y guarda lo tomado; devuelve cuántos.
create function pg_temp.tomar(p_hilo uuid, p_max_videos integer default null, p_limite integer default 20) returns integer language plpgsql as $$
declare v_n integer;
begin
  delete from tomados;
  set local role service_role;
  insert into tomados (n, mensaje_id, hilo_id, cuerpo, intento, con_archivos, con_video, primero, caso_codigo, caso_titulo)
  select row_number() over (), t.mensaje_id, t.hilo_id, t.cuerpo, t.intento, t.con_archivos, t.con_video, t.primero, t.caso_codigo, t.caso_titulo
  from public.chatwoot_portal_tomar(pg_temp.id('T1'), p_limite, p_hilo, p_max_videos) t;
  reset role;
  select count(*) into v_n from tomados;
  return v_n;
end;
$$;
-- Marca enviado todo lo tomado.
create function pg_temp.enviar_tomados() returns void language plpgsql as $$
declare v record;
begin
  for v in select * from tomados loop
    perform public.chatwoot_portal_marcar(pg_temp.id('T1'), v.mensaje_id, v.intento, true, 8000 + v.n);
  end loop;
end;
$$;

do $cola$
declare
  v_hilo    uuid;
  v_caso    uuid;
  v_codigo  text;
  v_vacio   uuid;
  v_texto   uuid;
  v_huerf   uuid;
  v_sigue   uuid;
  v_video   uuid;
  v_rez     record;
  v_chat    uuid;
  v_n       integer;
  v_i       integer;
begin
  perform pg_temp.portal('c1', 'uA', pg_temp.sql_crear('Caja rota', 'La caja llegó abierta.', 'i-c1'));
  v_hilo := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_caso := (pg_temp.j('c1') ->> 'claim_id')::uuid;
  v_codigo := pg_temp.j('c1') ->> 'claim_code';
  perform pg_temp.assert_true(v_hilo is not null, 'el cliente crea un caso con el interruptor encendido');
  -- Todo corre en una transacción y now() no se mueve: cada mensaje recibe su propia hora.
  update public.conversation_messages set sent_at = sent_at - interval '10 minutes' where conversation_id = v_hilo;

  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 1 and (
    select t.cuerpo = 'La caja llegó abierta.' and t.primero and not t.con_archivos and not t.con_video
       and t.caso_codigo = v_codigo and t.caso_titulo = 'Caja rota'
    from tomados t), 'la cola da el primer mensaje del caso con su código, su título y primero');
  perform pg_temp.enviar_tomados();

  -- Un mensaje sin texto que espera sus archivos: la cola no lo toma y el hilo espera.
  perform pg_temp.portal('r1', 'uA', pg_temp.sql_responder(v_caso, '', 'i-r1', true));
  v_vacio := (pg_temp.j('r1') ->> 'message_id')::uuid;
  perform pg_temp.portal('r2', 'uA', pg_temp.sql_responder(v_caso, 'Mando la foto.', 'i-r2'));
  v_texto := (pg_temp.j('r2') ->> 'message_id')::uuid;
  update public.conversation_messages set sent_at = now() - interval '9 minutes' where id = v_vacio;
  update public.conversation_messages set sent_at = now() - interval '8 minutes' where id = v_texto;
  perform pg_temp.assert_true(v_vacio is not null and v_texto is not null, 'el cliente responde sin texto (con archivos) y con texto');
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 0,
    'un mensaje sin texto y sin archivos todavía no sale, y el hilo espera detrás de él');
  perform pg_temp.assert_true(not exists (select 1 from public.chatwoot_portal_salida s where s.message_id in (v_vacio, v_texto)),
    'y nada se reclama mientras espera');

  -- Llegan sus archivos: sale, con archivos y sin ser el primero; después, el de texto.
  perform pg_temp.archivo(v_vacio, 'foto', 'image/jpeg');
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 1 and (
    select t.mensaje_id = v_vacio and t.con_archivos and not t.con_video and not t.primero
       and t.caso_codigo = v_codigo
    from tomados t), 'con sus archivos registrados el mensaje sin texto sale, con con_archivos y sin primero');
  perform pg_temp.enviar_tomados();
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 1 and (select t.mensaje_id = v_texto and not t.con_archivos from tomados t),
    'después sale el de texto, en orden');
  perform pg_temp.enviar_tomados();

  -- Un huérfano: sin texto, sin archivos y con más de 15 min. Se salta y no frena el hilo.
  perform pg_temp.portal('r3', 'uA', pg_temp.sql_responder(v_caso, '', 'i-r3', true));
  v_huerf := (pg_temp.j('r3') ->> 'message_id')::uuid;
  update public.conversation_messages set sent_at = now() - interval '20 minutes' where id = v_huerf;
  perform pg_temp.portal('r4', 'uA', pg_temp.sql_responder(v_caso, 'Sigo esperando.', 'i-r4'));
  v_sigue := (pg_temp.j('r4') ->> 'message_id')::uuid;
  set local role service_role;
  select * into v_rez from public.chatwoot_portal_rezagados(pg_temp.id('T1'));
  reset role;
  perform pg_temp.assert_true(v_rez.sin_llegar = 0, 'un mensaje sin texto y sin archivos no cuenta como rezagado');
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 1 and (select t.mensaje_id = v_sigue from tomados t),
    'un huérfano de más de 15 min se salta y el hilo sigue con el siguiente');
  perform pg_temp.enviar_tomados();
  perform pg_temp.assert_true(not exists (select 1 from public.chatwoot_portal_salida s where s.message_id = v_huerf),
    'el huérfano nunca se reclama');
  -- Un mensaje con texto de más de 15 min sin enviar sí es rezagado.
  perform pg_temp.portal('r5', 'uA', pg_temp.sql_responder(v_caso, 'Hola otra vez.', 'i-r5'));
  update public.conversation_messages set sent_at = now() - interval '16 minutes' where id = (pg_temp.j('r5') ->> 'message_id')::uuid;
  set local role service_role;
  select * into v_rez from public.chatwoot_portal_rezagados(pg_temp.id('T1'));
  reset role;
  perform pg_temp.assert_true(v_rez.sin_llegar = 1, 'un mensaje con texto de más de 15 min sí es rezagado');
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 1, 'y sale');
  perform pg_temp.enviar_tomados();

  -- Un mensaje con video: con p_max_videos = 0 no se reclama; sin tope, sí.
  perform pg_temp.portal('r6', 'uA', pg_temp.sql_responder(v_caso, 'El video.', 'i-r6', true));
  v_video := (pg_temp.j('r6') ->> 'message_id')::uuid;
  perform pg_temp.archivo(v_video, 'video', 'video/mp4');
  v_n := pg_temp.tomar(v_hilo, 0);
  perform pg_temp.assert_true(v_n = 0
    and not exists (select 1 from public.chatwoot_portal_salida s where s.message_id = v_video),
    'con p_max_videos = 0 el mensaje con video no se reclama');
  v_n := pg_temp.tomar(v_hilo, 1);
  perform pg_temp.assert_true(v_n = 1 and (select t.mensaje_id = v_video and t.con_video and t.con_archivos from tomados t),
    'con p_max_videos = 1 sale, con con_video');
  perform pg_temp.enviar_tomados();

  -- Dos casos con video en la misma llamada: con p_max_videos = 1 se reclama uno solo.
  perform pg_temp.portal('c2', 'uA', pg_temp.sql_crear('Otro caso', 'Va con video.', 'i-c2'));
  perform pg_temp.portal('c3', 'uA', pg_temp.sql_crear('Tercer caso', 'También con video.', 'i-c3'));
  perform pg_temp.archivo((pg_temp.j('c2') ->> 'message_id')::uuid, 'video', 'video/mp4');
  perform pg_temp.archivo((pg_temp.j('c3') ->> 'message_id')::uuid, 'video', 'video/webm');
  v_n := pg_temp.tomar(null, 1);
  perform pg_temp.assert_true(v_n = 1 and (select t.con_video from tomados t),
    'con p_max_videos = 1 se reclama un solo mensaje con video por llamada');
  perform pg_temp.enviar_tomados();
  v_n := pg_temp.tomar(null, 1);
  perform pg_temp.assert_true(v_n = 1 and (select t.con_video and t.primero from tomados t),
    'y el otro, en la siguiente');
  perform pg_temp.enviar_tomados();

  -- Un video ya purgado (más de 12 meses) no cuenta para el tope: sale como texto con su marca.
  perform pg_temp.portal('c4', 'uA', pg_temp.sql_crear('Caso con video vencido', 'El video ya venció.', 'i-c4'));
  v_video := pg_temp.archivo((pg_temp.j('c4') ->> 'message_id')::uuid, 'video', 'video/mp4');
  update public.conversation_message_attachments set purged_at = now() where id = v_video;
  v_n := pg_temp.tomar(null, 0);
  perform pg_temp.assert_true(v_n = 1 and (select t.con_archivos and not t.con_video from tomados t),
    'un video ya purgado no cuenta como video: sale aunque el tope sea 0');
  perform pg_temp.enviar_tomados();

  -- El hilo sin caso: sin código ni título.
  perform pg_temp.flag('T1', 'soporte_casos', false);
  perform pg_temp.portal('chat', 'uB', format('public.portal_post_message(%L, %L::uuid)', 'Hola por el chat.', pg_temp.id('i-chat')));
  perform pg_temp.flag('T1', 'soporte_casos', true);
  select c.id into v_chat from public.conversations c
  where c.client_id = pg_temp.id('B') and c.channel = 'portal' and c.case_claim_id is null and c.deleted_at is null;
  v_n := pg_temp.tomar(v_chat);
  perform pg_temp.assert_true(v_n = 1 and (
    select t.caso_codigo is null and t.caso_titulo is null and t.primero and not t.con_archivos from tomados t),
    'el hilo sin caso sale sin código ni título');
  perform pg_temp.enviar_tomados();

  -- Revisión de la #872 (M1): once hilos cuyo mensaje más viejo trae video y uno de texto, más nuevo.
  -- Con el tope de la cola (10) y un video libre, sale un video Y el texto en la misma llamada.
  for v_i in 1..12 loop
    perform pg_temp.portal('cv' || v_i, 'uA', pg_temp.sql_crear('Caso ' || v_i, 'Mensaje ' || v_i, 'i-cv' || v_i));
    update public.conversation_messages set sent_at = now() - interval '30 minutes' + v_i * interval '1 second'
    where conversation_id = (pg_temp.j('cv' || v_i) ->> 'conversation_id')::uuid;
    if v_i <= 11 then
      perform pg_temp.archivo((pg_temp.j('cv' || v_i) ->> 'message_id')::uuid, 'video', 'video/mp4');
    end if;
  end loop;
  v_n := pg_temp.tomar(null, 1, 10);
  perform pg_temp.assert_true(v_n = 2
    and (select count(*) filter (where t.con_video) = 1 and count(*) filter (where not t.con_video) = 1 from tomados t)
    and exists (select 1 from tomados t where t.mensaje_id = (pg_temp.j('cv12') ->> 'message_id')::uuid),
    'con diez hilos de video adelante, el de texto sale en la misma llamada que un video');
  perform pg_temp.enviar_tomados();
  v_n := pg_temp.tomar(null, null, 3);
  perform pg_temp.assert_true(v_n = 3, 'el tope de la cola cuenta lo reclamado');
  perform pg_temp.enviar_tomados();
  loop
    v_n := pg_temp.tomar(null, null, 50);
    exit when v_n = 0;
    perform pg_temp.enviar_tomados();
  end loop;
end;
$cola$;

-- ── §3 · La vuelta y los adjuntos de Chatwoot ───────────────────────────────
do $vuelta$
declare
  v_hilo  uuid := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_chat  uuid;
  v_msg   uuid;
  v       text;
begin
  insert into public.chatwoot_portal_hilos (conversation_id, tenant_id, chatwoot_conversation_id) values (v_hilo, pg_temp.id('T1'), 500);
  select c.id into v_chat from public.conversations c
  where c.client_id = pg_temp.id('B') and c.channel = 'portal' and c.case_claim_id is null and c.deleted_at is null;
  insert into public.chatwoot_portal_hilos (conversation_id, tenant_id, chatwoot_conversation_id) values (v_chat, pg_temp.id('T1'), 501);

  -- Sin texto y sin contar archivos: sin_texto, pero dice que el hilo acepta archivos.
  perform pg_temp.assert_true(pg_temp.vuelta(500, 9001, '', 0) = 'sin_texto|true|-|false|true',
    'sin texto ni archivos da sin_texto y dice que el hilo del caso acepta archivos');
  perform pg_temp.assert_true(not exists (select 1 from public.conversation_messages m where m.external_msg_id = 'chatwoot:9001'),
    'y no escribe nada');
  -- Con archivos entra sin texto.
  perform pg_temp.assert_true(pg_temp.vuelta(500, 9001, '', 1) = 'insertado|true|{}|true|true',
    'sin texto y con archivos entra en el hilo del caso');
  select m.id into v_msg from public.conversation_messages m where m.external_msg_id = 'chatwoot:9001';
  perform pg_temp.assert_true((select m.body = '' and m.direction = 'out' and m.conversation_id = v_hilo
    from public.conversation_messages m where m.id = v_msg), 'como mensaje del equipo, sin texto, en el hilo del caso');

  -- El registro: una vez por adjunto.
  perform pg_temp.assert_true(pg_temp.registrar(9001, 77, pg_temp.ruta_de(9001, 'a77'), 'foto', 'image/jpeg') = 'registrado',
    'el adjunto de Chatwoot queda registrado');
  perform pg_temp.assert_true((select a.origin = 'chatwoot' and a.chatwoot_attachment_id = 77 and a.message_id = v_msg
    from public.conversation_message_attachments a where a.chatwoot_attachment_id = 77), 'con origin chatwoot, su id y su mensaje');
  perform pg_temp.assert_true(pg_temp.registrar(9001, 77, pg_temp.ruta_de(9001, 'a77-bis'), 'foto', 'image/jpeg') = 'ya_estaba',
    'el mismo adjunto otra vez da ya_estaba');
  perform pg_temp.assert_true((select count(*) = 1 from public.conversation_message_attachments a where a.chatwoot_attachment_id = 77),
    'y no se duplica');
  -- El reintento de la respuesta: duplicado, con los adjuntos ya registrados.
  perform pg_temp.assert_true(pg_temp.vuelta(500, 9001, '', 1) = 'duplicado|true|{77}|true|true',
    'el reintento da duplicado con los adjuntos de Chatwoot ya registrados');
  perform pg_temp.assert_true(pg_temp.vuelta(500, 9001, '', 0) = 'duplicado|true|{77}|true|true',
    'el reintento se reconoce antes de mirar el texto');
  perform pg_temp.assert_true(pg_temp.como('service_role', null, format(
    '(select r.cliente_id from public.chatwoot_portal_respuesta(%L, 500, 9001, %L, now(), null, 0) r)', pg_temp.id('T1'), ''))
    = pg_temp.id('A')::text, 'el duplicado devuelve el cliente: el primer archivo guardado en un reintento avisa');
  -- Los intentos de descarga: se suman y se borran al registrar.
  perform pg_temp.assert_true(
    pg_temp.como('service_role', null, format('public.chatwoot_portal_adjunto_fallo(%L, 120, %L)', pg_temp.id('T1'), 'red')) = '1'
    and pg_temp.como('service_role', null, format('public.chatwoot_portal_adjunto_fallo(%L, 120, %L)', pg_temp.id('T1'), 'http_502')) = '2'
    and pg_temp.como('service_role', null, format('public.chatwoot_portal_adjunto_fallo(%L, 120, %L)', pg_temp.id('T1'), 'red')) = '3',
    'cada fallo de descarga suma uno');
  perform pg_temp.assert_true(pg_temp.como('service_role', null, format('public.chatwoot_portal_adjunto_fallo(%L, 120, %L)', pg_temp.id('T1'), 'Con Texto'))
    like 'ERR 22023 %', 'el error de un intento es un código');
  v := pg_temp.vuelta(500, 9005, 'Con foto.', 0);
  perform pg_temp.assert_true(v like 'insertado|%', 'una respuesta con texto para el adjunto con intentos');
  v := pg_temp.registrar(9005, 120, pg_temp.ruta_de(9005, 'a120'), 'foto', 'image/jpeg');
  perform pg_temp.assert_true(v = 'registrado'
    and not exists (select 1 from public.chatwoot_portal_adjunto_intentos i where i.chatwoot_attachment_id = 120),
    'al registrar el adjunto se borran sus intentos');

  -- La ruta tiene que ser la del mensaje.
  v := pg_temp.registrar(9001, 78, pg_temp.id('T1')::text || '/' || v_chat::text || '/' || v_msg::text || '/' || pg_temp.id('x')::text || '.jpg', 'foto', 'image/jpeg');
  perform pg_temp.assert_true(v like 'ERR 22023 %', 'una ruta de otro hilo no se registra');
  v := pg_temp.registrar(9001, 78, pg_temp.id('T2')::text || '/' || v_hilo::text || '/' || v_msg::text || '/' || pg_temp.id('x')::text || '.jpg', 'foto', 'image/jpeg');
  perform pg_temp.assert_true(v like 'ERR 22023 %', 'una ruta de otro tenant no se registra');
  v := pg_temp.registrar(9001, 78, pg_temp.ruta_de(9001, 'x') || '/../otro.jpg', 'foto', 'image/jpeg');
  perform pg_temp.assert_true(v like 'ERR 22023 %', 'una ruta con más carpetas no se registra');
  -- Tipo y peso los corta la tabla.
  v := pg_temp.registrar(9001, 79, pg_temp.ruta_de(9001, 'a79'), 'foto', 'image/jpeg', 10485761);
  perform pg_temp.assert_true(v like 'ERR 23514 %', 'una foto de más de 10 MB no se registra');
  -- Topes del mensaje: 5 archivos, 1 video.
  perform pg_temp.assert_true(pg_temp.registrar(9001, 80, pg_temp.ruta_de(9001, 'a80'), 'video', 'video/mp4') = 'registrado',
    'un video entra');
  perform pg_temp.assert_true(pg_temp.registrar(9001, 81, pg_temp.ruta_de(9001, 'a81'), 'video', 'video/mp4') = 'videos',
    'el segundo video del mensaje no entra y lo dice');
  perform pg_temp.assert_true(pg_temp.registrar(9001, 82, pg_temp.ruta_de(9001, 'a82'), 'foto', 'image/jpeg') = 'registrado'
    and pg_temp.registrar(9001, 83, pg_temp.ruta_de(9001, 'a83'), 'documento', 'application/pdf') = 'registrado'
    and pg_temp.registrar(9001, 84, pg_temp.ruta_de(9001, 'a84'), 'foto', 'image/png') = 'registrado',
    'entran hasta cinco');
  perform pg_temp.assert_true(pg_temp.registrar(9001, 85, pg_temp.ruta_de(9001, 'a85'), 'foto', 'image/png') = 'demasiados',
    'el sexto no entra y lo dice');

  -- Un mensaje del hilo sin caso no recibe archivos.
  perform pg_temp.assert_true(pg_temp.vuelta(501, 9101, '', 1) = 'sin_texto|false|-|false|true',
    'en el hilo sin caso un mensaje sin texto sigue dando sin_texto, aunque traiga archivos');
  perform pg_temp.assert_true(pg_temp.vuelta(501, 9102, 'Respuesta de texto.', 0) = 'insertado|false|{}|true|true',
    'y el texto entra como hoy');
  perform pg_temp.assert_true(pg_temp.registrar(9102, 90, pg_temp.ruta_de(9102, 'a90'), 'foto', 'image/jpeg') = 'sin_mensaje',
    'un adjunto de un mensaje del hilo sin caso no se registra');
  perform pg_temp.assert_true(pg_temp.registrar(9999, 91, pg_temp.ruta_de(9001, 'a91'), 'foto', 'image/jpeg') = 'sin_mensaje',
    'ni el de un mensaje que no existe');

  -- Con soporte_casos apagado, la vuelta es la de hoy.
  perform pg_temp.flag('T1', 'soporte_casos', false);
  perform pg_temp.assert_true(pg_temp.vuelta(500, 9002, '', 1) = 'sin_texto|false|-|false|true',
    'con soporte_casos apagado un mensaje sin texto da sin_texto aunque traiga archivos');
  perform pg_temp.assert_true(pg_temp.vuelta(500, 9003, 'Texto.', 0) = 'insertado|false|{}|true|true',
    'y el texto entra como hoy');
  perform pg_temp.flag('T1', 'soporte_casos', true);
  -- Con chatwoot_portal apagado, nada.
  perform pg_temp.flag('T1', 'chatwoot_portal', false);
  perform pg_temp.assert_true(pg_temp.vuelta(500, 9004, '', 1) = 'apagado|false|-|false|false', 'con chatwoot_portal apagado, apagado');
  perform pg_temp.flag('T1', 'chatwoot_portal', true);
  -- Un hilo archivado sigue dando archivado.
  update public.conversations set deleted_at = now() where id = v_chat;
  perform pg_temp.assert_true(pg_temp.vuelta(501, 9103, 'Hola.', 0) like 'archivado|%', 'un hilo archivado sigue dando archivado');
  update public.conversations set deleted_at = null where id = v_chat;
end;
$vuelta$;

-- ── §4 · La purga ───────────────────────────────────────────────────────────
do $purga$
declare
  v_hilo   uuid := (pg_temp.j('c1') ->> 'conversation_id')::uuid;
  v_chat   uuid;
  v_viejo  uuid;
  v_nuevo  uuid;
  v_conarc uuid;
  v_chatv  uuid;
  v_out    uuid;
  v_a1     uuid;
  v_a2     uuid;
  v_n      integer;
  v_lista  text[];
  v_hu     uuid;
  v_hl     uuid;
  v_actividad timestamptz;
begin
  select c.id into v_chat from public.conversations c
  where c.client_id = pg_temp.id('B') and c.channel = 'portal' and c.case_claim_id is null and c.deleted_at is null;
  -- Mensajes de un caso sin texto: viejo y sin archivos (se va), nuevo (se queda), viejo con archivos
  -- (se queda) y uno del equipo viejo y sin archivos (se va). Uno sin texto en el hilo sin caso (se queda).
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  values (pg_temp.id('T1'), v_hilo, 'in', '', now() - interval '25 hours') returning id into v_viejo;
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  values (pg_temp.id('T1'), v_hilo, 'in', '', now() - interval '2 hours') returning id into v_nuevo;
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  values (pg_temp.id('T1'), v_hilo, 'in', '', now() - interval '4 days') returning id into v_conarc;
  perform pg_temp.archivo(v_conarc, 'documento', 'application/pdf');
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  values (pg_temp.id('T1'), v_hilo, 'out', '  ', now() - interval '26 hours') returning id into v_out;
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  values (pg_temp.id('T1'), v_chat, 'in', '', now() - interval '5 days') returning id into v_chatv;

  perform pg_temp.assert_true(pg_temp.como('service_role', null, format('public.soporte_casos_purgar_vacios(%L, 10)', '30 minutes'))
    like 'ERR 22023 %', 'no se purga con un plazo de menos de 1 h');
  set local role service_role;
  v_n := public.soporte_casos_purgar_vacios();
  reset role;
  perform pg_temp.assert_true(not exists (select 1 from public.conversation_messages m where m.id in (v_viejo, v_out)),
    'se borran los mensajes de un caso sin texto ni archivos de más de 24 h, del cliente y del equipo');
  perform pg_temp.assert_true((select count(*) = 3 from public.conversation_messages m where m.id in (v_nuevo, v_conarc, v_chatv)),
    'se quedan el reciente, el que tiene archivos y el del hilo sin caso');
  perform pg_temp.assert_true(v_n >= 2, 'devuelve cuántos borró');
  -- Los mensajes con adjunto y sin caso son aún más viejos y no consumen el tope.
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  select pg_temp.id('T1'), v_hilo, 'in', '', now() - interval '3 days' from generate_series(1, 2);
  set local role service_role;
  v_n := public.soporte_casos_purgar_vacios('24 hours', 1);
  reset role;
  perform pg_temp.assert_true(v_n = 1 and (select count(*) = 1 from public.conversation_messages m
    where m.conversation_id = v_hilo and m.body = '' and m.sent_at = now() - interval '3 days'),
    'respeta el tope por llamada');

  -- Los archivos de más de 12 meses.
  v_a1 := pg_temp.archivo((pg_temp.j('r2') ->> 'message_id')::uuid, 'foto', 'image/jpeg', now() - interval '13 months');
  v_a2 := pg_temp.archivo((pg_temp.j('r4') ->> 'message_id')::uuid, 'foto', 'image/jpeg', now() - interval '11 months');
  set local role service_role;
  select array_agg(v.adjunto_id::text) into v_lista from public.soporte_adjuntos_vencidos(100) v;
  reset role;
  perform pg_temp.assert_true(v_lista = array[v_a1::text], 'vencidos da solo el archivo de más de 12 meses');
  set local role service_role;
  v_n := public.soporte_adjuntos_sellar(array[v_a1, v_a2]);
  reset role;
  perform pg_temp.assert_true(v_n = 1
    and (select purged_at is not null from public.conversation_message_attachments where id = v_a1)
    and (select purged_at is null from public.conversation_message_attachments where id = v_a2),
    'sellar marca solo el vencido; el de 11 meses queda');
  set local role service_role;
  select count(*)::integer into v_n from public.soporte_adjuntos_vencidos(100);
  reset role;
  perform pg_temp.assert_true(v_n = 0, 'un archivo ya purgado no vuelve a salir');
  perform pg_temp.assert_true(exists (select 1 from public.conversation_messages m where m.id = (pg_temp.j('r2') ->> 'message_id')::uuid),
    'el mensaje del archivo vencido queda');

  -- Los objetos del depósito.
  insert into storage.buckets (id, name) values ('otro', 'otro') on conflict do nothing;
  insert into storage.objects (bucket_id, name, created_at) values
    ('soporte-adjuntos', pg_temp.id('T1') || '/pendientes/' || pg_temp.id('A') || '/i/viejo.jpg', now() - interval '25 hours'),
    ('soporte-adjuntos', pg_temp.id('T1') || '/pendientes/' || pg_temp.id('A') || '/i/nuevo.jpg', now() - interval '1 hour'),
    ('soporte-adjuntos', pg_temp.id('T1') || '/revision/' || pg_temp.id('A') || '/i/viejo.jpg', now() - interval '30 hours'),
    ('soporte-adjuntos', (select storage_path from public.conversation_message_attachments where id = v_a2), now() - interval '11 months'),
    ('soporte-adjuntos', pg_temp.id('T1') || '/' || v_hilo || '/' || pg_temp.id('m') || '/huerfano.jpg', now() - interval '2 days'),
    ('soporte-adjuntos', pg_temp.id('T1') || '/' || v_hilo || '/' || pg_temp.id('m') || '/reciente.jpg', now() - interval '2 hours'),
    ('otro', pg_temp.id('T1') || '/pendientes/x/viejo.jpg', now() - interval '3 days');
  update storage.objects set updated_at = created_at;
  set local role service_role;
  select array_agg(b.motivo || ':' || split_part(b.ruta, '/', 2) || ':' || split_part(b.ruta, '/', -1) order by b.motivo) into v_lista
  from public.soporte_adjuntos_por_barrer(100) b;
  reset role;
  perform pg_temp.assert_true(v_lista = array[
      'huerfano:' || v_hilo || ':huerfano.jpg',
      'pendiente:pendientes:viejo.jpg',
      'revision:revision:viejo.jpg'],
    'por barrer: pendientes y revisión de más de 24 h y el huérfano; no lo reciente, no lo registrado, no otro depósito');
  set local role service_role;
  select count(*)::integer into v_n from public.soporte_adjuntos_por_barrer(1);
  reset role;
  perform pg_temp.assert_true(v_n = 1, 'por barrer respeta el tope');

  -- M3: un objeto viejo que se MOVIÓ hace poco (created_at viejo, updated_at nuevo) no sobra.
  insert into storage.objects (bucket_id, name, created_at, updated_at) values
    ('soporte-adjuntos', pg_temp.id('T1') || '/revision/' || pg_temp.id('A') || '/j/movido.jpg', now() - interval '3 days', now() - interval '1 minute');
  -- Y lo que tiene fila no se nombra nunca, ni en pendientes/.
  insert into storage.objects (bucket_id, name, created_at, updated_at) values
    ('soporte-adjuntos', pg_temp.id('T1') || '/pendientes/' || pg_temp.id('A') || '/j/con-fila.jpg', now() - interval '3 days', now() - interval '3 days');
  insert into public.conversation_message_attachments (tenant_id, message_id, storage_path, file_name, content_type, size_bytes, kind, origin)
  values (pg_temp.id('T1'), (pg_temp.j('r4') ->> 'message_id')::uuid,
          pg_temp.id('T1') || '/pendientes/' || pg_temp.id('A') || '/j/con-fila.jpg', 'x.jpg', 'image/jpeg', 10, 'foto', 'portal');
  set local role service_role;
  select array_agg(split_part(b.ruta, '/', -1) order by b.ruta) into v_lista from public.soporte_adjuntos_por_barrer(100) b;
  reset role;
  perform pg_temp.assert_true(not ('movido.jpg' = any (v_lista)) and not ('con-fila.jpg' = any (v_lista)) and cardinality(v_lista) = 3,
    'no sobra lo que se movió hace poco ni lo que tiene fila');
  -- La carrera: entre la lista y el borrado, el huérfano se registra. La segunda pregunta ya no lo nombra.
  select array_agg(o.name) into v_lista from storage.objects o
  where o.bucket_id = 'soporte-adjuntos' and (o.name like '%/viejo.jpg' or o.name like '%/huerfano.jpg' or o.name like '%/reciente.jpg' or o.name like '%/movido.jpg');
  insert into public.conversation_message_attachments (tenant_id, message_id, storage_path, file_name, content_type, size_bytes, kind, origin)
  select pg_temp.id('T1'), (pg_temp.j('r4') ->> 'message_id')::uuid, o.name, 'x.jpg', 'image/jpeg', 10, 'foto', 'portal'
  from storage.objects o where o.bucket_id = 'soporte-adjuntos' and o.name like '%/huerfano.jpg';
  set local role service_role;
  select array_agg(split_part(r, '/', 2) || ':' || split_part(r, '/', -1) order by r) into v_lista
  from public.soporte_adjuntos_siguen_sobrando(v_lista) r;
  reset role;
  perform pg_temp.assert_true(v_lista = array['pendientes:viejo.jpg', 'revision:viejo.jpg'],
    'antes de borrar se vuelve a preguntar: el que se registró en el medio, el reciente y el movido ya no sobran');

  -- B3: el contador de no leídos al purgar un mensaje vacío del cliente.
  perform pg_temp.portal('cU', 'uA', pg_temp.sql_crear('Caso para contar', 'Uno.', 'i-cU'));
  v_hu := (pg_temp.j('cU') ->> 'conversation_id')::uuid;
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  values (pg_temp.id('T1'), v_hu, 'in', '', now() - interval '30 hours');
  update public.conversations set unread_count = 2 where id = v_hu;
  perform pg_temp.portal('cL', 'uA', pg_temp.sql_crear('Caso leído', 'Dos.', 'i-cL'));
  v_hl := (pg_temp.j('cL') ->> 'conversation_id')::uuid;
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at)
  values (pg_temp.id('T1'), v_hl, 'in', '', now() - interval '30 hours'),
         (pg_temp.id('T1'), v_hl, 'in', 'Otra cosa.', now());
  -- El equipo lo leyó (0) y después el cliente escribió otra vez (1).
  update public.conversations set unread_count = 1 where id = v_hl
    returning last_message_at into v_actividad;
  -- Un cierre automático posterior no es una respuesta del equipo. La purga no debe
  -- descontar los mensajes reales por su fecha ni usarla para reescribir la del hilo.
  insert into public.conversation_messages (tenant_id, conversation_id, direction, body, sent_at, external_msg_id)
  values (pg_temp.id('T1'), v_hl, 'out', 'Cerramos tu caso.', now() + interval '1 minute',
          'cierre:' || (pg_temp.j('cL') ->> 'claim_id') || ':1');
  set local role service_role;
  perform public.soporte_casos_purgar_vacios();
  reset role;
  perform pg_temp.assert_true((select unread_count = 1 from public.conversations where id = v_hu),
    'purgar el vacío del cliente le resta su no leído');
  perform pg_temp.assert_true((select unread_count = 1 from public.conversations where id = v_hl),
    'si el equipo ya lo había leído, el contador no baja de lo que el cliente escribió después');
  perform pg_temp.assert_true((select last_message_at = v_actividad from public.conversations where id = v_hl),
    'la purga conserva la fecha del hilo aunque el cierre del sistema sea posterior');
end;
$purga$;

-- ── §5 · La fusión de fichas ────────────────────────────────────────────────
-- S y M: la misma persona con dos fichas en T1. M tiene un caso (con su hilo) y un hilo del chat;
-- S tiene un hilo del chat. S2 tiene solo un caso; M2, solo un hilo del chat.
insert into auth.users (id) select pg_temp.id(u) from unnest(array['uFM', 'uFS2']) u;
insert into public.clients (id, tenant_id, markbox, name) values
  (pg_temp.id('FS'), pg_temp.id('T1'), 'DTD-FS', 'Ficha que queda'),
  (pg_temp.id('FM'), pg_temp.id('T1'), 'DTD-FM', 'Ficha que se anula'),
  (pg_temp.id('FS2'), pg_temp.id('T1'), 'DTD-FS2', 'Ficha que queda 2'),
  (pg_temp.id('FM2'), pg_temp.id('T1'), 'DTD-FM2', 'Ficha que se anula 2');
insert into public.client_users (auth_user_id, tenant_id, client_id, email, status) values
  (pg_temp.id('uFM'), pg_temp.id('T1'), pg_temp.id('FM'), 'fm@example.invalid', 'active'),
  (pg_temp.id('uFS2'), pg_temp.id('T1'), pg_temp.id('FS2'), 'fs2@example.invalid', 'active');
insert into public.conversations (id, tenant_id, client_id, channel, status) values
  (pg_temp.id('chatS'), pg_temp.id('T1'), pg_temp.id('FS'), 'portal', 'abierto'),
  (pg_temp.id('chatM'), pg_temp.id('T1'), pg_temp.id('FM'), 'portal', 'abierto'),
  (pg_temp.id('chatM2'), pg_temp.id('T1'), pg_temp.id('FM2'), 'portal', 'abierto');

do $fusion$
declare
  v_hilo  uuid;
  v_caso  uuid;
  v_res   jsonb;
  v       text;
begin
  perform pg_temp.portal('cM', 'uFM', pg_temp.sql_crear('Caso de la ficha que se anula', 'Falta un bulto.', 'i-cM'));
  v_hilo := (pg_temp.j('cM') ->> 'conversation_id')::uuid;
  v_caso := (pg_temp.j('cM') ->> 'claim_id')::uuid;
  perform pg_temp.assert_true(v_hilo is not null, 'la ficha que se anula tiene un caso vivo');

  v := pg_temp.como('authenticated', 'AD', format('public.merge_clients(%L, %L)', pg_temp.id('FS'), pg_temp.id('FM')));
  perform pg_temp.assert_true(v not like 'ERR %', 'el admin fusiona las dos fichas: ' || v);
  v_res := v::jsonb;
  perform pg_temp.assert_true((select c.deleted_at is null and c.client_id = pg_temp.id('FS') and c.case_claim_id = v_caso
    from public.conversations c where c.id = v_hilo), 'el hilo del caso pasa vivo, con su caso, a la ficha que queda');
  perform pg_temp.assert_true((select k.client_id = pg_temp.id('FS') from public.client_claims k where k.id = v_caso),
    'y el caso también');
  perform pg_temp.assert_true((select c.deleted_at is not null and c.client_id = pg_temp.id('FS')
    from public.conversations c where c.id = pg_temp.id('chatM')), 'el hilo del chat duplicado se archiva, como hoy');
  perform pg_temp.assert_true((select c.deleted_at is null from public.conversations c where c.id = pg_temp.id('chatS')),
    'el hilo del chat de la ficha que queda sigue vivo');
  perform pg_temp.assert_true((v_res -> 'needs_review' ->> 'conversations_archived')::integer = 1
    and (v_res -> 'moved' ->> 'conversations')::integer = 2, 'el resumen cuenta un hilo archivado y dos mudados');

  -- Una ficha que queda con solo un caso no hace archivar el chat de la otra.
  perform pg_temp.portal('cS2', 'uFS2', pg_temp.sql_crear('Caso de la ficha que queda', 'Retraso.', 'i-cS2'));
  perform pg_temp.assert_true(pg_temp.j('cS2') is not null, 'la ficha que queda tiene un caso');
  v := pg_temp.como('authenticated', 'AD', format('public.merge_clients(%L, %L)', pg_temp.id('FS2'), pg_temp.id('FM2')));
  perform pg_temp.assert_true(v not like 'ERR %', 'segunda fusión: ' || v);
  perform pg_temp.assert_true((select c.deleted_at is null and c.client_id = pg_temp.id('FS2')
    from public.conversations c where c.id = pg_temp.id('chatM2')),
    'el chat de la ficha anulada pasa vivo si la que queda solo tiene un caso');
  perform pg_temp.assert_true((select count(*) = 1 from public.conversations c
    where c.client_id = pg_temp.id('FS2') and c.case_claim_id is null and c.deleted_at is null),
    'la ficha que queda tiene un solo hilo vivo sin caso');
  -- El candado de rol sigue.
  perform pg_temp.assert_true(pg_temp.como('authenticated', 'uA', format('public.merge_clients(%L, %L)', pg_temp.id('A'), pg_temp.id('B')))
    like 'ERR 42501 %', 'un cliente del portal no fusiona fichas');
end;
$fusion$;

-- ── §5b · El mensaje de cierre del sistema (revisión de la PR E) ─────────────
create function pg_temp.espejo(p_conv bigint, p_status text) returns void language sql as $$
  insert into public.chatwoot_conversations (tenant_id, conversation_id, inbox_id, status, source_updated_at)
  values (pg_temp.id('T1'), p_conv, 9, p_status, 1)
  on conflict (tenant_id, conversation_id) do update set status = excluded.status;
$$;
-- «resultado|estado|cliente|código» de chatwoot_portal_estado_hilo, como el servidor.
create function pg_temp.estado(p_conv bigint) returns text language sql as $$
  select pg_temp.como('service_role', null, format(
    '(select r.resultado || ''|'' || coalesce(r.estado, ''-'') || ''|'' || coalesce(r.cierre_cliente_id::text, ''-'') || ''|'' || coalesce(r.cierre_codigo, ''-'') from public.chatwoot_portal_estado_hilo(%L, %s) r)',
    pg_temp.id('T1'), p_conv));
$$;

do $cierre$
declare
  v_hilo   uuid;
  v_caso   uuid;
  v_codigo text;
  v_otro   uuid;
  v_chat   uuid;
  v_unread integer;
  v_ultimo timestamptz;
  v        text;
  v_n      integer;
begin
  perform pg_temp.portal('cC', 'uA', pg_temp.sql_crear('Caso que se cierra', 'Se cierra.', 'i-cC'));
  v_hilo := (pg_temp.j('cC') ->> 'conversation_id')::uuid;
  v_caso := (pg_temp.j('cC') ->> 'claim_id')::uuid;
  v_codigo := pg_temp.j('cC') ->> 'claim_code';
  insert into public.chatwoot_portal_hilos (conversation_id, tenant_id, chatwoot_conversation_id) values (v_hilo, pg_temp.id('T1'), 700);
  update public.conversation_messages m set sent_at = now() - interval '5 hours'
  where m.conversation_id = v_hilo and m.direction = 'in';

  -- El primer mensaje del cliente llega a Chatwoot (si no, el cierre esperaría: abajo).
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 1 and (select t.cuerpo = 'Se cierra.' from tomados t), 'la cola toma el mensaje del cliente del caso');
  perform pg_temp.enviar_tomados();
  select c.unread_count, c.last_message_at into v_unread, v_ultimo from public.conversations c where c.id = v_hilo;

  perform pg_temp.espejo(700, 'resolved');
  v := pg_temp.estado(700);
  perform pg_temp.assert_true(v = 'actualizado|resuelto|' || pg_temp.id('A') || '|' || v_codigo,
    'al resolver el caso devuelve el cliente y el código para el push: ' || v);
  perform pg_temp.assert_true((
    select count(*) = 1 and bool_and(m.direction = 'out' and m.author_name = 'DTD Cargo' and m.author_user_id is null
      and m.body = 'Cerramos tu caso ' || v_codigo || '. Si necesitas algo más sobre este mismo tema, respóndenos aquí dentro de los próximos 7 días y lo reabrimos.'
      and m.external_msg_id = 'cierre:' || v_caso || ':1')
    from public.conversation_messages m where m.conversation_id = v_hilo and m.external_msg_id like 'cierre:%'
  ), 'el cierre escribe el mensaje fijo del sistema con el código');
  perform pg_temp.assert_true((select c.unread_count = v_unread and c.last_message_at is not distinct from v_ultimo
    from public.conversations c where c.id = v_hilo), 'el mensaje de cierre no mueve el no leído ni la fecha del hilo');
  -- Horas distintas (dentro de la transacción now() no avanza).
  update public.conversations c set last_resolved_at = now() - interval '4 hours' where c.id = v_hilo;
  update public.conversation_messages m set sent_at = now() - interval '4 hours'
  where m.conversation_id = v_hilo and m.external_msg_id = 'cierre:' || v_caso || ':1';

  v := pg_temp.estado(700);
  perform pg_temp.assert_true(v = 'igual|resuelto|-|-'
    and (select count(*) = 1 from public.conversation_messages m where m.conversation_id = v_hilo and m.external_msg_id like 'cierre:%'),
    'un evento repetido no escribe otro cierre');

  -- El agente reabre y vuelve a cerrar. En el medio, un vacío viejo del cliente (sin texto ni archivos,
  -- nunca sale): no frena el cierre.
  insert into public.conversation_messages (tenant_id, conversation_id, direction, author_name, body, sent_at, external_msg_id)
  values (pg_temp.id('T1'), v_hilo, 'in', 'Cliente', '', now() - interval '3 hours', null);
  perform pg_temp.espejo(700, 'open');
  perform pg_temp.assert_true(pg_temp.estado(700) = 'actualizado|abierto|-|-', 'reabrir no escribe cierre');
  perform pg_temp.espejo(700, 'resolved');
  v := pg_temp.estado(700);
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%|' || v_codigo
    and (select count(*) = 2 and bool_or(m.external_msg_id = 'cierre:' || v_caso || ':2')
         from public.conversation_messages m where m.conversation_id = v_hilo and m.external_msg_id like 'cierre:%'),
    'reabrir y volver a cerrar escribe un cierre nuevo (un vacío que nunca sale no lo frena): ' || v);
  update public.conversations c set last_resolved_at = now() - interval '2 hours' where c.id = v_hilo;
  update public.conversation_messages m set sent_at = now() - interval '2 hours'
  where m.conversation_id = v_hilo and m.external_msg_id = 'cierre:' || v_caso || ':2';

  -- La lista: el cierre no es respuesta del equipo ni la dirección del último mensaje; su fecha sí es
  -- el último movimiento.
  v := pg_temp.como('authenticated', 'uA', format(
    '(select l.equipo_respondio::text || ''|'' || l.ultimo_mensaje_dir || ''|'' || (l.ultimo_mensaje_at = now() - interval ''2 hours'')::text from public.portal_casos_listar() l where l.claim_id = %L)', v_caso));
  perform pg_temp.assert_true(v = 'false|in|true', 'en la lista el cierre no es respuesta ni dirección, pero sí el último movimiento: ' || v);

  -- Revisión de la #872: el cliente reabre desde el portal y, antes de que su mensaje llegue a
  -- Chatwoot, un evento o la conciliación leen el espejo todavía en «resolved».
  perform pg_temp.portal('cC-r', 'uA', pg_temp.sql_responder(v_caso, 'Sigo con una duda.', 'i-cC-r'));
  perform pg_temp.assert_true((select c.status = 'abierto' from public.conversations c where c.id = v_hilo), 'el cliente reabrió el caso');
  v := pg_temp.estado(700);
  perform pg_temp.assert_true(v = 'espera|abierto|-|-'
    and (select c.status = 'abierto' from public.conversations c where c.id = v_hilo)
    and (select count(*) = 2 from public.conversation_messages m where m.conversation_id = v_hilo and m.external_msg_id like 'cierre:%'),
    'con el mensaje del cliente sin llegar a Chatwoot no cierra ni escribe el cierre: ' || v);
  -- Tomado pero no enviado todavía: tampoco.
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.assert_true(v_n = 1 and (select t.cuerpo = 'Sigo con una duda.' from tomados t), 'la cola toma la respuesta del cliente');
  perform pg_temp.assert_true(pg_temp.estado(700) = 'espera|abierto|-|-', 'mientras se envía tampoco cierra');
  perform pg_temp.enviar_tomados();
  -- Llegó: Chatwoot reabre la conversación y el agente vuelve a resolver.
  perform pg_temp.espejo(700, 'open');
  perform pg_temp.assert_true(pg_temp.estado(700) = 'igual|abierto|-|-', 'con el espejo abierto, el hilo sigue abierto');
  perform pg_temp.espejo(700, 'resolved');
  v := pg_temp.estado(700);
  perform pg_temp.assert_true(v = 'actualizado|resuelto|' || pg_temp.id('A') || '|' || v_codigo
    and (select count(*) = 3 and bool_or(m.external_msg_id = 'cierre:' || v_caso || ':3')
         from public.conversation_messages m where m.conversation_id = v_hilo and m.external_msg_id like 'cierre:%'),
    'cuando el mensaje ya llegó y el agente vuelve a resolver, sí escribe el cierre: ' || v);

  -- La cola no toma el cierre.
  perform pg_temp.assert_true(pg_temp.tomar(v_hilo) = 0, 'la cola no toma el mensaje de cierre');

  -- El hilo sin caso: cerrar no escribe nada.
  select c.id into v_chat from public.conversations c
  where c.client_id = pg_temp.id('B') and c.channel = 'portal' and c.case_claim_id is null and c.deleted_at is null;
  perform pg_temp.espejo(501, 'resolved');
  v := pg_temp.estado(501);
  perform pg_temp.assert_true(v = 'actualizado|resuelto|-|-'
    and not exists (select 1 from public.conversation_messages m where m.conversation_id = v_chat and m.external_msg_id like 'cierre:%'),
    'cerrar el hilo sin caso no escribe cierre: ' || v);

  -- Con soporte_casos apagado: nada.
  perform pg_temp.portal('cD', 'uA', pg_temp.sql_crear('Caso con el interruptor apagado', 'Apagado.', 'i-cD'));
  v_otro := (pg_temp.j('cD') ->> 'conversation_id')::uuid;
  insert into public.chatwoot_portal_hilos (conversation_id, tenant_id, chatwoot_conversation_id) values (v_otro, pg_temp.id('T1'), 701);
  perform pg_temp.flag('T1', 'soporte_casos', false);
  perform pg_temp.espejo(701, 'resolved');
  v := pg_temp.estado(701);
  perform pg_temp.flag('T1', 'soporte_casos', true);
  perform pg_temp.assert_true(v = 'actualizado|resuelto|-|-'
    and not exists (select 1 from public.conversation_messages m where m.conversation_id = v_otro and m.external_msg_id like 'cierre:%'),
    'con soporte_casos apagado cerrar no escribe cierre');

  -- Una respuesta del equipo sin external_msg_id (escrita desde Studio) cuenta en la lista.
  update public.conversation_messages m set sent_at = now() - interval '1 hour' where m.conversation_id = v_otro and m.direction = 'in';
  insert into public.conversation_messages (tenant_id, conversation_id, direction, author_name, body, sent_at, external_msg_id)
  values (pg_temp.id('T1'), v_otro, 'out', 'Agente', 'Respuesta desde Studio', now(), null);
  v := pg_temp.como('authenticated', 'uA', format(
    '(select l.equipo_respondio::text || ''|'' || l.ultimo_mensaje_dir from public.portal_casos_listar() l where l.conversation_id = %L)', v_otro));
  perform pg_temp.assert_true(v = 'true|out', 'una respuesta sin external_msg_id cuenta como respuesta y como dirección: ' || v);
end;
$cierre$;

-- ── §5c · La espera del cierre: lo que no debe dejar un caso sin poder cerrarse (tercera revisión) ──
-- Un caso de uA con su primer mensaje ya en Chatwoot, cerrado una vez hace 4 h. Devuelve el hilo.
create function pg_temp.caso_cerrado(p_clave text, p_conv bigint) returns uuid language plpgsql as $$
declare v_hilo uuid; v_n integer; v text;
begin
  perform pg_temp.portal(p_clave, 'uA', pg_temp.sql_crear('Caso ' || p_clave, 'Primero ' || p_clave || '.', 'i-' || p_clave));
  v_hilo := (pg_temp.j(p_clave) ->> 'conversation_id')::uuid;
  insert into public.chatwoot_portal_hilos (conversation_id, tenant_id, chatwoot_conversation_id) values (v_hilo, pg_temp.id('T1'), p_conv);
  update public.conversation_messages m set sent_at = now() - interval '5 hours' where m.conversation_id = v_hilo and m.direction = 'in';
  v_n := pg_temp.tomar(v_hilo);
  perform pg_temp.enviar_tomados();
  perform pg_temp.espejo(p_conv, 'resolved');
  v := pg_temp.estado(p_conv);
  if v not like 'actualizado|resuelto|%' then
    raise exception 'caso_cerrado %: %', p_clave, v;
  end if;
  update public.conversations c set last_resolved_at = now() - interval '4 hours' where c.id = v_hilo;
  update public.conversation_messages m set sent_at = now() - interval '4 hours'
  where m.conversation_id = v_hilo and m.external_msg_id like 'cierre:%';
  return v_hilo;
end;
$$;
create function pg_temp.cierres(p_hilo uuid) returns bigint language sql as $$
  select count(*) from public.conversation_messages m where m.conversation_id = p_hilo and m.external_msg_id like 'cierre:%';
$$;
create function pg_temp.mensaje_de(p_clave text) returns uuid language sql as $$
  select (pg_temp.j(p_clave) ->> 'message_id')::uuid;
$$;

do $espera$
declare
  v_hilo uuid;
  v_caso uuid;
  v_x    uuid;
  v_otro uuid;
  v      text;
  v_ids  uuid[];
begin
  -- A. Un atascado en cabeza: lo que está detrás no frena el cierre (la cola no reclama el hilo).
  v_hilo := pg_temp.caso_cerrado('eA', 720);
  v_caso := (pg_temp.j('eA') ->> 'claim_id')::uuid;
  perform pg_temp.portal('eA-1', 'uA', pg_temp.sql_responder(v_caso, 'Uno.', 'i-eA-1'));
  v_x := pg_temp.mensaje_de('eA-1');
  update public.conversation_messages m set sent_at = now() - interval '1 hour' where m.id = v_x;
  perform pg_temp.portal('eA-2', 'uA', pg_temp.sql_responder(v_caso, 'Dos.', 'i-eA-2'));
  v := pg_temp.estado(720);
  perform pg_temp.assert_true(v = 'espera|abierto|-|-', 'control: con los dos mensajes sin salir, espera: ' || v);
  insert into public.chatwoot_portal_salida (message_id, tenant_id, conversation_id, estado, intentos, error)
  values (v_x, pg_temp.id('T1'), v_hilo, 'atascado', 8, 'mensaje_http_500');
  v := pg_temp.estado(720);
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%' and pg_temp.cierres(v_hilo) = 2,
    'un atascado en cabeza no deja el caso sin poder cerrarse (ni lo que está detrás): ' || v);

  -- B. Un reintento programado (pendiente) sí frena.
  v_hilo := pg_temp.caso_cerrado('eB', 721);
  v_caso := (pg_temp.j('eB') ->> 'claim_id')::uuid;
  perform pg_temp.portal('eB-1', 'uA', pg_temp.sql_responder(v_caso, 'Reintento.', 'i-eB-1'));
  insert into public.chatwoot_portal_salida (message_id, tenant_id, conversation_id, estado, intentos, proximo_at, error)
  values (pg_temp.mensaje_de('eB-1'), pg_temp.id('T1'), v_hilo, 'pendiente', 1, now() + interval '1 hour', 'mensaje_http_502');
  v := pg_temp.estado(721);
  perform pg_temp.assert_true(v = 'espera|abierto|-|-' and pg_temp.cierres(v_hilo) = 1,
    'un mensaje en pendiente (reintento programado) frena el cierre: ' || v);

  -- C. Reabrir con solo archivos: el vacío reciente cuenta (el servidor está registrando los archivos);
  --    pasado el plazo de 15 min de la cola es un huérfano y ya no frena.
  v_hilo := pg_temp.caso_cerrado('eC', 722);
  v_caso := (pg_temp.j('eC') ->> 'claim_id')::uuid;
  perform pg_temp.portal('eC-1', 'uA', pg_temp.sql_responder(v_caso, '', 'i-eC-1', true));
  perform pg_temp.assert_true((select c.status = 'abierto' from public.conversations c where c.id = v_hilo), 'reabrir con solo archivos reabre');
  v := pg_temp.estado(722);
  perform pg_temp.assert_true(v = 'espera|abierto|-|-' and pg_temp.cierres(v_hilo) = 1,
    'el vacío reciente de un cliente que reabre con archivos frena el cierre: ' || v);
  update public.conversation_messages m set sent_at = now() - interval '10 minutes' where m.id = pg_temp.mensaje_de('eC-1');
  perform pg_temp.assert_true(pg_temp.estado(722) = 'espera|abierto|-|-', 'a los 10 min el vacío todavía frena (plazo de 15 min de la cola)');
  update public.conversation_messages m set sent_at = now() - interval '16 minutes' where m.id = pg_temp.mensaje_de('eC-1');
  v := pg_temp.estado(722);
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%' and pg_temp.cierres(v_hilo) = 2,
    'pasados 15 min el vacío es un huérfano y ya no frena: ' || v);

  -- D. Un mensaje anterior al último cierre que nunca salió no frena el siguiente: ese cierre ya se
  --    hizo con él pendiente.
  v_hilo := pg_temp.caso_cerrado('eD', 723);
  insert into public.conversation_messages (tenant_id, conversation_id, direction, author_name, body, sent_at)
  values (pg_temp.id('T1'), v_hilo, 'in', 'Cliente', 'Anterior al cierre.', now() - interval '4 hours 30 minutes');
  perform pg_temp.espejo(723, 'open');
  perform pg_temp.assert_true(pg_temp.estado(723) = 'actualizado|abierto|-|-', 'el agente reabre');
  perform pg_temp.espejo(723, 'resolved');
  v := pg_temp.estado(723);
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%' and pg_temp.cierres(v_hilo) = 2,
    'un mensaje anterior al último cierre que no salió no frena el siguiente: ' || v);

  -- E. La ficha borrada: la cola no toma sus mensajes, así que no frenan.
  v_hilo := pg_temp.caso_cerrado('eE', 724);
  v_caso := (pg_temp.j('eE') ->> 'claim_id')::uuid;
  perform pg_temp.portal('eE-1', 'uA', pg_temp.sql_responder(v_caso, 'Sin salir.', 'i-eE-1'));
  perform pg_temp.assert_true(pg_temp.estado(724) = 'espera|abierto|-|-', 'control: con la ficha viva, espera');
  update public.clients cl set deleted_at = now() where cl.id = pg_temp.id('A');
  v := pg_temp.estado(724);
  update public.clients cl set deleted_at = null where cl.id = pg_temp.id('A');
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%',
    'con la ficha borrada, lo que la cola ya no manda no frena el cierre: ' || v);

  -- F. El orden de la lista: la fecha del cierre sube el caso.
  v_hilo := pg_temp.caso_cerrado('eF', 725);   -- último mensaje real hace 5 h; cierre hace 4 h
  update public.conversation_messages m set sent_at = now() - interval '30 minutes'
  where m.conversation_id = v_hilo and m.external_msg_id like 'cierre:%';
  perform pg_temp.portal('eG', 'uA', pg_temp.sql_crear('Caso eG', 'Sin cerrar.', 'i-eG'));
  v_otro := (pg_temp.j('eG') ->> 'conversation_id')::uuid;
  update public.conversation_messages m set sent_at = now() - interval '1 hour' where m.conversation_id = v_otro and m.direction = 'in';
  v := pg_temp.como('authenticated', 'uA',
    '(select string_agg(l.conversation_id::text, '','' order by n) from public.portal_casos_listar() with ordinality as l(claim_id, claim_code, title, claim_type, claim_status, created_at, conversation_id, hilo_estado, resolved_at, ultimo_mensaje_at, ultimo_mensaje_dir, equipo_respondio, n))');
  perform pg_temp.assert_true(position(v_hilo::text in v) > 0 and position(v_hilo::text in v) < position(v_otro::text in v),
    'en la lista, el caso cerrado hace 30 min va antes que el que se movió hace 1 h');
  -- G. Lo anterior al corte de la cola nunca sale: no frena.
  v_hilo := pg_temp.caso_cerrado('eH', 726);
  insert into public.conversation_messages (tenant_id, conversation_id, direction, author_name, body, sent_at)
  values (pg_temp.id('T1'), v_hilo, 'in', 'Cliente', 'Antes del corte.', now() - interval '1 hour');
  perform pg_temp.espejo(726, 'open');
  perform pg_temp.assert_true(pg_temp.estado(726) = 'actualizado|abierto|-|-', 'el agente reabre (G)');
  perform pg_temp.espejo(726, 'resolved');
  perform pg_temp.assert_true(pg_temp.estado(726) = 'espera|abierto|-|-', 'control: después del corte, espera');
  update public.chatwoot_portal_estado e set corte = now() - interval '30 minutes' where e.tenant_id = pg_temp.id('T1');
  v := pg_temp.estado(726);
  update public.chatwoot_portal_estado e set corte = now() - interval '1 day' where e.tenant_id = pg_temp.id('T1');
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%', 'un mensaje anterior al corte de la cola no frena el cierre: ' || v);

  -- H. Un entrante que ya vino de Chatwoot (chatwoot:<id>) no va a la cola: no frena.
  v_hilo := pg_temp.caso_cerrado('eI', 727);
  insert into public.conversation_messages (tenant_id, conversation_id, direction, author_name, body, sent_at, external_msg_id)
  values (pg_temp.id('T1'), v_hilo, 'in', 'Cliente', 'Vino de Chatwoot.', now() - interval '1 hour', 'chatwoot:727001');
  perform pg_temp.espejo(727, 'open');
  perform pg_temp.assert_true(pg_temp.estado(727) = 'actualizado|abierto|-|-', 'el agente reabre (H)');
  perform pg_temp.espejo(727, 'resolved');
  v := pg_temp.estado(727);
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%', 'un entrante que ya vino de Chatwoot no frena el cierre: ' || v);

  -- S1. Un atascado anterior al último cierre no cuenta como cabeza para lo nuevo: cuenta igual
  --     (está antes), así que lo nuevo, detrás de él, no frena.
  v_hilo := pg_temp.caso_cerrado('pS1', 801);
  v_caso := (pg_temp.j('pS1') ->> 'claim_id')::uuid;
  insert into public.conversation_messages (tenant_id, conversation_id, direction, author_name, body, sent_at)
  values (pg_temp.id('T1'), v_hilo, 'in', 'Cliente', 'Atascado viejo.', now() - interval '4 hours 30 minutes') returning id into v_x;
  insert into public.chatwoot_portal_salida (message_id, tenant_id, conversation_id, estado, intentos, error)
  values (v_x, pg_temp.id('T1'), v_hilo, 'atascado', 8, 'mensaje_http_500');
  perform pg_temp.portal('pS1-1', 'uA', pg_temp.sql_responder(v_caso, 'Nuevo tras el cierre.', 'i-pS1-1'));
  v := pg_temp.estado(801);
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%',
    'un atascado anterior al último cierre también deja pasar el cierre (lo nuevo está detrás): ' || v);

  -- S2. Empate de sent_at con un atascado: decide el id, como en la cola.
  v_hilo := pg_temp.caso_cerrado('pS2', 802);
  insert into public.conversation_messages (id, tenant_id, conversation_id, direction, author_name, body, sent_at)
  values ('ffffffff-0000-4000-8000-00000000000b', pg_temp.id('T1'), v_hilo, 'in', 'Cliente', 'Id alto.', now() - interval '1 hour'),
         ('00000000-0000-4000-8000-00000000000a', pg_temp.id('T1'), v_hilo, 'in', 'Cliente', 'Id bajo.', now() - interval '1 hour');
  insert into public.chatwoot_portal_salida (message_id, tenant_id, conversation_id, estado, intentos, error)
  values ('ffffffff-0000-4000-8000-00000000000b', pg_temp.id('T1'), v_hilo, 'atascado', 8, 'mensaje_http_500');
  perform pg_temp.espejo(802, 'open');
  perform pg_temp.assert_true(pg_temp.estado(802) = 'actualizado|abierto|-|-', 'el agente reabre (S2)');
  perform pg_temp.espejo(802, 'resolved');
  v := pg_temp.estado(802);
  perform pg_temp.assert_true(v = 'espera|abierto|-|-',
    'empate de hora: el mensaje con id menor va antes que el atascado y frena: ' || v);
  update public.chatwoot_portal_salida s set estado = 'enviado', chatwoot_message_id = 802001 where s.message_id = 'ffffffff-0000-4000-8000-00000000000b';
  insert into public.chatwoot_portal_salida (message_id, tenant_id, conversation_id, estado, intentos, error)
  values ('00000000-0000-4000-8000-00000000000a', pg_temp.id('T1'), v_hilo, 'atascado', 8, 'mensaje_http_500');
  update public.chatwoot_portal_salida s set estado = 'pendiente', proximo_at = now(), chatwoot_message_id = null
  where s.message_id = 'ffffffff-0000-4000-8000-00000000000b';
  v := pg_temp.estado(802);
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%',
    'empate de hora: el pendiente con id mayor está detrás del atascado y no frena: ' || v);

  -- S4. Sin corte, la cola no manda nada: nada frena.
  v_hilo := pg_temp.caso_cerrado('pS4', 804);
  v_caso := (pg_temp.j('pS4') ->> 'claim_id')::uuid;
  perform pg_temp.portal('pS4-1', 'uA', pg_temp.sql_responder(v_caso, 'Sin corte.', 'i-pS4-1'));
  perform pg_temp.assert_true(pg_temp.estado(804) = 'espera|abierto|-|-', 'control: con corte, espera (S4)');
  update public.chatwoot_portal_estado e set corte = null where e.tenant_id = pg_temp.id('T1');
  v := pg_temp.estado(804);
  update public.chatwoot_portal_estado e set corte = now() - interval '1 day' where e.tenant_id = pg_temp.id('T1');
  perform pg_temp.assert_true(v like 'actualizado|resuelto|%', 'con el corte de la cola nulo nada frena el cierre: ' || v);
end;
$espera$;

-- ── §6 · El desarme ─────────────────────────────────────────────────────────
-- Con soporte_casos encendido se niega (lo prueba el envoltorio de Vitest quitando esta línea).
select pg_temp.flag('T1', 'soporte_casos', false);
\ir ../desarmes/0576_desarme.sql

do $desarme$
begin
  perform pg_temp.assert_true(not exists (
    select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
      and p.proname in ('chatwoot_portal_adjunto_registrar', 'soporte_casos_purgar_vacios', 'soporte_adjuntos_vencidos',
                        'soporte_adjuntos_sellar', 'soporte_adjuntos_por_barrer')
  ), 'el desarme quita las funciones nuevas');
  perform pg_temp.assert_true(to_regprocedure('public.chatwoot_portal_tomar(uuid, integer, uuid, integer)') is null
    and to_regprocedure('public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer)') is null,
    'y las firmas nuevas de la cola y de la vuelta');
  perform pg_temp.assert_true((
    select count(*) = 6 and bool_and(a.prosrc = p.prosrc and a.acl is not distinct from p.proacl::text
      and a.config is not distinct from p.proconfig::text and a.comentario is not distinct from obj_description(p.oid, 'pg_proc'))
    from antes a join pg_proc p on p.oid = to_regprocedure(a.firma)
  ), 'y devuelve tomar, respuesta, rezagados, merge_clients, estado_hilo y casos_listar a su cuerpo, acceso y comentario de antes');
end;
$desarme$;

-- Repetible.
\ir ../desarmes/0576_desarme.sql

select 'TEST 0576 GREEN: ' || currval('pg_temp.assertion_count') || ' aserciones' as resultado;
rollback;
