# Handoff — SDD-0719 PR B: la base de Soporte por casos (2026-12-01)

- **Owner:** `worker-0719-b` (subagente del Worker de la SDD-0719). **Sesión escritora única** de este árbol.
- **Ruta:** worktree `0719-b-base` (creado con `scripts/harness-worktree.mjs start`). **Rama:** `codex/0719-b-base`,
  nacida de `SoftAgentes/fix-chatwoot-envio-fotos` y con la spec v0.2 traída por avance rápido (`3e569ceac`).
- **SDD:** 0719, PR B (§7): base de datos y contratos. **Carril:** con revisión previa (lleva migración).
- **Permisos del encargo:** commits y handoff; desde la revisión de la PR #865, también `git push` de esta rama
  a sí misma. **Sin base remota:** nada se aplicó a ninguna base.
- **Estado:** escrito y probado en PGlite. La migración **NO está aplicada** en ninguna parte.

## OBJETIVO ORIGINAL

Una migración con el siguiente número libre para: título del caso, vínculo hilo ↔ caso, fecha de cierre, índice de
hilos rehecho, tabla y depósito de archivos, interruptor `soporte_casos`, funciones de crear y responder un caso
con la regla de los 7 días, sello del cierre en `chatwoot_portal_estado_hilo`, y `portal_post_message` rechazando
con el interruptor encendido. Con su desarme y sus contratos. Agregado a mitad de tarea (Sam, vía el Worker): el
acuse del sistema dentro de `portal_caso_crear` y una lectura para derivar el estado que ve el cliente (§4.7).

## COMPLETADO

| Archivo | Qué es |
|---|---|
| `supabase/migrations/0574_soporte_casos.sql` | La migración |
| `supabase/desarmes/0574_desarme.sql` | El desarme, con copia literal de los tres cuerpos anteriores |
| `supabase/tests/0574_soporte_casos.test.sql` | El contrato: 218 aserciones, con rol y sesión reales |
| `lib/portal/soporte-casos/__tests__/soporte-casos.migration.test.ts` | El contrato en PGlite: verde, control rojo, 79 mutantes, reaplicar, 6 de preflight, 5 del desarme |
| `supabase/migrations-baseline.json` | La espera de la 0574 declarada |
| `lib/studio/feature-flags-types.ts` | `soporte_casos` en el espejo del catálogo, con la categoría de efecto nueva `"base"` y su aviso |
| `lib/studio/__tests__/feature-flags-catalog.test.ts` | El detector de la categoría `"base"` (4 pruebas) |
| `app/studio/(app)/admin/feature-flags/_components/FeatureFlagsClient.tsx` y `__tests__/efecto-base.test.tsx` | El panel pinta la categoría `"base"` (ampliación de allowlist) |

### Número de migración: 0574

`main` (`origin/main` = `90da4139c`) llega a la `0572`. La `0573` está tomada: `0573_facturacion_pagina_y_conteos.sql`
vive en el commit `3c1c44bdd` («reservar 0573 para pagina de facturas»), que no está en `main` pero sí en 156 ramas
locales y remotas. Se midió con `git for-each-ref` + `git ls-tree` sobre `refs/remotes/origin`, `refs/heads` y
`refs/dtd`: ninguna ref trae un archivo `0574`+ en `supabase/migrations`, `supabase/desarmes` ni `supabase/tests`.
`node scripts/check-numbering.mjs` y `node scripts/migrations-lock.mjs` salen en 0 con la 0574.

### Qué hace la migración

1. `client_claims.case_title` (nulo permitido; 3 a 120 sin contar espacios de los bordes).
2. `conversations.case_claim_id` (FK a `client_claims`, sin `on delete`; único cuando no es nulo; solo en hilos
   `portal`) y `conversations.last_resolved_at`.
3. `conversations_client_channel_live_idx` rehecho con `where deleted_at is null and case_claim_id is null`, en la
   misma transacción. El preflight comprueba que el índice vigente sea el de la 0106 y que no haya dos hilos vivos
   por cliente y canal.
4. `conversation_message_attachments` (§4.3) con RLS: lectura del equipo por tenant **y** módulo `conversaciones`
   (la misma regla que los mensajes, 0540); todo para `service_role`; nada para el cliente del portal ni para
   `anon`. Checks: ruta que empieza por el tenant, clase ↔ tipo ↔ tope (10 MB foto y PDF, 50 MB video). Un trigger
   exige que el archivo sea del mismo tenant que su mensaje y corta en 5 archivos y 1 video por mensaje.
