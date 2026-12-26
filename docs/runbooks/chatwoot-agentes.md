# Runbook · Agentes de Chatwoot: altas, bajas, permisos y salud

SDD-0585, pasos 2.5 y 2.7. Explica:
- cómo Studio da de alta y de baja a los agentes de la Bandeja;
- cómo les fija los permisos con la matriz que aprobó Sam;
- cómo cierra sus sesiones;
- cómo avisa si la cuenta de Chatwoot queda en mal estado.

> **Estado:** el código está en la rama `codex/0582-e2-poc` y todavía no en producción. Nada de esto se ejecutó contra el Chatwoot del VPS. La 0503, la 0504 y la 0508 no están aplicadas.

## Matriz de permisos (aprobada por Sam el 2026-10-30)

| Rol de Studio | Rol en Chatwoot | Bandejas | Equipos |
|---|---|---|---|
| `admin` | `administrator` | Clientes y Leads | Clientes y Leads |
| `commercial` | `agent` | Leads | Leads |
| `support` | `agent` | Clientes | Clientes |
| Persona con acceso adicional de Bandeja (SDD-0675) | `agent` | Clientes y Leads | Clientes y Leads |
| `commercial` con `CHATWOOT_BANDEJAS_POR_USUARIO` `["clientes"]` (DTD-AGT-036) | `agent` | Leads y Clientes | Leads y Clientes |
| Otro rol con override de rol de la Bandeja | `agent` | Ninguna | Ninguno |
| Sin la Bandeja | Sin cuenta | — | — |

**Las bandejas:**
- **Clientes** es el número nuevo, +58 412-1605202, y ya está en Chatwoot.
- **Leads** es el número viejo, que llega de Kommo en el corte. Hasta entonces `CHATWOOT_INBOX_LEADS_ID` queda vacío, y comercial no tiene bandeja.

**Studio manda.** El cron diario corrige lo que se cambie a mano en Chatwoot:
- el rol;
- quién está en cada bandeja y equipo.

Saca de una bandeja a quien se agregó sin vínculo. No lo saca de la cuenta: la salud lo cuenta.

### Bandejas extra por persona (SDD-0675, enmienda DTD-AGT-036)

Un `commercial` recibe solo Leads por su rol; hasta el corte de Kommo, `CHATWOOT_INBOX_LEADS_ID`
sigue vacía. Para que una persona concreta —por ejemplo Jose, el vendedor junto al vendedor
principal— reciba también Clientes sin cambiarle el rol ni abrir Clientes a todos los comerciales,
se carga en el contenedor `web` una lista explícita por uuid de Studio:

```text
CHATWOOT_BANDEJAS_POR_USUARIO={"<uuid-de-jose-en-studio>":["clientes"]}
```

- Solo **suma** bandejas y equipos configurados (`CHATWOOT_INBOX_CLIENTES_ID`/`CHATWOOT_TEAM_CLIENTES_ID`,
  y los de Leads). Nunca quita, nunca hace `administrator` de Chatwoot y nunca toca al usuario de
  servicio. El rol de Chatwoot sigue siendo `agent`.
- Vacía o ausente = igual que antes. Si el JSON o cualquier entrada no se entiende, se ignora entero
  y se registra un aviso sin ids: falla cerrado.
- Se aplica en el ciclo de agentes (`agentes-ciclo` → matriz); después de cargarla en `/srv/dtd-cargo/.env`
  y recrear `web`, la corrida del cron diario o el alta/vínculo del agente la aplica. No requiere
  migración ni cambio de tablas.

## Configuración exacta para Jose (no ejecutada en producción)

Cada paso pide OK nominal de Sam si toca la cuenta real. Acá se deja lista la configuración; no se
aplicó.

1. **Usuario de Studio:** activo, en el tenant de la cuenta, **no admin**. Su rol de Studio lo decide
   Dirección/Sam (no se amplía ningún módulo de dinero ni administración).
2. **Agente individual:** en Studio › Usuarios › Bandeja › Agentes vinculados, crear y vincular su
   propio agente (mismo correo de Studio, nombre de su perfil, rol de Chatwoot `agent`, clave aleatoria
   que nadie conoce). Si ya tiene usuario en Chatwoot, se vincula el suyo y se comprueba que sea
   `agent`; la matriz lo corrige.
