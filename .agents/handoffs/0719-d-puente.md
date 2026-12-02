# Handoff — SDD-0719 PR D: el puente de los casos con Chatwoot (2026-12-01)

- **Owner:** `worker-0719-d` (subagente del Worker de la SDD-0719). Sesión escritora única del árbol.
- **Ruta:** `DTD-worktrees/0719-d-puente` (creado con `scripts/harness-worktree.mjs start 0719-d-puente --from
  origin/codex/0719-c-portal`). **Rama:** `codex/0719-d-puente`, nacida de `2bb474c87` (cabeza de la PR C, que ya
  trae la PR B).
- **SDD:** 0719, PR D (§7). **Carril:** con revisión previa (migración, integración con Chatwoot, archivos de datos
  personales).
- **Permisos del encargo:** commits y handoff. **Sin push ni PR**: los publica el Director. Nada aplicado a ninguna
  base; ninguna conexión a producción ni al VPS.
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
| Contrato SQL (82 aserciones) | `supabase/tests/0576_soporte_casos_puente.test.sql` |
| Desarme | `supabase/desarmes/0576_desarme.sql` (cuerpos de la 0519, la 0520 y la 0361 copiados por script, literal) |
| Envoltorio PGlite (55 casos) | `lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts` |
| Espera | `supabase/migrations-baseline.json` › `0576_soporte_casos_puente` |
| Declaración del gate | `supabase/pending-migration-symbol-declarations.json` › `0576-soporte-casos-puente` |
| Adjuntos (nuevo) | `lib/studio/chatwoot/adjuntos.ts` |
| Ida | `lib/studio/chatwoot/portal.ts`, `router-api.ts` |
| Vuelta y conciliación | `lib/studio/chatwoot/portal-manejadores.ts` (la conciliación usa el mismo `escribirRespuestaPortal`) |
| Purga | `lib/studio/chatwoot/purga.ts` (`purgarSoporteCasos`), `app/api/cron/chatwoot-reintentos/route.ts` |
| Pruebas nuevas | `lib/studio/chatwoot/__tests__/portal-archivos.test.ts` (31), `adjuntos.test.ts` (11), `purga-soporte.test.ts` (5); `app/api/cron/chatwoot-reintentos/__tests__/route.test.ts` (+2) |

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
2. **El push sale apenas se escribe el mensaje**, antes de descargar los demás archivos: si una descarga falla y el
   evento se reintenta, el reintento da `duplicado` y no avisa dos veces. Con texto avisa el texto; sin texto,
   «Te enviamos un archivo».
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
   lo cierran ahora la cola, que no toma el vacío, y la purga de 24 h. Lo que sigue sin cerrarse: el contador de no
   leídos de un hilo cuyo vacío purga el cron no se corrige (como `hilo_sin_restaurar` de la PR C).
