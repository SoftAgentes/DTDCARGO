# Handoff — SDD-0719 PR C: el portal por casos (2026-12-01)

- **Owner:** `worker-0719-c2`. Retoma el trabajo de `worker-0719-c`, cortado por límite de uso; su claim se
  liberó (`release --owner worker-0719-c`) y se tomó el propio. Sesión escritora única del árbol durante la tarea.
- **Ruta:** `DTD-worktrees/0719-c-portal`. **Rama:** `codex/0719-c-portal`, nacida de `aa2c43715`, con
  `origin/codex/0719-b-base` (`8f7869334`) fusionada sin conflictos.
- **SDD:** 0719, PR C (§7): portal. **Carril:** con revisión previa (archivos del cliente: escritura de datos
  personales; acciones que crean casos).
- **Permisos del encargo:** commits y handoff. **Sin push ni PR**: los publica el Director.
- **Respaldo del trabajo anterior:** `refs/dtd/respaldo/0719-c-wip` (`f03720df3`), intacto. El commit de trabajo en
  curso (`wip(portal)…`) tiene exactamente ese árbol.
- **Nada aplicado a ninguna base.** El interruptor `soporte_casos` sigue apagado al fusionar.

## OBJETIVO ORIGINAL

Portal de Soporte por casos (spec §4.3, §4.7, §4.8): con `soporte_casos` apagado nada cambia; encendido, «Mis
casos», «Nuevo caso», confirmación con número y detalle con hilo y archivos; subida firmada con revisión del
servidor (tipo real, tamaño real, metadatos), invariante del mensaje vacío, idempotencia, lectura con enlaces de 5
minutos; adaptar las consultas del chat, el punto de no leídos y las acciones de mensajes y reclamos.

## Lo que encontré hecho y lo que corregí

El Worker anterior había dejado casi todo escrito (40 archivos, ~6.900 líneas), sin commit: la biblioteca
`lib/portal/soporte-casos/` completa con sus pruebas, las acciones, las tres pantallas, los componentes, la
adaptación de las consultas del chat y de las acciones de mensajes y reclamos, y las pruebas de componentes ya
escritas (no «por escribir»). Medido al retomar: 202 de 211 pruebas en verde y **2 rojas** en
`componentes.test.tsx`; el gate de símbolos pendientes en **rojo** (6 símbolos); `tsc` con 1 error.

Correcciones:

1. **El plazo de 7 días se alargaba al deshacer un mensaje vacío** (`92d7acbec`). Volver el hilo a `resuelto`
   dispara el sello de la 0574 y ponía `last_resolved_at` en «ahora». Ahora la fecha del cierre se devuelve en un
   segundo update que no toca `status`. El doble de la base imita el trigger; las pruebas lo comprueban.
2. **Con el interruptor apagado, las rutas nuevas redirigían** (`2212ef85d`). Hoy responden 404; ahora también.
   Prueba nueva `pantallas.test.tsx` (13): apagado = hoy, encendido = recorrido, apagado después de usar,
   aislamiento por id en la URL.
3. **Las pruebas de componentes** (`4be6bf230`): faltaban dos exportaciones en el doble de `next/navigation`; un
   router que cambiaba en cada render dejaba el efecto de «envío entró» corriendo sin fin (la corrida se colgaba);
   ahora cada estado del servidor se atiende una vez. El grupo de archivos lleva nombre accesible.
4. **El gate de símbolos** (`fcb2354e6`): declaración con evidencia en
   `supabase/pending-migration-symbol-declarations.json`. 0 rojo, 1 amarillo.
5. Un tipo implícito en una prueba que `tsc` rechazaba.

## COMPLETADO