3. **Bandeja y equipo:** si su rol es `commercial`, cargar su uuid en `CHATWOOT_BANDEJAS_POR_USUARIO`
   con `["clientes"]` (suma Clientes y el equipo clientes). Si es `support`, ya recibe Clientes y el
   equipo clientes sin la variable. No se le agrega a ninguna otra bandeja ni equipo; en particular,
   no a finanzas, Archivo Kommo, portal, correo u otras bandejas que no sean las de CRM.
4. **Prohibido para la suplantación:** no compartir el usuario/clave del vendedor principal, no
   reutilizar su token de sesión ni `CHATWOOT_ROUTER_TOKEN` (es el usuario de servicio, no una
   persona) y no copiarle el vínculo de otro usuario. Cada persona entra por su propio SSO de Studio.
5. **Comprobar:** en Studio, que el vínculo de Jose apunte a su agente; en Chatwoot, Ajustes › Agentes
   con rol Agent, Ajustes › Bandejas › Clientes con Jose y sin otras bandejas de más, y Ajustes ›
   Equipos › clientes con Jose. Probar con una conversación **demo, sin datos reales**, que Jose ve y
   contesta con su nombre; el vendedor principal conserva su propio agente y su acceso. No usar
   clientes reales para la prueba.

## Contrato de identidad del autor (DTD-AGT-036)

- **Respuesta de un agente en el hilo del portal:** `conversation_messages.external_msg_id =
  chatwoot:<id>`, `author_user_id` del vínculo `chatwoot_agent_links` (tenant + `chatwoot_user_id`),
  `author_name` del perfil de Studio, `sent_at` de Chatwoot (nunca futuro), conversación por
  `chatwoot_portal_hilos`. Sin vínculo, el autor queda nulo y el portal muestra «DTD Cargo»: no se
  inventa ni se suplanta a una persona.
- **Credencial de servicio:** la ida del portal y las notas usan `CHATWOOT_ROUTER_TOKEN` con
  `source_id = dtd:<id>`; en Chatwoot el actor es el usuario de servicio («Servicio DTD Studio»), no
  Jose ni el vendedor principal. El bot resuelve con reserva de 24 h. Un bot de Chatwoot no firma como
  persona (`agenteId` nulo).
- **Equipo, bandeja, asignado y participantes** son de enrutamiento y visibilidad; no son el autor.
  El autor es el remitente real de cada mensaje.
- **Respuestas simultáneas y reintentos:** dos personas en el mismo hilo conservan cada una su autor y
  su message id; el aviso de que alguien está escribiendo y refrescar el hilo son de Chatwoot. Un
  reintento con el mismo id da `duplicado`: no duplica mensaje ni push. El cliente conserva su hilo,
  canal `portal` y marca DTD; no recibe un segundo mensaje. Si el canal widget muestra avatar/nombre,
  se configura nombre comercial (DTD Cargo) y no se finge una persona.
- **Notas internas:** una nota privada (`private: true`) nunca pasa `esRespuestaDelEquipo`, nunca se
  escribe en el portal ni dispara push. Las notas que crea Studio llevan `source_id = dtd:nota:<motivo>:<id>`
  y se deduplican. El cliente nunca las ve.

## Qué hace Studio

| Cuándo | Qué pasa |
|---|---|
| Un admin usa Bandeja › Vínculos › «Dar de alta» | 1. Crea o adopta el usuario de Chatwoot con el nombre y el correo de Studio.<br>2. Si no es admin de Studio, le pone una **clave aleatoria nueva** que nadie conoce.<br>3. Lo mete en la cuenta con el rol de la matriz y lo vincula.<br>4. La matriz le pone sus bandejas y equipos |
| Un admin vincula a mano un agente existente | Lo mismo desde el paso 2. Si Chatwoot no deja cambiar la clave porque el usuario no lo creó Studio, avisa y el vínculo queda |
| En Usuarios, alguien se desactiva o cambia a un rol sin Bandeja | Su agente se da de baja en ese momento. Si Chatwoot falla, lo reintenta el cron |
| En Usuarios, alguien cambia de rol y sigue con la Bandeja | La matriz le cambia el rol y las bandejas |
| Todos los días a las 12:30 UTC (08:30 en Caracas) | El cron `chatwoot-agentes` revisa todos los vínculos, aplica la matriz, mide la salud y, si hay alertas, avisa por push a los admins de Studio |
| Cada 5 minutos | El cron `chatwoot-reintentos` borra de Chatwoot el usuario de una baja de más de 12 meses (con la 0508) |

### La baja, paso a paso

