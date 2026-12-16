---
sdd: "0719"
title: "Soporte del portal por casos, con archivos y Chatwoot"
status: approved
author: "Claude (Worker)"
created: 2026-12-01
updated: 2026-12-01
revision: "v0.2 (recorrido de ticket, acuse con número y decisiones D-1 a D-3; Sam, 2026-12-01)"
supersedes: null
superseded_by: null
related: ["0056", "0101", "0147", "0224", "0586", "0599", "0707"]
confidencialidad: interno
---

# SDD-0719 — Soporte del portal por casos, con archivos y Chatwoot

> El cliente deja de tener un chat abierto en el portal: crea un **caso** con título, número y
> archivos (fotos, PDF y video), y el equipo le da seguimiento y lo cierra desde Chatwoot.

Repo público: esta spec no lleva llaves, correos, direcciones IP ni montos.

## 1. Contexto

Sam reportó el 2026-12-01, con una captura de la Bandeja, que el equipo no puede mandarle fotos al
cliente del portal ni recibirlas. Medido en `main` (`664999267`):

| Qué | Dónde | Estado |
|---|---|---|
| El chat del portal solo lleva texto | SDD-0586, E10-D38; `conversation_messages.body` (`0106_conversaciones.sql`) | Decisión vigente, no una falla |
| Un adjunto del agente no llega: queda una nota privada | `NOTA_ADJUNTO`, `lib/studio/chatwoot/portal-manejadores.ts` | Es lo que muestra la captura |
| El portal no deja adjuntar en el chat | `app/portal/(app)/mensajes/PortalMessageForm.tsx` | Solo un `textarea` |
| «Tus casos» ya existe | SDD-0101 y SDD-0147: `client_claims`, código `RC-AAAA-NNN`, evidencia en `claim-evidence` | Fotos y PDF de 10 MB; sin título, sin video, sin seguimiento de ida y vuelta, sin Chatwoot |
| Tope de una Server Action | `next.config`, `serverActions.bodySizeLimit` = 12 MB | Un video no cabe por una acción |

Durante el plan, Sam cambió el modelo: Soporte no es un chat, son casos.

## 2. Decisiones de Sam (2026-12-01)

Textual: «Realmente aquí no quiero que sea un chat abierto, sino tickets; entonces lo vamos a llamar
"casos" (o sea, es un soporte y creas un caso). […] si desea conversar con nosotros, le recomiendo el
WhatsApp […] El cliente pone el título. El sistema automáticamente le asigna un número de caso. Se
les tiene que hacer seguimiento.» Y: «Los que el cliente reabre, los podemos cerrar. Él los puede
reabrir, pero nosotros podemos contestar y volver a cerrar. […] en nuestro usuario de Chatwoot tiene
que haber un botón que diga /cerrar o cerrar caso».

| # | Decisión | Respuesta |
|---|---|---|
| S-1 | Tipos de archivo | Fotos, PDF y video |
| S-2 | Límite por mensaje | 5 archivos de hasta 10 MB cada uno |
| S-3 | Video | 1 por mensaje, hasta 50 MB |
| S-4 | Conservación | 12 meses |
| S-5 | Entrega | Los dos sentidos juntos |
| S-6 | Base | Ampliar los casos que ya existen (`client_claims`) |
| S-7 | Dónde atiende el equipo | En Chatwoot |
| S-8 | Chats viejos del portal | Historial de solo lectura |
| S-9 | Caso cerrado | El cliente lo reabre respondiendo dentro de 7 días; el equipo responde y vuelve a cerrar |
| S-10 | Cerrar desde Chatwoot | Un botón claro de cerrar caso |

**Reemplaza** de la SDD-0586: E10-D18 («no hay tickets»), E10-D38 (solo texto) y E10-D44 (el portal no
muestra número). El resto de la 0586 (cola de ida, vuelta, estado, conciliación) sigue vigente y se reusa.

## 3. Alcance

**Entra**

1. Soporte del portal muestra los casos del cliente y «Crear un caso»; el chat abierto deja de aceptar
   mensajes y queda como «Conversaciones anteriores».
2. Formulario del caso: título (obligatorio), descripción, tipo, embarque opcional y archivos.
3. Seguimiento dentro del caso: mensajes con texto y archivos, del cliente y del equipo.
4. Cada caso es una conversación propia en la bandeja «Conversaciones del portal» de Chatwoot, con
   número y título visibles.
