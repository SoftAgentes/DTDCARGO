-- SDD-0719 (PR D) · Desarme de la 0576 (Soporte del portal por casos: el puente con Chatwoot).
-- ⚠️ NO ES UNA MIGRACIÓN TODAVÍA. Vive fuera de supabase/migrations/ y sin número, para que nada la
--    aplique ni la empaquete. Usarla exige OK nominal de Sam: se copia a supabase/migrations/ con el
--    siguiente número libre y se aplica con el runbook de producción.
-- Ensayo: supabase/tests/0576_soporte_casos_puente.test.sql (lo aplica, comprueba que las seis
-- funciones vuelven a lo de antes y lo repite sin que falle).
--
-- DEVUELVE a su cuerpo anterior chatwoot_portal_tomar (0519, con su firma de tres parámetros),
-- chatwoot_portal_respuesta (0520, con su firma de seis), chatwoot_portal_rezagados (0519) y
-- merge_clients (0361), chatwoot_portal_estado_hilo (0521, sin el mensaje de cierre) y
-- portal_casos_listar (0574). Los cuerpos de abajo son copia literal de esas migraciones. Los mensajes
-- de cierre ya escritos (cierre:<caso>:<n>) quedan en sus hilos.
-- QUITA chatwoot_portal_adjunto_registrar, soporte_casos_purgar_vacios, soporte_adjuntos_vencidos,
-- soporte_adjuntos_sellar, soporte_adjuntos_por_barrer, soporte_adjuntos_siguen_sobrando y
-- chatwoot_portal_adjunto_fallo, y la tabla chatwoot_portal_adjunto_intentos (solo contadores).
-- NO BORRA filas: los archivos que llegaron de Chatwoot quedan registrados (la tabla es de la 0574) y
-- los mensajes sin texto, en sus hilos. Mientras no se aplique otra purga, los objetos vencidos o
-- huérfanos del depósito quedan donde están.
--
-- La web de la PR D sigue funcionando sin la 0576: llama a la cola con `p_max_videos` y, si la
-- función no lo conoce, la llama como antes; a la vuelta solo le pasa `p_archivos` cuando el hilo
-- acepta archivos, y eso solo lo dice la 0576. Las purgas responden `omitido` sin sus funciones.
--
-- SE NIEGA, y esto no se puede aceptar con ningún ajuste:
--   · si soporte_casos está ENCENDIDO en algún tenant: sin la 0576 la cola mandaría a Chatwoot los
--     mensajes sin texto que esperan sus archivos, y los archivos del equipo volverían a quedarse en
--     Chatwoot. Primero se apaga;
--   · si alguna de las seis funciones ya no es la que dejó la 0576 (ni la anterior, si el desarme
--     ya corrió): otra migración la cambió después, y devolverla a la 0519, la 0520 o la 0361 borraría
--     ese cambio. Se compara el cuerpo sin espacios, como el preflight de la 0576.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $previa$
declare
  v_encendidos bigint;
  v_cuerpo     record;