1. Lo saca de la cuenta.
2. **Cierre forzado,** con la ruta privada `dtd_revocar_sesiones` del inicializador `rails/zz_dtd_revocar_sesiones.rb`:
   - vacía todas sus sesiones del panel;
   - rota su `pubsub_token` (el tiempo real se corta a los 30 s) y su token de API.

   Studio comprueba después que el token cambió y que no quedó ninguna sesión. El navegador del agente vuelve al login en su próximo clic.

   **Mientras el inicializador no esté instalado** (la ruta da 404), Studio usa la API de perfil de Chatwoot:
   - abre una sesión propia por SSO;
   - le pone una clave aleatoria, con lo que queda solo esa sesión;
   - borra todas las sesiones y rota el token.
3. Anota la fecha de la baja (0508).
4. Borra el vínculo.

Si el cierre falla, el vínculo queda, la salud dice «sesiones siguen abiertas» y la próxima corrida lo reintenta.

**Lo que Studio nunca toca:**
- el usuario de servicio (`CHATWOOT_SERVICE_USER_ID`): no le cambia el rol ni lo saca de la cuenta ni de una bandeja;
- el último administrador humano: ni lo saca ni lo degrada. Sin `CHATWOOT_SERVICE_USER_ID` no degrada a nadie.

## Variables (contenedor `web`)

- `CHATWOOT_URL`, `CHATWOOT_PLATFORM_TOKEN` y `CHATWOOT_ACCOUNT_ID`: las de la Bandeja.
- `CHATWOOT_TENANT_ID`: el tenant de Studio dueño de la cuenta, el mismo del webhook.
- `CHATWOOT_SERVICE_USER_ID`: el id del usuario de servicio. Está en `/srv/chatwoot/secretos/platform-app.env` (E1, paso 1.4). Sin él:
  - la salud dice «falta configurar el usuario de servicio»;
  - no se pueden contar los admins humanos ni fijar bandejas y equipos (se usa su token de administrador).
- `CHATWOOT_INBOX_CLIENTES_ID` y `CHATWOOT_INBOX_LEADS_ID`: ids de las bandejas (Ajustes → Bandejas, el número de la URL).
- `CHATWOOT_TEAM_CLIENTES_ID` y `CHATWOOT_TEAM_LEADS_ID`: ids de los equipos (Ajustes → Equipos). Son los mismos que usa E10.
- `CHATWOOT_BANDEJAS_POR_USUARIO`: JSON opcional de uuid de Studio a `["clientes"]` y/o `["leads"]` para sumar bandejas por persona sin cambiarle el rol (DTD-AGT-036). Vacío = como siempre.

Un id vacío apaga esa parte de la matriz.

## Puertas de integración (cada una con OK de Sam; nada de esto lo hace el código)

1. **Migración 0508** (bajas y purga), después de la 0504, con [aplicar-migraciones-prod.md](aplicar-migraciones-prod.md). Sin ella:
   - la baja funciona igual, pero no se anota la fecha y nadie borra el usuario a los 12 meses;
   - la purga responde `omitido`.
2. **Variables de la matriz** en el `.env` del VPS. Leads, recién en el corte.
3. **Inicializador de revocación** (`rails/zz_dtd_revocar_sesiones.rb`), el cierre forzado de verdad:
   - antes, correr `bash infra/chatwoot/pruebas/prueba-revocar-sesiones.sh` en local: tiene que dar 0 fallas, con el control en rojo;
   - copiar el inicializador a `/srv/chatwoot/rails/` (sha256 igual al repo);
   - **no copiar el `compose.yml` de la rama:** el del VPS tiene montajes que todavía no están en ella, entre ellos la protección de `/register` de WhatsApp y los correos. Se le agregan a mano, con respaldo, las dos piezas de la revocación: `DTD_CHATWOOT_SERVICIO_ID` en el entorno y el montaje del inicializador;
   - cargar en `/srv/chatwoot/.env` `DTD_CHATWOOT_SERVICIO_ID` con el id del usuario de servicio (el mismo de `CHATWOOT_SERVICE_USER_ID`);
   - recrear `rails`;
   - comprobar en el log de arranque «[DTD] revocación de sesiones activa».

   Sin la variable, la ruta responde 503 y Studio deja la baja «pendiente» (no cae al respaldo).