| Pieza | Dónde |
|---|---|
| Textos (todos) | `lib/portal/soporte-casos/copy.ts` (la palabra sale de `CASO`/`CASOS`, D-1 pendiente) |
| Estado derivado, línea de avance, plazo de 7 días, orden | `lib/portal/soporte-casos/estado.ts` (puro) |
| Códigos `SC001`–`SC004`, `22023`, `42501` → aviso | `lib/portal/soporte-casos/errores.ts` (puro) |
| Tipos, topes, 5 archivos y 1 video | `lib/portal/soporte-casos/archivos.ts` (puro; los mismos números que la 0574) |
| Tipo real (`file-type`) y metadatos (`sharp`) | `lib/portal/soporte-casos/contenido.ts` |
| Rutas del depósito | `lib/portal/soporte-casos/rutas.ts` |
| Depósito (interfaz + Supabase Storage) | `lib/portal/soporte-casos/deposito.ts` |
| Permiso, revisión, registro, invariante | `lib/portal/soporte-casos/subida.ts` |
| Todo lo que nombra la 0574 | `lib/portal/soporte-casos/base.ts` |
| Lecturas (lista y hilo con enlaces firmados) | `lib/portal/soporte-casos/lecturas.ts` |
| Interruptor (apagado ante cualquier duda) | `lib/portal/soporte-casos/interruptor.ts` |
| Acciones | `app/portal/(app)/soporte/actions.ts` |
| Pantallas | `soporte/page.tsx` (rama encendida), `soporte/nuevo/page.tsx`, `soporte/caso/[id]/page.tsx`, puerta `_lib/entrada.ts` |
| Componentes | `_components/MisCasos.tsx`, `NuevoCasoForm.tsx` (con la confirmación), `ResponderCaso.tsx`, `HiloDelCaso.tsx`, `AdjuntosCampo.tsx`, `useAdjuntos.ts`, `subir-al-deposito.ts`, `piezas.tsx` |
| Chat viejo y punto de no leídos | `lib/portal/portal-conversation-queries.ts` |
| `SC002` en el chat | `app/portal/(app)/mensajes/actions.ts` |
| Reclamo encendido = `portal_caso_crear` | `app/portal/(app)/reclamos/actions.ts` |

`PortalChatLive` y el layout no cambiaron: el componente ya acepta `conversationId = null` y el layout consume
`getPortalLastReplyAt`, que es la que cambió.

### Revisión independiente de la PR #871 (cabeza `070281b4d`): lo corregido

| # | Pedido | Commit | Qué quedó |
|---|---|---|---|
| 1 | Reintento con texto nuevo dejaba un mensaje vacío y perdía el texto | `e2d02fbb7` | Se decide con el cuerpo GUARDADO. Guardado vacío + texto nuevo: el mensaje se completa con el texto (solo si sigue vacío) y recibe los archivos. Guardado vacío sin texto ni archivos: se borra y se avisa, nunca `ok`. Guardado con otro texto: el nuevo entra como mensaje propio con un intento derivado (sha-256 del intento y el texto), que no se duplica en otro reintento |
| 2 | Revisión en una ruta donde el navegador aún puede escribir | `1b1e4484d` | El objeto se MUEVE primero a `{tenant}/revision/{cliente}/{intento}/`, sin permiso emitido; peso, tipo, píxeles y reescritura se hacen ahí. Lo de revisión cuenta para el tope de 5 permisos; quitar un archivo lo borra de las dos carpetas. La purga de 24 h de la PR D tiene que barrer también `revision/` |
| 3 | HEIC en el `accept` | `bd5197f56` | Ni `image/heic`, `image/heif`, `.heic` ni `.heif`: Safari de iOS entrega JPEG y a ese se le quita el GPS. El servidor sigue aceptando HEIC (se guarda como llega) |
| 4 | `sharp` sin tope propio | `1b1e4484d` | `MAX_PIXELES` = 50 millones (cabe un sensor de 50 MP, 8.160 × 6.120); se mide en la cabecera sin decodificar y lo que pasa se rechaza con «la imagen es demasiado grande»; `limitInputPixels` también en la reescritura; `failOn: "error"` (una advertencia, como un EXIF mal formado, no tumba la foto) |
| 5 | `restaurarHilo` podía retroceder `last_message_at` | `e2d02fbb7` | Todo se condiciona a que `last_message_at` siga siendo la hora del mensaje borrado; si el equipo respondió en medio, no se toca ni se vuelve a cerrar. La fecha sale de los mensajes que quedan, sin el acuse (también en un reintento) |
| 6 | Comentario de `leerPedidos` | `1b1e4484d` | Se queda con los primeros 5, y lo dice; prueba |
| 7 | «Conversaciones anteriores» con ventana de 90 días | `6095e74df` | `getPortalChatAnterior`: los 200 más recientes de toda la historia del chat (nunca de un caso). El chat de hoy, apagado, conserva su ventana |

**Distinto de lo pedido:**
- **Punto 2, acortar el permiso:** no se pudo. `createSignedUploadUrl` de `@supabase/storage-js` 2.119.0 solo acepta
  `upsert`, sin vigencia; Storage lo firma por 2 horas. Con la carpeta de revisión deja de importar.
- **Punto 1:** en lugar de borrar el vacío y crear el texto con un intento nuevo, se COMPLETA el mensaje vacío con el
  texto. Con borrar y crear, el siguiente reintento con el intento original ya no encontraba nada y creaba un
  duplicado (lo mostró la prueba). El intento derivado solo se usa cuando lo guardado ya tenía otro texto.