begin
  select pg_catalog.count(*) into v_encendidos
  from public.feature_flags f where f.key = 'soporte_casos' and f.enabled;
  if v_encendidos > 0 then
    raise exception 'desarme 0576: soporte_casos está encendido en % tenant(s). Apágalo antes del desarme', v_encendidos;
  end if;

  -- Cada función tiene que ser la de la 0576 o, si el desarme ya corrió (es repetible), la anterior.
  for v_cuerpo in
    select * from (values
      ('chatwoot_portal_tomar',
       'public.chatwoot_portal_tomar(uuid, integer, uuid, integer)', 'ac5de9507cc2d77a8bded3047c3ed84e',
       'public.chatwoot_portal_tomar(uuid, integer, uuid)', '94325dd593d48ffdf6832ee9eb25b519'),
      ('chatwoot_portal_respuesta',
       'public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer)', '0ae27de00a5cd8b56a731bb42e3b6dc1',
       'public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint)', 'd0ad57649f946c85b74bfb4cac5e7606'),
      ('chatwoot_portal_rezagados',
       'public.chatwoot_portal_rezagados(uuid)', '461e5d77bd57ec6f937697b455e51793',
       'public.chatwoot_portal_rezagados(uuid)', '3bc3102da85bb14e45c49092e24be0a9'),
      ('merge_clients',
       'public.merge_clients(uuid, uuid)', 'd67572d9e1502125584acfc788fd277c',
       'public.merge_clients(uuid, uuid)', 'e2e781e7b44629451180dce50217330b'),
      ('chatwoot_portal_estado_hilo',
       'public.chatwoot_portal_estado_hilo(uuid, bigint)', '9a94293c89240289f03feaf65d454307',
       'public.chatwoot_portal_estado_hilo(uuid, bigint)', 'ded6fa64c874ee2414518e87db8448a7'),
      ('portal_casos_listar',
       'public.portal_casos_listar()', 'b36602ab8fc5092ffdd5cc91d5f95f4b',
       'public.portal_casos_listar()', '33ecd34a8b6f56462365bedfad4b8950')
    ) as t(nombre, firma_0576, huella_0576, firma_anterior, huella_anterior)
  loop
    if (select pg_catalog.count(*) from pg_catalog.pg_proc p
        where p.pronamespace = 'public'::pg_catalog.regnamespace and p.proname = v_cuerpo.nombre) <> 1
       or not exists (
         select 1 from pg_catalog.pg_proc p
         where (p.oid = pg_catalog.to_regprocedure(v_cuerpo.firma_0576)
                and pg_catalog.md5(pg_catalog.regexp_replace(p.prosrc, '\s', '', 'g')) = v_cuerpo.huella_0576)
            or (p.oid = pg_catalog.to_regprocedure(v_cuerpo.firma_anterior)
                and pg_catalog.md5(pg_catalog.regexp_replace(p.prosrc, '\s', '', 'g')) = v_cuerpo.huella_anterior)
       ) then
      raise exception 'desarme 0576: % ya no es la de la 0576; otra migración la cambió. Rehacer el desarme desde la definición vigente', v_cuerpo.nombre;
    end if;
  end loop;
end;
$previa$;

drop function if exists public.chatwoot_portal_adjunto_registrar(uuid, bigint, bigint, text, text, text, bigint, text);
drop function if exists public.soporte_casos_purgar_vacios(interval, integer);
drop function if exists public.soporte_adjuntos_vencidos(integer);
drop function if exists public.soporte_adjuntos_sellar(uuid[]);
drop function if exists public.soporte_adjuntos_por_barrer(integer);
drop function if exists public.soporte_adjuntos_siguen_sobrando(text[]);
drop function if exists public.chatwoot_portal_adjunto_fallo(uuid, bigint, text);
drop table if exists public.chatwoot_portal_adjunto_intentos;

-- ─── La cola, como en la 0519 ────────────────────────────────────────────────
drop function if exists public.chatwoot_portal_tomar(uuid, integer, uuid, integer);
create or replace function public.chatwoot_portal_tomar(
  p_tenant_id       uuid,
  p_limite          integer default 20,
  p_conversation_id uuid default null
)
returns table (
  mensaje_id         uuid,
  hilo_id            uuid,
  autor              text,
  cuerpo             text,
  enviado_at         timestamptz,
  intento            integer,
  verificar          boolean,
  identificador      uuid,
  contacto_id        bigint,
  contacto_source_id text,
  conversacion_id    bigint
)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
#variable_conflict use_column
declare
  v_corte  timestamptz;
  v_limite integer := least(greatest(coalesce(p_limite, 20), 1), 100);
  v_hilo   record;
