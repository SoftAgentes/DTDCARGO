-- 0574 · SDD-0719 (PR B) · Soporte del portal por casos: la base.
-- ⚠️ NO APLICADA A PRODUCCIÓN. Declarada como espera en
--    supabase/migrations-baseline.json › pendingBelowCutoff. Aplicarla, en prueba o en
--    producción, exige el OK nominal de Sam para este archivo y el runbook
--    aplicar-migraciones-prod. Encender `soporte_casos` es otro OK nominal, aparte.
--
-- Un caso es un reclamo (`client_claims`, SDD-0101) con su propio hilo del portal
-- (`conversations`, SDD-0056). El puente de la SDD-0586 trabaja por hilo, así que cada caso
-- viaja a Chatwoot como una conversación propia sin tocar la cola (spec §4.1).
--
--  1. `client_claims.case_title`: el título que pone el cliente, de 3 a 120 caracteres.
--  2. `conversations.case_claim_id` (único) y `conversations.last_resolved_at`.
--  3. `conversations_client_channel_live_idx` pasa a valer solo para los hilos SIN caso.
--  4. `conversation_message_attachments`: los archivos de un mensaje (spec §4.3). El equipo la
--     lee por tenant; el cliente del portal no la lee directo; solo escribe el servidor.
--  5. Depósito privado `soporte-adjuntos`, 50 MB. Sin policies de storage: sube, firma y
--     borra el servidor con la credencial de servicio.
--  6. Interruptor `soporte_casos`, APAGADO: `feature_flag_catalog()` redefinida desde su
--     última definición (0519) con una fila más, y sembrada en los tenants que ya existen.
--  7. `portal_caso_crear`: reclamo + hilo + primer mensaje (+ acuse) en una transacción.
--  8. `portal_caso_responder`: el seguimiento, con la regla de los 7 días (spec §4.2).
--  9. `portal_casos_listar`: lo que el portal necesita para derivar el estado (spec §4.7).
-- 10. `chatwoot_portal_estado_hilo` sella `last_resolved_at` al pasar a `resuelto`.
-- 11. `portal_post_message` (las dos firmas): con el interruptor encendido rechaza los
--     mensajes nuevos, y nunca escribe en un hilo de caso.
--
-- NOMBRES DE COLUMNA: la spec §4.1 las llama `title`, `claim_id` y `resolved_at`. Aquí son
-- `case_title`, `case_claim_id` y `last_resolved_at` porque el gate de símbolos pendientes
-- (scripts/check-pending-migration-symbols.mjs, que corre en el CI) asocia una columna por su
-- nombre: con los de la spec exigía declarar 1.406, 3 y 13 sitios del código que nombran otra
-- `title`, otro `claim_id` y otro `resolved_at`. Lo que devuelven las funciones (`claim_id`,
-- `title`, `resolved_at`) conserva los nombres de la spec.
--
-- CON EL INTERRUPTOR APAGADO NADA CAMBIA: las tres funciones nuevas rechazan,
-- `portal_post_message` hace lo de hoy y no existe ningún hilo con `case_claim_id`, así que el
-- índice rehecho cubre exactamente las mismas filas que el anterior.
--
-- CÓDIGOS ESTABLES (el `code` que ve PostgREST es el SQLSTATE; el `message` es la clave):
--   SC001  SOPORTE_CASOS_APAGADO        las funciones nuevas con el interruptor apagado
--   SC002  SOPORTE_POR_CASOS            `portal_post_message` con el interruptor encendido
--   SC003  CASO_CERRADO_FUERA_DE_PLAZO  respuesta a un caso cerrado hace más de 7 días
--   SC004  CASO_NO_ENCONTRADO           el caso no existe, no es del cliente o no tiene hilo vivo
--   22023  CASO_SIN_INTENTO · CASO_TITULO_INVALIDO · CASO_TIPO_INVALIDO ·
--          CASO_DESCRIPCION_INVALIDA · CASO_MENSAJE_VACIO · CASO_MENSAJE_LARGO
--   42501  la sesión no es un cliente válido del portal (igual que `portal_post_message`)
--
-- Datos personales: el título y la descripción los escribe el cliente y quedan en tablas que
-- ya guardaban su texto. La tabla de archivos guarda nombre, tipo, peso y ruta; el contenido
-- va al depósito privado. Nada de esto sale a terceros.
--
-- Bloqueos: `alter table` sobre `client_claims` y `conversations`, y el índice rehecho, que
-- frena las escrituras de `conversations` mientras la recorre. Tablas chicas; 5 s de tope.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
declare
  v_tabla    text;
  v_firma    text;
  v_catalogo text[];
  v_cuerpo   record;