10. **Fuera de la allowlist literal de §9, por necesidad:** `supabase/migrations-baseline.json` (la espera),
    `supabase/pending-migration-symbol-declarations.json` (sin la declaración el gate sale en rojo) y este handoff
    (`0719-d-puente.md`; la spec nombra `0719-soporte-casos-con-archivos.md`). Pide una línea en la spec.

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
| Contrato SQL de la 0576 en PGlite | **PASÓ** | `vitest run lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts`: 55 de 55; `TEST 0576 GREEN: 82 aserciones` |
| Control rojo | **PASÓ** | sin la 0576 cae en la primera aserción |
| Mutantes | **PASÓ** | 40 simples + 1 doble, cada uno cae en la aserción o el postflight que lo nombra; 3 equivalentes documentados en el envoltorio |
| Reaplicar, preflight (6) y desarme (con el interruptor encendido + 3 de deriva) | **PASÓ** | dentro de las 55; el desarme deja las cuatro funciones con su cuerpo, ACL y comentario de antes y se repite |
| Ida, vuelta, conciliación con archivos | **PASÓ** | `portal-archivos.test.ts` 31 de 31 (multipart, atributos, encabezado, archivo vencido, incierto sin duplicar, contacto de dos hilos, tope de video, sin la 0576; vuelta: válido, tipo, pesado por cabecera y por Chatwoot, origen ajeno, redirección del mismo origen y de otro, nota por motivo, idempotencia por adjunto, `ya_estaba`, segundo video, sexto archivo, caída transitoria, 404, nota repetida; apagado = hoy; conciliación). Tres mutaciones manuales del TS (origen, salto de adjuntos registrados, contacto guardado) cayeron |
| Adjuntos y purga | **PASÓ** | `adjuntos.test.ts` 11 de 11 · `purga-soporte.test.ts` 5 de 5 |
| Suite pedida (incluye las vecinas y el contrato de la 0574) | **PASÓ**, con 5 archivos SALTADOS | `vitest run lib/studio/chatwoot app/api/chatwoot app/api/cron/chatwoot-reintentos lib/portal/soporte-casos lib/studio/__tests__/feature-flags-catalog.test.ts`: 65 archivos, 1.457 pruebas pasan, 37 saltadas. Los saltados son los PoC que piden un Chatwoot vivo (`portal.poc`, `portal-vuelta.poc`, `portal-estado.poc`, `contacto-erp.poc`, `ficha-conversaciones.poc`): no cubren esta PR |
| Pruebas existentes ajustadas (sin debilitar) | — | `portal.test.ts` (el doble acepta `.limit`; la cola recibe `p_max_videos: 1`), `router-api.test.ts` (`caso: null`), `portal-manejadores.test.ts` (`archivos`), `route.test.ts` del cron (`purgaSoporte` en el resumen) |
| Tipos | **PASÓ** | `npx tsc --noEmit -p .`, salida 0 |
| Lint de lo tocado | **PASÓ** | `npx eslint` de los 14 `.ts` tocados, salida 0 |
| Símbolos de migraciones pendientes | **PASÓ** | `node scripts/check-pending-migration-symbols.mjs`: 0 rojo, 2 amarillos declarados (0574 y 0576) |
| Candado de migraciones | **PASÓ** | `node scripts/migrations-lock.mjs`: 556 selladas, 2 esperas (0574 y 0576) |
| Numeración e índice de specs | **PASÓ** | `node scripts/check-numbering.mjs` (0 choques nuevos) · `node scripts/build-docs-index.mjs --check` (699 specs) |
| `git diff --check` | **PASÓ** | sin salida, también con los archivos nuevos |
| Contratos con Postgres real (`scripts/run-sql-tests.mjs`) y reconstrucción del esquema | **NO DISPONIBLE** | sin Docker en esta máquina. Lo corre el CI |
| `pnpm verify` completo | **NO EJECUTADO** | corrida pesada con pasos que piden Docker; se corrieron los pasos aplicables uno a uno |
| Chatwoot real, Storage real, producción | **NO EJECUTADO**, a propósito | ninguna conexión |

## PENDIENTES DE ESTA TAREA

1. **CI** con Postgres real (contrato de la 0576 por `psql`) y la reconstrucción del esquema.
2. **Antes de aplicar la 0576:** leer en producción (catálogo, sin filas; pide autorización) las cuatro huellas del
   preflight; aplicar **después** de la 0574; OK nominal de Sam. Al aplicarla, retirar la espera del baseline y la
   declaración del gate.
3. **Smoke contra un Chatwoot de prueba** (no hay uno accesible desde aquí): NV-1, NV-3, NV-8 y «lock to single
   conversation» (tabla de arriba); que `storage.objects` lo lea la función de barrido en la base real (hay un
   precedente: `0446` lee `storage.objects` dentro de una función `security definer` en producción).
4. Revisión independiente de la PR.

### Lo que necesita la PR E

- **Macro «Cerrar caso»** (`scripts/chatwoot/`): mensaje de cierre y resolver. El texto lleva el código del caso: el
  atributo `caso` está en la conversación desde esta PR; no verifiqué si las variables de las macros de Chatwoot 4.20.1
  pueden leer un atributo personalizado de conversación. Si no, el texto va sin código o la macro solo resuelve.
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
- el de este handoff (`docs(handoff): SDD-0719 — …`)

## PR / BRANCH

Rama `codex/0719-d-puente`, **sin publicar**. Base sugerida: `main`, después de la PR C (#871), que esta rama
contiene.

## HANDOFF AL DIRECTOR

- **Impacto documental:** la spec necesita dos líneas (allowlist: baseline, declaraciones del gate y el nombre de este
  handoff) y, si lo aprueba, la tabla de NV de arriba en §6 «Medido». No toqué la spec: es de la PR A. El runbook de
  encendido es de la PR E.
- La 0576 se puede aplicar antes o después de publicar la web; con el interruptor apagado nada cambia.
- Claim liberado al cerrar. No se borró worktree ni rama.