begin
  if p_tenant_id is null then
    raise exception 'chatwoot_portal_tomar: falta el tenant' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.feature_flags f
    where f.tenant_id = p_tenant_id and f.key = 'chatwoot_portal' and f.enabled
  ) then
    return;
  end if;
  select e.corte into v_corte from public.chatwoot_portal_estado e where e.tenant_id = p_tenant_id;
  if v_corte is null then
    return;
  end if;

  for v_hilo in
    select c.id as hilo, cab.id as mensaje, cab.author_name, cab.body, cab.sent_at, c.client_id
    from public.conversations c
    cross join lateral (
      select m.id, m.author_name, m.body, m.sent_at, s.estado, s.proximo_at, s.updated_at as tomado_at
      from public.conversation_messages m
      left join public.chatwoot_portal_salida s on s.message_id = m.id
      where m.conversation_id = c.id
        and m.tenant_id = p_tenant_id
        and m.direction = 'in'
        and m.sent_at >= v_corte
        and (m.external_msg_id is null or m.external_msg_id not like 'chatwoot:%')
        and (s.estado is null or s.estado not in ('enviado', 'cargado'))
      order by m.sent_at, m.id
      limit 1
    ) cab
    where c.tenant_id = p_tenant_id
      and c.channel = 'portal'
      and (p_conversation_id is null or c.id = p_conversation_id)
      and exists (
        select 1 from public.clients cl
        where cl.id = c.client_id and cl.tenant_id = p_tenant_id and cl.deleted_at is null
      )
      and (cab.estado is null
           or (cab.estado = 'pendiente' and cab.proximo_at <= pg_catalog.now())
           or (cab.estado = 'enviando' and cab.tomado_at <= pg_catalog.now() - interval '5 minutes'))
    order by cab.sent_at, cab.id
    limit v_limite
    for no key update of c skip locked
  loop
    -- Reclamar. Un `enviando` colgado más de 5 min cuenta como incierto: pudo haber salido.
    insert into public.chatwoot_portal_salida as s (message_id, tenant_id, conversation_id, estado, intentos)
    values (v_hilo.mensaje, p_tenant_id, v_hilo.hilo, 'enviando', 1)
    on conflict (message_id) do update
      set estado     = 'enviando',
          intentos   = s.intentos + 1,
          verificar  = s.verificar or s.estado = 'enviando',
          proximo_at = null,
          updated_at = pg_catalog.now()
      where (s.estado = 'pendiente' and s.proximo_at <= pg_catalog.now())
         or (s.estado = 'enviando' and s.updated_at <= pg_catalog.now() - interval '5 minutes')
    returning s.intentos, s.verificar into intento, verificar;
    if not found then
      continue;
    end if;

    -- El identificador del contacto, una sola vez por ficha y antes de llamar a Chatwoot.
    insert into public.chatwoot_portal_contactos (tenant_id, client_id)
    values (p_tenant_id, v_hilo.client_id)
    on conflict (tenant_id, client_id) do nothing;

    select k.identificador, k.chatwoot_contact_id, k.chatwoot_source_id
      into identificador, contacto_id, contacto_source_id
    from public.chatwoot_portal_contactos k
    where k.tenant_id = p_tenant_id and k.client_id = v_hilo.client_id;

    select hl.chatwoot_conversation_id into conversacion_id
    from public.chatwoot_portal_hilos hl
    where hl.conversation_id = v_hilo.hilo and hl.tenant_id = p_tenant_id;

    mensaje_id := v_hilo.mensaje;
    hilo_id := v_hilo.hilo;
    autor := v_hilo.author_name;
    cuerpo := v_hilo.body;
    enviado_at := v_hilo.sent_at;
    return next;
  end loop;
end;
$function$;

comment on function public.chatwoot_portal_tomar(uuid, integer, uuid) is
  'SDD-0586 E10-D34: reclama, por hilo del portal, el mensaje del cliente que le toca ir a Chatwoot, el más viejo primero y uno por hilo. Apagado (chatwoot_portal) o sin corte, no devuelve nada. Devuelve el texto y el nombre porque el envío los necesita, y la hora del mensaje para acotar la búsqueda de su source_id; no devuelve el client_id.';