5. Archivos en los dos sentidos entre el portal y Chatwoot.
6. Cierre desde Chatwoot y reapertura por el cliente durante 7 días.
7. Borrado de los archivos a los 12 meses.
8. Interruptor `soporte_casos`, apagado al fusionar.

**No entra**

- WhatsApp, Instagram y correo: ya manejan archivos en Chatwoot y no cambian.
- El flujo económico del reclamo en Studio (evaluación, indemnización, pago): sigue igual.
- Convertir los chats viejos en casos (S-8).
- La app móvil: no se midió si muestra este chat (NV-6).
- Atender casos desde Studio (S-7). Studio los sigue viendo en Reclamos, sin responder.

## 4. Diseño

### 4.1 Modelo: un caso es un reclamo con su propio hilo

El puente de la 0586 trabaja por hilo (`conversations`, canal `portal`): la cola de ida
(`chatwoot_portal_tomar`), la vuelta (`chatwoot_portal_respuesta`), el estado
(`chatwoot_portal_estado_hilo`) y la conciliación. Se reusa completo dándole a cada caso su hilo.

- `client_claims.title text`: el título del cliente, de 3 a 120 caracteres. Los casos viejos quedan sin título y
  el portal muestra su tipo, como hoy.
- `conversations.claim_id uuid`, único, con FK a `client_claims`. Un hilo con `claim_id` es de un caso;
  `is_case` pasa a `true` y `subject` lleva «`RC-AAAA-NNN` · título».
- El índice `conversations_client_channel_live_idx` (un hilo vivo por cliente y canal) pasa a valer solo
  para los hilos **sin** caso. Los hilos de caso tienen su único propio por `claim_id`.
- `conversations.resolved_at timestamptz`: cuándo quedó resuelto por última vez. Lo sella
  `chatwoot_portal_estado_hilo` y lo lee la regla de los 7 días.

El número del caso es el `claim_code` que ya existe (`RC-AAAA-NNN`). No se crea otra numeración (S-6).

**Nombres reales de las columnas (PR B).** En la base se llaman `client_claims.case_title`,
`conversations.case_claim_id` y `conversations.last_resolved_at`. Con `title`, `claim_id` y `resolved_at` el
gate de símbolos pendientes (`scripts/check-pending-migration-symbols.mjs`) exigía declarar más de mil
sitios de código que nombran columnas homónimas de otras tablas. Las funciones devuelven `claim_id`.

**Fusión de clientes.** `merge_clients` (vigente en la 0361) archivaría hilos de caso vivos al fusionar dos
fichas. Se corrige con migración antes de encender el interruptor (PR D).

### 4.2 Estado del caso

El estado que ve el cliente sale del hilo, que refleja a Chatwoot (E10-D39):

| Chatwoot | Hilo | El cliente ve |
|---|---|---|
| `open` | `abierto` | Abierto |
| `pending`, `snoozed` | `pendiente` | En seguimiento |
| `resolved` | `resuelto` | Cerrado |

La máquina de estados del reclamo (`reportado` … `pagado`) no cambia y no la mueve Chatwoot: es del flujo
económico en Studio. Cuando un reclamo tiene además estado económico distinto de `reportado`, el portal lo
muestra como dato aparte («Reclamo: en evaluación»).

**Reapertura (S-9).** Si el cliente responde en un caso `resuelto`:

- dentro de 7 días desde `resolved_at`: el mensaje entra, el hilo pasa a `abierto` y el mensaje entrante
  reabre la conversación en Chatwoot (comportamiento ya medido en la 0586, PoC-4);
- pasado ese plazo: la RPC rechaza con un código y el portal ofrece «Crear un caso nuevo», con el número del
  anterior prellenado en la descripción.

El equipo responde y resuelve otra vez; no hay límite de reaperturas dentro de la ventana.

### 4.3 Archivos

**Tabla** `conversation_message_attachments`: `id`, `tenant_id`, `message_id` (FK con borrado en cascada),
`storage_path` (único), `file_name`, `content_type`, `size_bytes`, `kind` (`foto`, `documento`, `video`),
`origin` (`portal`, `chatwoot`), `chatwoot_attachment_id`, `created_at`, `purged_at`. RLS: el equipo por
tenant; el cliente no lee la tabla directo, la leen las consultas del portal con el principal de sesión, como
los mensajes (SDD-0385).

