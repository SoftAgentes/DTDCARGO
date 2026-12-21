-- 0576 · SDD-0719 (PR D) · Soporte del portal por casos: el puente con Chatwoot.
-- ⚠️ NO APLICADA A PRODUCCIÓN. Declarada como espera en
--    supabase/migrations-baseline.json › pendingBelowCutoff. Aplicarla, en prueba o en
--    producción, exige el OK nominal de Sam para este archivo y el runbook
--    aplicar-migraciones-prod. Va DESPUÉS de la 0574, que también está en espera.
--
-- Lo que la PR D necesita en la base (spec §4.4, §4.5, §4.9 y §4.1 «Fusión de clientes»):
--
--  1. `chatwoot_portal_tomar` (0519) devuelve además si el mensaje lleva archivos y si uno es
--     video, si es el primer mensaje del cliente en el hilo y, en el hilo de un caso, su código y
--     su título (el encabezado y los atributos de la conversación en Chatwoot). No toma un mensaje
--     sin texto y sin archivos: si es reciente espera (el servidor está registrando sus archivos);
--     si pasó de 15 min es un huérfano y se salta, sin frenar el hilo (lo borra la purga). Un
--     parámetro nuevo, `p_max_videos`, limita cuántos mensajes con video toma por corrida.
--  2. `chatwoot_portal_respuesta` (0520) acepta cuerpo vacío si el mensaje trae archivos y el hilo
--     es de un caso con `soporte_casos` encendido (`p_archivos`). Devuelve además el mensaje, el
--     hilo, si el hilo acepta archivos y los adjuntos de Chatwoot que ya están registrados.
--  3. `chatwoot_portal_rezagados` (0519) no cuenta los mensajes sin texto y sin archivos: no son
--     algo que tenga que llegar a Chatwoot.
--  4. `chatwoot_portal_adjunto_registrar`: el registro de un adjunto que llegó de Chatwoot, una
--     sola vez por `chatwoot_attachment_id`, con `origin = 'chatwoot'`.
--  5. La conservación y la limpieza (§4.3 y §4.9): `soporte_casos_purgar_vacios` (mensajes de un
--     caso sin texto y sin archivos, a las 24 h), `soporte_adjuntos_vencidos` y
--     `soporte_adjuntos_sellar` (archivos de más de 12 meses) y `soporte_adjuntos_por_barrer`
--     (objetos del depósito de `pendientes/` y `revision/` y huérfanos, sin cambios en 24 h y sin
--     fila), más `soporte_adjuntos_siguen_sobrando` (la misma regla justo antes de borrar). La base
--     solo dice qué borrar; los objetos los borra el servidor por la API de Storage. La purga de
--     vacíos acota el contador de no leídos del hilo.
--  5a. `chatwoot_portal_adjunto_intentos` y `chatwoot_portal_adjunto_fallo`: cuántas veces falló la
--     descarga de un adjunto de Chatwoot, para dejar de reintentar al llegar al tope.
--  6. `merge_clients` (0361): al fusionar dos fichas ya no archiva los hilos de un caso; pasan a la
--     ficha que queda con su caso. El hilo sin caso se archiva como hasta hoy.
--  7. El mensaje de cierre del sistema (revisión de la PR E): `chatwoot_portal_estado_hilo` (0521),
--     cuando el hilo de un caso PASA a resuelto con `soporte_casos` encendido, escribe en el hilo
--     «Cerramos tu caso <código>…» como mensaje del sistema, una vez por cierre. Si el cliente tiene un
--     mensaje que todavía no llegó a Chatwoot, no cierra (el espejo está atrasado). `portal_casos_listar`
--     (0574) no lo cuenta como respuesta del equipo ni como dirección del último mensaje; su fecha sí
--     cuenta como último movimiento.
--
-- Todo lo nuevo es solo de `service_role`; `merge_clients` conserva su acceso.
--
-- CON `soporte_casos` APAGADO NADA CAMBIA: la cola toma lo mismo (con el interruptor apagado no hay
-- mensajes sin texto, porque `portal_post_message` los rechaza), la vuelta da los mismos resultados
-- (sin caso no acepta archivos) y la fusión hace lo mismo (no hay hilos de caso).
--
-- Datos personales: aquí solo hay ids, rutas, tipos, pesos y fechas. El nombre del archivo lo pone
-- quien lo sube y queda en la tabla de la 0574. Nada sale a terceros.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
declare
  v_firma  text;
  v_cuerpo record;
begin
  -- No se reaplica.
  if exists (
    select 1 from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::pg_catalog.regnamespace
      and p.proname in ('chatwoot_portal_adjunto_registrar', 'soporte_casos_purgar_vacios',
                        'soporte_adjuntos_vencidos', 'soporte_adjuntos_sellar', 'soporte_adjuntos_por_barrer',
                        'soporte_adjuntos_siguen_sobrando', 'chatwoot_portal_adjunto_fallo')
  ) or pg_catalog.to_regclass('public.chatwoot_portal_adjunto_intentos') is not null then
    raise exception '0576: el puente de soporte por casos ya existe; no se reaplica';
  end if;

  foreach v_firma in array array[
    'public.feature_flag_catalog()',
    'public.chatwoot_portal_tomar(uuid, integer, uuid)',
    'public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint)',
    'public.chatwoot_portal_rezagados(uuid)',
    'public.merge_clients(uuid, uuid)',
    'public.chatwoot_portal_estado_hilo(uuid, bigint)',
    'public.portal_casos_listar()',
    'public.assert_studio_role(text[])',
    'public.assert_tenant_match(uuid)'
  ] loop
    if pg_catalog.to_regprocedure(v_firma) is null then
      raise exception '0576 requiere la función %', v_firma;
    end if;
  end loop;
  if pg_catalog.to_regclass('public.conversation_message_attachments') is null
     or pg_catalog.to_regclass('public.chatwoot_portal_salida') is null
     or pg_catalog.to_regclass('storage.objects') is null
     or not exists (
       select 1 from pg_catalog.pg_attribute a
       where a.attrelid = pg_catalog.to_regclass('public.conversations')
         and a.attname = 'case_claim_id' and not a.attisdropped
     )
     or not exists (select 1 from public.feature_flag_catalog() c where c.key = 'soporte_casos') then
    raise exception '0576 requiere la 0574 (conversation_message_attachments, conversations.case_claim_id y soporte_casos), la 0519 (la cola) y storage.objects';
  end if;
  if coalesce(pg_catalog.pg_get_indexdef(
       pg_catalog.to_regclass('public.conversation_message_attachments_chatwoot_uidx')
     ), '') not like 'CREATE UNIQUE INDEX %(tenant_id, chatwoot_attachment_id) WHERE (chatwoot_attachment_id IS NOT NULL)' then
    raise exception '0576 requiere el índice único de chatwoot_attachment_id de la 0574';
  end if;

  -- Las seis funciones que se redefinen tienen que ser las que se copiaron. Se compara el cuerpo
  -- sin espacios, como la 0574. Si alguna difiere, otra migración la cambió: se rehace desde la
  -- vigente.
  for v_cuerpo in
    select * from (values
      ('public.chatwoot_portal_tomar(uuid, integer, uuid)',                               '0519', '94325dd593d48ffdf6832ee9eb25b519'),
      ('public.chatwoot_portal_rezagados(uuid)',                                          '0519', '3bc3102da85bb14e45c49092e24be0a9'),
      ('public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint)', '0520', 'd0ad57649f946c85b74bfb4cac5e7606'),
      ('public.merge_clients(uuid, uuid)',                                                '0361', 'e2e781e7b44629451180dce50217330b'),
      ('public.chatwoot_portal_estado_hilo(uuid, bigint)',                                '0521', 'ded6fa64c874ee2414518e87db8448a7'),
      ('public.portal_casos_listar()',                                                    '0574', '33ecd34a8b6f56462365bedfad4b8950')
    ) as t(firma, origen, huella)
  loop
    if not exists (
      select 1 from pg_catalog.pg_proc p
      where p.oid = pg_catalog.to_regprocedure(v_cuerpo.firma)
        and p.prosecdef
        and pg_catalog.md5(pg_catalog.regexp_replace(p.prosrc, '\s', '', 'g')) = v_cuerpo.huella
    ) then
      raise exception '0576: % no es la de la %; rehacer la redefinición desde la vigente', v_cuerpo.firma, v_cuerpo.origen;
    end if;
  end loop;