-- ─── La vuelta, como en la 0520 ──────────────────────────────────────────────
drop function if exists public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer);
create or replace function public.chatwoot_portal_respuesta(
  p_tenant_id                uuid,
  p_chatwoot_conversation_id bigint,
  p_chatwoot_message_id      bigint,
  p_cuerpo                   text,
  p_enviado_at               timestamptz,
  p_chatwoot_user_id         bigint default null
)
returns table (resultado text, cliente_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
#variable_conflict use_column
declare
  v_hilo      uuid;
  v_cliente   uuid;
  v_archivado timestamptz;
  v_usuario   uuid;
  v_nombre    text;
  v_cuando    timestamptz;
  v_id        uuid;
begin
  if p_tenant_id is null then
    raise exception 'chatwoot_portal_respuesta: falta el tenant' using errcode = '22023';
  end if;
  if p_chatwoot_conversation_id is null or p_chatwoot_conversation_id <= 0 or p_chatwoot_conversation_id > 2147483647
     or p_chatwoot_message_id is null or p_chatwoot_message_id <= 0 or p_chatwoot_message_id > 2147483647 then
    raise exception 'chatwoot_portal_respuesta: ids de Chatwoot inválidos' using errcode = '22023';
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

  -- El hilo, bloqueado para escribir su resumen. `no key update` no choca con el `for key share`
  -- de la clave foránea, así que no frena a `portal_post_message` mientras inserta su mensaje.
  select c.client_id, c.deleted_at into v_cliente, v_archivado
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
  if not exists (
    select 1 from public.clients cl
    where cl.id = v_cliente and cl.tenant_id = p_tenant_id and cl.deleted_at is null
  ) then
    resultado := 'ficha_borrada';
    return next;
    return;
  end if;
  if p_cuerpo is null or pg_catalog.btrim(p_cuerpo) = '' then
    resultado := 'sin_texto';
    return next;
    return;
  end if;

  -- El autor: el usuario de Studio vinculado al agente, con su nombre como en la respuesta de
  -- hoy (`resolveAgent`). Sin vínculo, el nombre va vacío y el portal muestra «DTD Cargo».
  if p_chatwoot_user_id is not null then
    select l.user_id into v_usuario
    from public.chatwoot_agent_links l
    where l.tenant_id = p_tenant_id and l.chatwoot_user_id = p_chatwoot_user_id;
    if v_usuario is not null then
      select nullif(pg_catalog.btrim(pg_catalog.concat_ws(' ', p.first_name, p.last_name)), '') into v_nombre
      from public.user_profiles p
      where p.user_id = v_usuario;
      v_nombre := coalesce(v_nombre, 'Agente DTD');
    end if;
  end if;

  -- La hora de Chatwoot: una respuesta que llega tarde por un reintento queda en su lugar del
  -- hilo. Nunca en el futuro, por si los relojes no coinciden.
  v_cuando := least(coalesce(p_enviado_at, pg_catalog.now()), pg_catalog.now());

  insert into public.conversation_messages (
    tenant_id, conversation_id, direction, author_name, author_user_id, body, external_msg_id, sent_at
  )
  values (
    p_tenant_id, v_hilo, 'out', v_nombre, v_usuario, p_cuerpo, 'chatwoot:' || p_chatwoot_message_id::text, v_cuando
  )
  on conflict (tenant_id, external_msg_id) where external_msg_id is not null do nothing
  returning id into v_id;
  if v_id is null then
    resultado := 'duplicado';
    return next;
    return;
  end if;

  update public.conversations c
  set last_message_at = greatest(coalesce(c.last_message_at, v_cuando), v_cuando),
      unread_count    = 0
  where c.id = v_hilo;

  resultado := 'insertado';
  cliente_id := v_cliente;
  return next;
end;
$function$;

comment on function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint) is
  'SDD-0586 E10-D37: la respuesta de un agente en la bandeja del portal se escribe en el hilo del cliente (direction out), una sola vez por external_msg_id chatwoot:<id>, con la hora de Chatwoot y el autor del vínculo del agente; deja unread_count en 0. A un hilo archivado, a una ficha borrada o con el flag apagado no le escribe. Devuelve el resultado y, solo si insertó, el cliente para el push.';
