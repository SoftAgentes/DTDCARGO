# Handoff — SDD-0719 PR D: el puente de los casos con Chatwoot (2026-12-01)

- **Owner:** `worker-0719-d` (subagente del Worker de la SDD-0719). Sesión escritora única del árbol.
- **Ruta:** `DTD-worktrees/0719-d-puente` (creado con `scripts/harness-worktree.mjs start 0719-d-puente --from
  origin/codex/0719-c-portal`). **Rama:** `codex/0719-d-puente`, nacida de `2bb474c87` (cabeza de la PR C, que ya
  trae la PR B).
- **SDD:** 0719, PR D (§7). **Carril:** con revisión previa (migración, integración con Chatwoot, archivos de datos
  personales).
- **Permisos del encargo:** commits y handoff. En la entrega inicial, sin push (la PR #872 la abrió el Director). En la
  ronda de la revisión de la #872 el coordinador autorizó `git push origin codex/0719-d-puente` en avance rápido, sin
  forzar. Nada aplicado a ninguna base; ninguna conexión a producción ni al VPS. La rama `codex/0719-e-encendido` de
  otro Worker nace de esta: no se tocó.
- **Interruptor:** `soporte_casos` sigue apagado. Todo lo nuevo está detrás de él (y de `chatwoot_portal`).

## OBJETIVO ORIGINAL

PR D de la SDD-0719 (§4.4 ida, §4.5 vuelta, §4.6, §4.8, §4.9): migración con `chatwoot_portal_tomar` que no toma
mensajes vacíos y devuelve archivos y caso, `chatwoot_portal_respuesta` con cuerpo vacío si trae archivos, registro
idempotente de adjuntos de Chatwoot, `soporte_casos_purgar_vacios`, `merge_clients` sin archivar casos; en
TypeScript, ida con atributos, encabezado, multipart, «(archivo vencido)», tope de videos y contacto nulo de dos
hilos; vuelta con descarga acotada al origen, tope, tipo real, nota por motivo y push; conciliación con adjuntos;
purga en el cron. Con el interruptor apagado, hoy.

## COMPLETADO

| Pieza | Dónde |
|---|---|
| Migración | `supabase/migrations/0576_soporte_casos_puente.sql` |
| Contrato SQL (137 aserciones) | `supabase/tests/0576_soporte_casos_puente.test.sql` |
| Desarme | `supabase/desarmes/0576_desarme.sql` (cuerpos de la 0519, la 0520 y la 0361 copiados por script, literal) |
| Envoltorio PGlite (104 casos) | `lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts` |
| Espera | `supabase/migrations-baseline.json` › `0576_soporte_casos_puente` |
| Declaración del gate | `supabase/pending-migration-symbol-declarations.json` › `0576-soporte-casos-puente` |
| Adjuntos (nuevo) | `lib/studio/chatwoot/adjuntos.ts` |
| Ida | `lib/studio/chatwoot/portal.ts`, `router-api.ts` |
| Vuelta y conciliación | `lib/studio/chatwoot/portal-manejadores.ts` (la conciliación usa el mismo `escribirRespuestaPortal`) |
| Purga | `lib/studio/chatwoot/purga.ts` (`purgarSoporteCasos`), `app/api/cron/chatwoot-reintentos/route.ts` |
| Pruebas nuevas | `lib/studio/chatwoot/__tests__/portal-archivos.test.ts` (42), `adjuntos.test.ts` (17), `purga-soporte.test.ts` (7); `portal-conciliar.test.ts` (+2); `app/api/cron/chatwoot-reintentos/__tests__/route.test.ts` (+5); `portal.poc.test.ts` (+1, corre solo en el CI de la PoC); `subida.test.ts` (+1) |

### Número de migración: 0576

`origin/main` llega a la `0572`; la `0573` está tomada (rama de facturas); la `0574` es la PR B; la `0575`
(`0575_ov_facturas_moneda_y_tasa.sql`) vive en 2 refs (la SDD-0687) y en un worktree. Medido con
`git for-each-ref` + `git ls-tree supabase/migrations/` sobre `refs/remotes/origin`, `refs/heads` y `refs/dtd`, y con
`ls` en los 484 worktrees: ninguna ref ni árbol trae una `0576`+. `refs/dtd/reservations/0575…0589` son reservas de
número de **spec** (SDD), no de migración. `check-numbering` y `migrations-lock` salen en 0 con la 0576.

### Qué hace la 0576

1. **`chatwoot_portal_tomar`** (borrada y creada: cambia lo que devuelve). Firma `(uuid, integer, uuid, integer)`,
   con `p_max_videos` (nulo = sin tope). Devuelve además `con_archivos`, `con_video` (un video ya purgado no cuenta),
   `primero` (primer mensaje `in` del hilo), `caso_codigo` y `caso_titulo` (nulos en el hilo sin caso). Un mensaje
   **sin texto y sin archivos**: reciente, es la cabeza y el hilo espera (el servidor de la PR C está registrando sus
   archivos); con **más de 15 min**, es huérfano y se salta sin frenar el hilo (la purga lo borra a las 24 h). Todo lo
   demás, como la 0519 (diff revisado línea a línea).
2. **`chatwoot_portal_respuesta`** (borrada y creada). Firma `(…, bigint, integer)` con `p_archivos default 0`.
   Devuelve además `mensaje_id`, `hilo_id`, `acepta_archivos` (hilo de caso **y** `soporte_casos` encendido) y
   `adjuntos_ya` (ids de Chatwoot ya registrados). El reintento se reconoce **antes** de mirar el texto. Sin texto
   entra solo con `p_archivos > 0` y `acepta_archivos`; si no, `sin_texto`, como hoy.
3. **`chatwoot_portal_rezagados`**: no cuenta los mensajes sin texto y sin archivos (si no, un huérfano avisaría a los
   admins cada hora durante 24 h).
4. **`chatwoot_portal_adjunto_registrar`**: `registrado`, `ya_estaba`, `sin_mensaje`, `demasiados`, `videos`. El
   mensaje sale de `chatwoot:<id>` (`out`, hilo de caso, bloqueado); la ruta tiene que ser
   `{tenant}/{hilo}/{mensaje}/{uuid}.{ext}` de ESE mensaje; `origin = 'chatwoot'`; idempotente por
   `chatwoot_attachment_id` (búsqueda previa + `on conflict`).
5. **`soporte_casos_purgar_vacios(interval default 24 h, limite)`** (mínimo 1 h), **`soporte_adjuntos_vencidos`**,
   **`soporte_adjuntos_sellar`** (solo si tiene más de 12 meses) y **`soporte_adjuntos_por_barrer`** (lee
   `storage.objects`: `pendientes/`, `revision/` y huérfanos sin fila, con más de 24 h).
6. **`merge_clients`**: copia textual de la 0361 con un cambio en 5.3: el archivado de duplicados mira solo hilos
   **sin** caso de los dos lados. Los hilos de caso pasan vivos al superviviente, con su caso.

Todo lo nuevo es `security definer`, `search_path = ''` y solo `service_role`. Preflight por huella (md5 del cuerpo sin
espacios) de `tomar` y `rezagados` (0519), `respuesta` (0520) y `merge_clients` (0361); postflight de acceso y de que
no quedan las firmas viejas.

**Compatibilidad web ↔ base (migrate-first o al revés):** `chatwoot_portal` está encendido en producción, así que el
código de la PR D funciona con y sin la 0576: llama a la cola con `p_max_videos` y, ante `PGRST202`, como antes; a la
vuelta solo le pasa `p_archivos` cuando la 0576 dijo `acepta_archivos`; la purga responde `omitido` sin sus funciones.
Probado en `portal-archivos.test.ts` («sin la 0576…»).

## Decisiones y desvíos

1. **Vuelta sin texto: se pregunta primero y se descarga después, sin carpeta intermedia.** La primera llamada a
   `chatwoot_portal_respuesta` es la de siempre (sin `p_archivos`); si da `sin_texto` con `acepta_archivos`, el
   servidor descarga y revisa hasta encontrar UN archivo que sirva, y solo entonces escribe el mensaje con
   `p_archivos = 1`. El resto va directo a la carpeta del mensaje. Así nunca queda un mensaje del equipo vacío por
   archivos que no pasan, y en memoria hay un solo archivo a la vez.
2. **El push.** Con texto sale apenas se escribe el mensaje. Sin texto (B2 de la revisión) sale después de guardar el
   primer archivo, y solo si el mensaje no tenía ninguno registrado antes: un reintento que encuentra archivos ya
   guardados no avisa dos veces. Texto: «Te enviamos un archivo».
3. **Una nota por adjunto que no se entregó** (`dtd:nota:adjunto:<mensaje>:<adjunto>`), con el texto de §4.5. La nota
   vieja de E10-D38 (`dtd:nota:adjunto:<mensaje>`) sigue exactamente igual con el interruptor apagado o en el hilo
   sin caso. Motivos (para el agente): tipo, más de 10 MB, más de 50 MB, vacío, más de 5, segundo video, imagen
   ilegible, más de 50 MP, «no se pudo descargar de Chatwoot» (otro origen o redirección fuera) y «ya no está en
   Chatwoot» (404/410). Una caída de red o un 5xx **no** deja nota: lanza y el evento se reintenta.
4. **Las fotos del equipo también pierden sus metadatos** (JPEG, PNG, WebP con `sharp`, la misma revisión de la PR C),
   con el tope de 50 MP. La spec lo pedía para el portal; aplicarlo aquí es la minimización de §5.
5. **La descarga va sin el token de la cuenta**: la URL de ActiveStorage va firmada (ver NV-3). `redirect: "manual"`,
   hasta 3 redirecciones, cada una del mismo origen; tope de 50 MB por `content-length` y mientras lee; 45 s.
6. **Tope de videos por corrida: 1** (`VIDEOS_POR_CORRIDA`), en SQL (`p_max_videos`): un video que no cabe no se
   reclama, así que no gasta intentos ni se acerca a «atascado».
7. **Contacto nulo de dos hilos nuevos en la misma tanda.** Medido leyendo `portal.ts`: el segundo ya se resolvía por el
   camino del 422 (crear → «ya existe» → buscar). Ahora, antes de crear, lee el contacto de la base por el
   identificador (único). Además, tras un incierto, la conversación libre que se reusa tiene que llevar el atributo
   `caso` de su hilo: con dos casos del mismo cliente ya no se puede quedar con la del otro (hallazgo propio, no
   pedido).
8. **Archivo que falta en el depósito (sin `purged_at`)**: el mensaje no sale incompleto; error
   `mensaje_archivo_no_disponible`, no incierto, con los reintentos de siempre hasta «atascado» (y el aviso de E10-D40).
9. **Deshacer atómico (propuesta de la PR C): no se hizo.** No es barato: exige reescribir `restaurarHilo` de la PR C
   (la vuelta a `resuelto` con su fecha original en dos updates para no disparar el sello de la 0574, la fecha
   recalculada sin el acuse y la guarda de «nadie movió el hilo») como función SQL y cambiar `subida.ts` y sus 36
   pruebas, que ya pasaron una revisión independiente. El hueco que dejaba (un corte entre la función y el registro)
   lo cierran ahora la cola, que no toma el vacío, y la purga de 24 h. El contador de no leídos de un hilo cuyo vacío
   purga el cron ahora se acota (B3 de la revisión, abajo).
10. **Fuera de la allowlist literal de §9, por necesidad:** `supabase/migrations-baseline.json` (la espera),
    `supabase/pending-migration-symbol-declarations.json` (sin la declaración el gate sale en rojo) y este handoff
    (`0719-d-puente.md`; la spec nombra `0719-soporte-casos-con-archivos.md`). Pide una línea en la spec.

## Ronda de la revisión de la #872

| Punto | Qué se hizo | Distinto de lo pedido |
|---|---|---|
| M1 | Los videos que no caben se filtran **dentro** de la consulta de `tomar` (`p_max_videos is null or p_max_videos > 0 or not cab.con_video`), antes del tope. Prueba: 12 hilos, 11 con video y 1 de texto, con `p_limite = 10` y `p_max_videos = 1`: salen el de texto y un video. | El `limit` salió del select: el tope `p_limite` se cuenta en el bucle sobre lo reclamado (`exit when`). Las filas leídas y saltadas quedan bloqueadas (`for update skip locked`) hasta el final de la llamada. |
| M2 | Tabla `chatwoot_portal_adjunto_intentos` (RLS, solo `service_role`) y `chatwoot_portal_adjunto_fallo`: un fallo transitorio suma; al 5.º (`TOPE_INTENTOS_ADJUNTO`) es definitivo, nota «reintentos» y la marca avanza. 3xx sin `Location` y 4xx que no sea 404, 410, 408 ni 429 son definitivos al primer intento (motivo «rechazado» u «origen»). La conciliación tiene un plazo de descargas por corrida (`PLAZO_DESCARGAS_MS` = 60 s): agotado, para sin sumar intentos y sigue en la próxima. Además el cron no se solapa: un candado en memoria responde `omitido: "en_curso"` (hay un solo contenedor `web` sin réplicas, `infra/dtd-cargo/compose.yml`). | Se hicieron las dos cosas (plazo **y** candado) en vez de una. El registro exitoso borra los intentos; la purga borra los de más de 30 días. |
| M3 | `soporte_adjuntos_por_barrer` mira `greatest(created_at, updated_at)` y excluye siempre lo que tiene fila; `soporte_adjuntos_siguen_sobrando` aplica la misma regla a la lista justo antes del `remove`, que borra solo lo devuelto. | Que un `move` de Storage (v1.77.6) actualice `updated_at` es **supuesto**, no medido: por eso la re-comprobación. |
| B1 | Sin `.slice()` en `router-api.ts`; `leerConTope` escribe en un búfer del tamaño declarado; `primero` se suelta antes del siguiente; semáforo de proceso `conTurnoDeVideo` (un video a la vez, en la ida y en la vuelta). | — |
| B2 | Sin texto, el push va después del primer archivo guardado. | — |
| B3 | `soporte_casos_purgar_vacios` corrige `unread_count` del hilo: `least(unread_count, mensajes in después del último out)`, sin el acuse ni el cierre y descontando lo borrado. | Acota por un máximo en vez de restar uno: no baja de lo que el hilo realmente tiene sin leer. |
| Nit | JSDoc duplicado quitado. | — |
| Pruebas | Timeout de descarga, `conversacionSinHilo` con `caso = null`, encabezado del segundo hilo, otro puerto y redirección por otro puerto. | — |

## Mensaje de cierre del sistema (agregado del coordinador, commit aparte)

- **Dónde:** `chatwoot_portal_estado_hilo` (borrada y creada en la 0576: devuelve además `cierre_cliente_id` y
  `cierre_codigo`) y `estadoDelHilo` en `portal-manejadores.ts`.
- **Cuándo:** solo en la transición a `resuelto`, solo en el hilo de un caso y con `soporte_casos` encendido.
- **El mensaje:** `out`, autor «DTD Cargo», sin `author_user_id`, texto fijo en SQL: «Cerramos tu caso <código>. Si
  necesitas algo más sobre este mismo tema, respóndenos aquí dentro de los próximos 7 días y lo reabrimos.»
  `external_msg_id = 'cierre:<id del caso>:<n>'`, con `n` = cierres previos + 1 y `on conflict do nothing`.
- **No** va a Chatwoot (la cola toma solo `in`), **no** mueve `unread_count` ni `last_message_at`, y
  `portal_casos_listar` (redefinida, copia de la 0574) no lo cuenta en `equipo_respondio`. La purga tampoco lo cuenta
  como respuesta al acotar el contador.
- **Push:** «Cerramos tu caso <código>», solo cuando la llamada escribió el cierre. `notifyClientReplyPush` traga sus
  errores: si el push falla, no se reintenta (el evento repetido ya no trae el cierre).
- **Preflight** por huella contra la 0521 (`estado_hilo`) y la 0574 (`listar`); el desarme las restaura.
- **Espera (segunda revisión):** no cierra mientras un mensaje del cliente posterior al último cierre no haya llegado
  a Chatwoot (ver arriba).
- **Pruebas:** cierre escribe; evento repetido no duplica; reabrir no escribe; reabrir y cerrar escribe `:2`; hilo
  sin caso no escribe; flag apagado no escribe; la cola no lo toma; la lista no lo cuenta. En TS: push una vez con el
  código, y sin cierre escrito no hay push (una mutación manual que lo quita cayó).

## Segunda revisión de la #872 (cabeza `4663346e4`)

| Punto | Qué se hizo | Distinto de lo pedido |
|---|---|---|
| 1. CI de la PoC | Log del job bajado (`gh api --allow-escape-sequences …/jobs/143126671467/logs`): 2 rojos en `portal.poc.test.ts`, `caso: null` de más en la lista y `.limit` ausente en el doble (la ida lanzaba en `contactoGuardado`: `enviados: 0, fallidos: 1`). El doble responde como PostgREST por tabla (select, eq, in, order, limit, is) y el depósito entrega bytes por ruta; la ida afirma además que consultó `chatwoot_portal_contactos`. Prueba nueva: un caso con una foto contra Chatwoot real (atributo `caso` en la conversación, encabezado y adjunto `image`). | **No corrida aquí** (sin Docker): la confirma el CI de la PoC tras el push. El caso nuevo depende de que 4.19.1 acepte `custom_attributes` al crear la conversación (NV-8, leído en 4.20.1). |
| 2. Cierre falso al reabrir | `chatwoot_portal_estado_hilo` da `espera` (sin cambiar el estado, sin cierre, sin push) si el hilo del caso tiene un `in` posterior a `last_resolved_at` sin fila en la salida o en `pendiente`/`enviando`. Prueba del escenario exacto (reabre por el portal → espejo en `resolved` → `espera`; tomado sin enviar → `espera`; enviado, el agente vuelve a resolver → `:3`). | Solo en hilos de caso con `soporte_casos` encendido (apagado = la 0521). No frenan el vacío que nunca sale (sin texto ni archivos) ni el `atascado` (si frenara, el caso no se podría cerrar; E10-D40 ya avisa). |
| 3. `coalesce` en la lista | `coalesce(m.external_msg_id, '') not like 'cierre:%'` en `resp` y en `ult`; las demás exclusiones ya trataban el nulo (`is distinct from`, `coalesce` en la purga, `is null or` en la cola). Prueba con una respuesta de `external_msg_id` nulo. | — |
| 4. Dirección y orden | El cierre no cuenta para `ultimo_mensaje_dir`; su fecha sí para `ultimo_mensaje_at` y el orden (`greatest` de la del último mensaje real y la del último cierre), como prefería el revisor. Documentado en la migración. Prueba. | — |
| 5. Pruebas | `conciliarPortal` con plazo vencido no descarga ni marca, con plazo sí (sin `{ hasta }` cae); dos corridas de la ida con video se leen y suben de a una (sin el turno cae). | — |
| 6. `ultimoMensajeQueQueda` | Excluye también `cierre:` (`PREFIJO_CIERRE`). Prueba que fue roja antes del cambio. El doble de `portal_casos_listar` sigue a la 0576. | Al agregar la constante se corrieron líneas de `base.ts`: se actualizaron 9 declaraciones de la 0574 en el gate. |
| 7. Candado del cron | Vence a los 10 min (`CANDADO_VENCE_MS`), log `corrida_omitida_en_curso` al omitir y `candado_vencido_corre_igual` al forzar; la corrida vieja no suelta la marca de la nueva. Prueba. | — |
| 8. Spec | `git merge origin/SoftAgentes/fix-chatwoot-envio-fotos` (`edc0b490b`): sin choques; `docs:check` sincronizado (699). | — |

## Tercera revisión de la #872 (cabeza `dd78cabc4`): la regla de la espera

La espera del cierre cuenta ahora solo lo que la cola todavía puede mandar (la misma elegibilidad de
`chatwoot_portal_tomar`), para que nada deje un caso sin poder cerrarse:

| Punto | Qué se hizo | Distinto de lo pedido |
|---|---|---|
| 1. Atascado en cabeza | No cuentan los mensajes detrás de un `atascado` del mismo hilo (`(sent_at, id)` anterior, el orden de la cola). Escenario A: con los dos mensajes sin salir, espera; marcado el primero `atascado`, cierra. | — |
| 2. Reabrir con solo archivos | El vacío cuenta los primeros 15 min (`or m.sent_at >= now() - interval '15 minutes'`, la regla de `tomar`); después es huérfano. Escenario C: espera; pasados 16 min, cierra. Los escenarios del revisor (`rev872c/escenarios.mjs`) dan `espera` y 1 cierre. | — |
| 3. Pruebas | Un `pendiente` con reintento programado frena. Un mensaje anterior al último cierre sin enviar **no** frena el siguiente (decisión: ese cierre ya se hizo con él pendiente; frenarlo ahora no lo haría salir y dejaría el caso sin cerrar). El orden de `portal_casos_listar` sube el caso por la fecha de su cierre. | — |
| 4. Ficha borrada | No cuentan los mensajes si la ficha del hilo está borrada (la cola exige cliente vivo). Prueba con control (viva: espera). | — |
| Agregado | Además no cuentan lo anterior al corte de la cola ni los entrantes `chatwoot:<id>` (la cola tampoco los toma), con prueba cada uno. | No pedido: mismo motivo que el punto 4 (alinear con la cola). |

Mutantes: los 12 del revisor (`rev872c/mut.mjs`) corridos contra el contrato: 11 caen; «P2 vacío cuenta» no aplicaba
(0 apariciones: el texto cambió) y su equivalente está en el envoltorio («P2 vacío viejo cuenta»). Los 12, adaptados al
texto vigente, quedaron en el envoltorio junto con 7 nuevos de la espera.

## Retoques tras el APPROVED de la regla de espera (sobre `3b9af221e`)

- Contrato: S1 (un `atascado` anterior al último cierre y un mensaje nuevo detrás: cierra), S2a/S2b (empate de
  `sent_at` con un atascado: decide el id, como la cola), corte nulo (nada frena; con control) y el plazo del vacío
  (a los 10 min todavía frena; a los 16, no).
- Envoltorio: el mutante repetido «el atascado mismo frena» ahora agrega `atascado` a los estados que cuentan (cae en
  el escenario A); nuevos: `m2.sent_at > v_cerrado`, `m2.sent_at < m.sent_at`, corte nulo con `coalesce` y plazo de
  1 min. Todos caen.
- `comment on function chatwoot_portal_estado_hilo` con las excepciones de la regla (la huella no cambia: el desarme
  regenerado sale igual).
- Medido con `rev872d/probe.sql`: S3 (enviando fresco) da espera y S5 (vacío con archivo purgado, 20 min) da espera
  y la cola lo toma; coherentes, sin cambios.

## NV: lo que quedó verificado leyendo el código de Chatwoot v4.20.1 y lo que espera el smoke

Leí del repositorio público (`raw.githubusercontent.com/chatwoot/chatwoot/v4.20.1/…`):
`app/controllers/api/v1/accounts/conversations/messages_controller.rb`, `app/builders/messages/message_builder.rb`,
`app/models/attachment.rb`, `app/models/message.rb`, `app/builders/conversation_builder.rb`,
`app/controllers/api/v1/accounts/conversations_controller.rb`, `app/controllers/concerns/conversation_custom_attributes_concern.rb`,
`app/helpers/file_type_helper.rb`, `app/views/api/v1/models/_message.json.jbuilder`, `…/messages/index|create.json.jbuilder`,
`app/views/api/v1/conversations/partials/_conversation.json.jbuilder`, `app/views/api/v1/accounts/contacts/conversations/index.json.jbuilder`,
`config/initializers/active_storage.rb`, `config/storage.yml` y `config/routes.rb`.

| NV | Verificado por lectura (supuesto hasta el smoke) | Solo el smoke lo confirma |
|---|---|---|
| NV-1 | `MessagesController#create` pasa **todos** los `params` a `Messages::MessageBuilder`, que toma `params[:attachments]` (multipart `attachments[]`), `params[:source_id]` y acepta `incoming` solo en bandejas API. El tipo del adjunto sale del `content_type` de cada parte (`FileTypeHelper#file_type`): JPEG/PNG/WebP → `image`, MP4/MOV/WebM → `video`, PDF y HEIC → `file`. Hasta 15 adjuntos por mensaje (`NUMBER_OF_PERMITTED_ATTACHMENTS`). | Que el proxy del VPS deje pasar el multipart de 50 MB y que `source_id` vuelva en la búsqueda. |
| NV-2 | `Attachment#acceptable_file` valida tamaño (40 MB por defecto, `MAXIMUM_FILE_UPLOAD_SIZE`) **solo** para `Channel::WebWidget`: en la bandeja API el modelo no pone tope. | El tope real lo pone lo que está delante (proxy, `client_max_body_size`, Rack). Sigue siendo NV-2 y decisión de Sam si es menor que 50 MB. |
| NV-3 | El webhook (`Message#webhook_data`) y la API (`_message.json.jbuilder`) llevan `attachments` con `Attachment#push_event_data`: `id`, `message_id`, `file_type` (texto: `image`, `audio`, `video`, `file`, …), `account_id`, `extension`, `data_url`, `thumb_url`, `file_size`, `width`, `height`. **No** llevan el nombre del archivo (sale del final de la URL). `data_url` es `url_for(file)`: la ruta de ActiveStorage `…/rails/active_storage/blobs/redirect/<signed_id>/<nombre>`, que **redirige** (el comentario del modelo dice 301) al archivo, en el mismo host con `ACTIVE_STORAGE_SERVICE: local` (`infra/chatwoot/compose.yml`). Es un enlace firmado de ActiveStorage, **sin sesión**: Chatwoot no le agrega autenticación (solo bloquea la subida directa sin alcance). El host sale de `FRONTEND_URL`, que en `infra/chatwoot/.env.example` es el mismo origen que `CHATWOOT_URL` por defecto. | Que `data_url` llegue absoluta con el origen de `cfg.origin` (si `FRONTEND_URL` difiere, la descarga se rechaza por origen y queda la nota), que la redirección sea relativa o del mismo host, y que no pida sesión. |
| NV-8 | `ConversationBuilder#conversation_params` permite `params[:custom_attributes]` al crear (`POST /conversations`). El endpoint para ponerlos después existe (`POST /conversations/:id/custom_attributes`, con `merge`). La lista de conversaciones de un contacto devuelve `custom_attributes`. | Que el panel de Chatwoot los muestre: probablemente hay que crear las definiciones `caso` y `titulo` (atributo de conversación) para que aparezcan con nombre. Eso es de la PR E. |
| Nuevo | `ConversationBuilder#look_up_exising_conversation`: si la bandeja tiene **«lock to single conversation»**, `POST /conversations` devuelve la última conversación del contacto en vez de crear otra. Con dos casos, el segundo caería en la conversación del primero; aquí lo frena `chatwoot_portal_vincular` (23505: una conversación no se vincula a dos hilos) y el mensaje no sale. | Comprobar en el VPS que la bandeja «Conversaciones del portal» tiene esa opción **apagada** (runbook de la PR E). |

## VALIDACIÓN

| Comprobación | Resultado | Comando y cifra |
|---|---|---|
| Contrato SQL de la 0576 en PGlite | **PASÓ** | `vitest run lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts`: 104 de 104; `TEST 0576 GREEN: 137 aserciones` |
| Control rojo | **PASÓ** | sin la 0576 cae en la primera aserción |
| Mutantes | **PASÓ** | 86 simples + 1 doble (con los 12 de la tercera revisión adaptados; y los 6 de `rev872/mutantes.mjs`, todos rojos), cada uno cae en la aserción o el postflight que lo nombra; los equivalentes van documentados en el envoltorio (entre ellos `if v_id is not null` del cierre, que solo protege dos cierres simultáneos, y la exclusión del cierre en el contador de la purga) |
| Reaplicar, preflight y desarme (con el interruptor encendido y casos de deriva) | **PASÓ** | dentro de las 104; el desarme deja las seis funciones redefinidas con su cuerpo, ACL y comentario de antes, borra la tabla de intentos y las funciones nuevas, y se repite |
| Ida, vuelta, conciliación con archivos | **PASÓ** | `portal-archivos.test.ts` 42 de 42 (plazo de la conciliación por corrida, turno de video en la ida, tope de intentos, plazo, semáforo, push tras guardar y chat sin caso, más lo anterior: multipart, atributos, encabezado, archivo vencido, incierto sin duplicar, contacto de dos hilos, tope de video, sin la 0576; vuelta: válido, tipo, pesado por cabecera y por Chatwoot, origen ajeno, redirección del mismo origen y de otro, nota por motivo, idempotencia por adjunto, `ya_estaba`, segundo video, sexto archivo, caída transitoria, 404, nota repetida; apagado = hoy; conciliación). Mutaciones manuales del TS que cayeron: origen, salto de adjuntos registrados, contacto guardado, cinco de la ronda, el push del cierre, y en la segunda revisión: sin `{ hasta }`, sin turno de video en la ida, candado sin vencer y corrida vieja que suelta la marca |
| Adjuntos, purga, cron y estado | **PASÓ** | `adjuntos.test.ts` 17 de 17 · `purga-soporte.test.ts` 7 de 7 · `route.test.ts` del cron 12 de 12 · `subida.test.ts` 47 de 47 · `portal-conciliar.test.ts` 16 de 16 |
| Suite pedida (incluye las vecinas y el contrato de la 0574) | **PASÓ**, con 5 archivos SALTADOS | `vitest run lib/studio/chatwoot app/api/chatwoot app/api/cron/chatwoot-reintentos lib/portal/soporte-casos lib/studio/__tests__/feature-flags-catalog.test.ts`: 65 archivos, 1.527 pruebas pasan, 38 saltadas (la de la PoC). Los saltados son los PoC que piden un Chatwoot vivo (`portal.poc`, `portal-vuelta.poc`, `portal-estado.poc`, `contacto-erp.poc`, `ficha-conversaciones.poc`): no cubren esta PR |
| Pruebas existentes ajustadas (sin debilitar) | — | `portal.test.ts` (el doble acepta `.limit`; la cola recibe `p_max_videos: 1`), `router-api.test.ts` (`caso: null`), `portal-manejadores.test.ts` (`archivos`), `route.test.ts` del cron (`purgaSoporte` en el resumen) |
| Tipos | **PASÓ** | `npx tsc --noEmit -p .`, salida 0 |
| Lint de lo tocado | **PASÓ** | `npx eslint` de los `.ts` tocados en cada commit, salida 0 |
| Símbolos de migraciones pendientes | **PASÓ** | `node scripts/check-pending-migration-symbols.mjs`: 0 rojo, 2 amarillos declarados (0574 y 0576) |
| Candado de migraciones | **PASÓ** | `node scripts/migrations-lock.mjs`: 556 selladas, 2 esperas (0574 y 0576) |
| Numeración e índice de specs | **PASÓ** | `node scripts/check-numbering.mjs` (0 choques nuevos) · `node scripts/build-docs-index.mjs --check` (699 specs) |
| `git diff --check` | **PASÓ** | sin salida, también con los archivos nuevos |
| Contratos con Postgres real (`scripts/run-sql-tests.mjs`) y reconstrucción del esquema | **NO DISPONIBLE** | sin Docker en esta máquina. Lo corre el CI |
| `pnpm verify` completo | **NO EJECUTADO** | corrida pesada con pasos que piden Docker; se corrieron los pasos aplicables uno a uno |
| Chatwoot real, Storage real, producción | **NO EJECUTADO**, a propósito | ninguna conexión |

## PENDIENTES DE ESTA TAREA

1. **CI** con Postgres real (contrato de la 0576 por `psql`) y la reconstrucción del esquema.
2. **Antes de aplicar la 0576:** leer en producción (catálogo, sin filas; pide autorización) las seis huellas del
   preflight (`tomar`, `rezagados`, `respuesta`, `merge_clients`, `estado_hilo`, `portal_casos_listar`); aplicar **después** de la 0574; OK nominal de Sam. Al aplicarla, retirar la espera del baseline y la
   declaración del gate.
3. **Smoke contra un Chatwoot de prueba** (no hay uno accesible desde aquí): NV-1, NV-3, NV-8 y «lock to single
   conversation» (tabla de arriba); que `storage.objects` lo lea la función de barrido en la base real (hay un
   precedente: `0446` lee `storage.objects` dentro de una función `security definer` en producción).
4. Revisión independiente de la ronda y del cierre.
5. **CI de la PoC** contra Chatwoot 4.19.1 después del push (punto 1 de la segunda revisión).

### Lo que necesita la PR E

- **Macro «Cerrar caso»** (`scripts/chatwoot/`): solo resuelve; el mensaje de cierre lo escribe el sistema (arriba).
- **Definiciones de atributos** `caso` y `titulo` (de conversación) en Chatwoot, para que el panel los muestre.
- **Runbook de encendido:** orden 0574 → 0576 → web → `soporte_casos`; comprobar «lock to single conversation»
  apagado en la bandeja del portal; medir NV-2 (tope del proxy); no encender `soporte_casos` antes de publicar la web
  con la PR D (sin ella, cada caso iría a Chatwoot como una conversación más, sin número ni archivos).
- **Guion de smokes:** caso nuevo (conversación con atributos y encabezado), 5 fotos, un PDF, un video de 50 MB, un
  archivo del agente (foto, PDF, video) que el cliente ve, un `.txt` o un audio del agente (nota con motivo), dos
  casos del mismo cliente (dos conversaciones, sin cruce), reintento tras cortar la red, cron (`purgaSoporte` en la
  respuesta), un archivo con `created_at` forzado a 13 meses en una base de prueba.

## FUERA DE ALCANCE DETECTADO

- **`merge_clients` deja los reclamos con el Shipping Mark de la ficha anulada** (`client_claims.client_markbox` no se
  toca). `portal_casos_listar` (0574) y la lista vieja de reclamos filtran por Shipping Mark, así que, después de una
  fusión, el caso pasa vivo al superviviente (Studio y Chatwoot lo ven, `portal_caso_responder` lo acepta por
  `client_id`) pero **no aparece en la lista del portal del superviviente**. Ya pasaba con los reclamos viejos.
  Decidir si la fusión reescribe `client_markbox` de los reclamos o si la lista mira también `client_id`.
- **`merge_clients` no mueve `chatwoot_conversations.client_id` ni `chatwoot_portal_contactos`**: la Ficha DTD de la
  conversación de Chatwoot sigue apuntando a la ficha anulada. También pasaba con el chat.
- `chatwoot_portal_carga_hilos` (0523) toma también hilos de caso (ya anotado en la PR B); solo corre apagado.
- `next_claim_code` (0152) y `next_claim_code_service` (0153) recortan el correlativo después del 999 (anotado en la
  PR B).

## COMMITS

Sobre `2bb474c87` (cabeza de la PR C):

- `c43f675e9` feat(studio): SDD-0719 — migración 0576: el puente de los casos con Chatwoot
- `27bfc047c` feat(studio): SDD-0719 — la ida y la vuelta de los casos con archivos
- `5b6897e6a` feat(studio): SDD-0719 — la purga de los archivos de los casos en el cron
- `d489eb858` docs(handoff): SDD-0719 — la PR D, el puente de los casos con Chatwoot

Ronda de la revisión de la #872:

- `80e2ea159` fix(studio): SDD-0719 — 0576: la cola, el barrido, los reintentos y el contador
- `bd7be117a` fix(studio): SDD-0719 — la vuelta con tope de intentos, plazo, turno de video y push tras guardar
- `227c2a071` fix(studio): SDD-0719 — el barrido vuelve a preguntar antes de borrar y el cron no se solapa
- `bb9c7c73d` feat(studio): SDD-0719 — el mensaje de cierre del sistema al resolver el caso
- `4663346e4` docs(handoff): SDD-0719 — la ronda de la revisión de la #872 y el mensaje de cierre

Segunda revisión de la #872:

- `edc0b490b` Merge origin/SoftAgentes/fix-chatwoot-envio-fotos (la spec al día)
- `69a02ab1b` fix(studio): la PoC de la ida con el doble de PostgREST completo y un caso con archivo
- `75923873b` fix(studio): el cierre espera al mensaje del cliente que no llegó y la lista no toma el cierre como dirección
- `7bf368dd4` fix(portal): deshacer un mensaje vacío no toma la fecha del cierre del sistema
- `7d10fecbb` fix(studio): el candado del cron vence a los 10 min y deja log al omitir
- `d95120b1c` test(studio): el plazo de la conciliación por corrida y el turno de video en la ida
- `c4cfb3341` docs(handoff): SDD-0719 — la segunda revisión de la #872
- `dd78cabc4` test(studio): la PoC acepta los CRLF que pone multipart en el texto (del coordinador)

Tercera revisión de la #872:

- `596a2e3e4` fix(studio): la espera del cierre cuenta solo lo que la cola todavía puede mandar
- `3b9af221e` docs(handoff): SDD-0719 — la tercera revisión de la #872

Retoques tras el APPROVED:

- el commit de los retoques (contrato, envoltorio, comentario y este handoff)

## PR / BRANCH

Rama `codex/0719-d-puente`, PR #872. La ronda se publica con `git push origin codex/0719-d-puente` en avance
rápido. Base sugerida: `main`, después de la PR C (#871), que esta rama contiene.

## HANDOFF AL DIRECTOR

- **Impacto documental:** la spec necesita dos líneas (allowlist: baseline, declaraciones del gate y el nombre de este
  handoff) y, si lo aprueba, la tabla de NV de arriba en §6 «Medido». No toqué la spec: es de la PR A. El runbook de
  encendido es de la PR E.
- La 0576 se puede aplicar antes o después de publicar la web; con el interruptor apagado nada cambia.
- Claim liberado al cerrar. No se borró worktree ni rama.
