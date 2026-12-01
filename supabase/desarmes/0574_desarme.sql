-- SDD-0719 · Desarme de la 0574 (Soporte del portal por casos: la base).
-- ⚠️ NO ES UNA MIGRACIÓN TODAVÍA. Vive fuera de supabase/migrations/ y sin número, para que nada la
--    aplique ni la empaquete. Usarla exige OK nominal de Sam: se copia a supabase/migrations/ con el
--    siguiente número libre y se aplica con el runbook de producción.
-- Ensayo: supabase/tests/0574_soporte_casos.test.sql (lo aplica, comprueba que el chat abierto vuelve
-- a lo de antes y lo repite sin que falle).
--
-- DEVUELVE a su cuerpo anterior portal_post_message(text) (0431), portal_post_message(text, uuid)
-- (0512) y feature_flag_catalog (0519). Los cuerpos de abajo son copia literal de esas migraciones.
-- QUITA portal_caso_crear, portal_caso_responder, portal_casos_listar, soporte_casos_principal, las
-- dos guardas, el sello del cierre, la tabla conversation_message_attachments, las columnas
-- client_claims.case_title, conversations.case_claim_id y conversations.last_resolved_at, el
-- interruptor soporte_casos y devuelve conversations_client_channel_live_idx a un hilo vivo por
-- cliente y canal. chatwoot_portal_estado_hilo no se toca: la 0574 tampoco la tocó.
-- NO BORRA el depósito soporte-adjuntos ni sus objetos: un depósito se vacía y se borra por la API de
-- Storage, no por SQL. Mientras exista, la 0574 no se puede volver a aplicar (su preflight lo ve).
-- NO BORRA reclamos ni mensajes: los casos quedan como reclamos sin título, y sus hilos, archivados.
--
-- LO QUE SE PIERDE, y por eso SE NIEGA si hay casos o archivos: el título de cada caso, el vínculo
-- entre el hilo y su caso (el hilo se archiva: con el índice de antes, un cliente no puede tener más
-- de un hilo vivo del portal), la fecha de cierre y el registro de los archivos (los objetos del
-- depósito quedan huérfanos y hay que borrarlos por la API). Para aceptarlo, en la MISMA transacción
-- y antes de este archivo:
--     set local dtd.desarme_0574_perder_casos = 'si';
-- SE NIEGA TAMBIÉN, y esto no se puede aceptar con ningún ajuste:
--   · si soporte_casos está ENCENDIDO en algún tenant: primero se apaga (y se publica una web que no
--     llame a las funciones de casos); si no, el portal quedaría llamando funciones que ya no existen;
--   · si portal_post_message (cualquiera de sus dos firmas) o feature_flag_catalog ya no son las que
--     dejó la 0574: otra migración las cambió después, y devolverlas a la 0431, la 0512 y la 0519
--     borraría ese cambio. Se compara el cuerpo sin espacios, como el preflight de la 0574. Hay que
--     rehacer el desarme desde la definición vigente.
-- ORDEN: primero apagar soporte_casos y publicar una web que no llame a las funciones de casos;
-- después el desarme.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $previa$
declare
  v_encendidos bigint;
  v_catalogo   text[];
  v_cuerpo     record;
begin
  select pg_catalog.count(*) into v_encendidos
  from public.feature_flags f where f.key = 'soporte_casos' and f.enabled;
  if v_encendidos > 0 then
    raise exception 'desarme 0574: soporte_casos está encendido en % tenant(s). Apágalo y publica una web que no llame a las funciones de casos antes del desarme', v_encendidos;
  end if;

  -- Cada función que se va a pisar tiene que ser la de la 0574 o, si el desarme ya corrió (es
  -- repetible), la anterior. Cualquier otra cosa es un cambio posterior que no se pisa.
  for v_cuerpo in
    select * from (values
      ('public.portal_post_message(text)',       'c06b142a5fbe549c32e637f9eb27a1f2', 'ea3f3a4c8c1c2edb338518babd194a6a'),
      ('public.portal_post_message(text, uuid)', '975eca62774e87a60e872f8c935176f9', '6e8fc65fd60d05b6779e3a6cc3f47e10')
    ) as t(firma, huella_0574, huella_anterior)
  loop
    if not exists (
      select 1 from pg_catalog.pg_proc p
      where p.oid = pg_catalog.to_regprocedure(v_cuerpo.firma)
        and pg_catalog.md5(pg_catalog.regexp_replace(p.prosrc, '\s', '', 'g')) in (v_cuerpo.huella_0574, v_cuerpo.huella_anterior)
    ) then
      raise exception 'desarme 0574: % ya no es la de la 0574; otra migración la cambió. Rehacer el desarme desde la definición vigente', v_cuerpo.firma;
    end if;
  end loop;

  -- El catálogo: las 24 claves de la 0519, con o sin soporte_casos. Una clave más es de otra migración.
  select pg_catalog.array_agg(c.key) into v_catalogo from public.feature_flag_catalog() c where c.key <> 'soporte_casos';
  if pg_catalog.cardinality(v_catalogo) is distinct from 24 or not v_catalogo @> array[
    'customs_seniat', 'cargo_insurance', 'hs_autodetect', 'cn_translation', 'ai_copilot',
    'whatsapp', 'email_sequences', 'branding_xcliente', 'multi_currency', 'vault', 'audit_log',
    'api_public', 'webhooks', 'comments', 'consolidation_partial', 'portal_cliente',
    'mobile_operator', 'sustainability', 'backup_auto', 'sso', 'marketing_news',
    'dispatch.show_warehouse_location', 'chatwoot_inbox', 'chatwoot_portal'
  ]::text[] then
    raise exception 'desarme 0574: feature_flag_catalog() ya no es la de la 0574; otra migración la cambió. Rehacer el desarme desde la definición vigente';
  end if;