- **Punto 4:** la prueba del tope usa un PNG cuya cabecera dice 10.000 × 6.000, no una imagen de 60 MP real (armarla
  en memoria es justo lo que el tope evita).

### Diseño de la subida firmada

1. **Permiso** (`pedirPermisoDeSubidaAction`): el navegador manda intento (uuid), tipo y peso declarados. El
   servidor saca tenant y cliente de la sesión, descarta lo que de entrada no pasa, limita 5 objetos por intento y 30
   intentos pendientes por cliente, y firma `createSignedUploadUrl` (credencial de servicio, `upsert: false`) para
   `{tenant}/pendientes/{cliente}/{intento}/{archivo}.{ext}`; el `archivo` lo genera el servidor.
2. **Subida**: `XMLHttpRequest` PUT directo al depósito, con el avance real (tope 99 % hasta que el depósito
   responde), cancelable, reintentable.
3. **Revisión** (`prepararAdjuntos`, al enviar y ANTES de crear el mensaje): el formulario manda solo
   identificadores; el servidor busca el objeto en la carpeta pendiente de SU sesión (no hay forma de nombrar el de
   otro) y lo MUEVE a `{tenant}/revision/{cliente}/{intento}/`, para la que no hay permiso de subida. Ahí lee el
   peso real del listado y el tipo real de los primeros 4.100 bytes con `file-type`, aplica topes, cupo y el tope de
   50 millones de píxeles, y reescribe JPEG/PNG/WebP con `sharp` (gira por EXIF y no copia metadatos). Lo que no pasa
   se borra y vuelve con su motivo; si algo no pasa, el mensaje no se crea.
4. **Mensaje**: `portal_caso_crear` / `portal_caso_responder` con la sesión del cliente.
5. **Registro** (`registrarAdjuntos`): mueve cada objeto de revisión a `{tenant}/{hilo}/{mensaje}/{archivo}.{ext}` y lo
   registra; `23505` = ya estaba (reintento simultáneo); `23514` = tope de la base; sin fila, el objeto se borra.
6. **Lectura**: el caso tiene que salir de `portal_casos_listar` para la sesión; luego mensajes y filas con la
   credencial de servicio acotados por tenant e hilo, y solo se firman (300 s) rutas bajo `{tenant}/{hilo}/`.
   `purged_at` → «Archivo vencido», sin enlace.

**Idempotencia (MP-01):** el intento nace en el navegador y se repite hasta que el envío entra; la base devuelve el
mismo caso o mensaje; los archivos ya registrados se saltan por id y los movidos sin fila se encuentran en la
carpeta definitiva. El borrador se conserva ante error o excepción (`useActionKeepingDraft`).

**Cómo cierro el invariante del mensaje vacío:** (a) toda la revisión, que es donde un archivo puede no pasar,
ocurre antes de crear el mensaje; (b) si aun así un mensaje sin texto queda con 0 archivos (mover o registrar
falló), se borra con la credencial de servicio solo si sigue `in` y con `body = ''`, y el hilo vuelve a su fecha,
a su contador (solo si nadie lo movió) y, si se había reabierto, a `resuelto` con su fecha de cierre original;
(c) las lecturas no pintan un mensaje sin texto y sin archivos. El crear nunca queda vacío: lleva la descripción.

(d) en un reintento se mira el cuerpo GUARDADO del mensaje: si quedó vacío, se completa con el texto del reintento
o, sin texto ni archivos, se borra (nunca `ok`).

**Lo que NO cierra el portal** (sigue abierto hasta la PR D): un corte del proceso entre la función y el registro
sin que el cliente reintente, o la llamada directa a `portal_caso_responder` con la sesión, dejan el mensaje vacío;
y la cola puede tomarlo antes del registro. En un reintento que borra su vacío, la fecha del hilo se corrige pero el
contador de no leídos no (no se sabe cómo estaba): código `hilo_sin_restaurar`.

### Lo que la PR D necesita en SQL (no se tocó la 0574)

Nada de esto bloquea la PR C con el interruptor apagado. **Antes de encender** hace falta:

1. `chatwoot_portal_tomar` (redefinida en la migración de la PR D): no tomar un mensaje `in` con
   `btrim(body) = ''` y sin filas en `conversation_message_attachments` (cabecera del hilo con `not exists`).