5. Depósito privado `soporte-adjuntos`, 50 MB, nueve tipos. **Sin policies de storage**, como la 0555: ni el
   cliente ni el equipo tocan el depósito; el servidor firma con la credencial de servicio.
6. `soporte_casos` en `feature_flag_catalog()` (redefinida desde la 0519, con preflight de las 24 claves) y sembrado
   apagado en cada tenant.
7. `portal_caso_crear(p_title, p_claim_type, p_description, p_shipment_id, p_request_id, p_acuse boolean default true)`.
8. `portal_caso_responder(p_claim_id, p_body, p_request_id, p_con_archivos)`.
9. `portal_casos_listar()`.
10. `conversations_sello_cierre`: un trigger `before update of status` sella `last_resolved_at` cuando el hilo de
    un caso pasa a `resuelto` desde otro estado. `chatwoot_portal_estado_hilo` **no se toca** (sigue la de la 0521).
11. `portal_post_message` (las dos firmas) redefinidas desde la 0431 y la 0512.
12. Dos guardas: `conversations_caso_guarda` (el equipo no pone ni cambia `case_claim_id` por PostgREST; para el
    servidor, el caso tiene que ser del mismo tenant y cliente) y la de los archivos.

### Códigos de error estables

El `code` que ve PostgREST es el SQLSTATE; el `message` es la clave; el `detail` es el texto humano.

| SQLSTATE | `message` | Cuándo |
|---|---|---|
| `SC001` | `SOPORTE_CASOS_APAGADO` | `portal_caso_crear`, `portal_caso_responder` o `portal_casos_listar` con el interruptor apagado |
| `SC002` | `SOPORTE_POR_CASOS` | `portal_post_message` (las dos firmas) con el interruptor encendido |
| `SC003` | `CASO_CERRADO_FUERA_DE_PLAZO` | respuesta a un caso `resuelto` hace más de 7 días |
| `SC004` | `CASO_NO_ENCONTRADO` | el caso no existe, no es del cliente, está borrado o no tiene hilo vivo (la misma respuesta para todos) |
| `22023` | `CASO_SIN_INTENTO`, `CASO_TITULO_INVALIDO`, `CASO_TIPO_INVALIDO`, `CASO_DESCRIPCION_INVALIDA`, `CASO_MENSAJE_VACIO`, `CASO_MENSAJE_LARGO` | validación |
| `42501` | «No autorizado: la sesión no es un cliente válido del portal» | igual que `portal_post_message` |

## Decisiones, y dónde me aparté del encargo o de la spec

1. **Los nombres de las columnas no son los de la spec.** La spec §4.1 dice `client_claims.title`,
   `conversations.claim_id` y `conversations.resolved_at`; la migración usa `case_title`, `case_claim_id` y
   `last_resolved_at`. Motivo, medido: `scripts/check-pending-migration-symbols.mjs` (corre en el CI, `quality.yml`)
   asocia una columna pendiente por su nombre y falla cerrado. Con los nombres de la spec salía en rojo exigiendo
   declarar **1.406** sitios para `title`, **3** para `claim_id` y **13** para `resolved_at`: código que nombra otra
   `title`, otro `claim_id` y otro `resolved_at`. Declararlos por `archivo:línea` se vence con cualquier edición de
   esos archivos, en esta PR y en todas las demás mientras la 0574 siga en espera. Con los nombres nuevos: 0 rojos,
   0 amarillos. Lo que devuelven las funciones (`claim_id`, `title`, `resolved_at`) conserva los nombres de la
   spec. **Pide una línea en la spec** (su dueño es la PR A). Volver a los nombres de la spec es buscar y
   reemplazar en la migración, el contrato, el desarme y el envoltorio; nada está aplicado.
   **Aceptado por el Worker de la SDD-0719 en su revisión del 2026-12-01**; la línea de la spec la pone él.