**Depósito** privado `soporte-adjuntos`, ruta `{tenant}/{hilo}/{mensaje}/{uuid}.{ext}`.

| Clase | Tipos | Tope |
|---|---|---|
| Foto | JPEG, PNG, WebP, HEIC, HEIF | 10 MB |
| Documento | PDF | 10 MB |
| Video | MP4, MOV (QuickTime), WebM | 50 MB |

Por mensaje: hasta 5 archivos y, entre ellos, a lo sumo 1 video (S-2 y S-3).

**Subida desde el portal.** Un video no cabe por una Server Action (12 MB). El portal pide al servidor un
permiso de subida por archivo (`createSignedUploadUrl`), el navegador sube directo al depósito y, al enviar,
el servidor comprueba cada objeto antes de aceptar el mensaje:

1. que la ruta sea la que él mismo emitió para ese cliente y ese hilo;
2. el tamaño real y el tipo real por contenido (`file-type`), no por la extensión ni por lo que dijo el navegador;
3. en las fotos JPEG, PNG y WebP, se reescribe la imagen con `sharp` para quitarle los metadatos (ubicación
   GPS, modelo del teléfono). HEIC, PDF y video se guardan como llegaron (NV-4).

En la carpeta de revisión se elimina el objeto rechazado y se indica el motivo. Una vez trasladado a su
ruta definitiva se conserva para el reintento. Si se pierde la respuesta al registrar los metadatos o hay
una colisión, el servidor solo confirma un vínculo activo del portal con el mismo tenant, mensaje y ruta.
Si no puede determinar el resultado, conserva el intento y el borrador para reintentarlo sin duplicados.
Una lectura fallida de mensaje, metadatos u objeto no equivale a ausencia ni rechazo del archivo.
La respuesta repetida debe coincidir en mensaje e hilo antes de completar el texto o registrar adjuntos.
Si el texto no puede confirmarse se mantiene el mismo intento sin generar un mensaje alternativo.

Una respuesta sin texto ni archivos confirmados no se anuncia como enviada. El historial oculta esa reserva
al presentar el tramo, sin alterar la paginación. Un error de lectura de archivos sigue mostrándose.
La acción no borra el mensaje por un conteo local ni revierte el hilo, porque un reintento concurrente
puede haber registrado un archivo. La 0574 puede haber reabierto ya el caso y marcado el hilo sin leer.
La limpieza de reservas y objetos huérfanos corresponde a la purga diferida de la 0576 tras 24 h,
con revalidación de los vínculos. Debe estar disponible antes de activar el interruptor.

La purga elige un lote por fecha e ID. Bloquea primero los hilos con candidatos entrantes,
en orden de ID, y después los mensajes. Una sentencia posterior vuelve a comprobar que sigan
vacíos y respeta los mensajes nuevos al contar los no leídos. Si el registro tardío confirma
antes, se conservan mensaje y adjunto. Si la purga confirma primero, el registro de Chatwoot
devuelve `sin_mensaje`. El cierre del sistema no cuenta como respuesta del equipo al revisar
los no leídos. La purga tampoco recalcula la fecha de actividad del hilo a partir del cierre.

**Lectura.** Enlaces firmados de 5 minutos, generados en el servidor después de comprobar que el hilo es del
cliente de la sesión. Las fotos se ven en el hilo; el PDF y el video se abren o descargan.

### 4.4 Ida: del portal a Chatwoot

- **Crear el caso.** La acción crea el reclamo (como hoy), su hilo y el primer mensaje con la descripción y
  los archivos. El pedido de envío sigue sin bloquear al cliente (E10-D24).
- **La conversación en Chatwoot** se crea por la cola, como hoy, con dos agregados: los atributos
  personalizados `caso` (el código) y `titulo`, y el primer mensaje encabezado con «Caso `RC-AAAA-NNN` ·
  título». A Chatwoot siguen sin ir teléfono, correo, cédula o RIF ni Shipping Mark (E10-D35).
- **El mensaje con archivos** sale por `multipart/form-data` (`attachments[]`), leyendo los bytes del depósito
  con la credencial de servicio. La idempotencia no cambia: `source_id = dtd:<id del mensaje>` y búsqueda
  antes de reenviar tras un incierto.