end;
$preflight$;

-- ─── 1. La cola de la ida ────────────────────────────────────────────────────
--
-- La de la 0519 con cinco columnas más y un parámetro. Cambia la forma de lo que devuelve, así que
-- se borra y se crea (en la misma transacción: nadie la ve ausente).
--
-- La cabeza de cada hilo sigue siendo el mensaje más viejo sin enviar, con dos excepciones nuevas:
--   · sin texto, sin archivos y con más de 15 min: un huérfano (el servidor no llegó a registrar sus
--     archivos). No es la cabeza: el hilo sigue con el siguiente y la purga lo borra a las 24 h;
--   · sin texto, sin archivos y reciente: es la cabeza, pero el hilo no da nada todavía (el servidor
--     está registrando sus archivos en otra transacción).
-- `p_max_videos`: cuántos mensajes con video se reclaman en esta llamada (nulo = sin tope). Un video
-- que no cabe no se reclama: queda como cabeza de su hilo para la próxima. El tope de `p_limite`
-- cuenta lo RECLAMADO, no lo leído (revisión de la #872): con 0 videos libres la consulta ni los lee,
-- y si quedan, los que sobran se saltan sin gastar el tope, así que muchos hilos con video no frenan
-- el texto de los demás. Las filas leídas y saltadas quedan bloqueadas hasta el final de la llamada.
drop function public.chatwoot_portal_tomar(uuid, integer, uuid);

create function public.chatwoot_portal_tomar(
  p_tenant_id       uuid,
  p_limite          integer default 20,
  p_conversation_id uuid default null,
  p_max_videos      integer default null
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
  conversacion_id    bigint,
  con_archivos       boolean,
  con_video          boolean,
  primero            boolean,
  caso_codigo        text,
  caso_titulo        text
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
  v_videos integer := 0;
  v_tomados integer := 0;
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
    select c.id as hilo, cab.id as mensaje, cab.author_name, cab.body, cab.sent_at, c.client_id,
           c.case_claim_id, cab.con_archivos, cab.con_video
    from public.conversations c
    cross join lateral (
      select m.id, m.author_name, m.body, m.sent_at, s.estado, s.proximo_at, s.updated_at as tomado_at,
             exists (
               select 1 from public.conversation_message_attachments a
               where a.message_id = m.id and a.tenant_id = p_tenant_id
             ) as con_archivos,
             exists (
               select 1 from public.conversation_message_attachments a
               where a.message_id = m.id and a.tenant_id = p_tenant_id and a.kind = 'video'
                 and a.purged_at is null
             ) as con_video
      from public.conversation_messages m
      left join public.chatwoot_portal_salida s on s.message_id = m.id
      where m.conversation_id = c.id
        and m.tenant_id = p_tenant_id
        and m.direction = 'in'
        and m.sent_at >= v_corte
        and (m.external_msg_id is null or m.external_msg_id not like 'chatwoot:%')
        and (s.estado is null or s.estado not in ('enviado', 'cargado'))
        and not (
          pg_catalog.btrim(m.body) = ''
          and m.sent_at < pg_catalog.now() - interval '15 minutes'
          and not exists (
            select 1 from public.conversation_message_attachments a
            where a.message_id = m.id and a.tenant_id = p_tenant_id
          )
        )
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
      and not (pg_catalog.btrim(cab.body) = '' and not cab.con_archivos)
      and (p_max_videos is null or p_max_videos > 0 or not cab.con_video)
    order by cab.sent_at, cab.id
    for no key update of c skip locked
  loop
    -- Un video que no cabe en esta llamada no se reclama.
    if v_hilo.con_video and p_max_videos is not null and v_videos >= p_max_videos then
      continue;
    end if;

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
    if v_hilo.con_video then
      v_videos := v_videos + 1;
    end if;
    v_tomados := v_tomados + 1;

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

    -- El caso del hilo: su código y su título. Nulos en el hilo sin caso.
    caso_codigo := null;
    caso_titulo := null;
    if v_hilo.case_claim_id is not null then
      select k.claim_code, k.case_title into caso_codigo, caso_titulo
      from public.client_claims k
      where k.id = v_hilo.case_claim_id and k.tenant_id = p_tenant_id;
    end if;

    mensaje_id := v_hilo.mensaje;
    hilo_id := v_hilo.hilo;
    autor := v_hilo.author_name;
    cuerpo := v_hilo.body;
    enviado_at := v_hilo.sent_at;
    con_archivos := v_hilo.con_archivos;
    con_video := v_hilo.con_video;
    primero := not exists (
      select 1 from public.conversation_messages p
      where p.conversation_id = v_hilo.hilo
        and p.tenant_id = p_tenant_id
        and p.direction = 'in'
        and (p.sent_at < v_hilo.sent_at or (p.sent_at = v_hilo.sent_at and p.id < v_hilo.mensaje))
    );
    return next;
    exit when v_tomados >= v_limite;
  end loop;
end;
$function$;

comment on function public.chatwoot_portal_tomar(uuid, integer, uuid, integer) is
  'SDD-0586 E10-D34 y SDD-0719 §4.4: reclama, por hilo del portal, el mensaje del cliente que le toca ir a Chatwoot, el más viejo primero y uno por hilo. Apagado (chatwoot_portal) o sin corte, no devuelve nada. No toma un mensaje sin texto y sin archivos (reciente: espera; con más de 15 min: se salta). p_max_videos limita los mensajes con video reclamados en la llamada. Devuelve el texto, el nombre, la hora, si lleva archivos y video, si es el primero del cliente en el hilo y el código y el título del caso; no devuelve el client_id.';

-- ─── 2. La vuelta ────────────────────────────────────────────────────────────
--
-- La de la 0520 con un parámetro más (`p_archivos`) y cuatro columnas más. Se borra la de seis
-- parámetros: si quedaran las dos, PostgREST no sabría a cuál llamar.
--
-- `resultado`, como en la 0520 (insertado, duplicado, archivado, sin_texto, ficha_borrada, sin_hilo,
-- apagado). Cambios:
--   · un reintento se reconoce ANTES de mirar el texto: devuelve `duplicado` con el mensaje y los
--     adjuntos de Chatwoot que ya quedaron registrados (para completar los que falten);
--   · `cliente_id` sale también con `duplicado`: una respuesta sin texto avisa al cliente cuando se
--     guarda su primer archivo, que puede ser en un reintento (revisión de la #872);
--   · sin texto entra solo si `p_archivos` > 0 y el hilo acepta archivos: es de un caso y
--     `soporte_casos` está encendido. Si no, `sin_texto`, como hoy;
--   · `acepta_archivos` y `hilo_id` salen también con `sin_texto`: el servidor pregunta primero y
--     descarga después.
drop function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint);

create function public.chatwoot_portal_respuesta(
  p_tenant_id                uuid,
  p_chatwoot_conversation_id bigint,
  p_chatwoot_message_id      bigint,
  p_cuerpo                   text,
  p_enviado_at               timestamptz,
  p_chatwoot_user_id         bigint default null,
  p_archivos                 integer default 0
)
returns table (
  resultado       text,
  cliente_id      uuid,
  mensaje_id      uuid,
  hilo_id         uuid,
  acepta_archivos boolean,
  adjuntos_ya     bigint[]
)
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
  v_caso      uuid;
  v_acepta    boolean;
  v_usuario   uuid;
  v_nombre    text;
  v_cuando    timestamptz;
  v_id        uuid;
  v_externo   text;
begin
  if p_tenant_id is null then
    raise exception 'chatwoot_portal_respuesta: falta el tenant' using errcode = '22023';
  end if;
  if p_chatwoot_conversation_id is null or p_chatwoot_conversation_id <= 0 or p_chatwoot_conversation_id > 2147483647
     or p_chatwoot_message_id is null or p_chatwoot_message_id <= 0 or p_chatwoot_message_id > 2147483647 then
    raise exception 'chatwoot_portal_respuesta: ids de Chatwoot inválidos' using errcode = '22023';
  end if;
  acepta_archivos := false;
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
  select c.client_id, c.deleted_at, c.case_claim_id into v_cliente, v_archivado, v_caso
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

  -- Acepta archivos: el hilo de un caso, con soporte_casos encendido.
  v_acepta := v_caso is not null and exists (
    select 1 from public.feature_flags f
    where f.tenant_id = p_tenant_id and f.key = 'soporte_casos' and f.enabled
  );
  hilo_id := v_hilo;
  acepta_archivos := v_acepta;

  -- Un reintento: el mensaje ya está. Con los adjuntos de Chatwoot que ya quedaron registrados.
  v_externo := 'chatwoot:' || p_chatwoot_message_id::text;
  select m.id into v_id
  from public.conversation_messages m
  where m.tenant_id = p_tenant_id and m.external_msg_id = v_externo;
  if v_id is not null then
    resultado := 'duplicado';
    mensaje_id := v_id;
    cliente_id := v_cliente;
    adjuntos_ya := array(
      select a.chatwoot_attachment_id from public.conversation_message_attachments a
      where a.message_id = v_id and a.tenant_id = p_tenant_id and a.chatwoot_attachment_id is not null
      order by a.chatwoot_attachment_id
    );
    return next;
    return;
  end if;

  if (p_cuerpo is null or pg_catalog.btrim(p_cuerpo) = '')
     and not (v_acepta and coalesce(p_archivos, 0) > 0) then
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
    p_tenant_id, v_hilo, 'out', v_nombre, v_usuario, coalesce(p_cuerpo, ''), v_externo, v_cuando
  )
  on conflict (tenant_id, external_msg_id) where external_msg_id is not null do nothing
  returning id into v_id;
  if v_id is null then
    -- Otro intento lo escribió entre la búsqueda y el insert.
    select m.id into v_id
    from public.conversation_messages m
    where m.tenant_id = p_tenant_id and m.external_msg_id = v_externo;
    resultado := 'duplicado';
    mensaje_id := v_id;
    cliente_id := v_cliente;
    adjuntos_ya := array[]::bigint[];
    return next;
    return;
  end if;

  update public.conversations c
  set last_message_at = greatest(coalesce(c.last_message_at, v_cuando), v_cuando),
      unread_count    = 0
  where c.id = v_hilo;

  resultado := 'insertado';
  cliente_id := v_cliente;
  mensaje_id := v_id;
  adjuntos_ya := array[]::bigint[];
  return next;
end;
$function$;

comment on function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer) is
  'SDD-0586 E10-D37 y SDD-0719 §4.5: la respuesta de un agente en la bandeja del portal se escribe en el hilo del cliente (direction out), una sola vez por external_msg_id chatwoot:<id>, con la hora de Chatwoot y el autor del vínculo del agente; deja unread_count en 0. Sin texto entra solo con p_archivos > 0 en el hilo de un caso con soporte_casos encendido. A un hilo archivado, a una ficha borrada o con el flag apagado no le escribe. Devuelve el resultado, el cliente (si insertó o ya estaba, para el push), el mensaje, el hilo, si acepta archivos y los adjuntos de Chatwoot ya registrados.';

-- ─── 3. Lo que no llegó ──────────────────────────────────────────────────────
-- La de la 0519, sin contar los mensajes sin texto y sin archivos: la cola no los manda.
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
    and m.sent_at <= pg_catalog.now() - interval '15 minutes'
    and not (
      pg_catalog.btrim(m.body) = ''
      and not exists (
        select 1 from public.conversation_message_attachments a
        where a.message_id = m.id and a.tenant_id = p_tenant_id
      )
    );
end;
$function$;

comment on function public.chatwoot_portal_rezagados(uuid) is
  'SDD-0586 E10-D40: cuántos mensajes del portal llevan más de 15 min sin llegar a Chatwoot y cuántos de ellos están atascados. Solo números. Apagado o sin corte, cero. SDD-0719: no cuenta los mensajes sin texto y sin archivos, que la cola no manda.';

-- ─── 4a. Los intentos fallidos de descargar un adjunto de Chatwoot ────────────
--
-- Revisión de la #872: un adjunto que Chatwoot no entrega (un 5xx que no se arregla, una red que se
-- corta siempre) no puede frenar para siempre el evento ni la conciliación de su hilo. El servidor
-- cuenta aquí cada fallo transitorio; al llegar al tope lo trata como definitivo (nota privada con el
-- motivo, y la marca de la conciliación avanza). Solo ids, un contador y un código.
create table public.chatwoot_portal_adjunto_intentos (
  tenant_id              uuid not null references public.tenants(id) on delete cascade,
  chatwoot_attachment_id bigint not null check (chatwoot_attachment_id > 0),
  intentos               integer not null default 0 check (intentos >= 0),
  error                  text check (error ~ '^[a-z0-9_]{1,40}$'),
  updated_at             timestamptz not null default now(),
  primary key (tenant_id, chatwoot_attachment_id)
);