2. Purga del cron (24 h), con una función solo para `service_role`. Firma propuesta:
   `public.soporte_casos_purgar_vacios(p_mas_viejos_que interval default '24 hours') returns integer`
   — `security definer`, `search_path = ''`; borra los mensajes `in` de hilos con `case_claim_id` con
   `btrim(body) = ''`, sin archivos y `sent_at < now() - p_mas_viejos_que`; devuelve cuántos. Más la limpieza en
   TypeScript de `{tenant}/pendientes/**`, `{tenant}/revision/**` y de objetos definitivos sin fila con más de
   24 h (`storage.objects`).
   Sin esta purga, un cliente puede dejar hasta 30 intentos × 5 objetos pendientes.
3. (Opcional, mejora) deshacer atómico en una sola transacción, solo `service_role`:
   `public.soporte_caso_deshacer_vacio(p_tenant_id uuid, p_message_id uuid, p_estado_antes public.conversation_status, p_last_message_at timestamptz, p_last_resolved_at timestamptz, p_unread_antes integer) returns boolean`.
   Hoy son tres updates desde el servidor.

## VALIDACIÓN

| Comprobación | Resultado | Comando y cifra |
|---|---|---|
| Pruebas de la PR C y vecinas, después de la revisión #871 | **PASÓ** | `vitest run lib/portal/soporte-casos lib/portal/__tests__/portal-conversation-queries.test.ts "app/portal/(app)/soporte"` + vecinas del portal (layout, principal, conservar lo escrito, la acción lanza, reintento, plazo de Soporte, `PortalShell`) + catálogo de flags: **22 archivos, 483 de 483** (antes de la revisión: 463; incluye el contrato de la 0574 en PGlite) |
| Estados derivados | PASÓ | `estado.test.ts` 17 · `lecturas.test.ts` 11 |
| Archivos: tipo real, topes, 1 video, 5 archivos | PASÓ | `archivos.test.ts` 15 · `subida.test.ts` 36 · `contenido.test.ts` 12 |
| JPEG con GPS queda sin él (aceptación 9); NV-4 | PASÓ | `contenido.test.ts`: sin EXIF/XMP/IPTC en JPEG, PNG y WebP; `sharp` declara solo `.avif` en HEIF y falla con cabecera HEIC (no se probó con una foto HEIC real) |
| Apagado = hoy; encendido = recorrido; apagado después de usar | PASÓ | `pantallas.test.tsx` 13 · `acciones-de-hoy.test.ts` 13 · `portal-conversation-queries.test.ts` 15 · `actions.test.ts` 38 |
| `SC001`–`SC004`, `42501` | PASÓ | `errores.test.ts` 9 + `actions.test.ts` + `acciones-de-hoy.test.ts` |
| Idempotencia, aislamiento, invariante | PASÓ | `actions.test.ts` 38 · `subida.test.ts` 36 · `pantallas.test.tsx` (id ajeno = 404) |
| Componentes y chat viejo sin caja | PASÓ | `componentes.test.tsx` 41 |
| Tipos | PASÓ | `npx tsc --noEmit -p .`, salida 0 (y el paso `typecheck` de verify) |
| Lint | PASÓ | `eslint` de los 42 archivos tocados, salida 0 (y el paso `lint` de verify, todo el repo) |
| Símbolos de migraciones pendientes | PASÓ | `node scripts/check-pending-migration-symbols.mjs`: 0 rojo, 1 amarillo declarado |
| `git diff --check` | PASÓ | sin salida |
| `pnpm verify` (sobre `070281b4d`, antes de la revisión; no se repitió por indicación del Director) | **FALLÓ** (ajeno, por inferencia) | 3.728 s; 14 de 17 pasos corrieron. OK: harness, lint, rsc-boundary, typecheck, edge-functions, docs:check, numbering, feature-constants, components:check, governance:check, pending-migration-symbols, **build**. FALLÓ `test`: 23.713 de 23.714 en el reintento; caen `kpi-cifra-en-tinta-contract` «mutante N1» (20 s, tope de tiempo bajo carga; **solo: 13 de 13**) y, en la primera vuelta, `infra/ops/tests/migraciones.test.mjs` (bash, 600 s). FALLÓ `e2e`: 18 en `calculadora-*`, `ficha-chat`, `cbm-ayuda` y `auth` (web pública y Studio), ninguno del portal; el diff no toca esas rutas, pero no se corrió contra la base para comprobarlo |
| `migrations-applied`, `sql-tests`, `schema-rebuild` | **NO DISPONIBLE** | sin `.env.local` (no se copian) y sin Docker |
| Storage real, navegador real, Chatwoot | **NO EJECUTADO** | ver pendientes 2 |
| Producción | **NO EJECUTADO**, a propósito | ninguna conexión |

## UI-CHECK (aplicado a mano sobre el diff; consultivo)