- `chatwoot_portal_tomar` devuelve además si el mensaje tiene archivos; el envío los lee aparte. Un mensaje
  sin texto y con archivos es válido.
- Si un archivo ya fue borrado por la conservación, el mensaje sale con su texto y la línea «(archivo vencido)».

### 4.5 Vuelta: de Chatwoot al portal

- `esRespuestaDelEquipo` deja de exigir contenido de texto: acepta el mensaje saliente con adjuntos.
- `chatwoot_portal_respuesta` acepta un cuerpo vacío **si** el mensaje trae archivos (parámetro nuevo con la
  cuenta); sin texto y sin archivos sigue dando `sin_texto`.
- Por cada adjunto del mensaje, el manejador lo descarga de Chatwoot, valida tipo real y tope, lo guarda en el
  depósito y registra la fila, una vez por `chatwoot_attachment_id`.
- La descarga solo acepta URL cuyo origen sea el de Chatwoot configurado (`cfg.origin`), con tope de bytes
  mientras lee y sin seguir redirecciones a otro origen.
- **La nota privada cambia de sentido.** Ya no sale por cualquier adjunto: solo cuando un archivo no pudo
  entregarse (tipo no permitido o más pesado que el tope), con el motivo: «Este archivo no le llegó al
  cliente: \<motivo\>. Los permitidos son fotos, PDF y video de hasta 50 MB.»
- El push al cliente no cambia; para un mensaje sin texto dice «Te enviamos un archivo».
- La conciliación (E10-D40, punto 5) lleva también los adjuntos de los mensajes que escribe.

### 4.6 Cerrar el caso (S-10)