comment on table public.chatwoot_portal_adjunto_intentos is
  'SDD-0719 §4.5: cuántas veces falló (de forma transitoria) la descarga de un adjunto de Chatwoot. Al llegar al tope el servidor deja de reintentar y deja la nota. Se borra al registrar el adjunto y a los 30 días.';

alter table public.chatwoot_portal_adjunto_intentos enable row level security;
create policy chatwoot_portal_adjunto_intentos_service_role on public.chatwoot_portal_adjunto_intentos
  for all to service_role using (true) with check (true);
revoke all on public.chatwoot_portal_adjunto_intentos from public, anon, authenticated;
grant all on public.chatwoot_portal_adjunto_intentos to service_role;

-- Suma un fallo y devuelve cuántos lleva.
create function public.chatwoot_portal_adjunto_fallo(
  p_tenant_id              uuid,
  p_chatwoot_attachment_id bigint,
  p_error                  text
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_n integer;
begin
  if p_tenant_id is null or p_chatwoot_attachment_id is null or p_chatwoot_attachment_id <= 0 then
    raise exception 'chatwoot_portal_adjunto_fallo: ids inválidos' using errcode = '22023';
  end if;
  if p_error is null or p_error !~ '^[a-z0-9_]{1,40}$' then
    raise exception 'chatwoot_portal_adjunto_fallo: el error es un código' using errcode = '22023';
  end if;
  insert into public.chatwoot_portal_adjunto_intentos as i (tenant_id, chatwoot_attachment_id, intentos, error)
  values (p_tenant_id, p_chatwoot_attachment_id, 1, p_error)
  on conflict (tenant_id, chatwoot_attachment_id) do update
    set intentos = i.intentos + 1, error = excluded.error, updated_at = pg_catalog.now()
  returning i.intentos into v_n;
  return v_n;
end;
$function$;

comment on function public.chatwoot_portal_adjunto_fallo(uuid, bigint, text) is
  'SDD-0719 §4.5: suma un fallo transitorio a la descarga de un adjunto de Chatwoot y devuelve cuántos lleva. Solo service_role.';

-- ─── 4. El registro de un adjunto que llegó de Chatwoot ──────────────────────
--
-- El servidor ya descargó el archivo, comprobó su tipo real y su peso, y lo subió al depósito en
-- la carpeta del mensaje. Aquí queda la fila, una sola vez por adjunto de Chatwoot. El mensaje sale
-- del id de Chatwoot (`chatwoot:<id>`), tiene que ser una respuesta del equipo en el hilo de un caso
-- y la ruta tiene que ser la de ese mensaje: `{tenant}/{hilo}/{mensaje}/{uuid}.{ext}`.
--
-- Devuelve `registrado`, `ya_estaba` (otro intento lo registró: el servidor borra su copia),
-- `sin_mensaje`, `demasiados` (ya tiene 5) o `videos` (ya tiene uno). Clase, tipo y peso los
-- comprueba el check de la 0574: lo que no pasa es un error.
create function public.chatwoot_portal_adjunto_registrar(
  p_tenant_id              uuid,
  p_chatwoot_message_id    bigint,
  p_chatwoot_attachment_id bigint,
  p_storage_path           text,
  p_file_name              text,
  p_content_type           text,
  p_size_bytes             bigint,
  p_kind                   text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_mensaje uuid;
  v_hilo    uuid;
  v_total   integer;
  v_videos  integer;
begin
  if p_tenant_id is null
     or p_chatwoot_message_id is null or p_chatwoot_message_id <= 0 or p_chatwoot_message_id > 2147483647
     or p_chatwoot_attachment_id is null or p_chatwoot_attachment_id <= 0 then
    raise exception 'chatwoot_portal_adjunto_registrar: ids inválidos' using errcode = '22023';
  end if;

  -- El mensaje, bloqueado: dos intentos del mismo mensaje cuentan sus archivos de a uno.
  select m.id, m.conversation_id into v_mensaje, v_hilo
  from public.conversation_messages m
  join public.conversations c
    on c.id = m.conversation_id and c.tenant_id = p_tenant_id and c.case_claim_id is not null
  where m.tenant_id = p_tenant_id
    and m.external_msg_id = 'chatwoot:' || p_chatwoot_message_id::text
    and m.direction = 'out'
  for no key update of m;
  if v_mensaje is null then
    return 'sin_mensaje';
  end if;

  if exists (
    select 1 from public.conversation_message_attachments a
    where a.tenant_id = p_tenant_id and a.chatwoot_attachment_id = p_chatwoot_attachment_id
  ) then
    return 'ya_estaba';
  end if;

  if p_storage_path is null
     or p_storage_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'
     or pg_catalog.left(p_storage_path, 111) <> p_tenant_id::text || '/' || v_hilo::text || '/' || v_mensaje::text || '/' then
    raise exception 'chatwoot_portal_adjunto_registrar: la ruta no es la del mensaje' using errcode = '22023';
  end if;

  select pg_catalog.count(*), pg_catalog.count(*) filter (where a.kind = 'video')
    into v_total, v_videos
  from public.conversation_message_attachments a
  where a.message_id = v_mensaje;
  if v_total >= 5 then
    return 'demasiados';
  end if;
  if p_kind = 'video' and v_videos >= 1 then
    return 'videos';
  end if;

  insert into public.conversation_message_attachments (
    tenant_id, message_id, storage_path, file_name, content_type, size_bytes, kind, origin, chatwoot_attachment_id
  ) values (
    p_tenant_id, v_mensaje, p_storage_path, p_file_name, p_content_type, p_size_bytes, p_kind, 'chatwoot',
    p_chatwoot_attachment_id
  )
  on conflict (tenant_id, chatwoot_attachment_id) where chatwoot_attachment_id is not null do nothing;
  if not found then
    return 'ya_estaba';
  end if;
  delete from public.chatwoot_portal_adjunto_intentos i
  where i.tenant_id = p_tenant_id and i.chatwoot_attachment_id = p_chatwoot_attachment_id;
  return 'registrado';
end;
$function$;

comment on function public.chatwoot_portal_adjunto_registrar(uuid, bigint, bigint, text, text, text, bigint, text) is
  'SDD-0719 §4.5: registra un adjunto que llegó de Chatwoot en la respuesta del equipo del hilo de un caso (origin chatwoot), una sola vez por chatwoot_attachment_id. La ruta tiene que ser la del mensaje. Devuelve registrado, ya_estaba, sin_mensaje, demasiados o videos. Solo service_role.';

-- ─── 5. La conservación y la limpieza ────────────────────────────────────────
--
-- Mensajes de un caso sin texto y sin archivos: los dejó un registro de archivos que no terminó (un
-- corte del servidor, o la función llamada directo con la sesión). Pasado el plazo (24 h por
-- defecto; nunca menos de 1 h) se borran. Solo se ajusta el contador de no leídos del hilo.
create function public.soporte_casos_purgar_vacios(
  p_mas_viejos_que interval default '24 hours',
  p_limite         integer default 200
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_n integer;
  v_ids uuid[];
begin
  if p_mas_viejos_que is null or p_mas_viejos_que < interval '1 hour' then
    raise exception 'soporte_casos_purgar_vacios: el plazo es de 1 h o más' using errcode = '22023';
  end if;
  select pg_catalog.array_agg(candidato.id) into v_ids
  from (
    select v.id
    from public.conversation_messages v
    join public.conversations c on c.id = v.conversation_id and c.tenant_id = v.tenant_id
    where c.case_claim_id is not null
      and pg_catalog.btrim(v.body) = ''
      and v.sent_at < pg_catalog.now() - p_mas_viejos_que
      and not exists (
        select 1 from public.conversation_message_attachments a where a.message_id = v.id
      )
    order by v.sent_at, v.id
    limit least(greatest(coalesce(p_limite, 200), 1), 1000)
  ) candidato;

  -- Como portal_caso_responder, primero el hilo y después los mensajes.
  -- Orden fijo entre lotes. Solo un entrante puede ajustar el contador.
  perform c.id
  from public.conversations c
  where c.id in (
    select m.conversation_id from public.conversation_messages m
    where m.id = any(v_ids) and m.direction = 'in'
  )
  order by c.id
  for no key update of c;

  -- FOR UPDATE espera tanto al registro de Chatwoot como a la clave foránea del portal.
  perform v.id
  from public.conversation_messages v
  where v.id = any(v_ids)
  order by v.id
  for update of v;

  -- El DELETE y el recuento deben empezar DESPUÉS de ambas esperas. Así, con
  -- READ COMMITTED ven los adjuntos y mensajes nuevos confirmados entretanto.

  -- El contador de no leídos: el mensaje del cliente que se borra lo había subido en uno
  -- (`portal_caso_responder`). Como una lectura del equipo lo pone en 0 sin dejar rastro, no se resta
  -- a ciegas: se acota por los mensajes del cliente que quedan después de la última respuesta del
  -- equipo (sin el acuse ni el mensaje de cierre, que no lo ponen en 0), que es lo más que puede
  -- valer. Nunca lo sube.
  with borrados as (
    delete from public.conversation_messages m
    where m.id = any(v_ids)
      and pg_catalog.btrim(m.body) = ''
      and m.sent_at < pg_catalog.now() - p_mas_viejos_que
      and exists (
        select 1 from public.conversations c
        where c.id = m.conversation_id and c.tenant_id = m.tenant_id and c.case_claim_id is not null
      )
      and not exists (
        select 1 from public.conversation_message_attachments a where a.message_id = m.id
      )
    returning m.id, m.conversation_id, m.direction
  ),
  arreglo as (
    update public.conversations c
    set unread_count = least(c.unread_count, (
      select pg_catalog.count(*)::integer
      from public.conversation_messages q
      where q.conversation_id = c.id
        and q.direction = 'in'
        -- Todas las partes de la sentencia ven la tabla de ANTES del delete: se descuentan los borrados.
        and not exists (select 1 from borrados b2 where b2.id = q.id)
        and q.sent_at > coalesce((
          select pg_catalog.max(o.sent_at) from public.conversation_messages o
          where o.conversation_id = c.id
            and o.direction = 'out'
            and o.external_msg_id is distinct from 'acuse:' || c.case_claim_id::text
            and coalesce(o.external_msg_id, '') not like 'cierre:%'
        ), '-infinity'::timestamptz)
    ))
    where c.id in (select b.conversation_id from borrados b where b.direction = 'in')
    returning c.id
  )
  select pg_catalog.count(*)::integer into v_n from borrados;

  -- Los intentos de descarga que ya no sirven a nadie.
  delete from public.chatwoot_portal_adjunto_intentos i where i.updated_at < pg_catalog.now() - interval '30 days';
  return v_n;
end;
$function$;

comment on function public.soporte_casos_purgar_vacios(interval, integer) is
  'SDD-0719 §4.3: borra los mensajes de un caso sin texto y sin archivos con más del plazo (24 h por defecto, 1 h como mínimo), hasta p_limite por llamada. Devuelve cuántos. Solo service_role.';

-- Los archivos de más de 12 meses que todavía tienen objeto (S-4). El servidor borra los objetos y
-- después sella con `soporte_adjuntos_sellar`; la fila queda, con «Archivo vencido».
create function public.soporte_adjuntos_vencidos(p_limite integer default 100)
returns table (adjunto_id uuid, ruta text)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.id, a.storage_path
  from public.conversation_message_attachments a
  where a.purged_at is null
    and a.created_at < pg_catalog.now() - interval '12 months'
  order by a.created_at, a.id
  limit least(greatest(coalesce(p_limite, 100), 1), 1000);
$function$;

comment on function public.soporte_adjuntos_vencidos(integer) is
  'SDD-0719 §4.9: los archivos con más de 12 meses que todavía no se purgaron (id y ruta), los más viejos primero, hasta p_limite. Solo service_role.';

create function public.soporte_adjuntos_sellar(p_ids uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_n integer;
begin
  update public.conversation_message_attachments a
  set purged_at = pg_catalog.now()
  where a.id = any (coalesce(p_ids, array[]::uuid[]))
    and a.purged_at is null
    and a.created_at < pg_catalog.now() - interval '12 months';
  get diagnostics v_n = row_count;
  return v_n;
end;
$function$;

comment on function public.soporte_adjuntos_sellar(uuid[]) is
  'SDD-0719 §4.9: marca purged_at en los archivos de la lista que tienen más de 12 meses y no estaban purgados (el servidor ya borró sus objetos). Devuelve cuántos. Solo service_role.';

-- Los objetos del depósito que sobran, con más de 24 h: los de `pendientes/` (subidos y nunca
-- enviados), los de `revision/` (revisados y nunca registrados) y los huérfanos (sin fila: el
-- registro no terminó, o se borró el mensaje, el hilo o la ficha y la fila cayó en cascada).
--
-- Revisión de la #872: la edad es la del ÚLTIMO cambio del objeto, `greatest(created_at, updated_at)`:
-- un `move` de Storage puede conservar `created_at`, y la PR C mueve los archivos de `pendientes/` a
-- `revision/` y a la carpeta del mensaje justo antes de registrarlos. `last_accessed_at` no cuenta
-- (leer no es usar). Lo que tiene fila en `conversation_message_attachments` no se nombra nunca, esté
-- en la carpeta que esté. Y el servidor vuelve a preguntar con `soporte_adjuntos_siguen_sobrando`
-- justo antes de borrar.
create function public.soporte_adjuntos_por_barrer(p_limite integer default 200)
returns table (ruta text, motivo text)
language sql
stable
security definer
set search_path = ''
as $function$
  select o.name,
         case pg_catalog.split_part(o.name, '/', 2)
           when 'pendientes' then 'pendiente'
           when 'revision' then 'revision'
           else 'huerfano'
         end
  from storage.objects o
  where o.bucket_id = 'soporte-adjuntos'
    and greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < pg_catalog.now() - interval '24 hours'
    and not exists (
      select 1 from public.conversation_message_attachments a where a.storage_path = o.name
    )
  order by o.created_at, o.name
  limit least(greatest(coalesce(p_limite, 200), 1), 1000);
$function$;

comment on function public.soporte_adjuntos_por_barrer(integer) is
  'SDD-0719 §4.3 y §4.9: objetos del depósito soporte-adjuntos sin fila en conversation_message_attachments y sin cambios en 24 h (pendientes/, revision/ o huérfanos). Solo los nombra; los borra el servidor por la API de Storage después de soporte_adjuntos_siguen_sobrando. Solo service_role.';

-- La misma regla sobre una lista: de las rutas dadas, las que SIGUEN sobrando ahora mismo. El servidor
-- la llama justo antes de borrar, para no borrar un objeto que en el medio se movió o se registró.
create function public.soporte_adjuntos_siguen_sobrando(p_rutas text[])
returns setof text
language sql
stable
security definer
set search_path = ''
as $function$
  select o.name
  from storage.objects o
  where o.bucket_id = 'soporte-adjuntos'
    and o.name = any (coalesce(p_rutas, array[]::text[]))
    and greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < pg_catalog.now() - interval '24 hours'
    and not exists (
      select 1 from public.conversation_message_attachments a where a.storage_path = o.name
    );
$function$;

comment on function public.soporte_adjuntos_siguen_sobrando(text[]) is
  'SDD-0719 §4.3: de las rutas dadas, las que siguen sobrando (sin fila y sin cambios en 24 h). Se llama justo antes de borrar. Solo service_role.';

-- ─── 6. La fusión de fichas ──────────────────────────────────────────────────
-- El cuerpo es copia TEXTUAL de la 0361 (la vigente; la 0572 la envuelve sin reescribirla) con un
-- solo cambio, en 5.3: el archivado de hilos duplicados mira solo los hilos SIN caso, de los dos
-- lados. Un hilo de caso no choca con el índice de un hilo vivo por cliente y canal (0574), así que
-- pasa a la ficha que queda con su caso, como el reclamo (5.5).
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
  -- 0576 (SDD-0719): desde la 0574 el índice vale solo para los hilos SIN caso.
  -- Un hilo de caso no se archiva: pasa vivo, con su caso, al superviviente.
  update public.conversations cv
     set deleted_at = now()
   where cv.client_id = m.id
     and cv.deleted_at is null
     and cv.case_claim_id is null
     and exists (
       select 1 from public.conversations c2
        where c2.client_id = s.id
          and c2.tenant_id = cv.tenant_id
          and c2.channel = cv.channel
          and c2.deleted_at is null
          and c2.case_claim_id is null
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
  'SDD-0246 · fusión atómica de dos fichas del mismo cliente. SDD-0251 d): exige rol de la matriz `clients` (+admin) vía assert_studio_role, porque assert_tenant_match sólo validaba el tenant y PostgREST expone la RPC directo. SDD-0719 (0576): no archiva los hilos de un caso; pasan vivos al superviviente con su caso.';

-- ─── 7. El mensaje de cierre del sistema ─────────────────────────────────────
--
-- La de la 0521 (la 0574 no la tocó: el sello del cierre va por trigger) con dos agregados. Cambia lo
-- que devuelve, así que se borra y se crea.
--   · Cuando el hilo de un CASO pasa a `resuelto` desde otro estado y `soporte_casos` está encendido,
--     escribe en el hilo el mensaje de cierre: `out`, autor «DTD Cargo», sin `author_user_id`, texto
--     fijo con el código del caso (quien llama no lo puede cambiar), `external_msg_id =
--     'cierre:<caso>:<n>'` con `n` = el número de cierre de ese caso. Un evento repetido encuentra el
--     hilo ya resuelto («igual») y no escribe; reabrir y volver a cerrar escribe el siguiente. No va a
--     Chatwoot (la cola solo toma `in`), no mueve `unread_count` ni `last_message_at`.
--   · Devuelve `cierre_cliente_id` y `cierre_codigo` solo en la llamada que escribió el mensaje: el
--     servidor manda el push «Cerramos tu caso <código>» una sola vez.
--   · No cierra el caso mientras el espejo esté atrasado respecto del portal (revisión de la #872): si
--     hay un mensaje `in` del cliente posterior a `last_resolved_at` que todavía no llegó a Chatwoot
--     (sin fila en `chatwoot_portal_salida`, o en `pendiente` o `enviando`), el hilo se queda como
--     está, sin mensaje de cierre ni push, y da `espera`. El cliente reabrió y su mensaje va en camino:
--     cuando llegue, Chatwoot reabre la conversación; si el agente vuelve a resolver, entonces sí cierra.
--     Solo cuenta lo que la cola todavía puede mandar (la misma regla de `chatwoot_portal_tomar`), para
--     que nada deje el caso sin poder cerrarse:
--       - el vacío (sin texto y sin archivos) cuenta solo los primeros 15 min: el cliente reabrió con
--         archivos que el servidor está registrando; después es un huérfano que nunca sale;
--       - no cuentan el `atascado` (E10-D40 ya avisa a los admins) ni lo que está detrás de un
--         `atascado` del mismo hilo (la cola no reclama el hilo);
--       - no cuentan los mensajes anteriores al corte de la cola, los que ya vienen de Chatwoot, ni los
--         del hilo de una ficha borrada (la cola no los toma);
--       - un mensaje anterior al último cierre que no salió tampoco: ese cierre ya se hizo con él
--         pendiente, y volver a frenarlo no lo haría salir.
-- Con `soporte_casos` apagado, o en el hilo sin caso, hace lo de la 0521.
drop function public.chatwoot_portal_estado_hilo(uuid, bigint);

create function public.chatwoot_portal_estado_hilo(
  p_tenant_id                uuid,
  p_chatwoot_conversation_id bigint
)
returns table (resultado text, estado text, cierre_cliente_id uuid, cierre_codigo text)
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
  v_caso      uuid;
  v_cliente   uuid;
  v_codigo    text;
  v_n         integer;
  v_id        uuid;
  v_cerrado   timestamptz;
  v_casos     boolean;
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

  select c.status, c.deleted_at, c.case_claim_id, c.client_id, c.last_resolved_at
    into v_actual, v_archivado, v_caso, v_cliente, v_cerrado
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

  v_casos := v_caso is not null and exists (
    select 1 from public.feature_flags f
    where f.tenant_id = p_tenant_id and f.key = 'soporte_casos' and f.enabled
  );

  -- El espejo atrasado: el cliente escribió después del último cierre y eso, que la cola todavía
  -- puede mandar, no llegó a Chatwoot.
  if v_nuevo = 'resuelto' and v_casos and exists (
    select 1
    from public.conversation_messages m
    left join public.chatwoot_portal_salida s on s.message_id = m.id
    where m.conversation_id = v_hilo and m.tenant_id = p_tenant_id
      and m.direction = 'in'
      and m.sent_at > coalesce(v_cerrado, '-infinity'::timestamptz)
      and m.sent_at >= (select e.corte from public.chatwoot_portal_estado e where e.tenant_id = p_tenant_id)
      and (m.external_msg_id is null or m.external_msg_id not like 'chatwoot:%')
      and (s.message_id is null or s.estado in ('pendiente', 'enviando'))
      and (pg_catalog.btrim(m.body) <> ''
           or m.sent_at >= pg_catalog.now() - interval '15 minutes'
           or exists (
             select 1 from public.conversation_message_attachments a
             where a.message_id = m.id and a.tenant_id = p_tenant_id
           ))
      and not exists (
        select 1
        from public.conversation_messages m2
        join public.chatwoot_portal_salida s2 on s2.message_id = m2.id
        where m2.conversation_id = v_hilo and m2.tenant_id = p_tenant_id
          and s2.estado = 'atascado'
          and (m2.sent_at, m2.id) < (m.sent_at, m.id)
      )
      and exists (
        select 1 from public.clients cl
        where cl.id = v_cliente and cl.tenant_id = p_tenant_id and cl.deleted_at is null
      )
  ) then
    resultado := 'espera';
    estado := v_actual::text;
    return next;
    return;
  end if;

  update public.conversations c set status = v_nuevo where c.id = v_hilo;
  resultado := 'actualizado';
  estado := v_nuevo::text;

  -- El cierre de un caso: el mensaje del sistema, una vez por cierre.
  if v_nuevo = 'resuelto' and v_casos then
    select k.claim_code into v_codigo
    from public.client_claims k
    where k.id = v_caso and k.tenant_id = p_tenant_id;
    select pg_catalog.count(*)::integer + 1 into v_n
    from public.conversation_messages m
    where m.conversation_id = v_hilo and m.tenant_id = p_tenant_id
      and m.external_msg_id like 'cierre:' || v_caso::text || ':%';
    insert into public.conversation_messages (
      tenant_id, conversation_id, direction, author_name, author_user_id, body, sent_at, external_msg_id
    ) values (
      p_tenant_id, v_hilo, 'out', 'DTD Cargo', null,
      'Cerramos tu caso ' || coalesce(v_codigo, '') || '. Si necesitas algo más sobre este mismo tema, respóndenos aquí dentro de los próximos 7 días y lo reabrimos.',
      pg_catalog.now(), 'cierre:' || v_caso::text || ':' || v_n::text
    )
    on conflict (tenant_id, external_msg_id) where external_msg_id is not null do nothing
    returning id into v_id;
    if v_id is not null then
      cierre_cliente_id := v_cliente;
      cierre_codigo := v_codigo;
    end if;
  end if;
  return next;
end;
$function$;

comment on function public.chatwoot_portal_estado_hilo(uuid, bigint) is
  'SDD-0586 E10-D39: lleva el estado de la conversación de Chatwoot al hilo del portal, leído del espejo chatwoot_conversations (ordenado por source_updated_at), nunca del evento: open → abierto, resolved → resuelto, pending y snoozed → pendiente. Escribe solo si cambia. No toca un hilo archivado, otro canal ni otro tenant, ni nada con el flag apagado. SDD-0719 (0576): cuando el hilo de un caso pasa a resuelto con soporte_casos encendido, escribe el mensaje de cierre del sistema (cierre:<caso>:<n>) y devuelve el cliente y el código para el push, solo en esa llamada; si el cliente tiene un mensaje posterior al último cierre que la cola todavía puede mandar y no llegó a Chatwoot (sin fila, pendiente o enviando), no cambia nada y da espera. No frenan: el atascado ni lo que está detrás de él en el hilo, el vacío de más de 15 min, lo anterior al corte de la cola (o con el corte nulo), los entrantes chatwoot:<id> ni los mensajes de una ficha borrada.';

-- La lista de casos de la 0574: el mensaje de cierre no cuenta como respuesta del equipo ni como la
-- dirección del último mensaje (el estado que ve el cliente sale del último mensaje real), pero su
-- fecha sí es el último movimiento del caso (el cliente lo ve en el hilo). Las exclusiones por
-- external_msg_id tratan el nulo (respuesta de Studio) como un mensaje cualquiera.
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
         greatest(ult.sent_at, cie.sent_at), ult.direction::text,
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
      and coalesce(m.external_msg_id, '') not like 'cierre:%'
    order by m.sent_at desc, m.id desc
    limit 1
  ) ult on true
  left join lateral (
    select pg_catalog.max(m.sent_at) as sent_at
    from public.conversation_messages m
    where m.conversation_id = c.id
      and m.tenant_id = k.tenant_id
      and m.external_msg_id like 'cierre:%'
  ) cie on true
  left join lateral (
    select true as hubo
    from public.conversation_messages m
    where m.conversation_id = c.id
      and m.tenant_id = k.tenant_id
      and m.direction = 'out'
      and m.external_msg_id is distinct from 'acuse:' || k.id::text
      and coalesce(m.external_msg_id, '') not like 'cierre:%'
    limit 1
  ) resp on true
  where k.tenant_id = v_yo.o_tenant_id
    and k.client_markbox = v_yo.o_markbox
    and (k.client_id is null or k.client_id = v_yo.o_client_id)
    and k.deleted_at is null
  order by coalesce(greatest(ult.sent_at, cie.sent_at), k.created_at) desc, k.id
  limit 200;
end;
$function$;

comment on function public.portal_casos_listar() is
  'SDD-0719 §4.7: los casos del cliente del portal de la sesión, con lo necesario para derivar el estado que ve: estado del hilo, last_resolved_at, fecha del último mensaje que no es el acuse (el cierre del sistema cuenta, 0576), dirección del último que no es el acuse ni el cierre, y si el equipo ya respondió (sin contar el acuse ni el cierre). Solo lee. Los reclamos sin hilo salen con el hilo en NULL. Hasta 200. Con soporte_casos apagado, SC001.';

-- ─── Acceso ──────────────────────────────────────────────────────────────────
revoke all on function public.chatwoot_portal_tomar(uuid, integer, uuid, integer) from public, anon, authenticated;
revoke all on function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer) from public, anon, authenticated;
revoke all on function public.chatwoot_portal_rezagados(uuid) from public, anon, authenticated;
revoke all on function public.chatwoot_portal_adjunto_registrar(uuid, bigint, bigint, text, text, text, bigint, text) from public, anon, authenticated;
revoke all on function public.soporte_casos_purgar_vacios(interval, integer) from public, anon, authenticated;
revoke all on function public.soporte_adjuntos_vencidos(integer) from public, anon, authenticated;
revoke all on function public.soporte_adjuntos_sellar(uuid[]) from public, anon, authenticated;
revoke all on function public.soporte_adjuntos_por_barrer(integer) from public, anon, authenticated;
revoke all on function public.soporte_adjuntos_siguen_sobrando(text[]) from public, anon, authenticated;
revoke all on function public.chatwoot_portal_adjunto_fallo(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.chatwoot_portal_tomar(uuid, integer, uuid, integer) to service_role;
grant execute on function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint, integer) to service_role;
grant execute on function public.chatwoot_portal_rezagados(uuid) to service_role;
grant execute on function public.chatwoot_portal_adjunto_registrar(uuid, bigint, bigint, text, text, text, bigint, text) to service_role;
grant execute on function public.soporte_casos_purgar_vacios(interval, integer) to service_role;
grant execute on function public.soporte_adjuntos_vencidos(integer) to service_role;
grant execute on function public.soporte_adjuntos_sellar(uuid[]) to service_role;
grant execute on function public.soporte_adjuntos_por_barrer(integer) to service_role;
grant execute on function public.soporte_adjuntos_siguen_sobrando(text[]) to service_role;
grant execute on function public.chatwoot_portal_adjunto_fallo(uuid, bigint, text) to service_role;
revoke all on function public.chatwoot_portal_estado_hilo(uuid, bigint) from public, anon, authenticated;
grant execute on function public.chatwoot_portal_estado_hilo(uuid, bigint) to service_role;
revoke all on function public.portal_casos_listar() from public, anon, authenticated, service_role;
grant execute on function public.portal_casos_listar() to authenticated;
-- `create or replace` conserva el ACL de merge_clients; se repite el de la 0361.
revoke all on function public.merge_clients(uuid, uuid) from public, anon;
grant execute on function public.merge_clients(uuid, uuid) to authenticated, service_role;

-- ─── Postflight ──────────────────────────────────────────────────────────────
do $postflight$
declare
  v_firma text;
begin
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
    'public.chatwoot_portal_adjunto_fallo(uuid, bigint, text)',
    'public.chatwoot_portal_estado_hilo(uuid, bigint)'
  ] loop
    if not exists (
      select 1 from pg_catalog.pg_proc p
      where p.oid = pg_catalog.to_regprocedure(v_firma)
        and p.prosecdef
        and p.proconfig @> array['search_path=""']
    ) then
      raise exception '0576: % no quedó security definer con search_path vacío', v_firma;
    end if;
    if pg_catalog.has_function_privilege('anon', v_firma, 'EXECUTE')
       or pg_catalog.has_function_privilege('authenticated', v_firma, 'EXECUTE')
       or not pg_catalog.has_function_privilege('service_role', v_firma, 'EXECUTE') then
      raise exception '0576: % tiene que ser solo de service_role', v_firma;
    end if;
  end loop;
  -- Las firmas viejas ya no existen: PostgREST no tiene a cuál elegir.
  if pg_catalog.to_regprocedure('public.chatwoot_portal_tomar(uuid, integer, uuid)') is not null
     or pg_catalog.to_regprocedure('public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint)') is not null then
    raise exception '0576: quedó una firma vieja de la cola o de la vuelta';
  end if;
  if not (select c.relrowsecurity from pg_catalog.pg_class c where c.oid = 'public.chatwoot_portal_adjunto_intentos'::pg_catalog.regclass)
     or pg_catalog.has_table_privilege('anon', 'public.chatwoot_portal_adjunto_intentos', 'SELECT')
     or pg_catalog.has_table_privilege('authenticated', 'public.chatwoot_portal_adjunto_intentos', 'SELECT') then
    raise exception '0576: chatwoot_portal_adjunto_intentos tiene que tener RLS y ningún permiso para anon ni authenticated';
  end if;
  if pg_catalog.has_function_privilege('anon', 'public.portal_casos_listar()', 'EXECUTE')
     or pg_catalog.has_function_privilege('service_role', 'public.portal_casos_listar()', 'EXECUTE')
     or not pg_catalog.has_function_privilege('authenticated', 'public.portal_casos_listar()', 'EXECUTE') then
    raise exception '0576: portal_casos_listar tiene que ser solo de authenticated';
  end if;
  if pg_catalog.has_function_privilege('anon', 'public.merge_clients(uuid, uuid)', 'EXECUTE')
     or not pg_catalog.has_function_privilege('authenticated', 'public.merge_clients(uuid, uuid)', 'EXECUTE')
     or not exists (
       select 1 from pg_catalog.pg_proc p
       where p.oid = 'public.merge_clients(uuid, uuid)'::pg_catalog.regprocedure and p.prosecdef
     ) then
    raise exception '0576: merge_clients tiene que seguir security definer, de authenticated y service_role y no de anon';
  end if;
end;
$postflight$;