-- ─── Lo que no llegó, como en la 0519 ────────────────────────────────────────
create or replace function public.chatwoot_portal_rezagados(p_tenant_id uuid)
returns table (sin_llegar integer, atascados integer)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_corte timestamptz;
begin
  if not exists (
    select 1 from public.feature_flags f
    where f.tenant_id = p_tenant_id and f.key = 'chatwoot_portal' and f.enabled
  ) then
    return query select 0, 0;
    return;
  end if;
  select e.corte into v_corte from public.chatwoot_portal_estado e where e.tenant_id = p_tenant_id;
  if v_corte is null then
    return query select 0, 0;
    return;
  end if;

  return query
  select pg_catalog.count(*)::integer,
         (pg_catalog.count(*) filter (where s.estado = 'atascado'))::integer
  from public.conversation_messages m
  join public.conversations c
    on c.id = m.conversation_id and c.tenant_id = p_tenant_id and c.channel = 'portal'
  join public.clients cl
    on cl.id = c.client_id and cl.tenant_id = p_tenant_id and cl.deleted_at is null
  left join public.chatwoot_portal_salida s on s.message_id = m.id
  where m.tenant_id = p_tenant_id
    and m.direction = 'in'
    and m.sent_at >= v_corte
    and (m.external_msg_id is null or m.external_msg_id not like 'chatwoot:%')
    and (s.estado is null or s.estado not in ('enviado', 'cargado'))
    and m.sent_at <= pg_catalog.now() - interval '15 minutes';
end;
$function$;

comment on function public.chatwoot_portal_rezagados(uuid) is
  'SDD-0586 E10-D40: cuántos mensajes del portal llevan más de 15 min sin llegar a Chatwoot y cuántos de ellos están atascados. Solo números. Apagado o sin corte, cero.';