- El botón «Resolver» de Chatwoot cierra el caso: `conversation_status_changed` → `resuelto` (ya existe).
- Para que el botón diga lo que es, se crea en Chatwoot la **macro «Cerrar caso (portal)»**, cuya única
  acción es resolver la conversación. El mensaje de cierre no lo manda la macro: las macros de Chatwoot son de
  toda la cuenta y una que escriba le hablaría también a clientes de WhatsApp o Instagram (revisión de la
  #873). Lo escribe el sistema en el hilo del caso cuando la conversación pasa a resuelta (PR D), una vez por
  cierre, con el código del caso.
- **Regla de espera (PR D, revisiones de la #872).** Si el cliente reabrió el caso y su mensaje todavía no
  llegó a Chatwoot (pendiente, enviándose, o recién enviado con archivos que aún se registran), un «Resolver»
  que llegue con Chatwoot atrasado no cierra el caso ni escribe el mensaje de cierre: el caso sigue abierto
  hasta que el mensaje llega y el agente vuelve a resolver. La espera cuenta solo lo que la cola todavía va a
  mandar. No frenan el cierre: un mensaje `atascado` ni lo que espera detrás de él (esos ya avisan a los
  administradores), los de una ficha borrada, los anteriores al corte de la cola o al último cierre, los que
  vinieron de Chatwoot, y un mensaje sin texto ni archivos con más de 15 minutos (huérfano). La macro la crea un guion idempotente por la API de cuenta
  (`scripts/chatwoot/`), que corre el Director contra el VPS; no va en la migración.
- Texto del mensaje de cierre: «Cerramos tu caso \<código\>. Si necesitas algo más sobre este mismo tema,
  respóndenos aquí dentro de los próximos 7 días y lo reabrimos.»
- Renombrar el botón nativo «Resolver» exigiría tocar el idioma propio de Chatwoot (SDD-0707, D-4); queda
  como pendiente de esa spec y no bloquea esta.

### 4.7 El portal

**Recorrido de ticket (Sam, 2026-12-01, segunda indicación).** Textual: «al abrir les tiene que abrir como
si estuvieran enviando un ticket […] automáticamente le asigna un número de ticket […] y le dice: "Este es
tu número de ticket, vamos a estar atendiendo tu caso y te vamos a estar contestando pronto" […] que él
pueda darle seguimiento a sus tickets». Lo que hacen las mesas de ayuda y se adopta aquí: formulario corto
con pistas en cada campo, decir que lo lee una persona, confirmación inmediata con el número y con lo que
sigue, y una lista propia con número, título, estado y último movimiento.

1. **Mis casos.** La entrada de Soporte es la lista, con «Crear un caso» como acción principal.
2. **Nuevo caso.** Pantalla propia, no una caja de chat: «¿Sobre qué es?» (tipo), título, envío opcional,
   «¿Qué pasó?» y pruebas. Bajo el encabezado: «Lo lee una persona de nuestro equipo.»
3. **Confirmación.** Pantalla de éxito con el número en grande: «Recibimos tu caso. Este es tu número de
   caso: `RC-AAAA-NNN`», y «Qué sigue»: el equipo ya lo tiene, se responde en el mismo caso en horario de
   oficina y se avisa cuando haya respuesta. Acciones: «Ver mi caso» y «Volver a mis casos». No promete un
   plazo en horas mientras Sam no fije uno (D-2).
4. **Acuse dentro del caso.** El mismo texto queda como primer mensaje del equipo en el hilo, escrito por el
   sistema (autor «DTD Cargo»), para que el cliente lo encuentre al volver. No sale a Chatwoot como mensaje
   del cliente ni cuenta como respuesta humana. El texto es fijo dentro de la función de la base: quien
   llama no lo puede cambiar, para que nadie deje palabras propias a nombre de DTD Cargo.
5. **Seguimiento.** El detalle muestra una línea de avance (Recibido → En revisión → Cerrado) y el hilo.

**Estado que ve el cliente** (derivado, sin columna nueva):

| Etiqueta | Cuándo |
|---|---|
| Recibido | Hilo abierto y el equipo todavía no ha respondido |
| En revisión | Hilo abierto o pendiente, y el último mensaje es del cliente después de una respuesta, o Chatwoot lo tiene en pendiente |
| Te respondimos | El último mensaje es del equipo y el caso sigue abierto |
| Cerrado | Hilo resuelto |

**Nombres.** La palabra visible para el cliente y para el equipo queda pendiente de Sam (D-1): «Casos»,
«Tickets» o «Casos (tickets)». Mientras tanto la interfaz usa «caso» y el aviso dice «casos (tickets)». El
cambio de nombre en Chatwoot (bandeja «Conversaciones del portal», idioma propio) se coordina con la
SDD-0707, que ya gobierna ese barrido.

Una sola columna, con el orden: aviso, casos, crear.

- **Aviso fijo arriba:** «Soporte funciona por casos: cuéntanos el problema, adjunta las pruebas y te
  respondemos aquí. Si prefieres conversar, escríbenos por WhatsApp.» con el enlace de WhatsApp de `CONTACT`.
  Es información del canal, no una llamada a comprar.
- **Tus casos:** lista con número, título, estado y fecha del último movimiento; los abiertos primero.
- **Crear un caso:** título, tipo, embarque (opcional), descripción y archivos. Al enviar, muestra el número.
- **Detalle del caso:** el hilo (mensajes y archivos de ambos lados), la caja de respuesta con adjuntar y,
  si está cerrado, la nota de los 7 días o el botón de caso nuevo.
- **Conversaciones anteriores:** el hilo viejo del chat, plegado y sin caja de envío (S-8). No aparece si el
  cliente nunca escribió.

Políticas que aplican: FRM-01 y ERR-01 (formulario y errores), PRG-01 (progreso de la subida), LOD-01,
A11Y-01, MP-01 (no perder el borrador: SDD-0599, un reintento no duplica el caso ni los archivos). Antes de
la UI: `BRAND.md` y `/ui-check`.

**Lectura acotada del historial (corrección de PR C #871).** El detalle abre los 50 mensajes
más recientes en orden cronológico. Cada lectura pide hasta 51 filas (una es testigo de más
historial); «Ver mensajes anteriores» usa un cursor estricto `(sent_at, id)` y «Ver mensajes
recientes» vuelve al tramo actual. El ID desempata fechas iguales, sin redondear los
microsegundos. Cada navegación vuelve a comprobar el caso contra la sesión. Un error de
metadatos conserva todos los mensajes del tramo, incluido uno de solo archivo, con un aviso
y «Volver a cargar»; no presenta nombres ni enlaces sin consultar sus filas. Los mensajes
sin texto cuyos archivos siguen registrándose conservan su lugar con un estado pendiente.

### 4.8 Con el interruptor apagado

`soporte_casos` apagado: todo queda como hoy (chat abierto, casos sin hilo, nota de adjunto de la 0586).
Encendido exige `chatwoot_portal` encendido; si este se apaga, los casos se siguen creando y guardando en
Studio y la cola los manda al volver (E10-D40).

Al encender, `portal_post_message` rechaza mensajes nuevos al hilo sin caso con un código que el portal
traduce a «Ahora Soporte funciona por casos».

### 4.9 Conservación (S-4)

El cron `chatwoot-reintentos` borra del depósito los archivos con más de 12 meses y sella `purged_at`. El
mensaje queda, con la marca «Archivo vencido». Borrar el hilo o la ficha del cliente borra sus archivos:
filas por cascada y objetos por la misma purga (que también barre huérfanos). La copia que guarda Chatwoot en
su propio almacenamiento no la borra esta spec (NV-5).

## 5. Datos personales

Pasa por `.claude/skills/revisar-datos-ve/SKILL.md` antes de pedir el encendido. Puntos ya previstos:

- Fotos y videos pueden mostrar personas, direcciones y documentos: depósito privado, enlaces de 5 minutos,
  sin URL pública.
- Minimización: se quitan los metadatos de ubicación de las fotos que `sharp` puede reescribir.
- Supresión: 12 meses, y antes si se borra el hilo o la ficha.
- A Chatwoot (VPS propio) viajan los archivos que el cliente adjunta. No sale nada a terceros.
- En los logs, solo códigos: ni nombres de archivo, ni rutas, ni texto.
- Los adjuntos gobernados de la SDD-0224 (gastos, con antivirus y copia inmutable) son otro régimen: este
  depósito no guarda soportes contables. Si la revisión de datos exige antivirus, se conecta el mismo
  proveedor de la 0224 detrás del interruptor (NV-7).

## 6. No verificado (se mide antes de construir cada pieza)

| # | Qué | Cómo se mide |
|---|---|---|
| NV-1 | Que la API de cuenta acepte `incoming` con `attachments[]` por `multipart` y conserve el `source_id` | Prueba contra el Chatwoot de prueba |
| NV-2 | El tope de subida de Chatwoot (se cree que es 40 MB por defecto). Si es menor que 50 MB, o se sube ese tope en el VPS o el video baja a 40 MB: lo decide Sam | Configuración de la instancia |
| NV-3 | Forma del adjunto en el webhook y en la API (`data_url`, `file_type`, `file_size`) y si la URL exige sesión | Carga real de un `message_created` con adjunto |
| NV-4 | Si `sharp` de este build lee HEIC para quitarle metadatos | Prueba unitaria con un HEIC |
| NV-5 | Cómo borrar en Chatwoot los adjuntos a los 12 meses | API de cuenta; si no hay, tarea de mantenimiento del VPS |
| NV-6 | Si la app móvil pinta el chat del portal | Lectura de `app/m` |
| NV-7 | Si la revisión de datos exige antivirus para este depósito | Skill `revisar-datos-ve` |
| NV-8 | Que el atributo personalizado de conversación se pueda fijar al crearla por la API | Prueba contra el Chatwoot de prueba |

### Decisiones abiertas de Sam

| # | Qué | Recomendación |
|---|---|---|
| D-1 | La palabra: «Casos», «Tickets» o «Casos (tickets)» | «Casos» en títulos y botones, con «(tickets)» solo en el aviso de entrada |
| D-2 | Si la confirmación promete un plazo de respuesta, y cuál | Prometer «en horario de oficina», sin horas, hasta medir cuánto se tarda |
| D-3 | Si el acuse y las respuestas también avisan por correo, además del aviso del portal | Sí al acuse con el número; es un correo transaccional, no publicidad |

### Medido

- NV-4: el `sharp` de este build no lee HEIC ni HEIF (solo AVIF entre los formatos HEIF), así que esas
  fotos se guardan con sus metadatos. Medido con lo que declara el build y una cabecera HEIC, no con una foto
  real de iPhone (PR C). Queda como riesgo aceptado hasta que la revisión de datos (§5) diga otra cosa.
- NV-1, NV-3 y NV-8, por lectura del código público de Chatwoot v4.20.1 (PR D; falta el smoke): la API de
  mensajes acepta `attachments[]` por multipart junto con `source_id` (hasta 15 adjuntos); el adjunto trae
  `id`, `file_type`, `data_url` (enlace firmado del mismo host, sin sesión), `file_size` y `extension`, sin
  nombre de archivo; la conversación acepta `custom_attributes` al crearla.
- NV-2: el tope de 40 MB de Chatwoot aplica solo al widget web, no a la bandeja API; el tope real lo pone el
  proxy del VPS. Sigue abierto hasta medirlo.
- **Riesgo nuevo (PR D):** si la bandeja del portal tiene «lock to single conversation», Chatwoot devuelve la
  conversación existente del contacto en vez de crear otra, y el segundo caso de un cliente no saldría. Se
  comprueba en el VPS antes de encender.
- Macro «Cerrar caso» (PR E, leído en el código de Chatwoot v4.20.1): todo mensaje saliente pasa por Liquid y
  `conversation.custom_attribute.caso` está disponible, así que el cierre lleva el código. La macro global
  pide token de administrador y aparece en todas las bandejas (WhatsApp e Instagram incluidas): el equipo la
  usa solo en la del portal.
- **NV-2, parte del panel:** con la configuración de fábrica (`MAXIMUM_FILE_UPLOAD_SIZE`), el panel de
  Chatwoot no deja que el agente adjunte más de 40 MB. Para cumplir S-3 en el sentido equipo → cliente hay
  que subir ese tope en el VPS; si no, el video del equipo queda en 40 MB. Lo decide Sam.
- Encender por cliente no es posible: el interruptor es por tenant (PR E propone el tenant de prueba y una
  ventana controlada en producción).
- Migración del puente: `0576` (la `0575` la tiene la SDD-0687 en otra rama).
- NV-6: la app móvil no usa este chat (ninguna referencia a los mensajes ni a los casos del portal fuera de
  `app/portal`, `lib/portal`, `app/studio` y `lib/studio`).
- Chatwoot corre `v4.20.1-ce` con almacenamiento local (`infra/chatwoot/compose.yml`); el tope de subida no
  está fijado en el repo, así que NV-2 se mide en la instancia.

## 7. Partición

Sam pidió los dos sentidos juntos (S-5): el cliente los recibe juntos, porque el interruptor se enciende una
sola vez. En ingeniería se parte en PR en serie, todas con el interruptor apagado:

| PR | Contenido | Migración | Carril |
|---|---|---|---|
| A | Esta spec | No | Rápido |
| B | Base: título, `claim_id`, `resolved_at`, índice, tabla y depósito de archivos, interruptor, RPC de crear caso y de responder, regla de los 7 días; contratos SQL | Sí | Revisión previa |
| C | Portal: casos, formulario, detalle, subida firmada, validación y metadatos, historial de solo lectura | No | Revisión previa |
| D | Puente: ida con archivos, vuelta con archivos, nota por motivo, conciliación, purga de 12 meses | Sí, si `tomar` y `respuesta` cambian de firma | Revisión previa |
| E | Macro «Cerrar caso», runbook de encendido y guion de smokes | No | Revisión previa (integración) |

La migración en producción y encender `soporte_casos` piden el OK nominal de Sam, cada uno.

### Cierre del registro de la PR B

La 0574 quedó aplicada el 16 de diciembre de 2026 a las 15:25:58 UTC y la PR
#865 se integró a las 15:26:06 UTC. La versión del ledger es
`20261216152558`. La identidad exacta del archivo es MD5
`c4d54fb225d3271ccd9051d7b25cffbf` y 62.072 bytes. La lectura del cierre devolvió
una fila. El encendido de `soporte_casos` conserva sus condiciones de la PR E.

[Registro de verificación del sello 0574](../../../.agents/handoffs/0719-sello-0574-20261216.md).

## 8. Aceptación

1. Con `soporte_casos` apagado, ninguna pantalla ni respuesta cambia respecto de `main`.
2. El cliente crea un caso con título y recibe su número; un reintento del mismo envío no crea otro (SDD-0599).
3. El caso aparece en Chatwoot como conversación propia, con número y título, sin datos de contacto.
4. Un cliente con dos casos abiertos tiene dos conversaciones; los mensajes no se cruzan.
5. El cliente adjunta 5 fotos, o un PDF, o un video de 50 MB, y el agente los ve en Chatwoot.
6. El agente adjunta una foto, un PDF o un video y el cliente los ve en el caso.
7. Un archivo no permitido o más pesado que el tope no entra, y cada lado se entera del motivo.
8. Un archivo de otro cliente no se puede leer ni adjuntar: ni adivinando la ruta ni cambiando el id del hilo.
9. Una foto JPEG subida con ubicación GPS queda guardada sin ella.
10. «Resolver» o la macro «Cerrar caso (portal)» dejan el caso «Cerrado» en el portal, y el cliente recibe el
    mensaje de cierre con su número; en una conversación de WhatsApp la macro solo resuelve. Si el cliente
    acababa de reabrir y su mensaje no ha llegado a Chatwoot, el caso no se cierra ni recibe el cierre.
11. El cliente responde al día 6 y el caso se reabre en los dos lados; al día 8 no entra y se le ofrece un caso nuevo.
12. El equipo cierra otra vez un caso reabierto, sin límite.
13. El chat viejo se ve y no acepta mensajes.
14. Un archivo de más de 12 meses desaparece del depósito y el mensaje muestra «Archivo vencido».
15. Con Chatwoot caído, el caso y sus archivos quedan guardados y salen cuando vuelve.
16. `pnpm verify` en verde, con sus SKIP declarados.

## 9. Allowlist

Solo estas rutas cambian. Cualquier otra se agrega aquí antes de tocarla.

- `docs/specs/0719-soporte-casos-con-archivos/**`, `docs/specs/README.md` (índice generado)
- `docs/runbooks/chatwoot-portal-encendido.md`
- `supabase/migrations/` (las de esta spec), `supabase/tests/` (sus contratos), `supabase/desarmes/` (su desarme)
- `app/portal/(app)/soporte/**`, `app/portal/(app)/reclamos/**`, `app/portal/(app)/mensajes/**`
- `app/portal/_components/PortalChatLive*`
- `lib/portal/portal-claims.ts`, `lib/portal/portal-conversation-queries.ts`, `lib/portal/soporte-casos/**` (nuevo)
- `lib/studio/reclamos/claims-types.ts`, `lib/studio/reclamos/claim-evidence.ts`
- `lib/studio/chatwoot/portal.ts`, `portal-manejadores.ts`, `portal-conciliar.ts`, `router-api.ts`, `purga.ts`, `adjuntos.ts` (nuevo)
- `app/api/chatwoot/webhook/route.ts`, `app/api/cron/chatwoot-reintentos/route.ts`
- `lib/studio/feature-flags*` (catálogo del interruptor)
- `app/studio/(app)/admin/feature-flags/_components/FeatureFlagsClient.tsx` y sus pruebas (`efecto-base.test.tsx`,
  `feature-flags-catalog.test.ts`): la tarjeta del interruptor dice qué cambia (PR B, revisión de la #865)
- `supabase/migrations/0576_soporte_casos_puente.sql`, `supabase/tests/0576_soporte_casos_puente.test.sql`,
  `supabase/tests/0576_soporte_casos_puente_carrera.test.sql` y
  `lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts` (PR D, purga concurrente)
- `supabase/migrations-baseline.json` (la espera de la migración y su retiro)
- `supabase/migrations.lock.json` (sello de la 0574)
- `supabase/pending-migration-symbol-declarations.json` (el gate de símbolos lo exige, PR C)
- Los handoffs de cada PR: `.agents/handoffs/0719-*.md`
- `scripts/chatwoot/` (macro «Cerrar caso (portal)»)
- Las pruebas vecinas de cada archivo y `.agents/handoffs/0719-soporte-casos-con-archivos.md`

## 10. Riesgos

- **El índice único de hilos** se rehace: es la pieza que más toca lo existente. La migración lo cambia en una
  sola transacción y su contrato prueba los dos casos (un hilo sin caso por cliente; varios con caso).
- **Videos y memoria:** el envío a Chatwoot lee el archivo completo. Se manda de a un mensaje por hilo, como
  hoy, y el cron limita cuántos con video toma por corrida.
- **Descargar de Chatwoot** es traer contenido de afuera: origen fijo, tope de bytes y tipo real.
- **Dos estados** (el del hilo y el económico del reclamo) pueden confundir: el portal muestra el del hilo como
  principal y el económico solo cuando existe.