begin
  foreach v_tabla in array array[
    'tenants', 'clients', 'client_users', 'client_claims', 'shipments', 'conversations',
    'conversation_messages', 'feature_flags', 'chatwoot_portal_hilos', 'chatwoot_conversations'
  ] loop
    if pg_catalog.to_regclass('public.' || v_tabla) is null then
      raise exception '0574 requiere la tabla public.%', v_tabla;
    end if;
  end loop;
  if pg_catalog.to_regclass('storage.buckets') is null then
    raise exception '0574 requiere storage.buckets';
  end if;
  foreach v_firma in array array[
    'auth.uid()',
    'public.get_user_tenant_id()',
    'public.user_has_module(text, boolean)',
    'public.next_conversation_ref(uuid)',
    'public.feature_flag_catalog()',
    'public.portal_post_message(text)',
    'public.portal_post_message(text, uuid)',
    'public.chatwoot_portal_tomar(uuid, integer, uuid)',
    'public.chatwoot_portal_estado_hilo(uuid, bigint)'
  ] loop
    if pg_catalog.to_regprocedure(v_firma) is null then
      raise exception '0574 requiere la función %', v_firma;
    end if;
  end loop;

  -- No se reaplica.
  if exists (
       select 1 from pg_catalog.pg_attribute a
       where not a.attisdropped
         and ((a.attrelid = pg_catalog.to_regclass('public.client_claims') and a.attname = 'case_title')
           or (a.attrelid = pg_catalog.to_regclass('public.conversations') and a.attname in ('case_claim_id', 'last_resolved_at')))
     )
     or pg_catalog.to_regclass('public.conversation_message_attachments') is not null
     or exists (select 1 from storage.buckets b where b.id = 'soporte-adjuntos')
     or exists (select 1 from public.feature_flag_catalog() c where c.key = 'soporte_casos')
     or exists (
       select 1 from pg_catalog.pg_proc p
       where p.pronamespace = 'public'::pg_catalog.regnamespace
         and p.proname in ('portal_caso_crear', 'portal_caso_responder', 'portal_casos_listar',
                           'soporte_casos_principal', 'conversations_caso_guarda',
                           'conversation_message_attachments_coherente')
     ) then
    raise exception '0574: los objetos de soporte por casos ya existen; no se reaplica';
  end if;

  -- Lo que la 0512 dejó en client_claims: la columna del intento y su índice.
  if not exists (
       select 1 from pg_catalog.pg_attribute a
       where a.attrelid = pg_catalog.to_regclass('public.client_claims')
         and a.attname = 'client_request_id' and a.atttypid = 'uuid'::pg_catalog.regtype and not a.attisdropped
     )
     or not exists (
       select 1 from pg_catalog.pg_attribute a
       where a.attrelid = pg_catalog.to_regclass('public.client_claims')
         and a.attname = 'source' and not a.attisdropped
     )
     or coalesce(pg_catalog.pg_get_indexdef(
          pg_catalog.to_regclass('public.client_claims_client_request_uidx')
        ), '') not like 'CREATE UNIQUE INDEX %(tenant_id, client_markbox, client_request_id) WHERE (client_request_id IS NOT NULL)' then
    raise exception '0574 requiere client_claims.source (0153) y client_request_id con su índice (0512)';
  end if;
  if coalesce(pg_catalog.pg_get_indexdef(
       pg_catalog.to_regclass('public.conversation_messages_external_idx')
     ), '') not like 'CREATE UNIQUE INDEX %(tenant_id, external_msg_id) WHERE (external_msg_id IS NOT NULL)' then
    raise exception '0574: índice único de external_msg_id ausente o distinto de 0106';
  end if;

  -- El índice que se rehace tiene que ser el de la 0106, y sus datos caber en el nuevo. Hoy
  -- ningún hilo tiene caso, así que el nuevo cubre las mismas filas; se cuenta igual, por si
  -- el índice viejo no estuviera válido.
  if coalesce(pg_catalog.pg_get_indexdef(
       pg_catalog.to_regclass('public.conversations_client_channel_live_idx')
     ), '') not like 'CREATE UNIQUE INDEX %(tenant_id, client_id, channel) WHERE (deleted_at IS NULL)' then
    raise exception '0574: conversations_client_channel_live_idx ausente o distinto de 0106';
  end if;
  if exists (
    select 1 from public.conversations c
    where c.deleted_at is null
    group by c.tenant_id, c.client_id, c.channel
    having pg_catalog.count(*) > 1
  ) then
    raise exception '0574: hay más de un hilo vivo por cliente y canal; el índice nuevo no los admite';
  end if;

  -- La redefinición del catálogo copia la de 0519. Si otra migración lo cambió después,
  -- copiarla le borraría ese flag: se para y se rehace desde la definición vigente.
  select pg_catalog.array_agg(c.key) into v_catalogo from public.feature_flag_catalog() c;
  if pg_catalog.cardinality(v_catalogo) is distinct from 24 or not v_catalogo @> array[
    'customs_seniat', 'cargo_insurance', 'hs_autodetect', 'cn_translation', 'ai_copilot',
    'whatsapp', 'email_sequences', 'branding_xcliente', 'multi_currency', 'vault', 'audit_log',
    'api_public', 'webhooks', 'comments', 'consolidation_partial', 'portal_cliente',
    'mobile_operator', 'sustainability', 'backup_auto', 'sso', 'marketing_news',
    'dispatch.show_warehouse_location', 'chatwoot_inbox', 'chatwoot_portal'
  ]::text[] then
    raise exception '0574: feature_flag_catalog() no es la de 0519; rehacer la redefinición desde la vigente';
  end if;

  -- Las tres funciones que se redefinen tienen que ser las que se copiaron: la 0431, la 0512
  -- y la 0521. Se compara el cuerpo sin espacios (las tres figuran en el candado con forma
  -- «exacta»). Si alguna difiere, otra migración la cambió: se rehace desde la vigente.
  for v_cuerpo in
    select * from (values
      ('public.portal_post_message(text)',                 '0431', 'ea3f3a4c8c1c2edb338518babd194a6a'),
      ('public.portal_post_message(text, uuid)',           '0512', '6e8fc65fd60d05b6779e3a6cc3f47e10'),
      ('public.chatwoot_portal_estado_hilo(uuid, bigint)', '0521', 'ded6fa64c874ee2414518e87db8448a7')
    ) as t(firma, origen, huella)
  loop
    if not exists (
      select 1 from pg_catalog.pg_proc p
      where p.oid = pg_catalog.to_regprocedure(v_cuerpo.firma)
        and p.prosecdef
        and pg_catalog.md5(pg_catalog.regexp_replace(p.prosrc, '\s', '', 'g')) = v_cuerpo.huella
    ) then
      raise exception '0574: % no es la de la %; rehacer la redefinición desde la vigente', v_cuerpo.firma, v_cuerpo.origen;
    end if;
  end loop;
end;
$preflight$;

-- ─── 1. El título del caso ───────────────────────────────────────────────────
alter table public.client_claims
  add column case_title text
  constraint client_claims_case_title_largo
    check (case_title is null or pg_catalog.char_length(pg_catalog.btrim(case_title)) between 3 and 120);

comment on column public.client_claims.case_title is
  'SDD-0719: el título que el cliente le pone a su caso, de 3 a 120 caracteres. NULL: reclamo anterior a los casos o creado en Studio; el portal muestra su tipo.';

-- ─── 2. El hilo de un caso ───────────────────────────────────────────────────
-- Sin `on delete`: un reclamo con hilo no se borra físico (su baja es `deleted_at`). Al
-- borrar el tenant caen los dos; al borrar la ficha cae el hilo y el reclamo queda.
alter table public.conversations
  add column case_claim_id uuid
    constraint conversations_case_claim_id_fkey references public.client_claims(id),
  add column last_resolved_at timestamptz,
  add constraint conversations_caso_es_portal check (case_claim_id is null or channel = 'portal');

comment on column public.conversations.case_claim_id is
  'SDD-0719: el caso (client_claims) de este hilo. Un hilo con case_claim_id es de un caso: uno por caso, siempre del portal. NULL: el hilo de siempre, uno vivo por cliente y canal.';
comment on column public.conversations.last_resolved_at is
  'SDD-0719: cuándo quedó resuelto por última vez. Lo sella chatwoot_portal_estado_hilo y lo lee la regla de los 7 días; al reabrir no se borra.';

create unique index conversations_case_claim_uidx
  on public.conversations (case_claim_id)
  where case_claim_id is not null;

-- ─── 3. Un hilo vivo por cliente y canal, solo entre los que no son de un caso ─
drop index public.conversations_client_channel_live_idx;
create unique index conversations_client_channel_live_idx
  on public.conversations (tenant_id, client_id, channel)
  where deleted_at is null and case_claim_id is null;

-- El vínculo hilo ↔ caso no lo pone el equipo por PostgREST (tiene UPDATE por tenant sobre
-- `conversations`, 0540) y siempre es coherente: mismo tenant y mismo cliente. `security
-- invoker` como la guarda de la 0521: dentro de una función `security definer` el
-- `current_user` es su dueño y pasa.
create function public.conversations_caso_guarda()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if tg_op = 'UPDATE' and new.case_claim_id is not distinct from old.case_claim_id then
    return new;
  end if;
  if tg_op = 'INSERT' and new.case_claim_id is null then
    return new;
  end if;
  if current_user = 'authenticated' then
    raise exception 'El hilo de un caso solo lo crea el portal.' using errcode = '42501';
  end if;
  if new.case_claim_id is not null and not exists (
    select 1 from public.client_claims k
    where k.id = new.case_claim_id
      and k.tenant_id = new.tenant_id
      and (k.client_id is null or k.client_id = new.client_id)
  ) then
    raise exception 'El caso no es del mismo tenant y cliente que el hilo.' using errcode = '23514';
  end if;
  return new;
end;
$function$;

comment on function public.conversations_caso_guarda() is
  'SDD-0719: guarda de conversations.case_claim_id. authenticated no lo pone ni lo cambia (security invoker: las funciones security definer pasan); para los demás, el caso tiene que ser del mismo tenant y cliente que el hilo.';

create trigger conversations_caso_guarda
  before insert or update of case_claim_id on public.conversations
  for each row execute function public.conversations_caso_guarda();