-- ─── La fusión de fichas, como en la 0361 ────────────────────────────────────
create or replace function public.merge_clients(p_survivor_id uuid, p_merged_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.clients;
  m public.clients;
  v_access text := 'sin cambios';
  v_addresses int := 0;
  v_conversations int := 0;
  v_conversations_archived int := 0;
  v_requests_left int := 0;
  v_rules_moved int := 0;
  v_rules_dropped int := 0;
  v_claims int := 0;
  v_filled text[] := '{}';
begin

  -- ── EL CANDADO NUEVO (SDD-0251 d) ────────────────────────────────────────
  -- De primero, antes de tocar `clients`: sin permiso no se puede ni sondear
  -- qué ids existen usando el mensaje de error como oráculo.
  perform public.assert_studio_role(
    array['admin', 'commercial', 'operations', 'accounting', 'support']
  );

  if p_survivor_id is null or p_merged_id is null then
    raise exception 'Hacen falta los dos clientes para fusionar' using errcode = '22023';
  end if;
  if p_survivor_id = p_merged_id then
    raise exception 'No se puede fusionar un cliente consigo mismo' using errcode = '22023';
  end if;

  -- Lock en orden determinista por id: si dos operadores fusionan el mismo par
  -- cruzado al mismo tiempo, uno espera al otro en vez de deadlockear.
  perform 1 from public.clients
   where id in (p_survivor_id, p_merged_id)
   order by id
     for update;

  select * into s from public.clients where id = p_survivor_id;
  select * into m from public.clients where id = p_merged_id;

  if s.id is null then
    raise exception 'No existe el cliente superviviente' using errcode = 'P0002';
  end if;
  if m.id is null then
    raise exception 'No existe el cliente a fusionar' using errcode = 'P0002';
  end if;
  if s.tenant_id <> m.tenant_id then
    raise exception 'Los dos clientes son de tenants distintos' using errcode = '42501';
  end if;

  -- Guard de tenant: sólo un usuario autenticado DE ESE tenant puede fusionar.
  perform public.assert_tenant_match(s.tenant_id);

  if s.deleted_at is not null then
    raise exception 'El cliente superviviente está eliminado' using errcode = '22023';
  end if;
  if m.deleted_at is not null then
    raise exception 'La ficha a fusionar ya está eliminada' using errcode = '22023';
  end if;
  if m.merged_into_client_id is not null or s.merged_into_client_id is not null then
    raise exception 'Alguna de las dos fichas ya fue fusionada' using errcode = '22023';
  end if;

  -- ── 5.1 Acceso al portal ──
  -- client_users es UNIQUE (tenant_id, client_id): UNA fila por cliente. Si el
  -- superviviente NO tiene acceso, se lo mudamos (el cliente conserva su login).
  -- Si YA tiene, no se puede mover: revocamos el duplicado y lo reportamos, para
  -- que el operador le diga al cliente con cuál correo entrar.
  if exists (select 1 from public.client_users where client_id = m.id) then
    if exists (select 1 from public.client_users where client_id = s.id) then
      update public.client_users
         set status = 'revoked'
       where client_id = m.id;
      v_access := 'el superviviente ya tenía acceso; se revocó el duplicado';
    else
      update public.client_users
         set client_id = s.id
       where client_id = m.id;
      v_access := 'acceso mudado al superviviente';
    end if;
  end if;

  -- ── 5.2 Direcciones de entrega ──
  -- client_delivery_addresses_default_uidx es UNIQUE (client_id) WHERE is_default:
  -- si el superviviente ya tiene una por defecto, las que llegan entran como
  -- secundarias en vez de reventar la fusión.
  if exists (
    select 1 from public.client_delivery_addresses
     where client_id = s.id and is_default and deleted_at is null
  ) then
    update public.client_delivery_addresses
       set is_default = false
     where client_id = m.id and is_default;
  end if;
  update public.client_delivery_addresses set client_id = s.id where client_id = m.id;
  get diagnostics v_addresses = row_count;

  -- ── 5.3 Conversaciones y digests ──
  -- conversations_client_channel_live_idx es UNIQUE (tenant_id, client_id,
  -- channel) WHERE deleted_at is null: si ambas fichas tienen hilo VIVO en el
  -- mismo canal (los dos por WhatsApp, por ejemplo), moverlo tal cual reventaría.
  -- Archivamos el hilo duplicado ANTES de mudarlo: así queda colgando del
  -- superviviente —no se pierde el historial— y el índice parcial ya no aplica.
  update public.conversations cv
     set deleted_at = now()
   where cv.client_id = m.id
     and cv.deleted_at is null
     and exists (
       select 1 from public.conversations c2
        where c2.client_id = s.id
          and c2.tenant_id = cv.tenant_id
          and c2.channel = cv.channel
          and c2.deleted_at is null
     );
  get diagnostics v_conversations_archived = row_count;

  update public.conversations set client_id = s.id where client_id = m.id;
  get diagnostics v_conversations = row_count;
  update public.conversation_monthly_digests set client_id = s.id where client_id = m.id;

  -- ── 5.4 Reglas de notificación ──
  -- client_notif_rules_override_uniq es UNIQUE (tenant_id, client_id,
  -- trigger_event): si el superviviente ya tiene regla para ese evento, la suya
  -- manda y la de la ficha fusionada se descarta.
  delete from public.client_notification_rules r
   where r.client_id = m.id
     and exists (
       select 1 from public.client_notification_rules r2
        where r2.client_id = s.id
          and r2.tenant_id = r.tenant_id
          and r2.trigger_event = r.trigger_event
     );
  get diagnostics v_rules_dropped = row_count;
  update public.client_notification_rules set client_id = s.id where client_id = m.id;
  get diagnostics v_rules_moved = row_count;

  -- ── 5.5 Resto del historial operativo ──
  update public.client_claims set client_id = s.id where client_id = m.id;
  get diagnostics v_claims = row_count;
  -- client_change_requests_one_open es UNIQUE (client_id) WHERE status='pending':
  -- si las dos fichas tienen una solicitud abierta, la del superviviente manda.
  -- La de la ficha fusionada NO se mueve ni se borra: queda donde estaba (la fila
  -- sobrevive soft-deleted) porque es una solicitud del cliente y borrarla sería
  -- perder algo que él pidió. Se reporta para que el operador la revise.
  select count(*) into v_requests_left
    from public.client_change_requests r
   where r.client_id = m.id
     and r.status = 'pending'
     and exists (
       select 1 from public.client_change_requests r2
        where r2.client_id = s.id and r2.status = 'pending'
     );

  update public.client_change_requests set client_id = s.id
   where client_id = m.id
     and not (
       status = 'pending'
       and exists (
         select 1 from public.client_change_requests r2
          where r2.client_id = s.id and r2.status = 'pending'
       )
     );
  update public.bitacora_meetings       set client_id = s.id where client_id = m.id;
  update public.bitacora_tasks          set client_id = s.id where client_id = m.id;
  update public.currency_conversions    set client_id = s.id where client_id = m.id;
  update public.inspection_reports      set client_id = s.id where client_id = m.id;
  update public.supplier_claim_offsets  set client_id = s.id where client_id = m.id;
  update public.referrals set referrer_client_id = s.id where referrer_client_id = m.id;
  update public.referrals set referred_client_id = s.id where referred_client_id = m.id;

  -- legal_acceptances NO se mueve A PROPÓSITO. Una aceptación legal está atada a
  -- QUIÉN la aceptó, con su hash y su sello (SDD-0054). Reapuntarla a otra ficha
  -- falsificaría el registro: diría que el superviviente aceptó algo que aceptó
  -- la otra ficha. Se queda donde ocurrió; la ficha sobrevive soft-deleted.

  -- ── 5.6 Retirar la ficha fusionada ──
  -- Va ANTES de rellenar al superviviente (ver la nota de orden obligatorio).
  -- El markbox NO se toca: la fila lo retiene y por eso sigue resolviendo y nunca
  -- se reemite.
  update public.clients
     set merged_into_client_id = s.id,
         deleted_at = now()
   where id = m.id;

  -- ── 5.7 Rellenar los huecos del superviviente ──
  -- Sólo donde está vacío. Nunca pisa un dato que el superviviente ya tenía.
  --
  -- doc_verify_* NO se copia a propósito: una verificación de identidad se hizo
  -- sobre una ficha concreta (SDD-0046). Heredarla sería afirmar una comprobación
  -- que no se corrió sobre esta. El superviviente queda sin verificar y se
  -- verifica por el camino normal.
  update public.clients c set
    email = case when coalesce(btrim(c.email), '') = '' then m.email else c.email end,
    phone = case when coalesce(btrim(c.phone), '') = '' then m.phone else c.phone end,
    address = case when coalesce(btrim(c.address), '') = '' then m.address else c.address end,
    address_reference = coalesce(c.address_reference, m.address_reference),
    rif = case when coalesce(btrim(c.rif), '') = '' then m.rif else c.rif end,
    doc_kind = coalesce(c.doc_kind, m.doc_kind),
    contact_name = coalesce(c.contact_name, m.contact_name),
    cedula_photo_path = coalesce(c.cedula_photo_path, m.cedula_photo_path),
    facade_photo_url = coalesce(c.facade_photo_url, m.facade_photo_url),
    avatar_path = coalesce(c.avatar_path, m.avatar_path),
    lat = coalesce(c.lat, m.lat),
    lng = coalesce(c.lng, m.lng),
    person_id = coalesce(c.person_id, m.person_id),
    advisor_id = coalesce(c.advisor_id, m.advisor_id),
    kommo_lead_id = coalesce(c.kommo_lead_id, m.kommo_lead_id),
    -- 0361: el vínculo con la PERSONA también se hereda. Sin esta línea la
    -- fusión rompía el camino rápido del enrutador de Recontacto.
    kommo_contact_id = coalesce(c.kommo_contact_id, m.kommo_contact_id),
    portal_approved_at = coalesce(c.portal_approved_at, m.portal_approved_at),
    -- El opt-in de marketing viaja en par (cuándo + de dónde): o se copian los
    -- dos o ninguno, si no queda un consentimiento sin origen.
    email_marketing_optin_at = coalesce(c.email_marketing_optin_at, m.email_marketing_optin_at),
    email_optin_source = case
      when c.email_marketing_optin_at is null and m.email_marketing_optin_at is not null
        then m.email_optin_source else c.email_optin_source end,
    whatsapp_marketing_optin_at =
      coalesce(c.whatsapp_marketing_optin_at, m.whatsapp_marketing_optin_at),
    notes = case
      when coalesce(btrim(m.notes), '') = '' then c.notes
      else concat_ws(E'\n', nullif(btrim(coalesce(c.notes, '')), ''),
                     '— Fusionado desde ' || coalesce(m.markbox, 'ficha sin código')
                       || ': ' || btrim(m.notes))
    end
  where c.id = s.id;

  -- Qué se rellenó de verdad (para mostrárselo al operador y dejarlo en bitácora).
  select array_remove(array[
    case when coalesce(btrim(s.email), '') = '' and coalesce(btrim(m.email), '') <> '' then 'correo' end,
    case when coalesce(btrim(s.phone), '') = '' and coalesce(btrim(m.phone), '') <> '' then 'teléfono' end,
    case when coalesce(btrim(s.rif), '') = '' and coalesce(btrim(m.rif), '') <> '' then 'documento' end,
    case when coalesce(btrim(s.address), '') = '' and coalesce(btrim(m.address), '') <> '' then 'dirección' end,
    case when s.doc_kind is null and m.doc_kind is not null then 'tipo de documento' end,
    case when s.cedula_photo_path is null and m.cedula_photo_path is not null then 'foto del documento' end,
    case when s.portal_approved_at is null and m.portal_approved_at is not null then 'activación del portal' end
  ], null) into v_filled;

  return jsonb_build_object(
    'ok', true,
    'survivor_id', s.id,
    'survivor_markbox', s.markbox,
    'merged_id', m.id,
    'retired_markbox', m.markbox,
    'access', v_access,
    'filled', to_jsonb(v_filled),
    'moved', jsonb_build_object(
      'addresses', v_addresses,
      'conversations', v_conversations,
      'claims', v_claims,
      'notification_rules', v_rules_moved,
      'notification_rules_dropped', v_rules_dropped
    ),
    -- Lo que quedó pendiente de mirar a mano. Si viene en cero, la fusión no
    -- dejó cabos sueltos.
    'needs_review', jsonb_build_object(
      'conversations_archived', v_conversations_archived,
      'change_requests_left_behind', v_requests_left
    )
  );
end;
$$;

comment on function public.merge_clients(uuid, uuid) is
  'SDD-0246 · fusión atómica de dos fichas del mismo cliente. SDD-0251 d): exige rol de la matriz `clients` (+admin) vía assert_studio_role, porque assert_tenant_match sólo validaba el tenant y PostgREST expone la RPC directo.';
-- ─── El estado del hilo, como en la 0521 ─────────────────────────────────────
drop function if exists public.chatwoot_portal_estado_hilo(uuid, bigint);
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

  update public.conversations c set status = v_nuevo where c.id = v_hilo;
  resultado := 'actualizado';
  estado := v_nuevo::text;
  return next;
end;
$function$;

comment on function public.chatwoot_portal_estado_hilo(uuid, bigint) is
  'SDD-0586 E10-D39: lleva el estado de la conversación de Chatwoot al hilo del portal, leído del espejo chatwoot_conversations (ordenado por source_updated_at), nunca del evento: open → abierto, resolved → resuelto, pending y snoozed → pendiente. Escribe solo si cambia. No toca un hilo archivado, otro canal ni otro tenant, ni nada con el flag apagado.';
-- ─── La lista de casos, como en la 0574 ──────────────────────────────────────
create or replace function public.portal_casos_listar()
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
-- ─── Acceso, como en la 0519, la 0520 y la 0361 ──────────────────────────────
revoke all on function public.chatwoot_portal_tomar(uuid, integer, uuid) from public, anon, authenticated;
revoke all on function public.chatwoot_portal_rezagados(uuid) from public, anon, authenticated;
revoke all on function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint) from public, anon, authenticated;
grant execute on function public.chatwoot_portal_tomar(uuid, integer, uuid) to service_role;
grant execute on function public.chatwoot_portal_rezagados(uuid) to service_role;
grant execute on function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint) to service_role;
revoke all on function public.chatwoot_portal_estado_hilo(uuid, bigint) from public, anon, authenticated;
grant execute on function public.chatwoot_portal_estado_hilo(uuid, bigint) to service_role;
revoke all on function public.portal_casos_listar() from public, anon, authenticated, service_role;
grant execute on function public.portal_casos_listar() to authenticated;
revoke all on function public.merge_clients(uuid, uuid) from public, anon;
grant execute on function public.merge_clients(uuid, uuid) to authenticated, service_role;

do $postflight$
begin
  if pg_catalog.to_regprocedure('public.chatwoot_portal_tomar(uuid, integer, uuid, integer)') is not null
     or pg_catalog.to_regprocedure('public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer)') is not null
     or pg_catalog.to_regprocedure('public.soporte_casos_purgar_vacios(interval, integer)') is not null
     or pg_catalog.to_regclass('public.chatwoot_portal_adjunto_intentos') is not null then
    raise exception 'desarme 0576: quedó algo de la 0576';
  end if;
end;
$postflight$;
