# Runbook · Encender `chatwoot_portal` (SDD-0586 paso 10.5): prueba de punta a punta y producción

> **Para producción, el guion vigente es [`chatwoot-portal-p4-puertas.md`](chatwoot-portal-p4-puertas.md)** (2026-11-08): las cinco puertas de la carga P4. Sam eligió esperar la carga, y el camino corto queda como anexo. Este documento queda para la punta a punta en prueba y como referencia de los comandos del flag y de la cola.
>
> **Soporte por casos con archivos ([SDD-0719](../specs/0719-soporte-casos-con-archivos/spec.md)):** el encendido de `soporte_casos` está en [§8](#8--sdd-0719-encender-soporte_casos) y su guion de smokes en [§9](#9--sdd-0719-guion-de-smokes). Se apoya en el puente de este documento, que tiene que estar encendido.
>
> **Preparado y NO corrido.** Lo armó el Worker de la 10.5 el 2026-11-08, por pedido del Director General, comunicado por el Subdirector de Chatwoot. El orden del DG es: (1) publicar la web; (2) **encender `chatwoot_portal`**, primero en prueba con la punta a punta y después en producción; (3) la 0518. Este documento es el paso (2). **No enciende nada:** lo corre el DG. La web nueva ya está publicada en prueba y en producción desde ~04:20Z del 2026-11-08 (dato del Subdirector).
>
> **El OK de hoy para encender.** La fila 10.5 del checklist de la 0582 pide «Migración, bandeja y variables, y flag `chatwoot_portal`: un OK nominal de Sam cada uno». El del flag está dado, así (comunicado por el Subdirector):
>
> - A eso de las 04:15Z del 2026-11-08, el DG preguntó «¿para qué es el OK?» en un selector con cuatro opciones: «Encender el portal», «Publicar la web», «Aplicar la 0518» y «Solo enterado».
> - **Sam no marcó ninguna.** Respondió con texto libre: «Tú decides cuál va primero. O decide si las tres van al mismo tiempo o cuál va primero, o aplica las tres.»
> - El DG lo leyó como OK para las tres y fijó el orden: (1) publicar la web; (2) encender `chatwoot_portal`, primero en prueba y después en producción; (3) la 0518.
>
> Ese OK cubre encender el flag, en prueba y en producción. **En producción, además, espera a la 1c-1 y a la 1c-1b** (§0, decisión del DG).
>
> **Escrituras en la base, según el DG** (comunicado por el Subdirector):
>
> - **En prueba**, el corte (§2) y el atascado forzado del paso 9 (§3) **entran en el OK de encender en prueba**. El `update` del flag por SQL sigue como alternativa al panel.
> - **En producción**, ninguna escritura en la base entra en ese OK. El corte, o P4, va con su propio OK nominal (§1 y §4). **El flag se enciende y se apaga solo desde el panel. El `update` por SQL en producción queda ⛔ y pide su propio OK nominal de Sam.**
>
> Cada paso marcado **⛔ FUERA DEL OK DE HOY** pide un OK nominal de Sam aparte.

## 0 · Condiciones previas (todas, en cada entorno, antes de encender)

| Condición | Estado el 2026-11-08 (T1 a T4, la 1c-1 y la 1c-1b: el 2026-11-11) | Cómo se comprueba |
|---|---|---|
| La 0519 aplicada | ✅ en prueba y en producción (cierre en la #435) | Ledger: `name = '0519_chatwoot_portal'` |
| La 0520 aplicada | ✅ en prueba y en producción (cierre en la #437) | Ledger: `name = '0520_chatwoot_portal_vuelta'` |
| **T1 a T4 en `main` y publicados en producción** (E10-D42): la línea de Soporte del portal y el `/privacidad` nuevo con su fecha | ✅ **verificado:** entraron a `main` en el tren #441 (`146d5ea5e`). `https://dtdcargo.com/privacidad` muestra «8 de noviembre de 2026», la fecha de T4, medido por el Subdirector el 2026-11-11 | Se mira en la web publicada: Soporte del portal muestra T1, y `/privacidad` muestra T2, T3 y la fecha de T4 |
| La vía del atascado publicada (1b, #434): la tarjeta «Portal → Chatwoot» con «Reintentar los atascados» | ✅ publicada en los dos entornos (~04:20Z) | La tarjeta aparece en `/studio/bandeja` para un admin, con la bandeja configurada |
| La web nueva publicada en el entorno | ✅ en prueba y en producción desde ~04:20Z (dato del Subdirector) | La imagen que corre incluye `efd7e70f6` o posterior |
| **Solo producción: la 1c-1 (Studio en solo lectura, E10-D41) fusionada y publicada en producción** | ✅ **verificado:** la #440 entró a `main` en el tren #441 (`146d5ea5e`). El DG midió en el VPS, el 2026-11-11, que la web de producción corre la revisión `2e2ddeb34` exacta, que la incluye | La imagen de producción incluye el merge de la 1c-1. Con el flag encendido, un hilo del portal en Conversaciones de Studio muestra «Este hilo del portal se responde desde la Bandeja de Chatwoot.» y no tiene caja de respuesta |
| **Solo producción: la 1c-1b (el hilo borrado) fusionada y publicada en producción** | ✅ **verificado:** la #451 entró a `main` en el tren #452 (`2e2ddeb34`). El DG midió en el VPS, el 2026-11-11, que la web de producción corre esa revisión exacta | La imagen de producción incluye el merge de la 1c-1b. `setStatusAction` sobre un hilo borrado da «Conversación no encontrada.» y no escribe: el `update` lleva `deleted_at is null`. Antes, en un hilo del portal borrado, la traba de la 1c-1 no corría |

**Sin T1 a T4 publicados en producción, el flag no se enciende en producción.** En prueba se pueden publicar antes, con la misma PR.

**Sin la 1c-1 y la 1c-1b fusionadas y publicadas en producción, el flag tampoco se enciende en producción** (decisión del DG del 2026-11-08, comunicada por el Subdirector). En prueba, la punta a punta se hace antes, sin esperarlas.

**La bandeja y las variables, antes del flag, en cada entorno.** Desde la 1c-2 (decisión del DG del 2026-11-08, opción b), Studio deja un hilo del portal en solo lectura **con el flag encendido aunque falte la configuración**, y la guarda de la 0521 traba en la base los salientes y el cambio de estado. Si se enciende el flag sin `CHATWOOT_INBOX_PORTAL_ID` y el resto de §1, nadie puede responder un hilo del portal: ni Studio ni Chatwoot, que no recibe nada. Se arregla configurando, o apagando el flag (§5).

**La 0521 (la 1c-2) se aplica antes de fusionar su PR** (migrate-first, decisión del DG del 2026-11-08): primero en prueba y después en producción, cada una con su OK nominal de Sam. No es condición para encender: sin ella, Studio y la base hacen lo de la 1c-1, y el estado y la conciliación esperan.

### Lo que la 10.5 todavía no hace en `main` (I)

Son las piezas de la 1c (§10.5.16). Por decisión del DG, la 1c-1 es condición para producción, y la 1c-2, la 1c-3 y la 1c-4 no lo son:

- **Studio no queda en solo lectura** (E10-D41, la 1c-1). Hasta que la 1c-1 esté publicada, con el flag encendido, Conversaciones de Studio todavía deja responder un hilo del portal. Esa respuesta le llega al cliente, pero **no a Chatwoot**: el agente no la ve. Por eso en producción no se enciende antes. **En prueba, durante la punta a punta, el equipo responde los hilos del portal solo desde la Bandeja.**
- **Sin tarjeta del CRM** para los mensajes del portal (`entrarPortal`, E10-D36 y E10-D22). Los hilos del portal no entran a los embudos.
- **Sin estado** (E10-D39). Resolver en Chatwoot no cambia el estado del hilo en Studio.
- **Sin conciliación** (E10-D40, punto 5). Chatwoot no reintenta los webhooks de cuenta: si Studio está caído cuando un agente responde, esa respuesta no llega al portal y nada la recupera. Solo se reintenta lo que llegó y falló (0504). El aviso de rezago cubre solo la ida.
- **Sin modo de respaldo** (E10-D40, punto 4). Al apagar el flag, lo que el equipo responda desde Studio no sale a Chatwoot cuando se vuelva a encender.

## 1 · Qué hace falta en cada entorno

| Pieza | Prueba (`dtd-cargo-staging`, cuenta 2 de Chatwoot) | Producción (`dtd-cargo`, cuenta 1) | ⛔ |
|---|---|---|---|
| **La bandeja «Conversaciones del portal»** en Chatwoot: canal API, **sin `webhook_url`**, sin saludo, sin asignación automática y sin encuesta (§10.5.9, puerta 3). Miembros: el usuario de servicio de E10 (el del `CHATWOOT_ROUTER_TOKEN`) y solo agentes del equipo de Venezuela, nunca usuarios de China (E10-D36) | Se crea en la cuenta 2 | Se crea en la cuenta 1 | **⛔ FUERA DEL OK DE HOY** en los dos: es un cambio en el Chatwoot vivo (las dos cuentas viven en la misma instancia) |
| **Las variables de la web** (§10.5.8): `CHATWOOT_INBOX_PORTAL_ID` (vacía da `omitido: "sin_configurar"`), `CHATWOOT_ROUTER_TOKEN`, `CHATWOOT_ACCOUNT_ID`, `CHATWOOT_TENANT_ID` y `CHATWOOT_URL` | La cuenta 2, su usuario de servicio y el tenant de prueba | La cuenta 1 | **⛔ FUERA DEL OK DE HOY:** poner las variables en el VPS y **recrear el contenedor de la web** |
| **El webhook de cuenta** a la URL pública de Studio, terminado en `/api/chatwoot/webhook`, con `message_created` | A `https://prueba.dtdcargo.com/api/chatwoot/webhook`, con la ruta abierta en el borde de prueba (autorizada por Sam el 2026-11-03; la abre el DG) | El de E2, que ya existe | Crearlo o tocarlo es **⛔ FUERA DEL OK DE HOY**. Mirarlo, no: la salud lo mide sola (§3, paso 2) |
| **El corte** en `chatwoot_portal_estado`: sin corte, la cola no manda nada | El corte de §2, en la base de prueba | Lo fija la carga P4 (§10.5.10) | Ver la nota debajo |
| **La carga P4** (las conversaciones que ya existen, también las archivadas) | No hace falta para la punta a punta: basta el corte | Decidida por Sam (decisión 6 b), pero **su código (PR 2) no está escrito** | **⛔ FUERA DEL OK DE HOY** |
| **El panel de Chatwoot dentro de prueba** | **No hace falta:** en prueba el agente responde directo en la cuenta 2 de Chatwoot. El panel embebido pide agregar `https://prueba.dtdcargo.com` a `CHATWOOT_FRAME_ANCESTORS`, y eso obliga a recrear `rails` (`chatwoot-bandeja.md`, «El panel dentro de prueba»): `docker restart` no toma la variable. Si algún día se hace, con el compose del VPS y solo ese servicio: `cd /srv/chatwoot && docker compose -f compose.yml up -d --no-deps --force-recreate rails`. **Nunca `compose up` a secas** | No aplica | Recrear `rails` es **⛔ FUERA DEL OK DE HOY** |

**Antes de la punta a punta en prueba: tres pasos, cada uno ⛔ con su OK de Sam.** Lo midió el DG en la punta a punta del 2026-11-08 (evidencia en `/srv/ops/evidencias/portal-prueba-encendido-20261108T132606Z`, comunicada por el Subdirector):

1. **Reactivar la cuenta 2 de Chatwoot.** Estaba suspendida desde el 2026-11-03, y con la cuenta suspendida el envío de la ida da `contacto_no_autorizado` (401).
2. **Crear el webhook de la cuenta 2**, que no existía, hacia `https://prueba.dtdcargo.com/api/chatwoot/webhook` y con `message_created`. Se crea con el secreto del `.env` de prueba, leído en el VPS y **sin imprimirlo** ni pegarlo en el chat ni en el repo.
3. **Reabrir la ruta del borde** `/srv/edge/traefik/dynamic/prueba-chatwoot-webhook.yml`, que se cerró el 2026-11-04.

**Al terminar se cierra todo, en el orden inverso:** se quita la ruta del borde, se borra el webhook de la cuenta 2 y la cuenta 2 vuelve a quedar suspendida. Cada paso queda en la evidencia.

**El corte sin P4 en producción es una decisión, no un paso técnico (I).** Si se fija `corte = now()` sin cargar P4, desde ese momento la cola manda lo nuevo. Pero los 24 hilos y 73 mensajes contados el 2026-11-07 no quedan en Chatwoot, y Sam eligió cargarlos todos, archivados incluidos (decisión 6 b). Además, fijar el corte en producción es escribir en la base. Va con su OK nominal y con la decisión de esperar o no a P4.

## 2 · Comandos (los corre el DG)

**Contenedores de la base:** `dtd-cargo-staging-db-1` (prueba, confirmado con `docker ps` el 2026-11-08) y `dtd-cargo-db-1` (producción). El tenant de cada entorno es el de `CHATWOOT_TENANT_ID` de su web.

**`psql -U postgres` es el superusuario de la base, no `service_role`.** Puede leer y escribir las tablas y las funciones que son solo de `service_role`, y no pasa por la RLS ni por la auditoría de la app.

**El corte. ESCRITURA en la base.** Primero se lee:

```sql
-- Lectura: ¿el tenant ya tiene corte?
select tenant_id, corte, updated_at from public.chatwoot_portal_estado where tenant_id = '<tenant>';
```

Si ya hay corte, se anota y **no se toca**: moverlo cambia qué mensajes salen. Si no hay, se fija sin pisar uno que exista:

```sql
-- ESCRITURA: fija el corte del tenant (la cola manda los mensajes del cliente desde esta hora).
-- Si ya hay un corte, no lo mueve: el where del do update lo deja como está.
insert into public.chatwoot_portal_estado (tenant_id, corte)
values ('<tenant>', pg_catalog.now())
on conflict (tenant_id) do update set corte = excluded.corte, updated_at = pg_catalog.now()
  where public.chatwoot_portal_estado.corte is null
returning tenant_id, corte;
```

Si no devuelve ninguna fila, el corte ya existía y quedó igual.

**Encender el flag**, por tenant. **Se usa el panel:** Studio → Admin → Feature flags → «Conversaciones del portal en Chatwoot», con una sesión de **platform admin** de ese tenant. La policy `feature_flags_platform_admin_update` (0355) no deja hacerlo a un admin común. El panel escribe por la vía D1 (`executeD1Operation`, `feature_flag.toggle`) y **deja la auditoría**: quién, cuándo y el valor.

**En producción, el flag se enciende y se apaga solo desde el panel. El `update` por SQL en producción queda ⛔ y pide su propio OK nominal de Sam.**

**En prueba**, si el panel no se puede usar, sigue permitido por SQL. **Es ESCRITURA**, con el superusuario, y **se salta la auditoría D1**. Se anota en la evidencia quién la corrió y a qué hora:

```sql
-- ESCRITURA, sin auditoría D1. En prueba: solo si el panel no se puede usar.
-- En producción: ⛔ con su propio OK nominal de Sam.
update public.feature_flags set enabled = true, updated_at = pg_catalog.now()
where tenant_id = '<tenant>' and key = 'chatwoot_portal'
returning tenant_id, key, enabled, updated_at;
```

Tiene que devolver una fila. Si no devuelve ninguna, el tenant no tiene la fila del flag y no se encendió nada.

**Apagarlo** es el mismo interruptor del panel. Por SQL es el mismo `update` con `false`, con las mismas reglas: en prueba como alternativa, en producción ⛔ con su propio OK nominal de Sam.

**Comprobar el flag** (solo lectura; el flag no tiene caché, así que rige en el próximo request y en la próxima corrida del cron):

```sql
select tenant_id, enabled, updated_at from public.feature_flags where key = 'chatwoot_portal';
```

**Conteos** (solo lectura, sin texto ni nombres: ids, estados y números):

```sql
begin transaction read only;
-- La cola de la ida, por estado.
select estado, count(*) as filas, max(intentos) as max_intentos
from public.chatwoot_portal_salida where tenant_id = '<tenant>' group by estado order by estado;
-- Los vínculos.
select (select count(*) from public.chatwoot_portal_contactos where tenant_id = '<tenant>') as contactos,
       (select count(*) from public.chatwoot_portal_hilos where tenant_id = '<tenant>') as hilos,
       (select count(*) from public.chatwoot_conversations
          where tenant_id = '<tenant>' and inbox_id = <CHATWOOT_INBOX_PORTAL_ID>) as conversaciones_portal,
       (select corte from public.chatwoot_portal_estado where tenant_id = '<tenant>') as corte;
-- Lo que no llegó (el aviso de E10-D40): mensajes con más de 15 min sin llegar y atascados.
select * from public.chatwoot_portal_rezagados('<tenant>');
rollback;
```

`chatwoot_portal_rezagados` es solo de `service_role`. Con `psql -U postgres`, el superusuario, se puede llamar.

**Leer estos conteos en producción va con su propio OK.** Son solo números, pero leen la base de producción. El OK de ~04:15Z cubre encender, no leer. Pide un OK nominal de Sam que nombre estas consultas de §2: el flag, la cola por estado, los vínculos con el corte, y `chatwoot_portal_rezagados`. Ese OK no cubre otros conteos. En prueba se corren sin datos reales (§3).

## 3 · Prueba de punta a punta en prueba (cuenta 2, sin datos reales)

**Antes:** las condiciones de §0, salvo T1 a T4 en producción, y las piezas de §1 en prueba, cada una con su OK. El cliente de prueba es uno del tenant de prueba, con correo `example.test`. El agente es uno de los usuarios 4 o 5 de la cuenta 2, vinculado en Bandeja › Vínculos.

**Cómo se llega a prueba. La lista de IP no se toca.** El 2026-11-08, con `prueba-sha-efd7e70f6`, el smoke de la puerta de `desplegar-prueba.sh` dio **403 en todo desde el VPS**, y ya pasaba con la imagen anterior (dato del Subdirector). Es la lista de IP: por DNS, `curl` sale del VPS por IPv6, y esa dirección no está en la lista. **`entorno-prueba.md` §2.1 está desactualizado en este punto:** dice que desde el VPS el 403 no se puede ver, porque todo entra como `172.18.0.1` o `217.216.54.70`. Eso vale por IPv4, no por IPv6. Lo medido en este entorno, según las notas del DG:

- **Desde el VPS por DNS, `curl` sale por IPv6 y da 403** en todo, incluido `/`. Por `127.0.0.1` también da 403. Con `curl -4` por `217.216.54.70`, o por la IP de Traefik en `dtd_edge`, da **401**, que es la puerta: entra.
- **La ruta del webhook (medido por el DG el 2026-11-08):** desde el VPS directo a Traefik da **403** en todo, también en `/api/chatwoot/webhook`. Por Cloudflare, un `POST` **sin firma** da **401**: es lo esperado, porque la ruta está abierta y la firma la rechaza Studio.
- **Para el navegador** (el cliente del portal y la Bandeja): Chrome desde la PC de Sam por un túnel, sin tocar ninguna lista.
  - El túnel: `ssh -N -L 127.0.0.1:<puerto>:<IP de Traefik en dtd_edge>:443 root@217.216.54.70`.
  - Chrome con un perfil aparte y `--host-resolver-rules="MAP prueba.dtdcargo.com 127.0.0.1:<puerto>,MAP supabase-prueba.dtdcargo.com 127.0.0.1:<puerto>"`.
  - Antes de abrir, por el túnel tiene que dar 401.
  - Pasar la puerta pide su clave: solo con el OK de Sam que nombre el host, en la sesión que la usa.
  - Al terminar se cierra el túnel.
- **Desde dentro, sin Traefik ni Cloudflare:**
  - `docker exec -i dtd-cargo-staging-web-1 node -`, con un `http.request` a `127.0.0.1:3000` y el `Host` de prueba;
  - el cron, desde su contenedor, con `http://web:3000/…`;
  - los conteos de §2, en `dtd-cargo-staging-db-1`.
  - Sirve para medir. No reemplaza el recorrido por el portal ni la Bandeja.
- **El webhook de la cuenta 2 hacia prueba** entra por la ruta que el DG abrió en el borde, `/srv/edge/traefik/dynamic/prueba-chatwoot-webhook.yml`. Lo que autorizó Sam, según `chatwoot-bandeja.md`: solo `/api/chatwoot/webhook` y solo `POST`, sin la clave y con la misma lista de IP. Se cierra borrándolo. Antes de la punta a punta, se comprueba que siga ahí (`ls`). Si no está, volver a abrirla es tocar el borde compartido: **⛔ FUERA DEL OK DE HOY**. La entrega firmada de Chatwoot a prueba ya pasó en la punta a punta de E2 (2026-11-04).

| # | Paso | Esperado | Cómo se mide |
|---|---|---|---|
| 1 | Conteos de §2, con el flag **apagado** | Todo en 0. Si ya hay un corte, se anota | SQL de §2 |
| 2 | Un admin abre `/studio/bandeja` | La salud no muestra ninguna alerta del webhook. La tarjeta «Portal → Chatwoot» dice «Apagado» | Pantalla |
| 3 | Fijar el corte (leerlo antes; es escritura en la base de prueba) y **encender el flag** en el tenant de prueba, **desde el panel** (en prueba, el SQL de §2 sigue como alternativa). Encender está cubierto por el OK de ~04:15Z: Sam respondió «Tú decides cuál va primero. O decide si las tres van al mismo tiempo o cuál va primero, o aplica las tres.», sin marcar ninguna opción (ver la cabecera) | El flag queda en `t`, con su auditoría D1. La tarjeta muestra los números (0 y 0) | SQL de §2 y pantalla |
| 4 | El cliente de prueba escribe en `/portal/soporte` | El mensaje aparece en el portal, sin error, como antes | Pantalla |
| 5 | En menos de un minuto (con `after()`; si no, en la próxima corrida del cron, cada 5 min) | **Llega a Chatwoot, en la bandeja del portal**, como mensaje entrante del contacto `dtd-portal:<uuid>`, con `source_id = dtd:<id del mensaje>`. La cola dice 1 `enviado`, y hay 1 contacto, 1 hilo y 1 conversación del portal | Pantalla de la Bandeja; el `source_id` se lee con la API de cuenta (abajo); SQL de §2 |
| 6 | El agente responde en la Bandeja | La respuesta **vuelve al portal** con su nombre (o «DTD Cargo» si no está vinculado) y su hora, y el cliente recibe el push. En Studio, `conversation_messages` tiene una fila saliente con `external_msg_id = chatwoot:<id>` | Portal y push; SQL: `count(*) where external_msg_id like 'chatwoot:%'` en el hilo, sin leer el texto |
| 7 | El agente responde con un adjunto | **Con `soporte_casos` apagado, o en un hilo sin caso (el chat viejo):** al portal llega el texto y en Chatwoot queda **una** nota privada por mensaje: «Este archivo no le llegó al cliente: el chat del portal solo lleva texto. Mándalo por WhatsApp o por correo.» (E10-D38, como siempre). **Con `soporte_casos` encendido, en la conversación de un caso (SDD-0719 §4.5):** una foto, un PDF o un video dentro del tope **le llega al cliente** en su caso, también sin texto (el push dice «Te enviamos un archivo»), y no queda nota. Solo un archivo que no se pudo entregar deja una nota privada, **una por archivo**, con su motivo: «Este archivo no le llegó al cliente: \<motivo\>. Los permitidos son fotos, PDF y video de hasta 50 MB.» El recorrido completo está en §9 | Bandeja y portal |
| 8 | El cliente escribe otra vez | Va a la misma conversación, en orden | Bandeja; la cola dice 2 `enviado` |
| 9 | **Destrabar** (en prueba): **se espera más de 15 min** desde el mensaje del paso 8 y se fuerza un atascado sobre él, con el SQL de abajo. `chatwoot_portal_rezagados` solo cuenta los mensajes con `sent_at` de más de 15 min. Si se fuerza antes, la tarjeta dice «Atascados: 0» y el botón queda deshabilitado. **El cron manda el aviso de rezago** a los admins del tenant de prueba: es lo esperado | La tarjeta muestra «Atascados: 1». **«Reintentar los atascados»** dice «Vuelven a la cola 1 mensaje(s)». En la próxima corrida del cron la fila vuelve a `enviado`, **sin duplicar** el mensaje en Chatwoot, porque busca antes su `source_id` | Tarjeta, SQL de §2 y la API de cuenta: el `source_id` aparece una sola vez |
| 10 | **La salud del webhook**, con sus cuatro alertas | Sin alertas en el estado normal (paso 2). Las cuatro (`webhook_falta`, `webhook_sin_mensajes`, `webhook_sin_ip_publica` y `webhook_no_medido`) están probadas en la PoC de Actions y en las pruebas unitarias. Provocarlas en prueba pide tocar el webhook de la cuenta 2 o las variables | Pantalla. **⛔ Provocarlas en prueba queda FUERA DEL OK DE HOY**: es un cambio en el Chatwoot vivo o en el VPS |
| 11 | **Apagar el flag** y que el cliente escriba | El portal sigue sin error, y el mensaje **no** sale a Chatwoot mientras siga apagado | Bandeja y SQL: la cola no cambia |
| 12 | Encender otra vez | El mensaje del paso 11 sale en la próxima corrida, porque es posterior al corte | Bandeja y SQL |
| 13 | El cron de prueba, disparado desde dentro de su contenedor (comando abajo) | `/api/cron/chatwoot-reintentos` da 200, con `portal` y `avisoPortal` sin errores. **En prueba se puede disparar; en producción no** (purga: N1 de la revisión de la #433) | Salida del comando |

**Forzar un atascado en prueba** (paso 9). **ESCRITURA** en la base de prueba, solo sobre la fila del mensaje sintético del paso 8 y con más de 15 min desde que se escribió:

```sql
-- ESCRITURA (prueba): marca atascado un mensaje que ya llegó.
update public.chatwoot_portal_salida
set estado = 'atascado', proximo_at = null, error = 'prueba_atascado', updated_at = pg_catalog.now()
where tenant_id = '<tenant de prueba>' and message_id = '<id del mensaje del paso 8>' and estado = 'enviado'
returning message_id, estado, updated_at;
```

Tiene que devolver exactamente una fila. Si no devuelve ninguna, el mensaje no estaba en `enviado` y no se tocó nada.

Así queda «atascado» un mensaje que ya llegó. La prueba consiste en que, al reintentarlo, verifique y **no** lo mande otra vez.

**Disparar el cron de prueba** (paso 13). Se corre dentro del contenedor del cron, que tiene `CRON_SECRET` en su entorno, igual que su crontab (`infra/dtd-cargo/cron/crontab`). La clave no pasa por el shell del host. La cabecera la escribe el `printf` interno de `sh` y `curl` la lee por stdin (`-H @-`), así que tampoco aparece en los argumentos que muestra `ps`. El nombre del contenedor sigue el patrón de compose de prueba; antes se confirma con `docker ps`:

```bash
docker exec dtd-cargo-staging-cron-1 sh -c 'printf "Authorization: Bearer %s\n" "$CRON_SECRET" | curl -fsS --max-time 290 -H @- http://web:3000/api/cron/chatwoot-reintentos'
```

**Leer el `source_id` sin el texto** (prueba). Se corre dentro del contenedor de la web, que ya tiene el token del usuario de servicio de la cuenta 2 en su entorno. El token no está en el shell del host, y así no aparece en `ps` ni en el historial. Se cambia solo `<n>`:

```bash
docker exec -i dtd-cargo-staging-web-1 node --input-type=module - <<'EOF'
const n = <n>; // número de la conversación de Chatwoot
const { CHATWOOT_URL, CHATWOOT_ACCOUNT_ID, CHATWOOT_ROUTER_TOKEN } = process.env;
const r = await fetch(`${CHATWOOT_URL}/api/v1/accounts/${CHATWOOT_ACCOUNT_ID}/conversations/${n}/messages`, {
  headers: { api_access_token: CHATWOOT_ROUTER_TOKEN },
});
if (!r.ok) throw new Error(`HTTP ${r.status}`);
for (const m of (await r.json()).payload) console.log(m.id, m.message_type, m.private, m.source_id);
EOF
```

**Al terminar** apagar el flag de prueba, si no se sigue usando, y cerrar lo de §1: quitar la ruta del borde, borrar el webhook de la cuenta 2 y suspender otra vez la cuenta 2. Revocar el token es el cierre completo de la cuenta 2, de `docs/runbooks/chatwoot-bandeja.md`.

## 4 · Producción

Solo después de:

1. la punta a punta de §3 aprobada por Sam («aprobado en prueba»);
2. T1 a T4 publicados en producción;
3. **la 1c-1 (Studio en solo lectura, la #440) y la 1c-1b (en un hilo borrado, `setStatusAction` da «no encontrada») fusionadas y publicadas en producción** (decisión del DG del 2026-11-08);
4. la bandeja de la cuenta 1, las variables y el contenedor recreado, cada uno **⛔ con su OK nominal**;
5. el corte, o P4, **⛔ con su OK nominal** y la decisión de §1.

Luego:

1. Conteos de §2 con el flag apagado, para tener la línea de base. **⛔ Con el OK nominal de los conteos en producción** (§2): el de encender no los cubre.
2. **Encender** en el tenant de producción y comprobarlo. **En producción, el flag se enciende y se apaga solo desde el panel**, con su auditoría D1. **El `update` por SQL en producción queda ⛔ y pide su propio OK nominal de Sam.** Encender está cubierto por el OK de ~04:15Z, siempre que se cumplan las condiciones de arriba: Sam respondió «Tú decides cuál va primero. O decide si las tres van al mismo tiempo o cuál va primero, o aplica las tres.», sin marcar ninguna opción (ver la cabecera).
3. **⛔ FUERA DEL OK DE HOY: el smoke con un cliente real.** Crea en la cuenta 1 de Chatwoot un contacto `dtd-portal:<uuid>` y una conversación con el nombre del cliente, y le manda un push al cliente. Pide un OK nominal de Sam que nombre al cliente y estas pantallas y roles:
   - **el cliente** (uno que Sam nombre, o Sam desde su propia cuenta de cliente si existe), en `/portal/soporte`: escribe un mensaje y después lee la respuesta, y recibe el push;
   - **un agente del equipo de Venezuela, miembro de la bandeja del portal en la cuenta 1**, en la Bandeja de Chatwoot: ve el mensaje en «Conversaciones del portal» y responde;
   - **un admin del tenant**, en `/studio/bandeja`: la tarjeta «Portal → Chatwoot» con sus números, y sin alertas del webhook;
   - **un usuario del equipo**, en `/studio/conversaciones`: el hilo del portal en solo lectura (la 1c-1).
4. **El cron no se dispara.** Se lee la próxima corrida programada en el log del contenedor del cron.
5. Conteos otra vez, **⛔ con el mismo OK nominal de los conteos** del paso 1.

## 5 · Vuelta atrás: apagar el flag

**Cómo:** el interruptor del panel, con su auditoría D1. Rige en el próximo request.
- **En producción, el flag se enciende y se apaga solo desde el panel. El `update` por SQL en producción queda ⛔ y pide su propio OK nominal de Sam.**
- **En prueba**, el `update … set enabled = false` de §2 sigue como alternativa si el panel no se puede usar. Es escritura y se salta la auditoría.

| Dónde | Qué deja de pasar | Qué queda |
|---|---|---|
| **Studio, la ida** | `enviarPortalPendientes` mira el flag y sale con `omitido: "apagado"` sin tomar nada, y `chatwoot_portal_tomar` tampoco devuelve filas con el flag apagado. `pedirEnvioPortal` **no** mira el flag: el portal sigue agendando el envío, pero no manda nada | Las filas de `chatwoot_portal_salida`, `chatwoot_portal_contactos`, `chatwoot_portal_hilos` y `chatwoot_portal_estado` (el corte), y las de `chatwoot_conversations` del portal, con su `client_id`. **No se borra nada.** Al encender otra vez, salen en orden los mensajes del cliente posteriores al corte que no llegaron, también los escritos mientras estuvo apagado |
| **Studio, la vuelta** | `responderAlPortal` no escribe ni avisa. Las respuestas en Chatwoot con el flag apagado **no llegan al portal**, y al encender otra vez no se recuperan (sin conciliación, 1c) | Las respuestas que ya llegaron siguen en `conversation_messages`: el cliente las ve en su hilo |
| **Studio, la Bandeja** | La tarjeta dice «Apagado» y no se puede reintentar. El aviso de rezago no sale | — |
| **Chatwoot** | Nada nuevo entra a la bandeja del portal | Los contactos `dtd-portal:<uuid>`, las conversaciones, los mensajes y las notas privadas que ya entraron. **No se borran** |
| **El portal** | Nada: el cliente sigue escribiendo y leyendo como siempre | Responder vuelve a ser desde Conversaciones de Studio |

**Apagar no es borrar.** Sacar la bandeja, los contactos o las conversaciones de Chatwoot sería otro paso, con su OK, y no está previsto.

## 6 · Resumen: lo que queda FUERA del OK de hoy

**Lo que SÍ cubre el OK de hoy:** encender el flag `chatwoot_portal`, en prueba y en producción. A eso de las 04:15Z del 2026-11-08, el DG preguntó «¿para qué es el OK?» en un selector («Encender el portal», «Publicar la web», «Aplicar la 0518» y «Solo enterado»). Sam no marcó ninguna opción y respondió con texto libre: «Tú decides cuál va primero. O decide si las tres van al mismo tiempo o cuál va primero, o aplica las tres.» El DG lo leyó como OK para las tres y fijó el orden: la web, el portal y la 0518 (comunicado por el Subdirector).
- Se enciende desde el panel.
- En prueba entran también las dos escrituras de la base de prueba: el corte y el atascado forzado del paso 9. El `update` del flag por SQL sigue como alternativa al panel.
- En producción, solo con las condiciones de §4, incluidas la 1c-1 y la 1c-1b publicadas, y sin escrituras en la base. **En producción, el flag se enciende y se apaga solo desde el panel. El `update` por SQL en producción queda ⛔ y pide su propio OK nominal de Sam.**

**Lo que queda fuera:**

1. **Crear la bandeja del portal** en el Chatwoot vivo: en la cuenta 2 para prueba y en la cuenta 1 para producción.
2. **Poner las variables en el VPS y recrear el contenedor de la web** (prueba y producción).
3. **Cargar P4.** Su código, la PR 2, no está escrito. En producción, el corte sin P4 es una decisión de Sam (§1).
4. **Recrear `rails`** para el panel de Chatwoot dentro de prueba. No hace falta: en prueba el agente responde directo en la cuenta 2.
5. **El smoke en producción con un cliente real** (§4, paso 3). Crea un contacto y una conversación con su nombre en la cuenta 1 y le manda un push. Pide un OK que nombre al cliente, las pantallas y los roles.
6. **Los conteos de §2 en producción.** Leen la base de producción. Piden un OK que nombre esas consultas.

Además, tocar el webhook de cuenta o provocar las alertas de la salud en prueba también es un cambio en el Chatwoot vivo o en el VPS, y queda fuera. Fijar el corte en producción es escribir en la base: va con su OK. Tampoco entran en el OK de hoy tocar la lista de IP de prueba (`ips-prueba.sh` o `cloudflare-private.yml`) ni reabrir la ruta del webhook de prueba en el borde: para llegar a prueba están el túnel y las mediciones desde dentro de §3.

## 7 · Evidencia que queda

| Dónde | Qué |
|---|---|
| SDD-0586 y su handoff | El OK literal de cada paso, la hora de encendido por entorno, los conteos antes y después, y el resultado de cada fila de §3 |
| `/srv/ops/evidencias/` | La salida de los conteos de §2 (solo números) y la del curl del cron de prueba |

## 8 · SDD-0719: encender `soporte_casos`

> **Preparado y NO corrido.** Lo escribió el Worker de la PR E de la [SDD-0719](../specs/0719-soporte-casos-con-archivos/spec.md) el 2026-12-01. Nada de esta sección se ejecutó contra un Chatwoot, una base o el VPS. Lo corre el Director; cada paso marcado **⛔ OK nominal** pide un mensaje de Sam que nombre ese paso.

**Qué enciende.** Con `soporte_casos` encendido en un tenant, Soporte del portal deja de ser un chat: cada cliente crea **casos** con número (`RC-AAAA-NNN`), título y archivos (fotos, PDF y video); cada caso es una conversación propia en la bandeja «Conversaciones del portal» de Chatwoot; los archivos van y vienen; y el chat de antes queda como «Conversaciones anteriores», de solo lectura (spec §3 y §4.8). **Exige `chatwoot_portal` encendido** (§0 a §4 de este documento).

**El interruptor es por tenant, no por cliente.** `feature_flags` tiene una fila por tenant y clave: no hay forma de encenderlo para un solo cliente. Encenderlo en producción cambia Soporte para **todos** los clientes del tenant a la vez: el chat abierto deja de aceptar mensajes (`SC002`, «Ahora Soporte funciona por casos»). Por eso el recorrido completo se hace en **prueba** (tenant de prueba y cuenta 2 de Chatwoot, §3), que es lo más parecido a «solo un cliente de prueba», y en producción se enciende en una **ventana controlada** (§8.3) con un smoke corto y la vuelta atrás a mano.

### 8.1 · Orden estricto

Cada paso empieza cuando el anterior quedó verificado. Primero en prueba (§8.2) y después en producción (§8.3), con el mismo orden.

| # | Paso | Quién | OK que pide | Cómo se verifica | Cómo se revierte |
|---|---|---|---|---|---|
| 1 | **Lectura previa de la 0574** (huellas del preflight; §8.4) | Director | Ninguno aparte: lee catálogo y ledger (runbook de migraciones §2, punto 5). Ojo: el preflight de la 0574 **cuenta** hilos vivos por cliente y canal (un `group by` sin columnas de texto); esa cuenta, fuera del preflight, pide OK de lectura | `--paso previa` sale en 0 y las dos huellas coinciden | No escribe nada |
| 2 | **Aplicar la 0574** (`0574_soporte_casos`, PR B, #865) y fusionar su PR enseguida (migrate-first) | Director | **⛔ OK nominal de Sam que nombre la `0574`** y el servidor | Ledger con `0574_soporte_casos`; `retirar-espera.mjs` quita su espera y su declaración del gate | Desarme de la 0574 (§8.5) |
| 3 | **Lectura previa de la 0576**, después de aplicar la 0574 (su preflight exige los objetos de la 0574; antes falla con código 5) | Director | Ninguno aparte | `--paso previa` en 0 y las seis huellas coinciden | No escribe nada |
| 4 | **Aplicar la 0576** (`0576_soporte_casos_puente`, PR D) y fusionar su PR | Director | **⛔ OK nominal de Sam que nombre la `0576`** | Ledger con `0576_soporte_casos_puente`; espera y declaración retiradas | Desarme de la 0576 (§8.5) |
| 5 | **Publicar la web** con las PR C (#871, el portal) y D (#872, el puente) | Director | El de publicar (`AGENTS.md`: cuando hay trabajo listo y nada está ocupado). Con el interruptor apagado, la web hace lo de hoy (aceptación 1) | La revisión que corre incluye los merges de las dos PR ([publicación](publicacion-automatica-web.md)); `/portal/soporte` se ve igual que antes; Studio → Admin → Feature flags muestra el interruptor `soporte_casos` apagado, con su aviso. La [purga](#comprobar-la-purga-antes-de-encender) obtiene PASÓ | `publicar-web.sh volver` o publicar el SHA anterior |
| 6 | **Ensayo en seco del guion** `scripts/chatwoot/configurar-soporte-casos.mjs --cuenta <id>` (§8.6): lee el rol del token, la bandeja del portal y lo que ya existe | Director | Ninguno: solo GET | Sale en 0 con «= rol … administrator», «= bandeja del portal … canal API, «lock to single conversation» apagado» y solo líneas «+» o «=». **Cualquier ALTO detiene el paso**: un «ALTO ~» (algo con el mismo nombre y otros valores) o «ALTO ?» (un parecido) en la primera corrida de una cuenta se lleva a Sam con los valores actuales que imprime; no se corre `--actualizar` sin su OK | No escribe nada |
| 7 | Si el ensayo dijo ALTO por la bandeja: **apagar «lock to single conversation»** en «Conversaciones del portal» (Ajustes → Bandejas → la del portal → Configuración) y repetir el paso 6 | Director | **⛔ OK nominal de Sam** (cambio en el Chatwoot vivo) | El paso 6 repetido dice «lock to single conversation» apagado | Volver a dejarla como estaba |
| 8 | **Aplicar:** `--aplicar --cuenta <id>` (con `--actualizar` solo si Sam aprobó el cambio de lo que ya existía) | Director | **⛔ OK nominal de Sam**: es escribir en el Chatwoot vivo (las dos cuentas comparten instancia) | Termina con «Comprobado: …» y sale en 0; otro ensayo en seco dice «Sin cambios». En el panel: Ajustes → Macros muestra «Cerrar caso (portal)» y Ajustes → Atributos personalizados, `caso` y `titulo` de conversación | Borrarlos desde el panel de Chatwoot, con su OK. Con el interruptor apagado no estorban |
| 9 | **Medir el tope de subida real** frente al video de 50 MB (NV-2; §8.7) | Director mide; **Sam decide** si algo queda por debajo de 50 MB (subir el tope o bajar el video a 40 MB) | Medir lee configuración sin secretos; cambiar cualquier tope es **⛔ OK nominal de Sam** (y reiniciar o recrear un servicio, otro) | La tabla de §8.7 completa, con cifras | — |
| 10 | **Smokes** de §9 con el interruptor encendido en **prueba** | Director, con los clientes de prueba y un agente de la cuenta 2 | Encender en prueba y las escrituras de prueba de §9 (días 6 y 8, 13 meses): **⛔ OK nominal de Sam** que las nombre | Cada fila de §9 con PASÓ o FALLÓ y su evidencia; Sam dice «aprobado en prueba» | Apagar el interruptor en prueba |
| 11 | **Encender en producción** en la ventana de §8.3, **después de comprobar que `chatwoot_portal` está encendido** en ese tenant (spec §4.8) | Director, desde el panel (platform admin), con su auditoría D1 | **⛔ OK nominal de Sam** que nombre `soporte_casos`, el tenant y la ventana. El smoke corto con un cliente real nombra al cliente, las pantallas y los roles | Antes: el panel de feature flags muestra `chatwoot_portal` encendido (o la lectura del flag de §2, con su OK en producción). Después: el smoke corto de §8.3 en verde | Apagar `soporte_casos` desde el panel (§8.5) |

**Antes de encender `soporte_casos` en los pasos 10 y 11, [comprueba la purga del paso 5](#comprobar-la-purga-antes-de-encender) en cada entorno.** Sin la web de la PR D, cada caso iría a Chatwoot como una conversación más, sin número, sin título y sin archivos. Sin la de la PR C, el portal no tendría las pantallas de casos.

**`chatwoot_portal` tiene que estar encendido antes de encender `soporte_casos`** (pasos 10 y 11) **y seguir encendido.** Si se apaga con `soporte_casos` encendido, los casos y sus archivos se siguen guardando en Studio y la cola los manda al volver (spec §4.8).

#### Comprobar la purga antes de encender

**ALTO antes de activar en los pasos 10 y 11.** El resultado del cron por sí solo no demuestra
que los archivos sobrevivan. Exige estas dos pruebas con datos ficticios en un entorno aislado
y con la versión candidata del puente y de la 0576.

1. Tras la última lectura de huérfanos (`soporte_adjuntos_siguen_sobrando`), intercala un reintento
   que registre el adjunto antes de que Storage ejecute `remove`. Reanuda la purga y verifica que
   se pueda descargar el archivo confirmado.
2. Deja que `chatwoot_portal_adjunto_registrar` confirme la transacción, pierde su respuesta
   y repite el mismo evento del puente. Verifica que se pueda descargar el objeto original.

En ambos casos exige un único vínculo con el mensaje correcto y que la huella de los bytes
descargados coincida con la del archivo enviado. Si falta evidencia, se pierde el objeto o se
duplica el registro, mantén `soporte_casos` apagado. Conserva solo el resultado de la comparación.

Con la 0576 y la web del paso 5 ya instaladas en el entorno, mantén `soporte_casos` apagado.
Comprueba el resultado de una nueva corrida de `chatwoot-reintentos` en el registro del cron.
En producción espera su ejecución programada. **No dispares el cron a mano.** En prueba se puede
usar el procedimiento de §3. Anota el entorno, la revisión, la hora y los contadores de `purgaSoporte`.

La purga corre incluso con el interruptor apagado. Solo pasa si trae los cuatro contadores
enteros no negativos y `purgaSoporte.fallidos` vale cero. HTTP 200 y `ok` por sí solos no bastan.
Si falta el resultado o es incompleto, detén el encendido. Si hay otra corrida en curso,
espera una ejecución completa y vuelve a comprobarla. Estos ejemplos omiten el resto del cron.

| Respuesta parcial del cron | Decisión | Motivo |
|---|---|---|
| `{"ok":true,"purgaSoporte":{"vacios":0,"vencidos":0,"barridos":0,"fallidos":0}}` | PASÓ | Sin pendientes |
| `{"ok":true,"purgaSoporte":{"vacios":1,"vencidos":2,"barridos":3,"fallidos":0}}` | PASÓ | Limpieza completada |
| `{"ok":true,"omitido":"en_curso"}` | ESPERAR | Falta medir la purga |
| `{"ok":true,"purgaSoporte":{"omitido":true}}` | ALTO | Revisar la disponibilidad de las funciones de la 0576 |
| `{"ok":true,"purgaSoporte":{"omitido":"error"}}` | ALTO | La purga no terminó |
| `{"ok":true,"purgaSoporte":{"vacios":2,"vencidos":0,"barridos":1,"fallidos":1}}` | ALTO | Una operación falló |

Tras 24 h, la purga vuelve a comprobar bajo bloqueo los mensajes sin texto ni archivos.
Si un reintento confirmó un adjunto antes, se conservan ambas filas. Si la purga ganó, el registro
de Chatwoot devuelve `sin_mensaje`. Los objetos sin vínculo y sin cambios durante 24 h se revisan
otra vez antes de borrarlos. Evita la limpieza manual. El vencimiento de adjuntos a los 12 meses
se comprueba por separado en §9, fila 19.

### 8.2 · En prueba (tenant de prueba, cuenta 2 de Chatwoot)

1. Las condiciones de §3 de este documento: la cuenta 2 activa, su webhook hacia prueba y la ruta del borde, cada una con su OK (los tres pasos ⛔ de §1).
2. Ensayar la 0574 y la 0576 en la base de prueba ([entorno de prueba](entorno-prueba.md) §4), en ese orden.
3. Subir a prueba la imagen con las PR C y D ([entorno de prueba](entorno-prueba.md) §3).
4. El guion de §8.6 contra la cuenta 2, desde el contenedor de la web de prueba: ensayo en seco (rol, bandeja y plan), el lock si hace falta y después `--aplicar --cuenta 2`.
5. NV-2 y los smokes de §9, con `soporte_casos` encendido **solo en el tenant de prueba**.
6. Al terminar, apagar `soporte_casos` en prueba si no se sigue usando y cerrar lo de §1 en orden inverso, como en §3.

**La macro y las definiciones son por cuenta.** Lo que el guion crea en la cuenta 2 no aparece en la cuenta 1: en producción se corre otra vez, con su propio OK.

### 8.3 · En producción: ventana controlada

- **Cuándo:** con poco tráfico del portal y sin un tren, otra publicación ni otra sesión tocando el VPS. Avisar antes a la Oficina: el chat abierto deja de recibir mensajes en ese momento.
- **Antes:** los pasos 1 a 9 de §8.1 en producción, y §9 aprobado en prueba («aprobado en prueba», de Sam).
- **Comprobar que `chatwoot_portal` está encendido** en el tenant de producción (panel de feature flags; la lectura por SQL de §2 en producción pide su OK). Si está apagado, no se enciende `soporte_casos`: los casos se guardarían pero no llegarían a Chatwoot.
- **Encender** en el tenant de producción desde el panel (Studio → Admin → Feature flags → `soporte_casos`), con sesión de platform admin. El `update` por SQL en producción queda ⛔ con su propio OK, como el de `chatwoot_portal` (§2).
- **Smoke corto, en los primeros 15 minutos:** filas 1, 2, 3, 6 y 10 de §9 (la 10, en una conversación de un caso del cliente nombrado), con la cuenta de cliente que Sam nombre y un agente del equipo de Venezuela miembro de la bandeja del portal. Crea un contacto `dtd-portal:<uuid>` y una conversación con el nombre de ese cliente en la cuenta 1, y le manda un push: por eso pide el OK que nombra al cliente, las pantallas y los roles (como §4, paso 3).
- **Si algo falla:** apagar `soporte_casos` desde el panel (rige en el próximo request), anotar la hora y la fila de §9 que falló y no volver a encender sin otro OK.
- **El cron no se dispara a mano en producción** (§4): se lee su próxima corrida en el log del contenedor del cron.

### 8.4 · Lectura previa: las huellas del preflight

La forma canónica es el paso `previa` del [runbook de migraciones](aplicar-migraciones-prod.md) (§2, punto 5): corre el ledger, la deriva y el bloque `$preflight$` de la migración tal cual, en `begin transaction read only … rollback`. Para mirar solo las huellas, sin leer filas de negocio, esta consulta lee **únicamente el catálogo** (`psql -U postgres` en el contenedor de la base del entorno, §2):

```sql
begin transaction read only;
-- 0574: las dos firmas de portal_post_message que redefine (copiadas de la 0431 y la 0512).
-- 0576: las seis firmas previas que redefine (0519, 0520, 0361, 0521 y 0574). Una fila por firma; viva nula = no existe.
select t.migracion, t.firma, t.esperada,
       pg_catalog.md5(pg_catalog.regexp_replace(p.prosrc, '\s', '', 'g')) as viva,
       p.prosecdef as security_definer
from (values
  ('0574', 'public.portal_post_message(text)',                                                  'ea3f3a4c8c1c2edb338518babd194a6a'),
  ('0574', 'public.portal_post_message(text, uuid)',                                            '6e8fc65fd60d05b6779e3a6cc3f47e10'),
  ('0576', 'public.chatwoot_portal_tomar(uuid, integer, uuid)',                                 '94325dd593d48ffdf6832ee9eb25b519'),
  ('0576', 'public.chatwoot_portal_rezagados(uuid)',                                            '3bc3102da85bb14e45c49092e24be0a9'),
  ('0576', 'public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint)', 'd0ad57649f946c85b74bfb4cac5e7606'),
  ('0576', 'public.merge_clients(uuid, uuid)',                                                  'e2e781e7b44629451180dce50217330b'),
  ('0576', 'public.chatwoot_portal_estado_hilo(uuid, bigint)',                                  'ded6fa64c874ee2414518e87db8448a7'),
  ('0576', 'public.portal_casos_listar()',                                                      '33ecd34a8b6f56462365bedfad4b8950')
) as t(migracion, firma, esperada)
left join pg_catalog.pg_proc p on p.oid = pg_catalog.to_regprocedure(t.firma)
order by 1, 2;
-- 0574: el catálogo de flags tiene que ser el de la 0519 (24 claves, sin soporte_casos).
select pg_catalog.count(*) as claves,
       pg_catalog.bool_or(c.key = 'chatwoot_portal') as con_chatwoot_portal,
       pg_catalog.bool_or(c.key = 'soporte_casos') as con_soporte_casos
from public.feature_flag_catalog() c;
-- 0574: el índice que rehace tiene que ser el de la 0106.
select pg_catalog.pg_get_indexdef(pg_catalog.to_regclass('public.conversations_client_channel_live_idx')) as indice;
rollback;
```

**Esperado antes de aplicar la 0574:** las dos filas `0574` con `viva = esperada` y `security_definer = t`; `claves = 24`, `con_chatwoot_portal = t` y `con_soporte_casos = f`; el índice termina en `(tenant_id, client_id, channel) WHERE (deleted_at IS NULL)`. **Antes de la 0576:** las seis filas `0576` con `viva = esperada` y `security_definer = t`. Si una huella no coincide, **no se aplica**: otra migración cambió esa función y la PR se rehace desde la vigente (runbook de migraciones §9). De todos modos, el preflight de cada migración aborta sin tocar nada si difiere.

### 8.5 · Vuelta atrás

| Qué | Cómo | Quién y OK | Lo que se niega o se pierde |
|---|---|---|---|
| **Apagar `soporte_casos`** (la vuelta normal) | Panel de feature flags, con su auditoría D1. En prueba vale el `update … set enabled = false` de §2; en producción el SQL queda ⛔ | Director. Apagar para salir de una falla no espera a Sam; se le avisa enseguida | Apagar el interruptor conserva los casos y no detiene la purga programada de la 0576. El portal vuelve al chat de hoy y los casos dejan de verse en Soporte (prueba de la PR C «apagado después de usarlo»); en Studio siguen en Reclamos y en Chatwoot quedan sus conversaciones. Lo que el agente responda con el interruptor apagado en la conversación de un caso no llega al portal |
| **Macro y atributos** | Borrarlos desde el panel de Chatwoot (Ajustes → Macros; Ajustes → Atributos personalizados). El guion no borra, a propósito | Director, **⛔ OK nominal** | Las conversaciones conservan sus atributos `caso` y `titulo` aunque se borre la definición |
| **La web** | `publicar-web.sh volver` o publicar el SHA anterior | Director | Con el interruptor apagado no hace falta: la web de las PR C y D hace lo de hoy |
| **Desarme de la 0576** (`supabase/desarmes/0576_desarme.sql`) | Se copia a `supabase/migrations/` con el siguiente número libre y se aplica con el runbook de migraciones | Director, **⛔ OK nominal de Sam** que nombre el número nuevo | **Se niega** si `soporte_casos` está encendido en algún tenant, o si alguna de las seis funciones ya no es la que dejó la 0576 (ni la anterior, si el desarme ya corrió). No borra filas: los archivos que llegaron de Chatwoot quedan registrados y los mensajes sin texto, en sus hilos; los objetos vencidos o huérfanos del depósito quedan donde están |
| **Desarme de la 0574** (`supabase/desarmes/0574_desarme.sql`) | Igual, **después** del de la 0576 y de publicar una web que no llame a las funciones de casos (la anterior a la PR C) | Director, **⛔ OK nominal de Sam**; perder datos, **⛔ un OK explícito aparte** | **Se niega** si `soporte_casos` está encendido; si `portal_post_message` (cualquiera de sus dos firmas) o `feature_flag_catalog` cambiaron; y **si hay casos o archivos**: perder el título de cada caso, el vínculo hilo ↔ caso (los hilos de caso se archivan), la fecha de cierre y el registro de archivos solo se acepta con `set local dtd.desarme_0574_perder_casos = 'si';` en la misma transacción. No borra el depósito `soporte-adjuntos` ni sus objetos (se vacía por la API de Storage, con su OK); mientras exista, la 0574 no se puede volver a aplicar |

**Orden de la vuelta completa:** apagar `soporte_casos` → (si hace falta) publicar la web anterior a la PR C → desarme de la 0576 → desarme de la 0574.

### 8.6 · El guion de atributos y macro

`scripts/chatwoot/configurar-soporte-casos.mjs` (pruebas en `scripts/chatwoot/__tests__/`). Usa la API con `CHATWOOT_URL`, `CHATWOOT_ACCOUNT_ID`, `CHATWOOT_ROUTER_TOKEN` y `CHATWOOT_INBOX_PORTAL_ID`, los nombres del puente. `CHATWOOT_URL` sigue las reglas de `lib/runtime/chatwoot-origin.ts` (https; http solo para `localhost` o `127.0.0.1`) y aquí es obligatoria: el guion no cae al origen de producción.

**Antes de escribir, solo leyendo y en este orden:**

1. **El rol** del usuario del token en la cuenta: `GET /api/v1/profile` → `accounts[]` → `role`. Tiene que ser `administrator`: crear la macro global y las definiciones lo exige (`MacroPolicy` y `CustomAttributeDefinitionPolicy` de Chatwoot 4.20.1; a un agente, `Macro#set_visibility` le baja la macro a personal). De esa respuesta, que trae el propio token y datos del usuario, solo se usa el rol.
2. **La bandeja del portal**: canal API y «lock to single conversation» apagado. Sin `CHATWOOT_INBOX_PORTAL_ID` no se mide, y eso también es ALTO.
3. **Lo que ya existe**, buscado por clave o nombre exactos y también **normalizados** (espacios y mayúsculas):
   - idéntico → `=`, no se toca;
   - mismo nombre con otros valores → `ALTO ~`, con los valores actuales completos (tipo, nombre visible y descripción del atributo; nombre, visibilidad y acciones de la macro). Solo se actualiza con `--actualizar` además de `--aplicar`;
   - un parecido que no es idéntico, o más de uno → `ALTO ?`, con sus valores; no se toca ninguno ni se crea un duplicado.

**Con cualquier ALTO, `--aplicar` no escribe nada.** Sin ALTO, crea lo que falta, vuelve a leer y comprueba que no quede nada pendiente.

**Lo que crea:**

- las definiciones de atributo **de conversación** `caso` («Caso») y `titulo` («Título del caso»), de tipo texto;
- la macro **«Cerrar caso (portal)»**, global, con **una sola acción: resolver la conversación**. **No manda mensaje.**

**Por qué la macro no manda mensaje** (decisión del Director en la revisión de la #873). Las macros de Chatwoot valen para toda la cuenta: `Macro` no tiene bandeja, así que cualquier agente la ve en WhatsApp, Instagram o correo. Una macro que escribiera «Cerramos tu caso…» le llegaría a un cliente de WhatsApp si alguien la usa ahí. Si solo resuelve, hace lo mismo que el botón «Resolver» en cualquier bandeja y es inofensiva. **El mensaje de cierre al cliente lo escribe el sistema** en el hilo del caso del portal cuando la conversación pasa a resuelta, sea por la macro o por «Resolver» (cambio en el puente, PR D; ver la fila 10 de §9). El nombre lleva «(portal)» para que el agente sepa dónde usarla.

*Verificado y descartado:* Chatwoot 4.20.1 sí podría poner el código del caso en un mensaje de macro: `send_message` crea un mensaje saliente y todo mensaje saliente pasa por Liquid (`Liquidable#process_liquid_in_content`), con `{{ conversation.custom_attribute.caso }}` (`ConversationDrop#custom_attribute`). No se usa por lo de arriba.

**Webhooks y orden.** El estado del hilo se lee del espejo `chatwoot_conversations`, ordenado por `source_updated_at`, no del orden de llegada de los eventos: el caso queda «Cerrado» con un solo `conversation_status_changed`.

**Se corre dentro del contenedor de la web** del entorno, que ya tiene las variables: el token no pasa por el shell del host ni queda en `ps`. Desde un checkout de la revisión publicada (o con el archivo copiado, sin ningún `.env`). `--cuenta` tiene que ser el mismo id de `CHATWOOT_ACCOUNT_ID` del contenedor; con `--aplicar` es obligatoria:

```bash
# 1. Ensayo en seco (solo GET): rol, bandeja y plan. Sale en 0 sin ALTO; en 4 con ALTO.
docker exec -i <contenedor-web> node --input-type=module - --cuenta <id> < scripts/chatwoot/configurar-soporte-casos.mjs
# 2. Con el OK de Sam: crea lo que falta y comprueba.
docker exec -i <contenedor-web> node --input-type=module - --aplicar --cuenta <id> < scripts/chatwoot/configurar-soporte-casos.mjs
# 2b. Solo si Sam aprobó cambiar lo que ya existía (un «ALTO ~» del paso 1):
docker exec -i <contenedor-web> node --input-type=module - --aplicar --actualizar --cuenta <id> < scripts/chatwoot/configurar-soporte-casos.mjs
# 3. Verificación: otra vez en seco; tiene que decir «Sin cambios» y salir en 0.
```

**Un «~» o un «?» en la primera corrida de una cuenta detiene el paso.** Alguien ya creó algo con ese nombre: se lleva a Sam con los valores actuales que imprime el guion.

Salidas: `0` bien · `2` configuración o argumentos (también `--cuenta` que falta con `--aplicar` o que no coincide) · `3` error de la API · `4` ALTO. Los códigos HTTP de Chatwoot 4.20.1: **401** = sin permiso (token inválido, cuenta suspendida, usuario sin acceso a la cuenta o Pundit que niega la acción: `render_unauthorized`); **403** = la API no está habilitada en esa cuenta (`api_and_webhooks`, `Api::V1::Accounts::BaseController`); **404** = no existe; **422** = Chatwoot rechazó los datos (también el `rescue` de `MacrosController#update`).

### 8.7 · NV-2: el tope de subida real

Un video de 50 MB pasa por cuatro tramos. Cada uno se mide leyendo configuración, sin imprimir secretos (de una variable que no es secreta, nombre y valor; si dudas, nombre y largo):

| Tramo | Qué lo limita | Qué se sabe (lectura del código) | Cómo se mide |
|---|---|---|---|
| Navegador del cliente → depósito `soporte-adjuntos` | El depósito (50 MB, la 0574), `FILE_SIZE_LIMIT` del servicio de Storage, el router de Traefik del gateway de Supabase y, si el host pasa por la CDN, su tope de cuerpo según el plan | El depósito acepta 50 MB; el resto es configuración del VPS | `FILE_SIZE_LIMIT` en el contenedor de Storage del entorno (en bytes; tiene que ser ≥ 52428800); los middlewares del router del gateway (`body-50mb` o ninguno); y la subida real de un video sintético de 50 MB en prueba (fila 5 de §9) |
| Web → Chatwoot (la ida, `multipart`) | Lo que esté delante de Rails en `<origen-de-chatwoot>` (la CDN, si la hay, y Traefik) | El router de Chatwoot va **sin** `buffering` (`infra/chatwoot/compose.yml`); en una bandeja API el modelo `Attachment` **no** valida el tamaño (solo lo valida en `Channel::WebWidget`) | La fila 5 de §9 con el video de 50 MB: el mensaje llega a Chatwoot con el video, o el error de la cola dice el código HTTP |
| Agente → Chatwoot (subir desde el panel) | El panel compara con `MAXIMUM_FILE_UPLOAD_SIZE` (configuración de la instalación, **40 MB por defecto**) antes de subir (`useFileUpload.js`, `resolveMaximumFileUploadSize`) | **Con el valor por defecto, un agente no puede adjuntar un video de más de 40 MB**: el panel lo frena con un aviso, antes de que llegue al puente | En el contenedor `rails` de Chatwoot, solo lectura: `bundle exec rails runner 'puts GlobalConfigService.load("MAXIMUM_FILE_UPLOAD_SIZE", 40)'` (tarda cerca de un minuto). Subirlo es Super Admin → configuración de la instalación, **⛔ OK de Sam** |
| Chatwoot → web (la vuelta, descarga) | El puente: tope de 50 MB al leer, 45 s, solo del origen de `CHATWOOT_URL` | Escrito y probado en la PR D | Fila 6 de §9 con el video más grande que el panel deje subir |

Si algún tramo queda por debajo de 50 MB, lo decide Sam: subir ese tope o bajar el video a 40 MB (spec NV-2). Bajar el tope del portal es cambiar `lib/portal/soporte-casos/archivos.ts`, la base (check y depósito de la 0574) y el texto de la nota: es otra PR.

## 9 · SDD-0719: guion de smokes

> **Preparado y NO corrido.** Sale del guion que propuso la PR D y de la aceptación §8 de la spec. Se corre entero en **prueba** (§8.2) con `soporte_casos` y `chatwoot_portal` encendidos en el tenant de prueba; en producción, solo el smoke corto de §8.3. Cada fila se marca PASÓ o FALLÓ con su evidencia (capturas sin datos personales, ids, conteos), y la tabla llena va al handoff de la SDD-0719.

**Roles.** Cliente A y cliente B: dos clientes del tenant de prueba, con correo `example.test` y Shipping Mark propio. Agente: el usuario 4 o 5 de la cuenta 2, miembro de «Conversaciones del portal» y vinculado en Bandeja › Vínculos. Admin: un admin del tenant de prueba, en `/studio/bandeja`. Platform admin: quien enciende y apaga el interruptor. Director: el SQL y el cron de prueba (§3).

**Archivos de prueba, todos sintéticos** (nunca fotos, documentos ni videos de clientes): 5 fotos JPEG, una JPEG con GPS puesto a mano, un PDF de una página, un video MP4 de 50 MB y otro de 51 MB, una foto de 11 MB, un `.txt` o un `.zip`, y un audio para el lado del agente.

**Dónde se mira.** «Portal»: la pantalla del cliente. «Bandeja»: Chatwoot. «SQL»: los conteos de §2 y las consultas de abajo, en la base de prueba, solo ids, estados y números. «API»: lectura con la API de cuenta desde el contenedor de la web de prueba, como la del `source_id` de §3, imprimiendo solo ids, tipos y booleanos.

| # | Pantalla y rol | Acción | Resultado esperado | Dónde se mira | Aceptación |
|---|---|---|---|---|---|
| 0 | Studio, platform admin | Encender `soporte_casos` en el tenant de prueba | La fila queda en `t`, con su auditoría D1; `/portal/soporte` muestra el aviso, «Mis casos» y «Crear un caso» | SQL de §2 (`key = 'soporte_casos'`) y Portal | — |
| 1 | `/portal/soporte/nuevo`, cliente A | Crear un caso con título, tipo y descripción, sin archivos | Confirmación con el número en grande; el acuse queda dentro del caso, de «DTD Cargo». Reenviar el mismo formulario (doble clic, recargar con el mismo intento) no crea otro | Portal; SQL: un reclamo y un hilo nuevos | 2 |
| 2 | Bandeja, agente | Abrir «Conversaciones del portal» | Una conversación **propia** del caso, con el primer mensaje encabezado «Caso RC-… · título» y los atributos `caso` y `titulo` visibles con su nombre en el panel lateral (NV-8). El acuse **no** aparece como mensaje del cliente | Bandeja | 3 |
| 3 | API, Director | Leer el contacto de la conversación del caso 1 con el comando de abajo («Contacto sin datos») | Imprime `identificador dtd-portal: true`, `email vacío: true`, `phone_number vacío: true`, solo los **nombres** de las claves de `additional_attributes` y `custom_attributes` del contacto (ninguna de cédula, RIF ni Shipping Mark), `atributos de la conversación: caso,titulo` y `shipping mark en los mensajes: false`. Nunca imprime un valor | API | 3 |
| 4 | `/portal/soporte/caso/<id>`, cliente A | Responder con 5 fotos JPEG | Llega un mensaje con las 5 fotos, al caso y a Chatwoot; `source_id = dtd:<id del mensaje>`, una sola vez (NV-1) | Portal, Bandeja y API (`source_id`) | 5 |
| 5 | Mismo, cliente A | Responder con un PDF; después, con el video de 50 MB | Los dos llegan a Chatwoot como adjuntos (el PDF como `file`, el video como `video`); la barra de progreso avanza; el video de 50 MB pasa todos los tramos de §8.7 (NV-2) | Portal y Bandeja; si no llega, el error de la cola (SQL de §2) | 5 |
| 6 | Bandeja, agente | Responder con una foto, con un PDF y con un video (el más grande que el panel deje subir; §8.7) | Cada uno llega al caso del cliente A, que los ve en el hilo; sin texto, el push dice «Te enviamos un archivo». La forma del adjunto en el webhook (`data_url` firmada del mismo origen, `file_type`, `file_size`) es la que leyó la PR D (NV-3) | Portal y push; SQL: filas de `conversation_message_attachments` con `origin = 'chatwoot'` | 6 |
| 7 | Portal, cliente A | Intentar adjuntar un `.txt` o un `.zip`, la foto de 11 MB, el video de 51 MB, 2 videos en un mensaje y 6 archivos | Ninguno entra; cada aviso dice cuál archivo no entró y por qué; el borrador no se pierde | Portal; SQL: ningún mensaje vacío nuevo | 7 |
| 8 | Bandeja, agente | Responder con un audio o un `.txt` | No le llega al cliente; queda **una nota privada por archivo** con el motivo («su tipo no se admite»). Si el tope de §8.7 está en 50 MB o más, un video de más de 50 MB deja «pesa más de 50 MB» | Bandeja y Portal | 7 |
| 9 | Portal, cliente A, y Director | Subir la JPEG con GPS; descargarla desde el portal y desde Chatwoot | La copia guardada no tiene GPS ni modelo de teléfono | `exiftool` sobre las dos descargas, en la PC, imprimiendo solo si hay etiquetas GPS | 9 |
| 10 | Bandeja, agente y Portal, cliente A | Anotar el número y los cierres ya visibles en el caso 1. Ejecutar la macro «Cerrar caso (portal)» en su conversación | La conversación queda resuelta. Aplicar el [veredicto de cierre](#veredicto-de-cierre) al hilo del caso 1. Si falta el mensaje nuevo del sistema, **FALLÓ** la aceptación 10, incluso si el portal muestra **Cerrado** | Bandeja y detalle del caso 1 en el Portal | 10 |
| 10b | Bandeja, agente | En una conversación de **otra bandeja** de prueba de la cuenta 2 (WhatsApp o Instagram de prueba si existen; si no, otra bandeja API de prueba), ejecutar «Cerrar caso (portal)» | Solo se resuelve: al contacto no le sale ningún mensaje y en la conversación no aparece ninguno nuevo, salvo la actividad de «resuelta» | Bandeja | M2 de la revisión de la #873 |
| 11 | Portal y Bandeja, cliente A y agente | Crear un caso 2, anotar su número y cerrarlo con el botón nativo «Resolver» | La conversación queda resuelta. Aplicar el [veredicto de cierre](#veredicto-de-cierre) al hilo del caso 2 usando su propio número | Bandeja y detalle del caso 2 en el Portal | 10 |
| 12 | Portal, cliente A, y Director | **Día 6:** en prueba, mover `last_resolved_at` del caso 1 a hace 6 días (SQL de abajo) y responder en el caso | El mensaje entra, el caso pasa a abierto en el portal y la conversación se reabre en Chatwoot | Portal, Bandeja y SQL | 11 |
| 12b | Portal y Bandeja, cliente A y agente, **solo en prueba** | Con el caso 1 reabierto y su respuesta aún pendiente de entrega, anotar los cierres visibles e intentar «Resolver» antes de que esa respuesta llegue a la Bandeja | El caso sigue abierto y aparecen **cero** cierres nuevos en su hilo. Si se cierra o aparece un cierre, **FALLÓ** la guarda de reapertura. Si no se observó el envío pendiente, registrar **NO EJECUTADO** para esta fila | Cola de prueba, Bandeja y detalle del caso 1 en el Portal | 10 (espera) |
| 13 | Bandeja, agente y Portal, cliente A | Cuando la respuesta del caso 1 ya llegó a la Bandeja, volver a cerrar con la macro «Cerrar caso (portal)» | Aplicar el [veredicto de cierre](#veredicto-de-cierre) a esta segunda transición. Debe aparecer un cierre nuevo con el número del caso 1, además del cierre anterior | Bandeja y detalle del caso 1 en el Portal | 10 y 12 |
| 14 | Portal, cliente A, y Director | **Día 8:** mover `last_resolved_at` del caso 1 a hace 8 días y responder | No entra (`SC003`); el portal ofrece «Crear un caso nuevo», con el número del anterior en la descripción; en Chatwoot no aparece nada | Portal y Bandeja; SQL: sin mensaje nuevo | 11 |
| 15 | Portal, cliente A | Con los casos 1 y 2 abiertos (reabrir el 2 respondiendo dentro del plazo), escribir en cada uno | Dos conversaciones distintas en Chatwoot; cada mensaje en la suya, sin cruces; un solo contacto | Bandeja; SQL: dos vínculos y un contacto | 4 |
| 16 | Portal, clientes A y B, y Director | **(a)** Como B, abrir `/portal/soporte/caso/<id del caso de A>`. **(b)** Como A, adjuntar un archivo sin enviar y anotar el `id` que devuelve el permiso de subida (DevTools → Red, la respuesta de la acción). Como B, en su propio caso, cambiar en DevTools el valor del campo oculto `adjuntos` por `[{"id":"<id del archivo de A>","nombre":"x.jpg"}]` y enviar | (a) 404, sin hilo y sin enlaces firmados: el portal solo firma enlaces al pintar un caso, y solo pinta los que salen de `portal_casos_listar` para la sesión. (b) El archivo de A no entra («no entró»): el servidor lo busca solo en la carpeta pendiente de la sesión de B; SQL: ninguna fila nueva en `conversation_message_attachments` para el mensaje de B. Una ruta del depósito no se puede mandar: el formulario solo acepta identificadores y el depósito no tiene políticas para el cliente | Portal; SQL | 8 |
| 17 | Portal, cliente A | Abrir «Conversaciones anteriores» | El chat viejo se ve completo, plegado y **sin caja de envío**; un envío forzado al chat da «Ahora Soporte funciona por casos» | Portal | 13 |
| 18 | Studio, admin, y Director | **Chatwoot «caído»:** apagar `chatwoot_portal` en el tenant de prueba, crear un caso con un archivo y encender otra vez | El caso y su archivo quedan guardados y salen a Chatwoot en la corrida siguiente del cron, en orden y sin duplicar. No se apaga la instancia: es compartida con producción | Portal, Bandeja y SQL de la cola | 15 |
| 19 | Director | **13 meses:** en prueba, mover `created_at` de un archivo del caso 1 a hace 13 meses (SQL de abajo) y disparar el cron de prueba (§3) | La respuesta del cron trae `purgaSoporte` sin errores; el objeto ya no está en el depósito, la fila tiene `purged_at` y el portal muestra «Archivo vencido» | Salida del cron, SQL y Portal | 14 |
| 20 | Portal, cliente A con un **iPhone real** (Safari) | Adjuntar una foto de la galería (HEIC en el teléfono) | El selector no ofrece HEIC, así que Safari entrega JPEG: la foto entra, se ve y queda **sin GPS**. Si llega como HEIC (desde «Archivos» u otro navegador), entra con sus metadatos (NV-4, límite conocido): anotarlo | Portal; `exiftool` sobre la descarga | 9 (NV-4) |
| 21 | Studio, platform admin, y cliente A | **Apagar después de usar:** apagar `soporte_casos` | El portal vuelve al chat de hoy y los casos no se ven en Soporte; la respuesta del agente con un adjunto en la conversación de un caso no llega al portal; un adjunto en el chat viejo deja la nota de E10-D38 (fila 7 de §3) | Portal y Bandeja | 1 (spec §4.8) |
| 22 | Studio, admin | `/studio/bandeja` y `/studio/conversaciones` | La tarjeta «Portal → Chatwoot» sin atascados ni alertas del webhook; los hilos de caso, en solo lectura (1c-1) | Pantalla | — |

### Veredicto de cierre

Para las filas 10, 11 y 13, compara el hilo que ve el cliente antes y después de resolver. Cuenta los mensajes **nuevos del sistema** que anuncian el cierre, incluidos los duplicados. Compara el número completo del mensaje con el de la ficha que cerraste. Por ejemplo, para el caso ficticio `RC-2099-001` el mensaje empieza con «Cerramos tu caso RC-2099-001.» El acuse de apertura, un push y los mensajes de cierres anteriores quedan fuera del conteo. Registra el estado, el conteo y si coincidió el número.

| Mensajes nuevos de cierre en el hilo | Portal cerrado | Portal abierto |
|---|---|---|
| Ninguno | FALLÓ | FALLÓ |
| Uno con el número del caso | PASÓ | FALLÓ |
| Uno con número distinto o ausente | FALLÓ | FALLÓ |
| Dos o más | FALLÓ | FALLÓ |

Un **FALLÓ** detiene el smoke según §8.2 o §8.3. La fila 12b mide por separado la espera mientras la respuesta del cliente sigue pendiente.

**Contacto sin datos (fila 3).** Dentro del contenedor de la web de prueba, que ya tiene el token. Se cambian solo `<n>` (número de la conversación del caso 1) y `<shipping mark de A>` (el del cliente de prueba, sintético). Imprime booleanos y nombres de claves, nunca valores:

```bash
docker exec -i <contenedor-web> node --input-type=module - <<'EOF'
const n = <n>;
const marca = "<shipping mark de A>";
const { CHATWOOT_URL: o, CHATWOOT_ACCOUNT_ID: a, CHATWOOT_ROUTER_TOKEN: t } = process.env;
const get = async (r) => {
  const x = await fetch(`${o}/api/v1/accounts/${a}/${r}`, { headers: { api_access_token: t }, redirect: "error" });
  if (!x.ok) throw new Error(`HTTP ${x.status}`);
  return x.json();
};
const vacio = (v) => v === null || v === undefined || v === "";
const conv = await get(`conversations/${n}`);
const c = (await get(`contacts/${conv.meta.sender.id}`)).payload;
console.log("identificador dtd-portal:", /^dtd-portal:/.test(c.identifier ?? ""));
console.log("email vacío:", vacio(c.email));
console.log("phone_number vacío:", vacio(c.phone_number));
console.log("claves de additional_attributes:", Object.keys(c.additional_attributes ?? {}).sort().join(",") || "(ninguna)");
console.log("claves de custom_attributes:", Object.keys(c.custom_attributes ?? {}).sort().join(",") || "(ninguna)");
console.log("atributos de la conversación:", Object.keys(conv.custom_attributes ?? {}).sort().join(","));
const msgs = (await get(`conversations/${n}/messages`)).payload;
console.log("shipping mark en los mensajes:", msgs.some((m) => (m.content ?? "").includes(marca)));
EOF
```

**Aceptación 8: lo que ya cubren las pruebas de la PR C y lo que queda para el smoke.** Cubierto, con dobles del depósito y de la base:

- `lib/portal/soporte-casos/__tests__/subida.test.ts`: «el identificador de un archivo que subió otro cliente no existe para esta sesión», «tampoco el de un cliente de otro tenant», «ni un archivo ya registrado en el caso de otro…» y «una ruta en lugar de un identificador no pasa».
- `lib/portal/soporte-casos/__tests__/lecturas.test.ts`: «cambiar el id del hilo por el de otro cliente no sirve…», «con el tenant de la sesión, el hilo de otro tenant no entrega mensajes ni archivos» y «una fila que apunta a una ruta fuera de la carpeta del hilo no se firma…».
- `app/portal/(app)/soporte/__tests__/actions.test.ts`: «un cliente no adjunta el archivo que subió otro…», «el formulario no puede mandar una ruta: solo identificadores» y «otro cliente del mismo tenant no responde en el caso: SC004…».
- `app/portal/(app)/soporte/__tests__/pantallas.test.tsx`: «aceptación 8: con el id de un caso de otro cliente es un 404…».

**Queda para el smoke** (fila 16): que el Storage propio y la sesión real se comporten igual: la carpeta pendiente por sesión, el 404 con el id ajeno y ningún enlace firmado.

**«Lock to single conversation».** La fila 15 cae si la bandeja la tiene encendida: el segundo caso iría a la conversación del primero y `chatwoot_portal_vincular` lo frena (23505). El ensayo en seco del paso 6 de §8.1 lo mide antes de aplicar.

**Días 6 y 8 y 13 meses: solo en prueba.** Son **ESCRITURAS** en la base de prueba, con el OK del paso 10 de §8.1, sobre filas del cliente de prueba y del caso que se nombra. En producción no se simulan: la regla de los 7 días la cubre el contrato de la 0574 (6 días entra; 7 justos entra; 7 días y 1 segundo, y 8 días, dan `SC003`) y la purga la cubren el contrato de la 0576 y `purga-soporte.test.ts`. Si Sam quiere verlo en producción, se hace con un caso del cliente de prueba y el reloj de verdad (6 y 8 días), sin escribir en la base.

```sql
-- ESCRITURA (prueba): el cierre del caso hace N días. El sello lo pone un trigger «before update of
-- status»: cambiar solo la fecha no lo dispara. Tiene que devolver una fila.
update public.conversations
set last_resolved_at = pg_catalog.now() - interval '6 days'   -- '8 days' para la fila 14
where tenant_id = '<tenant de prueba>' and case_claim_id = '<id del caso 1>'
  and status = 'resuelto' and deleted_at is null
returning id, status, last_resolved_at;

-- ESCRITURA (prueba): un archivo del caso 1 con 13 meses. Tiene que devolver una fila.
update public.conversation_message_attachments
set created_at = pg_catalog.now() - interval '13 months'
where tenant_id = '<tenant de prueba>' and id = '<id del archivo>' and purged_at is null
returning id, created_at;
```

**Al terminar,** apagar `soporte_casos` en prueba si no se sigue usando, cerrar lo de §1 en orden inverso (§3) y guardar en `/srv/ops/evidencias/` solo números, ids y estados.