2. **La RPC es mejor que la acción de hoy, y por eso.** `app/portal/(app)/reclamos/actions.ts` hace cuatro idas a
   la base con el cliente admin: busca el reintento, valida el embarque, pide el correlativo
   (`next_claim_code_service`) e inserta. Con hilo y primer mensaje serían seis, sin transacción: un fallo a
   mitad deja un reclamo sin hilo o un hilo sin mensaje, y el correlativo se pide fuera del insert (hoy un cruce da
   «Hubo un cruce al registrar»). La RPC lo hace todo o nada (probado: un identificador ya usado por un mensaje del chat, que falla
   después de crear el reclamo y el hilo, no deja nada), toma un candado por tenant para el correlativo y saca el
   tenant y el cliente de la sesión. La acción de TypeScript no se tocó.
3. **El texto del acuse es fijo y vive en la función** (revisión del Worker, 2026-12-01). `p_acuse` es un
   booleano (`default true`; nulo = va): solo dice si el acuse va o no. El texto, con el número interpolado, es
   «Recibimos tu caso. Este es tu número de caso: <código>. Nuestro equipo ya lo tiene y te respondemos aquí
   mismo en horario de oficina. Te avisamos cuando haya respuesta.» La primera versión lo recibía por parámetro:
   quien llamara la función con su sesión podía dejar cualquier texto como mensaje de «DTD Cargo». Ya no: un
   texto en ese parámetro da `22P02` y no escribe nada (probado). **Cambiar el texto es otra migración**; si la
   PR C necesita otro, o Sam fija un plazo (D-2), se redefine la función.
4. **`p_request_id` es obligatorio** en crear y en responder (`CASO_SIN_INTENTO`). La acción de hoy tolera un
   envío sin identificador; para los casos no.
5. **Tres funciones del portal solo para `authenticated`.** `service_role` no tiene sesión de portal y no las
   recibe. La interna `soporte_casos_principal` no la ejecuta nadie más que su dueño.
6. **La descripción lleva hasta 2.000** (el tope de la acción de hoy), no los 4.000 de un mensaje.
7. **FK sin `on delete`.** Un reclamo con hilo no se borra físico. Con `cascade`, borrar un reclamo por PostgREST
   se llevaría el hilo saltándose la policy de borrado de `conversations`; con `set null`, el hilo de un caso se
   volvería un chat y chocaría con el índice.
8. **El reintento se mira antes del plazo de 7 días**: un mensaje que ya entró responde «repetido» aunque el
   reintento llegue con el plazo vencido.