4. **Script del panel** (`DASHBOARD_SCRIPTS`), complemento para que salir de Studio cierre la sesión del chat en ese navegador. **Cargado el 2026-11-03** con el OK de Sam, igual al archivo por sha256 (evidencia y marcha atrás en `/srv/ops/evidencias/chatwoot-e2-config-20261103T213453Z`). Si el archivo cambia:
   - en `https://chat.dtdcargo.com/super_admin` (detrás de Cloudflare Access), ir a Settings › «Dashboard Scripts»;
   - pegar el contenido de `infra/chatwoot/panel/dashboard-scripts.html`, comentario incluido;
   - comprobar, ya con Studio publicado: abrir la Bandeja, salir de Studio y abrir `chat.dtdcargo.com` en ese navegador. Tiene que pedir login.

   Sin el script, la salida espera 4 s y sigue al login: la sesión del chat queda abierta en ese navegador hasta la próxima entrada a Studio, como antes del 2.7.

   **Guía de Studio dentro del panel** (SDD-0589, paso 9.4). **Sin cargar:** pegarla es una puerta con OK de Sam. `DASHBOARD_SCRIPTS` es un solo campo, así que lleva los dos archivos, en este orden:
   - el contenido de `infra/chatwoot/panel/dashboard-scripts.html`, como hasta ahora;
   - debajo, el de `infra/chatwoot/panel/guia-panel.html`, comentario incluido.

   El segundo solo mide dónde están el composer, la nota privada, las plantillas, el buscador, el filtro, el asignar y la pestaña «Ficha DTD», y solo cuando Studio se lo pide con una guía abierta. No lee texto ni datos. Antes de pegar, guardar el valor vivo del campo con su sha256, igual que el 2026-11-03.
   - **Comprobar,** ya con Studio publicado: abrir Studio › Bandeja con `?guia=bandeja` y una conversación de la bandeja de prueba. La tarjeta «Contestar un WhatsApp» tiene que señalar la caja de respuesta del chat, no todo el marco. Salir de Studio tiene que seguir pidiendo login en el chat, igual que con el script de 2.7 solo.
   - **Marcha atrás:** volver a pegar solo `dashboard-scripts.html`. Las tarjetas de Chatwoot pasan a señalar el marco de la Bandeja y el cierre de sesión no cambia.
   - **Sin el script,** la guía de la Bandeja funciona igual, con todas las tarjetas sobre el marco.

   **Íconos de canal con color** (pedido de Sam, 2026-11-23, variante B). Es `infra/chatwoot/panel/canales-color.html`, que solo trae un `<style>`, sin scripts ni datos. Pinta WhatsApp de verde, Messenger de azul e Instagram de rosado, con sus colores oficiales, y deja el ícono de «Conversaciones del portal» (bandeja 10) en el azul de acción de DTD. El «Archivo Kommo» y el correo quedan en gris. Cargarlo en producción pide el OK nominal de Sam:
   - antes, guardar el valor vivo de `DASHBOARD_SCRIPTS` con su sha256, igual que el 2026-11-03;
   - el campo queda con el contenido de `dashboard-scripts.html`, como hasta ahora, y **debajo** el de `canales-color.html`, comentario incluido (si la guía ya estuviera cargada, va después de `guia-panel.html`);
   - **comprobar:** con Ctrl+F5 en `chat.dtdcargo.com`, los íconos del menú Canales salen en claro y en oscuro como en la maqueta, y salir de Studio sigue pidiendo login en el chat. Dos cosas que Sam mira al comprobar: el verde de WhatsApp (el de la marca) tiene poco contraste sobre blanco (1,9:1), y los íconos de WhatsApp, Messenger e Instagram toman color en todo el panel, no solo en el menú;
   - **marcha atrás:** volver a pegar el valor guardado. Si Chatwoot cambia las clases `i-woot-*` o la ruta `/inbox/<id>`, los íconos vuelven a gris y no se rompe nada. Si la bandeja del portal cambia de número, se actualiza el `10` del archivo.
5. **Apagar «olvidé mi clave» para los agentes.** CE 4.19.1 no tiene un interruptor por rol. La alternativa es una regla de Traefik que responde 403 a `POST /auth/password` en `chat.dtdcargo.com`. Está escrita como etiquetas de `rails` en `infra/chatwoot/compose.yml` (routers `-clave`, middleware `-nadie`), y `infra/chatwoot/pruebas/prueba-regla-clave.sh` la ensaya contra Rails real, con control de correo:
   - en el VPS se agregaron a mano al compose vivo, con respaldo y sin copiar el del repo, el 2026-11-04: 80 s de corte medidos, evidencia en `/srv/ops/evidencias/chatwoot-rails-20261104T082839Z`;
   - un admin que olvide su clave la cambia desde el superadmin;
   - **riesgo mientras no esté:** un agente puede pedir una clave nueva a su correo y entrar directo. Ve lo mismo que desde Studio, porque los permisos son de la cuenta, y la baja lo saca igual.
   - **Lo que no cubre:** un correo de cambio de clave enviado antes de instalarla sirve hasta que venza su token, porque `PUT /auth/password` sigue abierto.