```
UI-CHECK · app/portal/(app)/soporte/**
Hallazgos (4):
1 [media] _components/AdjuntosCampo.tsx — el botón «Agregar archivos» es un <label> con estilo propio
   (borde azul de acción, 44 px): el sistema no tiene botón secundario de acción; si se agrega, migrar.
2 [baja] tamaños de letra en px sueltos (text-[13.5px], text-[12.5px]…), como PortalClaims: es el
   patrón del portal, no la escala var(--s-*).
3 [baja] sin loading.tsx en las rutas nuevas (tampoco lo tiene el resto de (app)); el servidor pinta
   la pantalla completa.
4 [baja] HiloDelCaso.tsx — la caja de archivo mide 240 px y trunca el nombre (el nombre completo va en el
   aria-label del enlace); el peso «2,4 MB» cabe.
Lo que está bien: solo tokens (accion, on-accion, grey-*, status-*), cero hex y cero wine en botones
o enlaces; btn-primary en «Crear un caso», «Enviar caso», «Responder», «Ver mi caso»; etiqueta de
estado con icono + texto; línea de avance con el paso en texto para lector de pantalla y aria-current;
labels clicables; foco visible en tarjetas, resumen plegable y botones; objetivos de 44–48 px;
aria-live en el progreso y en los avisos; barra de progreso con aria-valuenow real; móvil primero
(botones a lo ancho en móvil); copy en tuteo, sin voseo, sin prometer horas.
Veredicto: OK con ajustes menores (no bloqueante).
```

## COMMITS

`git log aa2c43715..codex/0719-c-portal`: `wip(portal)…` (trabajo heredado), el merge de la PR B, `92d7acbec`,
`2212ef85d`, `4be6bf230`, `fcb2354e6`, `070281b4d` (handoff); revisión #871: `bd5197f56`, `1b1e4484d`,
`e2d02fbb7`, `6095e74df` y el de esta actualización.

## PR / BRANCH

Rama `codex/0719-c-portal`, publicada por el Director. **PR #871**. Base: `main`, después de la PR B (#865): esta
rama contiene la B. Las correcciones de la revisión se publicaron con `git push` de avance rápido.

## PENDIENTES DE ESTA TAREA

1. Segunda vuelta de la revisión independiente sobre la cabeza nueva.
2. **Sin medir con Storage real** (no hay Docker): que el PUT crudo con `content-type` a la URL de
   `createSignedUploadUrl` funcione en el Storage propio, que el rango `bytes=0-4099` se respete, que `list`
   devuelva `metadata.size`, que `move` entre carpetas funcione y que un `move` sobre un destino ocupado falle. Smoke con el interruptor encendido en una base de
   prueba antes de encender en producción (PR E).
3. (Resuelto en la revisión #871: «Conversaciones anteriores» ya no lleva la ventana de 90 días.)
4. HEIC/HEIF se guardan con sus metadatos (NV-4, medido: el `sharp` de este build solo lee AVIF). Desde la revisión
   #871 el selector no ofrece HEIC, así que Safari de iOS entrega JPEG; un HEIC que llegue por otro lado (la app
   «Archivos», otro navegador) entra con su GPS. Sin verificar en un iPhone real que Safari convierta.
5. D-1 (la palabra), D-2 (plazo) y D-3 (correo) siguen en Sam. El texto del acuse vive en la 0574.
6. La allowlist §9 no nombra `supabase/pending-migration-symbol-declarations.json` ni este handoff
   (`0719-c-portal.md`; la spec nombra `0719-soporte-casos-con-archivos.md`). Pide una línea en la spec.
7. Al aplicar la 0574, borrar la declaración del gate de símbolos.

## FUERA DE ALCANCE DETECTADO

- `merge_clients` (0361) archivaría hilos de caso vivos (ya anotado en la PR B; es de la PR D).
- Encender `soporte_casos` con `chatwoot_portal` encendido ANTES de la PR D mandaría cada caso a Chatwoot como una
  conversación más, sin número ni título ni archivos: el orden de encendido lo fija el runbook de la PR E.
- En esta máquina, una corrida de Vitest con varios archivos tardó más de 20 minutos sin reportar nada mientras
  `componentes.test.tsx` estaba colgada (el efecto sin fin); archivo por archivo cada uno tarda 5–35 s.

## HANDOFF AL DIRECTOR

- **Impacto documental:** ninguno en documentos canónicos. La spec pide la línea de la allowlist (pendiente 6).
- **ui-check:** arriba; OK con ajustes menores.
- Claim liberado al cerrar. No se borró worktree, rama ni respaldo.