end;
$previa$;

do $guarda$
declare
  v_casos    bigint := 0;
  v_titulos  bigint := 0;
  v_archivos bigint := 0;
begin
  -- Repetible: la segunda vez las columnas y la tabla ya no están y no hay nada que cuidar.
  if exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.conversations'::regclass and attname = 'case_claim_id' and not attisdropped
  ) then
    execute 'select count(*) from public.conversations where case_claim_id is not null' into v_casos;
  end if;
  if exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.client_claims'::regclass and attname = 'case_title' and not attisdropped
  ) then
    execute 'select count(*) from public.client_claims where case_title is not null' into v_titulos;
  end if;
  if pg_catalog.to_regclass('public.conversation_message_attachments') is not null then
    execute 'select count(*) from public.conversation_message_attachments' into v_archivos;
  end if;
  if v_casos + v_titulos + v_archivos > 0
     and coalesce(pg_catalog.current_setting('dtd.desarme_0574_perder_casos', true), '') <> 'si' then
    raise exception 'desarme 0574: hay % hilo(s) de caso, % título(s) y % archivo(s) registrados, y el desarme los pierde. Para aceptarlo: set local dtd.desarme_0574_perder_casos = ''si''', v_casos, v_titulos, v_archivos;
  end if;
  -- Los hilos de caso se archivan antes de quitar la columna: con el índice de antes no caben vivos.
  if v_casos > 0 then
    execute 'update public.conversations set deleted_at = coalesce(deleted_at, now()) where case_claim_id is not null';
  end if;
end;
$guarda$;

drop function if exists public.portal_casos_listar();
drop function if exists public.portal_caso_responder(uuid, text, uuid, boolean);
drop function if exists public.portal_caso_crear(text, text, text, uuid, uuid, boolean);
drop function if exists public.soporte_casos_principal();

drop table if exists public.conversation_message_attachments;
drop function if exists public.conversation_message_attachments_coherente();

drop trigger if exists conversations_caso_guarda on public.conversations;
drop function if exists public.conversations_caso_guarda();
drop trigger if exists conversations_sello_cierre on public.conversations;
drop function if exists public.conversations_sello_cierre();

-- El índice de antes (0106), y las columnas fuera. Quitar case_claim_id se lleva su índice único, su
-- clave foránea y el check del canal.
drop index if exists public.conversations_client_channel_live_idx;
alter table public.conversations
  drop column if exists case_claim_id,
  drop column if exists last_resolved_at;
create unique index conversations_client_channel_live_idx
  on public.conversations (tenant_id, client_id, channel)
  where deleted_at is null;
alter table public.client_claims drop column if exists case_title;

-- ─── portal_post_message(text), como en la 0431 ───────────────────────────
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

  select c.id into v_conv_id
  from public.conversations c
  where c.tenant_id = v_tenant and c.client_id = v_client_id
    and c.channel = 'portal' and c.deleted_at is null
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
  'SDD-0385: inbound Portal fail-closed. Resuelve auth.uid contra client_users activo y cliente vivo con tenant coherente; crea/reusa sólo su hilo Portal, inserta inbound, incrementa unread y reabre resuelto.';

-- ─── portal_post_message(text, uuid), como en la 0512 ─────────────────────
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

  select c.id into v_conv_id
  from public.conversations c
  where c.tenant_id = v_tenant and c.client_id = v_client_id
    and c.channel = 'portal' and c.deleted_at is null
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
  'SDD-0599: como portal_post_message(text) de 0431, pero un reintento con el mismo identificador no crea otro mensaje ni suma un no leído, y responde {conversation_id, replayed}.';

-- ─── feature_flag_catalog, como en la 0519 ────────────────────────────────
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
    ('chatwoot_portal',       false, 'Conversaciones del portal en Chatwoot')
  ) as t(key, enabled, description);
$$;

comment on function public.feature_flag_catalog() is
  'SDD-0240: catálogo canónico de feature flags (key, default, descripción). Fuente única del seed inicial y del trigger de tenant nuevo. Espejo en TS: lib/studio/feature-flags-types.ts (FEATURE_FLAG_DEFAULTS), verificado por feature-flags-catalog.test.ts. Última definición: 0519 (SDD-0586, chatwoot_portal).';

delete from public.feature_flags where key = 'soporte_casos';