## Alertas de salud y qué hacer

| Alerta | Qué significa | Qué hacer |
|---|---|---|
| El servidor de mensajes no responde | La Platform API no contestó | Revisar el contenedor de Chatwoot (`chatwoot-servidor.md`) |
| La cuenta no tiene ningún administrador humano | El único `administrator` es el usuario de servicio | Dar a una persona el rol `admin` en Studio y vincularla: la matriz la sube. O ascenderla en Chatwoot (Ajustes → Agentes), con OK de Sam |
| Falta configurar el usuario de servicio | No está `CHATWOOT_SERVICE_USER_ID` | Cargarlo en el `.env` del VPS, con OK de Sam |
| Hay vínculos a agentes que ya no están en la cuenta | Alguien sacó al agente desde Chatwoot | La matriz lo vuelve a meter en la próxima corrida. Si no, darlo de alta otra vez o desvincularlo |
| Una baja quedó bloqueada | Se desactivó en Studio al último admin humano de la cuenta | Agregar otro administrador humano; la baja se completa en la próxima corrida |
| Una baja salió de la cuenta, pero sus sesiones siguen abiertas | El cierre forzado falló en algún paso; el aviso del log `[chatwoot-agentes]` dice cuál | Se reintenta solo. Si se repite:<br>- `revocar http_503`: falta `DTD_CHATWOOT_SERVICIO_ID` en Chatwoot;<br>- `revocar http_409`: es el de servicio o el último admin humano;<br>- `entrada http_429` (respaldo): rack-attack, 5 entradas por IP cada 5 min; se resuelve al día siguiente;<br>- `token no_autorizado`: un usuario que no creó Studio; se cierra a mano desde el superadmin |
| Un cambio de rol quedó bloqueado | La matriz iba a bajar al último admin humano a `agent` | Agregar otro administrador humano |
| No se pudieron aplicar todos los permisos | Falló un rol, una bandeja o un equipo | Revisar los logs `[chatwoot-matriz]` del contenedor `web`; se reintenta en la próxima corrida |

## Cómo comprobarlo después del despliegue

1. Correr los crons a mano desde el VPS:

   ```bash
   curl -fsS -H "Authorization: Bearer ${CRON_SECRET}" http://web:3000/api/cron/chatwoot-agentes
   ```

   ```bash
   curl -fsS -H "Authorization: Bearer ${CRON_SECRET}" http://web:3000/api/cron/chatwoot-reintentos
   ```

   - Sin la 0503, `chatwoot-agentes` responde `{"ok":true,"omitido":true}`. Con la 0503 devuelve conteos, `matriz` y `alertas`.
   - Sin la 0508, `chatwoot-reintentos` responde `purgaBandeja` y `purgaBajas` con `omitido`.
2. Abrir Bandeja › Vínculos como admin y mirar «Salud de la bandeja».
3. En Chatwoot (Ajustes → Bandejas → Clientes → Agentes), comprobar que estén los de atención y los admins.

## Plazos de borrado (propuesta del Director sin objeción de Sam, 2026-10-30)

| Qué | Plazo | Dónde |
|---|---|---|
| Eventos del webhook procesados o descartados | 90 días | `chatwoot_purgar_bandeja()` (0508), cada 5 min |
| Conversaciones sin actividad (estado en Studio, no en Chatwoot) | 12 meses | Lo mismo |
| Usuario de Chatwoot de un agente dado de baja | 12 meses desde la baja | `purgarBajasVencidas`, cada 5 min |

**Candados del borrado del usuario:**
- no se borra el de servicio, uno que está en la cuenta ni uno con vínculo;
- sin la lista de la cuenta no se borra a nadie.

**Un usuario que no creó Studio** (la Platform API responde 401) no se puede borrar desde aquí: se suelta la fila y se borra a mano desde el superadmin.

## Límites conocidos

- **Antes de la primera purga real,** comprobar en el Chatwoot local qué hace `DeleteObjectJob` con las conversaciones y mensajes que tenía el usuario. Es 12 meses después de la primera baja.
- Los usuarios creados fuera de Studio (como `vzla@`) solo se ven por id y rol: la Platform API no deja leer su correo.