-- ─── 4. Los archivos de un mensaje ───────────────────────────────────────────
create table public.conversation_message_attachments (
  id                     uuid primary key default gen_random_uuid(),
  tenant_id              uuid not null references public.tenants(id) on delete cascade,
  message_id             uuid not null references public.conversation_messages(id) on delete cascade,
  storage_path           text not null,
  file_name              text not null check (pg_catalog.char_length(file_name) between 1 and 255),
  content_type           text not null,
  size_bytes             bigint not null check (size_bytes > 0),
  kind                   text not null check (kind in ('foto', 'documento', 'video')),
  origin                 text not null check (origin in ('portal', 'chatwoot')),
  chatwoot_attachment_id bigint check (chatwoot_attachment_id > 0),
  created_at             timestamptz not null default now(),
  purged_at              timestamptz,
  constraint conversation_message_attachments_storage_path_key unique (storage_path),
  -- La ruta empieza por el tenant: {tenant}/{hilo}/{mensaje}/{uuid}.{ext}.
  constraint conversation_message_attachments_ruta_del_tenant
    check (storage_path like tenant_id::text || '/%'),
  -- Clase, tipo y tope de la spec §4.3 (S-1 a S-3).
  constraint conversation_message_attachments_clase check (
    (kind = 'foto' and size_bytes <= 10485760
      and content_type in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'))
    or (kind = 'documento' and size_bytes <= 10485760 and content_type = 'application/pdf')
    or (kind = 'video' and size_bytes <= 52428800
      and content_type in ('video/mp4', 'video/quicktime', 'video/webm'))
  )
);

create index conversation_message_attachments_message_idx
  on public.conversation_message_attachments (message_id);
create unique index conversation_message_attachments_chatwoot_uidx
  on public.conversation_message_attachments (tenant_id, chatwoot_attachment_id)
  where chatwoot_attachment_id is not null;
-- La purga de los 12 meses recorre por fecha lo que todavía tiene objeto.
create index conversation_message_attachments_por_purgar_idx
  on public.conversation_message_attachments (created_at)
  where purged_at is null;

comment on table public.conversation_message_attachments is
  'SDD-0719 §4.3: los archivos de un mensaje de un caso, en el depósito privado soporte-adjuntos. origin: quién lo subió (portal o chatwoot). chatwoot_attachment_id: una sola vez por adjunto de Chatwoot. purged_at: el objeto ya se borró por la conservación de 12 meses y la fila queda. La lee el equipo por tenant; el cliente del portal no la lee directo; solo escribe el servidor.';

-- El archivo es del mismo tenant que su mensaje, y por mensaje van hasta 5, con un video a
-- lo sumo (S-2 y S-3). Solo en el alta: la purga cambia `purged_at` y nada más.
create function public.conversation_message_attachments_coherente()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_total  integer;
  v_videos integer;
begin
  if not exists (
    select 1 from public.conversation_messages m
    where m.id = new.message_id and m.tenant_id = new.tenant_id
  ) then
    raise exception 'El archivo no es del mismo tenant que su mensaje.' using errcode = '23514';
  end if;
  select pg_catalog.count(*), pg_catalog.count(*) filter (where a.kind = 'video')
    into v_total, v_videos
  from public.conversation_message_attachments a
  where a.message_id = new.message_id;
  if v_total >= 5 then
    raise exception 'Un mensaje lleva hasta 5 archivos.' using errcode = '23514';
  end if;
  if new.kind = 'video' and v_videos >= 1 then
    raise exception 'Un mensaje lleva un solo video.' using errcode = '23514';
  end if;
  return new;
end;
$function$;

comment on function public.conversation_message_attachments_coherente() is
  'SDD-0719 §4.3: al registrar un archivo, comprueba que sea del mismo tenant que su mensaje y que el mensaje no pase de 5 archivos ni de un video.';

create trigger conversation_message_attachments_coherente
  before insert on public.conversation_message_attachments
  for each row execute function public.conversation_message_attachments_coherente();

alter table public.conversation_message_attachments enable row level security;

-- El equipo: lectura con la misma regla que los mensajes (0540).
create policy conversation_message_attachments_select_por_modulo
  on public.conversation_message_attachments
  for select to authenticated
  using (tenant_id = (select public.get_user_tenant_id())
         and (select public.user_has_module('conversaciones', false)));
create policy conversation_message_attachments_service_role
  on public.conversation_message_attachments
  for all to service_role using (true) with check (true);

revoke all on public.conversation_message_attachments from public, anon, authenticated;
grant select on public.conversation_message_attachments to authenticated;
grant all on public.conversation_message_attachments to service_role;

-- ─── 5. El depósito privado ──────────────────────────────────────────────────
-- 50 MB es el tope del video; el de 10 MB de fotos y PDF lo pone el servidor y lo repite el
-- check de la tabla. Sin policies en storage.objects: ni el cliente ni el equipo tocan el
-- depósito; el servidor emite el permiso de subida y los enlaces firmados.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('soporte-adjuntos', 'soporte-adjuntos', false, 52428800,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
              'application/pdf', 'video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do nothing;

-- ─── 6. Catálogo de flags: la definición de 0519 más soporte_casos ───────────
create or replace function public.feature_flag_catalog()
returns table (key text, enabled boolean, description text)
language sql
immutable
set search_path = public, pg_catalog
as $$
  select *
  from (values
    ('customs_seniat',        false, 'Aduana SENIAT workflow'),
    ('cargo_insurance',       false, 'Seguro de carga'),
    ('hs_autodetect',         true,  'Auto-detección HS code'),
    ('cn_translation',        true,  'Traductor CN'),
    ('ai_copilot',            false, 'AI Copilot conversacional'),
    ('whatsapp',              true,  'Integración WhatsApp Business'),
    ('email_sequences',       false, 'Email sequences automáticas'),
    ('branding_xcliente',     true,  'Branding personalizado por cliente'),
    ('multi_currency',        true,  'Multi-moneda USD/VES/CNY'),
    ('vault',                 true,  'No-Olvidar (caja fuerte)'),
    ('audit_log',             true,  'Audit log con drill-down'),
    ('api_public',            false, 'API pública para terceros'),
    ('webhooks',              true,  'Webhooks salientes'),
    ('comments',              true,  'Comments con @menciones'),
    ('consolidation_partial', true,  'Consolidación parcial'),
    ('portal_cliente',        true,  'Portal del cliente externo'),
    ('mobile_operator',       false, 'App móvil operario CN/VE'),
    ('sustainability',        false, 'Reportes de sustentabilidad'),
    ('backup_auto',           true,  'Backup automático'),
    ('sso',                   false, 'Single Sign-On'),
    ('marketing_news',        false, 'Marketing · Generador de Noticias Web'),
    ('dispatch.show_warehouse_location', false,
     'Mostrar pasillo/zona/estante del paquete en bodeguero PWA. Activar solo cuando la bodega esté zoneada y los paquetes tengan warehouse_location populado.'),
    -- SDD-0585: la Bandeja de Chatwoot dentro de Studio. Apagada hasta que el
    -- token de la Platform App esté en el servidor y los agentes vinculados.
    ('chatwoot_inbox',        false, 'Bandeja de Chatwoot dentro de Studio'),
    -- SDD-0586 (10.5): el chat del portal en Chatwoot. Apagado de nacimiento:
    -- encenderlo es un OK nominal de Sam, con T1 a T4 publicados (E10-D42).
    ('chatwoot_portal',       false, 'Conversaciones del portal en Chatwoot'),
    -- SDD-0719: Soporte del portal por casos. Apagado de nacimiento: encenderlo es
    -- un OK nominal de Sam y exige chatwoot_portal encendido (spec §4.8).
    ('soporte_casos',         false, 'Soporte del portal por casos')
  ) as t(key, enabled, description);
$$;

comment on function public.feature_flag_catalog() is
  'SDD-0240: catálogo canónico de feature flags (key, default, descripción). Fuente única del seed inicial y del trigger de tenant nuevo. Espejo en TS: lib/studio/feature-flags-types.ts (FEATURE_FLAG_DEFAULTS), verificado por feature-flags-catalog.test.ts. Última definición: 0574 (SDD-0719, soporte_casos).';

revoke all on function public.feature_flag_catalog() from public;
revoke all on function public.feature_flag_catalog() from anon;
grant execute on function public.feature_flag_catalog() to service_role;

insert into public.feature_flags (tenant_id, key, enabled, description)
select t.id, c.key, c.enabled, c.description
from public.tenants t
cross join public.feature_flag_catalog() c
where c.key = 'soporte_casos'
on conflict (tenant_id, key) do nothing;

-- ─── 7. El principal de la sesión del portal ─────────────────────────────────
-- La misma resolución de `portal_post_message` (0431, SDD-0385): sesión → vínculo activo →
-- mismo tenant → cliente vivo, y exactamente uno. El tenant y el cliente salen de aquí,
-- nunca de un parámetro (SDD-0552). Interna: no la ejecuta nadie más que las funciones de
-- esta migración, que corren como su dueño.
create function public.soporte_casos_principal(
  out o_client_id uuid,
  out o_tenant_id uuid,
  out o_name      text,
  out o_markbox   text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_matches bigint;
begin
  select principal.client_id, principal.tenant_id, principal.name, principal.markbox, principal.matches
    into o_client_id, o_tenant_id, o_name, o_markbox, v_matches
  from (
    select cu.client_id, cu.tenant_id, c.name, c.markbox,
      pg_catalog.count(*) over () as matches
    from public.client_users cu
    join public.clients c
      on c.id = cu.client_id
     and c.tenant_id = cu.tenant_id
     and c.deleted_at is null
    where cu.auth_user_id = (select auth.uid())
      and cu.status = 'active'
  ) principal
  limit 1;

  if v_matches is distinct from 1 or o_client_id is null or o_tenant_id is null then
    raise exception 'No autorizado: la sesión no es un cliente válido del portal'
      using errcode = '42501';
  end if;
end;
$function$;

comment on function public.soporte_casos_principal() is
  'SDD-0719: el cliente del portal de la sesión (cliente, tenant, nombre y Shipping Mark), con la resolución de portal_post_message (0431). Falla 42501 si la sesión no es exactamente un cliente activo y vivo. Interna: sin EXECUTE para nadie.';

-- ─── 8. Crear un caso ────────────────────────────────────────────────────────
--
-- Reclamo + hilo + primer mensaje (+ acuse), todo o nada. El cliente solo pone el título,
-- el tipo, la descripción y, si quiere, un embarque suyo; el monto, el seguro, el estado y
-- el origen los fija la función (0 / false / reportado / portal), como la acción de hoy.
-- Un embarque que no es suyo se ignora, no se vincula.
--
-- Idempotente por `p_request_id` (SDD-0599): un reintento devuelve el mismo caso con
-- `replayed`. El candado por tenant ordena el correlativo y los dos intentos simultáneos; la
-- acción vieja y Studio no lo toman, así que un choque de código se reintenta.
--
-- El acuse: `p_acuse` solo dice si va (verdadero o nulo) o no (falso). El TEXTO es fijo y vive
-- aquí, con el número del caso puesto: quien llama la función con su sesión del portal no puede
-- dejar un texto suyo como mensaje de «DTD Cargo». Queda como mensaje `out` del sistema
-- (`author_name = 'DTD Cargo'`, sin `author_user_id`, `external_msg_id = 'acuse:<caso>'`), un
-- instante después del mensaje del cliente. No va a Chatwoot (la cola solo toma `in`), no
-- baja el `unread_count` ni mueve `last_message_at`. Cambiar el texto es otra migración.
create function public.portal_caso_crear(
  p_title       text,
  p_claim_type  text,
  p_description text,
  p_shipment_id uuid,
  p_request_id  uuid,
  p_acuse       boolean default true
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_yo          record;
  v_title       text := pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_title, '')), '\s+', ' ', 'g');
  v_tipo        text := pg_catalog.btrim(coalesce(p_claim_type, ''));
  v_descripcion text := pg_catalog.btrim(coalesce(p_description, ''));
  v_acuse       text;
  v_ahora       timestamptz := pg_catalog.now();
  v_anio        text := pg_catalog.to_char(pg_catalog.now(), 'YYYY');
  v_external    text;
  v_claim_id    uuid;
  v_code        text;
  v_conv_id     uuid;
  v_message_id  uuid;
  v_ship_id     uuid;
  v_ship_code   text;
  v_max         integer;
  v_intento     integer := 0;
  v_choque      text;
begin
  if p_request_id is null then
    raise exception 'CASO_SIN_INTENTO' using errcode = '22023', detail = 'Falta el identificador del intento.';
  end if;

  v_yo := public.soporte_casos_principal();

  if not exists (
    select 1 from public.feature_flags f
    where f.tenant_id = v_yo.o_tenant_id and f.key = 'soporte_casos' and f.enabled
  ) then
    raise exception 'SOPORTE_CASOS_APAGADO' using errcode = 'SC001', detail = 'Soporte por casos no está encendido.';
  end if;

  if pg_catalog.char_length(v_title) not between 3 and 120 then
    raise exception 'CASO_TITULO_INVALIDO' using errcode = '22023', detail = 'El título lleva de 3 a 120 caracteres.';
  end if;
  if v_tipo not in ('dano', 'faltante', 'retraso', 'otro') then
    raise exception 'CASO_TIPO_INVALIDO' using errcode = '22023', detail = 'El tipo es dano, faltante, retraso u otro.';
  end if;
  if v_descripcion = '' or pg_catalog.char_length(v_descripcion) > 2000 then
    raise exception 'CASO_DESCRIPCION_INVALIDA' using errcode = '22023', detail = 'La descripción es obligatoria y lleva hasta 2000 caracteres.';
  end if;

  -- El candado, y después la búsqueda: el segundo de dos intentos simultáneos espera aquí y
  -- encuentra el caso del primero.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('soporte_casos'), pg_catalog.hashtext(v_yo.o_tenant_id::text));

  v_external := 'portal:' || v_yo.o_client_id::text || ':' || p_request_id::text;

  <<intentos>>
  loop
    v_intento := v_intento + 1;

    -- Antes de crear nada: un reintento no gasta correlativo ni abre otro hilo.
    select k.id, k.claim_code into v_claim_id, v_code
    from public.client_claims k
    where k.tenant_id = v_yo.o_tenant_id
      and k.client_markbox = v_yo.o_markbox
      and k.client_request_id = p_request_id;
    if v_claim_id is not null then
      select c.id into v_conv_id
      from public.conversations c
      where c.case_claim_id = v_claim_id and c.tenant_id = v_yo.o_tenant_id;
      select m.id into v_message_id
      from public.conversation_messages m
      where m.tenant_id = v_yo.o_tenant_id and m.external_msg_id = v_external
        and m.conversation_id = v_conv_id;
      return pg_catalog.jsonb_build_object(
        'claim_id', v_claim_id, 'claim_code', v_code,
        'conversation_id', v_conv_id, 'message_id', v_message_id, 'replayed', true);
    end if;

    -- El correlativo RC-AAAA-NNN, con la regla de next_claim_code (0152) sin su
    -- assert_tenant_match, que el cliente del portal no pasa.
    select coalesce(pg_catalog.max(
             (pg_catalog.regexp_match(k.claim_code, '^RC-' || v_anio || '-(\d+)$'))[1]::integer), 0) + 1
      into v_max
    from public.client_claims k
    where k.tenant_id = v_yo.o_tenant_id;
    v_code := 'RC-' || v_anio || '-' || pg_catalog.lpad(v_max::text, 3, '0');

    -- El embarque, solo si es del propio cliente (tenant y Shipping Mark de la sesión).
    v_ship_id := null;
    v_ship_code := null;
    if p_shipment_id is not null then
      select s.id, s.code into v_ship_id, v_ship_code
      from public.shipments s
      where s.id = p_shipment_id
        and s.tenant_id = v_yo.o_tenant_id
        and s.client_markbox = v_yo.o_markbox
        and s.deleted_at is null;
    end if;

    begin
      insert into public.client_claims (
        tenant_id, claim_code, client_id, client_markbox, client_name,
        shipment_id, shipment_code, container_code, claim_type, description,
        amount_usd, insured, status, source, created_by, client_request_id, case_title
      ) values (
        v_yo.o_tenant_id, v_code, v_yo.o_client_id, v_yo.o_markbox, v_yo.o_name,
        v_ship_id, v_ship_code, null, v_tipo, v_descripcion,
        0, false, 'reportado', 'portal', (select auth.uid()), p_request_id, v_title
      )
      returning id into v_claim_id;
      exit intentos;
    exception when unique_violation then
      get stacked diagnostics v_choque = constraint_name;
      -- Otro camino (la acción vieja o Studio) tomó ese código, o el mismo intento entró por
      -- la acción vieja: se vuelve a mirar. Tres vueltas y se rinde.
      if v_intento >= 3 or v_choque not in ('client_claims_tenant_id_claim_code_key', 'client_claims_client_request_uidx') then
        raise;
      end if;
      v_claim_id := null;
    end;
  end loop intentos;

  insert into public.conversations (
    tenant_id, client_id, ref, channel, status, is_case, subject, case_claim_id, last_message_at, unread_count
  ) values (
    v_yo.o_tenant_id, v_yo.o_client_id, public.next_conversation_ref(v_yo.o_tenant_id), 'portal', 'abierto',
    true, v_code || ' · ' || v_title, v_claim_id, v_ahora, 1
  )
  returning id into v_conv_id;

  insert into public.conversation_messages (
    tenant_id, conversation_id, direction, author_name, body, sent_at, external_msg_id
  ) values (
    v_yo.o_tenant_id, v_conv_id, 'in', v_yo.o_name, v_descripcion, v_ahora, v_external
  )
  returning id into v_message_id;

  if coalesce(p_acuse, true) then
    v_acuse := 'Recibimos tu caso. Este es tu número de caso: ' || v_code || '. Nuestro equipo ya lo tiene y te respondemos aquí mismo en horario de oficina. Te avisamos cuando haya respuesta.';
    insert into public.conversation_messages (
      tenant_id, conversation_id, direction, author_name, author_user_id, body, sent_at, external_msg_id
    ) values (
      v_yo.o_tenant_id, v_conv_id, 'out', 'DTD Cargo', null, v_acuse,
      v_ahora + interval '1 millisecond', 'acuse:' || v_claim_id::text
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'claim_id', v_claim_id, 'claim_code', v_code,
    'conversation_id', v_conv_id, 'message_id', v_message_id, 'replayed', false);