9. **El sello del cierre lo pone un trigger, no `chatwoot_portal_estado_hilo`** (revisión de la PR #865). Así
   sella también el cierre directo desde Studio con `chatwoot_portal` apagado. Solo en hilos de caso; reabrir no
   lo borra; `resuelto` sobre `resuelto` no lo mueve; el segundo cierre lo actualiza. La 0574 ya no redefine
   `chatwoot_portal_estado_hilo`: una función menos que pisar, una huella menos en el preflight y nada que
   devolver en el desarme. Un caso `resuelto` sin sello ya no debería existir; si existiera, se reabre.
10. **`portal_post_message(text, uuid)` mira el interruptor después del reintento**: un mensaje que ya había
    entrado sigue respondiendo «repetido» con el interruptor encendido. La firma vieja no tiene reintento.
11. **Topes de archivos en la base** (5 por mensaje, 1 video, clase ↔ tipo ↔ peso): la spec los pone en el
    servidor; aquí se repiten como check y trigger. Si la PR D necesita otra regla para lo que viene de
    Chatwoot, es un trigger y un check que se cambian en su migración.
12. **`portal_casos_listar` rechaza con el interruptor apagado** (`SC001`), como las otras dos. Devuelve datos
    crudos; la etiqueta (Recibido, En revisión, Te respondimos, Cerrado) la arma el portal.
13. **Fuera de la allowlist literal de §9, por necesidad:** `supabase/migrations-baseline.json` (la espera; sin
    ella `migrations-lock` marca la 0574 como «sin sello»), el envoltorio de Vitest en
    `lib/portal/soporte-casos/__tests__/` y, desde la revisión de la PR #865,
    `app/studio/(app)/admin/feature-flags/_components/FeatureFlagsClient.tsx` con su prueba
    `__tests__/efecto-base.test.tsx` (un ramal más en la tarjeta) y `lib/studio/__tests__/feature-flags-catalog.test.ts`.
14. **Categoría de efecto `"base"` para `soporte_casos`.** Marcado `"ninguno"`, el panel de Studio decía «Sin
    efecto todavía» de un interruptor que, encendido, corta el chat del portal (`SC002`). No cabía en ninguna
    categoría existente: no hay guard de ruta ni lectura en TypeScript. La nueva dice «Cambia lo que hace la base
    de datos» y muestra el aviso de `FEATURE_FLAG_BASE_NOTE`: que Soporte del portal pasa a casos, que el chat
    deja de recibir y que no se enciende antes de publicar la web con las pantallas de casos. El contrato del
    catálogo comprueba que una migración lo lea de verdad (`key = '…' and … enabled`), que ningún flag que la
    base lee esté marcado `"ninguno"` y que cada flag `"base"` tenga su aviso.
15. **El correlativo después del 999.** `lpad(…, 3, '0')` recorta por la derecha: el caso 1000 salía
    `RC-AAAA-100` y chocaba para siempre. Del 1000 en adelante el número va entero.
16. **Una ficha sin Shipping Mark no crea, responde ni lista casos** (`42501`): el caso se guarda y se lista por
    él, así que nacería invisible para su dueño.
17. **Un caso con el hilo archivado sigue en la lista, sin hilo** (`conversation_id` nulo), igual que
    `portal_caso_responder` lo trata: no tiene hilo vivo.
18. **El desarme se niega** si `soporte_casos` está encendido en algún tenant, y si `portal_post_message` (las dos
    firmas) o `feature_flag_catalog` ya no son las que dejó la 0574 (huella del cuerpo sin espacios, como el
    preflight). Como es repetible, acepta también el cuerpo anterior (ya desarmado).

### Invariante que la PR C tiene que cerrar: un mensaje sin texto lleva archivos

`portal_caso_responder` con `p_con_archivos = true` y cuerpo vacío inserta un mensaje `in` con `body = ''`. Los
archivos los registra el servidor DESPUÉS, en otra transacción, con el `message_id` que devuelve. Si el servidor
no llega a registrarlos (un archivo que no pasa la validación, un corte), o si alguien llama la función directo
con su sesión, queda un mensaje vacío en el hilo: suma un no leído, puede reabrir el caso y la cola lo toma para
Chatwoot.

- **PR C:** después de `portal_caso_responder`, o registra al menos un archivo o borra el mensaje (con la
  credencial de servicio) y deshace lo que movió en el hilo. Las lecturas del portal no pintan un mensaje sin
  texto y sin archivos.
- **Forma barata de cerrarlo en SQL (no hecha; es de la PR D, que ya redefine `chatwoot_portal_tomar`):** que la
  cola no tome un mensaje `in` con `body = ''` y sin filas en `conversation_message_attachments` (un
  `not exists` en la cabecera del hilo), y que la purga del cron borre los que sigan así pasadas 24 h, el mismo
  plazo de los objetos subidos y nunca confirmados (§4.3). Cubre también la llamada directa. Lo que NO es barato
  es hacerlo atómico: los archivos se validan en el servidor (tipo real, tamaño, metadatos) antes de registrarse,
  así que el mensaje y sus filas nacen en transacciones distintas; un trigger diferido no sirve.
- **Ojo en la PR D:** hasta que eso exista, la cola puede tomar el mensaje vacío antes de que el servidor termine
  de registrar sus archivos. Es la misma condición: sin texto y sin filas, no se toma.

## VALIDACIÓN

| Comprobación | Resultado | Comando y cifra |
|---|---|---|
| Contrato SQL en PGlite | **PASÓ** | `vitest run lib/portal/soporte-casos/__tests__/soporte-casos.migration.test.ts`: 94 de 94. El contrato da `TEST 0574 GREEN: 218 aserciones` |
| Control rojo | **PASÓ** | sin la 0574 cae en la primera aserción |
| Mutantes | **PASÓ** | 76 simples + 3 dobles, todos caen en la aserción o el postflight que los nombra |
| Reaplicar, preflight (6) y desarme (5: sin aceptar la pérdida, con el interruptor encendido y 3 de deriva) | **PASÓ** | dentro de las 94 |
| Panel de interruptores | **PASÓ** | `vitest run "app/studio/(app)/admin/feature-flags"`: 2 archivos, 13 pruebas (2 nuevas) |
| Catálogo de flags TS ↔ SQL | **PASÓ** | `vitest run lib/studio/__tests__/feature-flags-catalog.test.ts`: 17 de 17 (4 nuevas) |
| Vecinas (puente del portal, 0512, referencias de specs, gates) | **PASÓ** | 16 archivos: 447 pasan, 3 saltadas (las de `portal-estado.poc.test.ts`, que ya se saltaban) |
| Tipos | **PASÓ** | `tsc --noEmit -p .`, salida 0 |
| Lint de los dos `.ts` tocados | **PASÓ** | `eslint`, salida 0 |
| Símbolos de migraciones pendientes | **PASÓ** | `node scripts/check-pending-migration-symbols.mjs`: 0 rojo, 0 amarillo |
| Candado de migraciones | **PASÓ** | `node scripts/migrations-lock.mjs`: 556 selladas, 1 espera (la 0574) |
| Numeración e índice de specs | **PASÓ** | `node scripts/check-numbering.mjs`, `node scripts/build-docs-index.mjs --check` |
| `git diff --check` | **PASÓ** | sin espacios sobrantes |
| Contratos con Postgres real (`scripts/run-sql-tests.mjs`) | **NO DISPONIBLE** | la máquina no tiene Docker (`docker: command not found`; WSL sin instalar). Lo corre el CI |
| Reconstrucción del esquema (`scripts/check-schema-rebuild.mjs`) | **NO DISPONIBLE** | sin Docker. Se intentó en PGlite: aplica 256 de 539 y cae en la `0262` por un preflight de constraints ajeno a esta tarea; no sirve de evidencia |
| `pnpm verify` completo | **NO EJECUTADO** | una corrida pesada con dos pasos sin Docker; se corrieron sus pasos aplicables uno a uno |
| Suite completa de Vitest | **NO EJECUTADO** | solo las pruebas propias y las vecinas |
| Producción y bases remotas | **NO EJECUTADO**, a propósito | ninguna conexión |

### Lo que el contrato prueba (lo mínimo pedido, todo con rol y sesión)

- Apagado: las tres funciones nuevas dan `SC001`; `portal_post_message` hace lo de hoy (mensaje, reintento, firma
  vieja, reabre sin plazo, `42501`, cuerpo vacío).
- Crear y reintento idempotente; el candado del tenant se toma; todo o nada.
- Dos casos del mismo cliente = dos hilos; el índice sigue impidiendo dos hilos vivos sin caso; un caso no tiene
  dos hilos ni archivando el primero.
- Otro cliente del mismo tenant y el de otro tenant **con el mismo Shipping Mark** no responden (`SC004`), no
  listan y no leen por PostgREST los mensajes ni los hilos de un caso ajeno; el dueño sí lee los suyos.
- Embarque de otro cliente, de otro tenant y propio pero borrado: ignorados.
- Título de 2 y de 121 rechazado, en la función y en la tabla.
- 6 días entra y reabre; 7 justos entra; 7 días y 1 segundo, y 8 días, `SC003` sin escribir.
- `last_resolved_at`: sellado al cerrar desde Chatwoot y por update directo del equipo con `chatwoot_portal`
  apagado; conservado al reabrir; intacto con `resuelto` sobre `resuelto`; actualizado en el segundo cierre; nulo
  en el hilo sin caso. Un caso cerrado desde Studio hace 8 días tampoco se reabre.
- Crear y responder con `soporte_casos` y `chatwoot_portal` encendidos a la vez (la configuración real).
- El correlativo: después del 999 vienen el 1000 y el 1001; y la rama de reintento, con un trigger del contrato
  que toma el código en el primer intento (una secuencia prueba que hubo dos intentos).
- Una ficha sin Shipping Mark: `42501` al crear, al reintentar y al listar.
- Un caso con el hilo archivado sale en la lista sin hilo.
- Archivos: `anon` sin permiso; `authenticated` de otro tenant, sin el módulo, sin sesión y los clientes del
  portal leen 0; el equipo con el módulo lee; nadie más que el servidor escribe.
- El acuse: lleva el texto fijo con el número de su caso, no admite un texto de quien llama, no baja el no leído, no mueve `last_message_at`, no entra a la cola de Chatwoot, no cuenta como último
  movimiento ni como respuesta del equipo.
- El desarme deja las tres funciones con su cuerpo, acceso y comentario de antes, y se puede repetir.

### Lo que NO está probado (supuestos)

- **Postgres real.** Todo corrió en PGlite, como superusuario y con una sola conexión. No se probó que el candado
  de `portal_caso_crear` serialice dos sesiones (solo que se toma), ni los privilegios por defecto de la imagen de
  Supabase, ni `psql` de verdad sobre el contrato.
- **El esquema completo.** El contrato monta 17 migraciones reales, no las 539. Las policies por módulo de la 0540
  sobre `conversations` no se montan. No se ejercitó ningún trigger de `client_claims` o `conversations` que no
  esté en esas 17 (por lectura de las migraciones no hay otros; no se comprobó en una base).
- **Las huellas del preflight contra producción.** El preflight compara `md5` del cuerpo sin espacios de dos
  funciones. Las dos figuran en `migrations.lock.json` con forma «exacta»; **no se leyó producción**. Si alguna
  difiere, la migración aborta sin tocar nada. Medirlo antes de aplicar está escrito en la espera del baseline.
- **Storage real.** El depósito es una fila en un doble de `storage.buckets`.

## Punto 11: `chatwoot_portal_tomar` y `chatwoot_portal_respuesta` con varios hilos por cliente

No se tocaron, y siguen correctas: trabajan por hilo.

- `chatwoot_portal_tomar` solo toma `direction = 'in'`. Probado: del hilo de un caso con acuse sale el mensaje del
  cliente y nada más; con varios hilos del mismo cliente da uno por hilo, todos con el mismo identificador de
  contacto, y queda un solo contacto por ficha.
- `chatwoot_portal_respuesta` escribe en el hilo vinculado a esa conversación de Chatwoot. Probado: la respuesta
  queda solo en el hilo de su caso.

## Punto 12: lo que supone «un hilo de portal por cliente»

**Hay que tocar:**

| Dónde | Función | Qué pasa con hilos de caso | PR |
|---|---|---|---|
| `supabase/migrations/0361_merge_clients_conserva_kommo_contact.sql` (vigente; la 0572 la envuelve) | `merge_clients` | Antes de mudar los hilos, archiva los vivos de la ficha que se anula si la que queda tiene uno vivo del mismo canal, sin mirar si son de caso. No da error, pero una fusión archivaría casos vivos. Tiene que saltarse los hilos con `case_claim_id` | Migración propia o la de la PR D, **antes de encender** |
| `lib/portal/portal-conversation-queries.ts` | `getPortalThread`, `getPortalConversationId`, `getPortalLastReplyAt` | Buscan «el» hilo `portal` vivo con `.maybeSingle()`. Con un caso además del chat hay dos filas: devuelve error y las tres dan vacío (historial en blanco, sin punto de no leídos). Tienen que filtrar los hilos sin caso; el punto de no leídos tiene que saltar el acuse | C |
| `app/portal/(app)/soporte/page.tsx`, `app/portal/(app)/layout.tsx`, `app/portal/_components/PortalChatLive.tsx` | la pantalla, el punto y la suscripción en vivo | Consumen las tres de arriba y se suscriben a un solo hilo | C |
| `app/portal/(app)/mensajes/actions.ts` | la acción del chat | Llama `portal_post_message`; tiene que traducir `SC002` | C |
| `app/portal/(app)/reclamos/actions.ts` | `createPortalClaimAction` | Crea el reclamo con el cliente admin; con el interruptor encendido pasa a `portal_caso_crear` con el cliente de sesión | C |
| `lib/studio/chatwoot/portal.ts` | el envío de la cola | Cada fila trae el contacto como estaba al tomarla. Con dos hilos nuevos de un cliente sin contacto en la misma tanda, las dos filas lo traen nulo: comprobar que la segunda busque el contacto antes de crearlo (no se leyó a fondo). Más lo propio de la PR D: atributos `caso` y `titulo`, archivos | D |
| `lib/studio/chatwoot/portal-manejadores.ts`, `portal-conciliar.ts` | vuelta y conciliación | Por hilo. Lo de la PR D: cuerpo vacío con archivos, adjuntos | D |

**Revisadas y correctas, sin tocar:**

- `0433` `portal_can_read_conversation_message`: deja al cliente leer los mensajes de cualquier hilo `portal`
  suyo, también los de caso. Es lo que se quiere para el tiempo real; probado en los dos sentidos.
- `0519` `chatwoot_portal_rezagados`, `0566` `chatwoot_portal_vincular`, `0521` `chatwoot_portal_por_conciliar`
  y `chatwoot_portal_guarda`: por hilo o por mensaje (por lectura; `vincular` no se ejercitó con dos hilos).
- `0412` `conversation_outstanding_facade`: el que llama elige un hilo.
- `lib/studio/conversation-inbound-notify.ts` `notifyConversationInbound`: recibe el id del hilo; sirve tal cual.

**Para mirar, sin urgencia:**

- `0523` `chatwoot_portal_carga_hilos` y `0524` `chatwoot_portal_vincular_carga`: la carga histórica toma todo
  hilo `portal` sin vínculo, también los de caso. Solo corre con `chatwoot_portal` apagado.
- `lib/studio/conversaciones/monthly-digest.ts` y `conversations-queries.ts`: la bandeja de Studio y los
  resúmenes mensuales verán cada caso como un hilo más. No se revisó cómo se ven.

## COMMITS

Ver `git log origin/main..codex/0719-b-base`. Los de esta tarea llevan el prefijo
`feat(studio): SDD-0719 —`, `fix(studio): SDD-0719 —` y `docs(handoff): SDD-0719 —`.

## PR / BRANCH

Rama `codex/0719-b-base`, publicada. **PR #865** (la abrió el Worker de la SDD-0719). Base: `main`.

## PENDIENTES DE ESTA TAREA

1. **Decidir los nombres de las columnas** (decisión 1) y poner la línea en la spec.
2. **Correr en el CI** los contratos con Postgres real y la reconstrucción del esquema: aquí no hay Docker.
3. **Antes de aplicar:** leer en producción las dos huellas del preflight y las 24 claves del catálogo (catálogo,
   sin filas; pide autorización de lectura). Aplicar y encender piden cada uno el OK nominal de Sam.
4. **Tipos generados:** el repo no versiona tipos de la base generados; no hay nada que regenerar.
5. La PR C cierra el invariante del mensaje sin texto (arriba), y la PR D lo cierra en la cola.

## FUERA DE ALCANCE DETECTADO

- **`next_claim_code` (0152) y `next_claim_code_service` (0153) recortan el correlativo igual:**
  `lpad(v_max::text, 3, '0')`. Con 999 reclamos en un año el siguiente sale `RC-AAAA-100` y choca para siempre
  (`23505`), en Studio y en la acción vieja del portal. No se tocaron. `portal_caso_crear` ya no lo tiene.

- `merge_clients` (0361) archivaría hilos de caso vivos en una fusión (arriba, punto 12). No se arregló: no rompe
  nada con el interruptor apagado y la función se ha reescrito tres veces con tropiezos.
- `scripts/check-pending-migration-symbols.mjs` exige declarar todo sitio que nombre una columna pendiente de
  nombre común (1.406 para `title`). Cualquier migración que agregue una columna llamada `title`, `status` o
  parecida choca con lo mismo. No se tocó el script.
- `corepack` no está en el PATH de Git Bash en esta máquina; se instaló con `pnpm install --frozen-lockfile`.
- `scripts/harness-worktree.mjs start` nombra la rama `codex/<slug>` aunque la tarea la lleve Claude.

## HANDOFF AL DIRECTOR

- **Impacto documental:** la spec necesita una línea por los nombres de columna; el runbook de encendido es de la
  PR E. Ningún documento canónico se tocó aquí.
- La PR B se puede fusionar con el interruptor apagado sin que cambie nada visible. La migración se puede aplicar
  antes de publicar la web: la web de hoy no llama nada nuevo y `portal_post_message` apagado hace lo de siempre.
- **Lo que quedó distinto de lo pedido en la revisión de la PR #865:** ver decisiones 9, 14 y 17, y «Lo que NO está
  probado» (el reintento del correlativo se prueba con un trigger del contrato: con una sola conexión el robo del
  código se deshace junto con el intento, así que el reintento vuelve a tomar el mismo número).
- La espera queda declarada en `supabase/migrations-baseline.json`: mientras esté, la publicación de la web se
  frena según el runbook de migraciones.
- El claim del worktree se libera al cerrar esta sesión. No se borró ningún worktree ni rama.