end;
$function$;

comment on function public.portal_caso_crear(text, text, text, uuid, uuid, boolean) is
  'SDD-0719: el cliente del portal de la sesión crea un caso: reclamo (reportado, monto 0, sin seguro, origen portal), su hilo (portal, is_case, case_claim_id, «código · título») y el primer mensaje con la descripción, más el acuse del sistema (texto fijo con el número del caso; p_acuse = false lo omite). Idempotente por p_request_id. Un embarque ajeno se ignora. Con soporte_casos apagado rechaza (SC001). Devuelve {claim_id, claim_code, conversation_id, message_id, replayed}.';

-- ─── 9. Responder en un caso ─────────────────────────────────────────────────
--
-- Un mensaje del cliente en el hilo de SU caso. El cuerpo puede ir vacío solo si el mensaje
-- lleva archivos (los registra el servidor después, con el `message_id` que sale de aquí).
-- Idempotente por `p_request_id`, con el mismo `external_msg_id` de la 0512.
--
-- La regla de los 7 días (spec §4.2, S-9): a un caso `resuelto` el mensaje entra y lo reabre
-- si pasaron hasta 7 días desde `last_resolved_at`; después, SC003, y el portal ofrece un caso
-- nuevo. Un resuelto sin sello (no pasó por chatwoot_portal_estado_hilo) se reabre: no hay
-- fecha que pruebe que el plazo venció. El reintento se mira ANTES del plazo: un mensaje que
-- ya entró no se vuelve un error porque el reintento llegó tarde.
create function public.portal_caso_responder(
  p_claim_id     uuid,
  p_body         text,
  p_request_id   uuid,
  p_con_archivos boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_yo          record;
  v_body        text := pg_catalog.btrim(coalesce(p_body, ''));
  v_ahora       timestamptz := pg_catalog.now();
  v_external    text;
  v_conv_id     uuid;
  v_status      public.conversation_status;
  v_resolved_at timestamptz;
  v_message_id  uuid;
  v_previo_conv uuid;
  v_reabierto   boolean := false;
begin
  if p_request_id is null then
    raise exception 'CASO_SIN_INTENTO' using errcode = '22023', detail = 'Falta el identificador del intento.';
  end if;

  v_yo := public.soporte_casos_principal();

  if not exists (
    select 1 from public.feature_flags f
    where f.tenant_id = v_yo.o_tenant_id and f.key = 'soporte_casos' and f.enabled
  ) then
    raise exception 'SOPORTE_CASOS_APAGADO' using errcode = 'SC001', detail = 'Soporte por casos no está encendido.';
  end if;

  if v_body = '' and not coalesce(p_con_archivos, false) then
    raise exception 'CASO_MENSAJE_VACIO' using errcode = '22023', detail = 'El mensaje va con texto o con archivos.';
  end if;
  if pg_catalog.char_length(v_body) > 4000 then
    raise exception 'CASO_MENSAJE_LARGO' using errcode = '22023', detail = 'El mensaje lleva hasta 4000 caracteres.';
  end if;

  -- El hilo vivo del caso, solo si el caso es del cliente de la sesión. La misma respuesta
  -- para «no existe» y «no es tuyo». `no key update`, como la vuelta de la 0520: ordena esta
  -- respuesta con el cambio de estado que llega de Chatwoot.
  select c.id, c.status, c.last_resolved_at into v_conv_id, v_status, v_resolved_at
  from public.conversations c
  join public.client_claims k on k.id = c.case_claim_id
  where k.id = p_claim_id
    and k.tenant_id = v_yo.o_tenant_id
    and k.client_id = v_yo.o_client_id
    and k.deleted_at is null
    and c.tenant_id = v_yo.o_tenant_id
    and c.client_id = v_yo.o_client_id
    and c.channel = 'portal'
    and c.deleted_at is null
  for no key update of c;
  if v_conv_id is null then
    raise exception 'CASO_NO_ENCONTRADO' using errcode = 'SC004', detail = 'El caso no existe o no es de este cliente.';
  end if;

  v_external := 'portal:' || v_yo.o_client_id::text || ':' || p_request_id::text;

  select m.id, m.conversation_id into v_message_id, v_previo_conv
  from public.conversation_messages m
  where m.tenant_id = v_yo.o_tenant_id and m.external_msg_id = v_external;
  if v_message_id is not null then
    return pg_catalog.jsonb_build_object(
      'conversation_id', v_previo_conv, 'message_id', v_message_id, 'replayed', true, 'reabierto', false);
  end if;

  if v_status = 'resuelto' then
    if v_resolved_at is not null and v_ahora - v_resolved_at > interval '7 days' then
      raise exception 'CASO_CERRADO_FUERA_DE_PLAZO' using errcode = 'SC003',
        detail = 'El caso se cerró hace más de 7 días; hay que crear uno nuevo.';
    end if;
    v_reabierto := true;
  end if;

  insert into public.conversation_messages (
    tenant_id, conversation_id, direction, author_name, body, sent_at, external_msg_id
  ) values (
    v_yo.o_tenant_id, v_conv_id, 'in', v_yo.o_name, v_body, v_ahora, v_external
  )
  returning id into v_message_id;

  -- `last_resolved_at` no se borra: dice cuándo se cerró por última vez.
  update public.conversations c
  set last_message_at = v_ahora,
      unread_count = c.unread_count + 1,
      status = case when c.status = 'resuelto' then 'abierto' else c.status end
  where c.id = v_conv_id;

  return pg_catalog.jsonb_build_object(
    'conversation_id', v_conv_id, 'message_id', v_message_id, 'replayed', false, 'reabierto', v_reabierto);
end;
$function$;

comment on function public.portal_caso_responder(uuid, text, uuid, boolean) is
  'SDD-0719: el cliente del portal de la sesión responde en el hilo de su caso. Cuerpo vacío solo con p_con_archivos. Idempotente por p_request_id. A un caso resuelto lo reabre si pasaron hasta 7 días desde last_resolved_at; después rechaza con SC003. Un caso ajeno o inexistente, SC004. Con soporte_casos apagado, SC001. Devuelve {conversation_id, message_id, replayed, reabierto}.';

-- ─── 10. Los casos del cliente, para derivar su estado ───────────────────────
--
-- Solo lee, y solo los del cliente de la sesión (la misma frontera de la policy de la 0419:
-- tenant, Shipping Mark y, si el reclamo conserva su ficha, la misma ficha). Los reclamos
-- anteriores a los casos salen sin hilo. El acuse no cuenta como movimiento ni como respuesta
-- del equipo: el último mensaje y `equipo_respondio` lo saltan. La etiqueta (Recibido, En
-- revisión, Te respondimos, Cerrado; spec §4.7) la arma el portal con estas columnas.
create function public.portal_casos_listar()
returns table (
  claim_id           uuid,
  claim_code         text,
  title              text,
  claim_type         text,
  claim_status       text,
  created_at         timestamptz,
  conversation_id    uuid,
  hilo_estado        text,
  resolved_at        timestamptz,
  ultimo_mensaje_at  timestamptz,
  ultimo_mensaje_dir text,
  equipo_respondio   boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_yo record;
begin
  v_yo := public.soporte_casos_principal();

  if not exists (
    select 1 from public.feature_flags f
    where f.tenant_id = v_yo.o_tenant_id and f.key = 'soporte_casos' and f.enabled
  ) then
    raise exception 'SOPORTE_CASOS_APAGADO' using errcode = 'SC001', detail = 'Soporte por casos no está encendido.';
  end if;

  return query
  select k.id, k.claim_code, k.case_title, k.claim_type, k.status, k.created_at,
         c.id, c.status::text, c.last_resolved_at,
         ult.sent_at, ult.direction::text,
         coalesce(resp.hubo, false)
  from public.client_claims k
  left join public.conversations c
    on c.case_claim_id = k.id
   and c.tenant_id = k.tenant_id
   and c.client_id = v_yo.o_client_id
   and c.deleted_at is null
  left join lateral (
    select m.sent_at, m.direction
    from public.conversation_messages m
    where m.conversation_id = c.id
      and m.tenant_id = k.tenant_id
      and m.external_msg_id is distinct from 'acuse:' || k.id::text
    order by m.sent_at desc, m.id desc
    limit 1
  ) ult on true
  left join lateral (
    select true as hubo
    from public.conversation_messages m
    where m.conversation_id = c.id
      and m.tenant_id = k.tenant_id
      and m.direction = 'out'
      and m.external_msg_id is distinct from 'acuse:' || k.id::text
    limit 1
  ) resp on true
  where k.tenant_id = v_yo.o_tenant_id
    and k.client_markbox = v_yo.o_markbox
    and (k.client_id is null or k.client_id = v_yo.o_client_id)
    and k.deleted_at is null
  order by coalesce(ult.sent_at, k.created_at) desc, k.id
  limit 200;
end;
$function$;

comment on function public.portal_casos_listar() is
  'SDD-0719 §4.7: los casos del cliente del portal de la sesión, con lo necesario para derivar el estado que ve: estado del hilo, last_resolved_at, fecha y dirección del último mensaje que no es el acuse, y si el equipo ya respondió (sin contar el acuse). Solo lee. Los reclamos sin hilo salen con el hilo en NULL. Hasta 200. Con soporte_casos apagado, SC001.';

-- ─── 11. El estado del hilo sella last_resolved_at ────────────────────────────────
-- La definición de la 0521 con un cambio: al pasar a `resuelto` guarda la hora en
-- `last_resolved_at`; al salir de `resuelto` no la borra.
create or replace function public.chatwoot_portal_estado_hilo(
  p_tenant_id                uuid,
  p_chatwoot_conversation_id bigint
)
returns table (resultado text, estado text)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
#variable_conflict use_column
declare
  v_hilo      uuid;
  v_espejo    text;
  v_nuevo     public.conversation_status;
  v_actual    public.conversation_status;
  v_archivado timestamptz;
begin
  if p_tenant_id is null then
    raise exception 'chatwoot_portal_estado_hilo: falta el tenant' using errcode = '22023';
  end if;
  if p_chatwoot_conversation_id is null or p_chatwoot_conversation_id <= 0 or p_chatwoot_conversation_id > 2147483647 then
    raise exception 'chatwoot_portal_estado_hilo: id de Chatwoot inválido' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.feature_flags f
    where f.tenant_id = p_tenant_id and f.key = 'chatwoot_portal' and f.enabled
  ) then
    resultado := 'apagado';
    return next;
    return;
  end if;

  select hl.conversation_id into v_hilo
  from public.chatwoot_portal_hilos hl
  where hl.tenant_id = p_tenant_id and hl.chatwoot_conversation_id = p_chatwoot_conversation_id;
  if v_hilo is null then
    resultado := 'sin_hilo';
    return next;
    return;
  end if;

  select cc.status into v_espejo
  from public.chatwoot_conversations cc
  where cc.tenant_id = p_tenant_id and cc.conversation_id = p_chatwoot_conversation_id;
  if v_espejo is null then
    resultado := 'sin_espejo';
    return next;
    return;
  end if;
  v_nuevo := case v_espejo
    when 'open'     then 'abierto'
    when 'resolved' then 'resuelto'
    when 'pending'  then 'pendiente'
    when 'snoozed'  then 'pendiente'
  end::public.conversation_status;

  select c.status, c.deleted_at into v_actual, v_archivado
  from public.conversations c
  where c.id = v_hilo and c.tenant_id = p_tenant_id and c.channel = 'portal'
  for no key update;
  if not found then
    resultado := 'sin_hilo';
    return next;
    return;
  end if;
  if v_archivado is not null then
    resultado := 'archivado';
    return next;
    return;
  end if;
  if v_actual = v_nuevo then
    resultado := 'igual';
    estado := v_actual::text;
    return next;
    return;
  end if;

  update public.conversations c
  set status = v_nuevo,
      last_resolved_at = case when v_nuevo = 'resuelto' then pg_catalog.now() else c.last_resolved_at end
  where c.id = v_hilo;
  resultado := 'actualizado';
  estado := v_nuevo::text;
  return next;
end;
$function$;

comment on function public.chatwoot_portal_estado_hilo(uuid, bigint) is
  'SDD-0586 E10-D39: lleva el estado de la conversación de Chatwoot al hilo del portal, leído del espejo chatwoot_conversations (ordenado por source_updated_at), nunca del evento: open → abierto, resolved → resuelto, pending y snoozed → pendiente. Escribe solo si cambia. No toca un hilo archivado, otro canal ni otro tenant, ni nada con el flag apagado. SDD-0719: al pasar a resuelto sella conversations.last_resolved_at; al salir no lo borra.';

-- ─── 12. El chat abierto, con el interruptor ─────────────────────────────────
-- Las dos firmas, desde su definición vigente (0431 y 0512), con dos cambios: con
-- `soporte_casos` encendido rechazan el mensaje nuevo (SC002), y el hilo que buscan es el
-- que NO es de un caso. Apagado, hacen lo de hoy.
create or replace function public.portal_post_message(p_body text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_client_id uuid;
  v_tenant uuid;
  v_name text;
  v_matches bigint;
  v_conv_id uuid;
  v_ref text;
  v_body text := pg_catalog.btrim(coalesce(p_body, ''));
begin
  if v_body = '' then
    raise exception 'El mensaje no puede estar vacío';
  end if;
  if pg_catalog.length(v_body) > 4000 then
    raise exception 'El mensaje es demasiado largo (máx 4000)';
  end if;

  -- Una sola resolución: sesión → vínculo activo → mismo tenant → cliente vivo.
  select principal.client_id, principal.tenant_id, principal.name, principal.matches
  into v_client_id, v_tenant, v_name, v_matches
  from (
    select cu.client_id, cu.tenant_id, c.name,
      pg_catalog.count(*) over () as matches
    from public.client_users cu
    join public.clients c
      on c.id = cu.client_id
     and c.tenant_id = cu.tenant_id
     and c.deleted_at is null
    where cu.auth_user_id = (select auth.uid())
      and cu.status = 'active'
  ) principal
  limit 1;

  if v_matches is distinct from 1 or v_client_id is null or v_tenant is null then
    raise exception 'No autorizado: la sesión no es un cliente válido del portal'
      using errcode = '42501';
  end if;

  -- SDD-0719: con Soporte por casos encendido, el chat abierto no recibe mensajes nuevos.
  if exists (
    select 1 from public.feature_flags f
    where f.tenant_id = v_tenant and f.key = 'soporte_casos' and f.enabled
  ) then
    raise exception 'SOPORTE_POR_CASOS' using errcode = 'SC002', detail = 'Ahora Soporte funciona por casos.';
  end if;

  select c.id into v_conv_id
  from public.conversations c
  where c.tenant_id = v_tenant and c.client_id = v_client_id
    and c.channel = 'portal' and c.deleted_at is null
    and c.case_claim_id is null
  limit 1;

  if v_conv_id is null then
    v_ref := public.next_conversation_ref(v_tenant);
    insert into public.conversations (
      tenant_id, client_id, ref, channel, status, last_message_at, unread_count
    ) values (
      v_tenant, v_client_id, v_ref, 'portal', 'abierto', pg_catalog.now(), 0
    ) returning id into v_conv_id;
  end if;

  insert into public.conversation_messages (
    tenant_id, conversation_id, direction, author_name, body, sent_at
  ) values (
    v_tenant, v_conv_id, 'in', v_name, v_body, pg_catalog.now()
  );

  update public.conversations
  set last_message_at = pg_catalog.now(),
      unread_count = unread_count + 1,
      status = case when status = 'resuelto' then 'abierto' else status end
  where id = v_conv_id and tenant_id = v_tenant and client_id = v_client_id;

  return v_conv_id;
end;
$function$;

comment on function public.portal_post_message(text) is
  'SDD-0385: inbound Portal fail-closed. Resuelve auth.uid contra client_users activo y cliente vivo con tenant coherente; crea/reusa sólo su hilo Portal, inserta inbound, incrementa unread y reabre resuelto. SDD-0719: con soporte_casos encendido rechaza (SC002) y nunca escribe en el hilo de un caso.';

create or replace function public.portal_post_message(p_body text, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_client_id uuid;
  v_tenant uuid;
  v_name text;
  v_matches bigint;
  v_conv_id uuid;
  v_ref text;
  v_message_id uuid;
  v_external text;
  v_body text := pg_catalog.btrim(coalesce(p_body, ''));
begin
  if p_request_id is null then
    raise exception 'Falta el identificador del intento' using errcode = '22023';
  end if;
  if v_body = '' then
    raise exception 'El mensaje no puede estar vacío';
  end if;
  if pg_catalog.length(v_body) > 4000 then
    raise exception 'El mensaje es demasiado largo (máx 4000)';
  end if;

  -- Una sola resolución: sesión → vínculo activo → mismo tenant → cliente vivo.
  select principal.client_id, principal.tenant_id, principal.name, principal.matches
  into v_client_id, v_tenant, v_name, v_matches
  from (
    select cu.client_id, cu.tenant_id, c.name,
      pg_catalog.count(*) over () as matches
    from public.client_users cu
    join public.clients c
      on c.id = cu.client_id
     and c.tenant_id = cu.tenant_id
     and c.deleted_at is null
    where cu.auth_user_id = (select auth.uid())
      and cu.status = 'active'
  ) principal
  limit 1;

  if v_matches is distinct from 1 or v_client_id is null or v_tenant is null then
    raise exception 'No autorizado: la sesión no es un cliente válido del portal'
      using errcode = '42501';
  end if;

  -- El índice de 0106 es por tenant: el cliente va en el valor, para que el mismo
  -- identificador en otro cliente no choque ni le diga que ya existe.
  v_external := 'portal:' || v_client_id::text || ':' || p_request_id::text;

  -- Antes de crear nada: un reintento no abre hilo ni gasta correlativo.
  select m.conversation_id into v_conv_id
  from public.conversation_messages m
  where m.tenant_id = v_tenant and m.external_msg_id = v_external;
  if v_conv_id is not null then
    return pg_catalog.jsonb_build_object('conversation_id', v_conv_id, 'replayed', true);
  end if;

  -- SDD-0719: con Soporte por casos encendido, el chat abierto no recibe mensajes nuevos.
  -- Va después del reintento: un mensaje que ya había entrado sigue respondiendo «repetido».
  if exists (
    select 1 from public.feature_flags f
    where f.tenant_id = v_tenant and f.key = 'soporte_casos' and f.enabled
  ) then
    raise exception 'SOPORTE_POR_CASOS' using errcode = 'SC002', detail = 'Ahora Soporte funciona por casos.';
  end if;

  select c.id into v_conv_id
  from public.conversations c
  where c.tenant_id = v_tenant and c.client_id = v_client_id
    and c.channel = 'portal' and c.deleted_at is null
    and c.case_claim_id is null
  limit 1;

  if v_conv_id is null then
    v_ref := public.next_conversation_ref(v_tenant);
    insert into public.conversations (
      tenant_id, client_id, ref, channel, status, last_message_at, unread_count
    ) values (
      v_tenant, v_client_id, v_ref, 'portal', 'abierto', pg_catalog.now(), 0
    ) returning id into v_conv_id;
  end if;

  -- Dos intentos a la vez: el segundo espera al primero y no inserta.
  insert into public.conversation_messages (
    tenant_id, conversation_id, direction, author_name, body, sent_at, external_msg_id
  ) values (
    v_tenant, v_conv_id, 'in', v_name, v_body, pg_catalog.now(), v_external
  )
  on conflict (tenant_id, external_msg_id) where external_msg_id is not null do nothing
  returning id into v_message_id;

  if v_message_id is null then
    return pg_catalog.jsonb_build_object('conversation_id', v_conv_id, 'replayed', true);
  end if;

  update public.conversations
  set last_message_at = pg_catalog.now(),
      unread_count = unread_count + 1,
      status = case when status = 'resuelto' then 'abierto' else status end
  where id = v_conv_id and tenant_id = v_tenant and client_id = v_client_id;

  return pg_catalog.jsonb_build_object('conversation_id', v_conv_id, 'replayed', false);
end;
$function$;

comment on function public.portal_post_message(text, uuid) is
  'SDD-0599: como portal_post_message(text) de 0431, pero un reintento con el mismo identificador no crea otro mensaje ni suma un no leído, y responde {conversation_id, replayed}. SDD-0719: con soporte_casos encendido rechaza el mensaje nuevo (SC002) y nunca escribe en el hilo de un caso.';

-- ─── Acceso ──────────────────────────────────────────────────────────────────
-- `create or replace` conserva el ACL de las tres redefinidas; se repite el de la 0512 y el
-- de la 0521 para que el archivo diga el estado final.
revoke execute on function public.portal_post_message(text) from public, anon;
grant execute on function public.portal_post_message(text) to authenticated, service_role;
revoke execute on function public.portal_post_message(text, uuid) from public, anon;
grant execute on function public.portal_post_message(text, uuid) to authenticated, service_role;
revoke all on function public.chatwoot_portal_estado_hilo(uuid, bigint) from public, anon, authenticated;
grant execute on function public.chatwoot_portal_estado_hilo(uuid, bigint) to service_role;

revoke all on function public.soporte_casos_principal() from public, anon, authenticated, service_role;
revoke all on function public.conversations_caso_guarda() from public, anon, authenticated, service_role;
revoke all on function public.conversation_message_attachments_coherente() from public, anon, authenticated, service_role;

-- Las tres del portal: solo la sesión del cliente. La credencial de servicio no tiene
-- sesión de portal, así que no le sirven y no las recibe.
revoke all on function public.portal_caso_crear(text, text, text, uuid, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.portal_caso_crear(text, text, text, uuid, uuid, boolean) to authenticated;
revoke all on function public.portal_caso_responder(uuid, text, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.portal_caso_responder(uuid, text, uuid, boolean) to authenticated;
revoke all on function public.portal_casos_listar() from public, anon, authenticated, service_role;
grant execute on function public.portal_casos_listar() to authenticated;

-- ─── Postflight ──────────────────────────────────────────────────────────────
do $postflight$
declare
  v_firma text;
begin
  if coalesce(pg_catalog.pg_get_indexdef(
       pg_catalog.to_regclass('public.conversations_client_channel_live_idx')
     ), '') not like 'CREATE UNIQUE INDEX %(tenant_id, client_id, channel) WHERE ((deleted_at IS NULL) AND (case_claim_id IS NULL))' then
    raise exception '0574: el índice de un hilo vivo por cliente y canal no quedó solo para los hilos sin caso';
  end if;
  if coalesce(pg_catalog.pg_get_indexdef(
       pg_catalog.to_regclass('public.conversations_case_claim_uidx')
     ), '') not like 'CREATE UNIQUE INDEX %(case_claim_id) WHERE (case_claim_id IS NOT NULL)' then
    raise exception '0574: el índice único de case_claim_id no quedó instalado';
  end if;

  -- Las tres del portal: security definer, search_path vacío, solo de authenticated.
  foreach v_firma in array array[
    'public.portal_caso_crear(text, text, text, uuid, uuid, boolean)',
    'public.portal_caso_responder(uuid, text, uuid, boolean)',
    'public.portal_casos_listar()'
  ] loop
    if not exists (
      select 1 from pg_catalog.pg_proc p
      where p.oid = pg_catalog.to_regprocedure(v_firma)
        and p.prosecdef
        and p.proconfig @> array['search_path=""']
    ) then
      raise exception '0574: % no quedó security definer con search_path vacío', v_firma;
    end if;
    if pg_catalog.has_function_privilege('anon', v_firma, 'EXECUTE')
       or pg_catalog.has_function_privilege('service_role', v_firma, 'EXECUTE')
       or not pg_catalog.has_function_privilege('authenticated', v_firma, 'EXECUTE')
       or exists (
         select 1
         from pg_catalog.pg_proc p,
           lateral pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
         where p.oid = pg_catalog.to_regprocedure(v_firma) and a.grantee = 0 and a.privilege_type = 'EXECUTE'
       ) then
      raise exception '0574: % tiene que ser solo de authenticated', v_firma;
    end if;
  end loop;

  -- Las internas: sin EXECUTE para nadie.
  foreach v_firma in array array[
    'public.soporte_casos_principal()',
    'public.conversations_caso_guarda()',
    'public.conversation_message_attachments_coherente()'
  ] loop
    if pg_catalog.has_function_privilege('anon', v_firma, 'EXECUTE')
       or pg_catalog.has_function_privilege('authenticated', v_firma, 'EXECUTE')
       or pg_catalog.has_function_privilege('service_role', v_firma, 'EXECUTE') then
      raise exception '0574: % es interna y no la ejecuta nadie', v_firma;
    end if;
  end loop;
  if not exists (
    select 1 from pg_catalog.pg_proc p
    where p.oid = pg_catalog.to_regprocedure('public.soporte_casos_principal()')
      and p.prosecdef and p.proconfig @> array['search_path=""']
  ) then
    raise exception '0574: soporte_casos_principal no quedó security definer con search_path vacío';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_proc p
    where p.oid = pg_catalog.to_regprocedure('public.conversations_caso_guarda()')
      and not p.prosecdef and p.proconfig @> array['search_path=""']
  ) then
    raise exception '0574: conversations_caso_guarda tiene que ser security invoker con search_path vacío';
  end if;
  if (
    select pg_catalog.count(*) from pg_catalog.pg_trigger t
    where not t.tgisinternal and t.tgenabled = 'O'
      and ((t.tgrelid = pg_catalog.to_regclass('public.conversations')
            and t.tgfoid = pg_catalog.to_regprocedure('public.conversations_caso_guarda()'))
        or (t.tgrelid = pg_catalog.to_regclass('public.conversation_message_attachments')
            and t.tgfoid = pg_catalog.to_regprocedure('public.conversation_message_attachments_coherente()')))
  ) <> 2 then
    raise exception '0574: faltan la guarda del caso o la de los archivos, activas';
  end if;

  -- Las redefinidas conservan su forma y su acceso.
  if not exists (
       select 1 from pg_catalog.pg_proc p
       where p.oid = pg_catalog.to_regprocedure('public.portal_post_message(text)')
         and p.prosecdef and p.prorettype = 'uuid'::pg_catalog.regtype
         and p.proconfig = array['search_path=pg_catalog, public']
     )
     or not exists (
       select 1 from pg_catalog.pg_proc p
       where p.oid = pg_catalog.to_regprocedure('public.portal_post_message(text, uuid)')
         and p.prosecdef and p.prorettype = 'jsonb'::pg_catalog.regtype
         and p.proconfig = array['search_path=pg_catalog, public']
     ) then
    raise exception '0574: portal_post_message no conservó su forma';
  end if;
  foreach v_firma in array array[
    'public.portal_post_message(text)',
    'public.portal_post_message(text, uuid)'
  ] loop
    if pg_catalog.has_function_privilege('anon', v_firma, 'EXECUTE')
       or not pg_catalog.has_function_privilege('authenticated', v_firma, 'EXECUTE')
       or not pg_catalog.has_function_privilege('service_role', v_firma, 'EXECUTE')
       or exists (
         select 1
         from pg_catalog.pg_proc p,
           lateral pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
         where p.oid = pg_catalog.to_regprocedure(v_firma) and a.grantee = 0 and a.privilege_type = 'EXECUTE'
       ) then
      raise exception '0574: el acceso de % no es el de la 0512', v_firma;
    end if;
  end loop;
  if not exists (
       select 1 from pg_catalog.pg_proc p
       where p.oid = pg_catalog.to_regprocedure('public.chatwoot_portal_estado_hilo(uuid, bigint)')
         and p.prosecdef and p.proconfig @> array['search_path=""']
     )
     or pg_catalog.has_function_privilege('anon', 'public.chatwoot_portal_estado_hilo(uuid, bigint)', 'EXECUTE')
     or pg_catalog.has_function_privilege('authenticated', 'public.chatwoot_portal_estado_hilo(uuid, bigint)', 'EXECUTE')
     or not pg_catalog.has_function_privilege('service_role', 'public.chatwoot_portal_estado_hilo(uuid, bigint)', 'EXECUTE') then
    raise exception '0574: chatwoot_portal_estado_hilo tiene que seguir siendo solo de service_role';
  end if;

  -- La tabla de archivos: RLS, lectura para el equipo y nada para anon.
  if not (select c.relrowsecurity from pg_catalog.pg_class c
          where c.oid = pg_catalog.to_regclass('public.conversation_message_attachments'))
     or pg_catalog.has_table_privilege('anon', 'public.conversation_message_attachments', 'SELECT')
     or not pg_catalog.has_table_privilege('authenticated', 'public.conversation_message_attachments', 'SELECT')
     or pg_catalog.has_table_privilege('authenticated', 'public.conversation_message_attachments', 'INSERT')
     or pg_catalog.has_table_privilege('authenticated', 'public.conversation_message_attachments', 'UPDATE')
     or pg_catalog.has_table_privilege('authenticated', 'public.conversation_message_attachments', 'DELETE')
     or (select pg_catalog.count(*) from pg_catalog.pg_policies p
         where p.schemaname = 'public' and p.tablename = 'conversation_message_attachments') <> 2 then
    raise exception '0574: conversation_message_attachments tiene que tener RLS, solo lectura para authenticated y dos policies';
  end if;

  if not exists (
    select 1 from storage.buckets b
    where b.id = 'soporte-adjuntos' and b.public = false and b.file_size_limit = 52428800
      and b.allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
                                       'application/pdf', 'video/mp4', 'video/quicktime', 'video/webm']
  ) then
    raise exception '0574: el depósito soporte-adjuntos no quedó privado, con 50 MB y sus nueve tipos';
  end if;

  if not exists (select 1 from public.feature_flag_catalog() c where c.key = 'soporte_casos' and not c.enabled)
     or (select pg_catalog.count(*) from public.feature_flag_catalog()) <> 25
     or exists (select 1 from public.feature_flags f where f.key = 'soporte_casos' and f.enabled) then
    raise exception '0574: el catálogo no quedó con soporte_casos apagado';
  end if;
end;
$postflight$;
