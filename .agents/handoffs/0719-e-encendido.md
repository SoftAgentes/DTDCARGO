# Handoff — SDD-0719 PR E: la macro «Cerrar caso», el encendido y los smokes (2026-12-01)

- **Owner:** `worker-0719-e` (subagente del Worker de la SDD-0719). Sesión escritora única del árbol.
- **Ruta:** `DTD-worktrees/0719-e-encendido` (creado con `scripts/harness-worktree.mjs start 0719-e-encendido --from
  origin/codex/0719-d-puente`). **Rama:** `codex/0719-e-encendido`, nacida de `d489eb858` (cabeza de la PR D, que trae
  la B y la C).
- **SDD:** 0719, PR E (§7). **Carril:** con revisión previa. `scripts/carril.mjs` sobre el diff: `revision` por
  `scripts/chatwoot/configurar-soporte-casos.mjs` (integraciones, «chatwoot» en la ruta); el runbook y la prueba solos
  serían rápidos.
- **Permisos del encargo:** commits y handoff; desde la revisión de la #873, también `git push` de avance rápido de esta rama. Sin VPS, sin producción y sin ejecutar el guion
  contra ningún Chatwoot real: solo escrito y probado en seco con `fetch` simulado.
- **Nada de producto ni migraciones.** El interruptor `soporte_casos` sigue apagado.

## OBJETIVO ORIGINAL

PR E de la SDD-0719: guion idempotente de la macro «Cerrar caso» y de las definiciones de atributo `caso` y `titulo`
en `scripts/chatwoot/`, con ensayo en seco por defecto, `--aplicar` explícito y pruebas con `fetch` simulado; runbook de
encendido (orden 0574 → 0576 → web → macro → lock → NV-2 → smokes → encender, con quién, OK, verificación y reversión,
y la lectura previa de las huellas); guion de smokes basado en la PR D y en la aceptación §8; y la fila 7 del runbook
vigente ajustada a con y sin `soporte_casos`.

## COMPLETADO

| Pieza | Dónde |
|---|---|
| Guion | `scripts/chatwoot/configurar-soporte-casos.mjs` (Node, sin dependencias) |
| Pruebas (26) | `scripts/chatwoot/__tests__/configurar-soporte-casos.test.mjs` |
| Runbook: §8 encendido y §9 smokes, aviso en la cabecera, fila 7 de §3 | `docs/runbooks/chatwoot-portal-encendido.md` (se extendió el vigente; no se creó otro) |

### El guion (después de la revisión de la #873)

- Lee `CHATWOOT_URL` (obligatoria; reglas de `lib/runtime/chatwoot-origin.ts`: https, http solo `localhost`/`127.0.0.1`),
  `CHATWOOT_ACCOUNT_ID`, `CHATWOOT_ROUTER_TOKEN` y `CHATWOOT_INBOX_PORTAL_ID`: los nombres del puente.
- Argumentos: en seco por defecto; `--aplicar` exige `--cuenta <id>` igual a `CHATWOOT_ACCOUNT_ID` (si no, sale en 2);
  `--actualizar` solo junto con `--aplicar`.
- **Antes de escribir, solo leyendo:** el rol (`GET /api/v1/profile` → `accounts[].role` = `administrator`), la bandeja
  del portal (canal API, lock apagado; sin la variable no se mide y es ALTO) y lo existente, por clave/nombre exactos y
  normalizados (espacios y mayúsculas). Con cualquier ALTO, `--aplicar` no escribe nada.
- Lo existente: idéntico `=`; mismo nombre con otros valores `ALTO ~` con los valores actuales completos (se actualiza
  solo con `--actualizar`); parecido o repetido `ALTO ?` con sus valores, sin tocar ni duplicar.
- Crea las definiciones de conversación `caso` y `titulo` (texto) y la macro **«Cerrar caso (portal)»**, global, con
  una sola acción: `resolve_conversation`. **No manda mensaje** (decisión del Director, M2).
- Lee la forma real: macros `{ payload: {...} }`, atributos el objeto solo. Si la macro vuelve `personal`, ALTO (red de
  abajo; el rol ya se revisó antes).
- `redirect: "error"` y además un 3xx se trata como error; 20 s por llamada; los errores dicen método, ruta, código y el
  significado (401 = sin permiso, Pundit o token; 403 = API no habilitada en la cuenta; 404; 422), nunca el cuerpo ni el
  token. De `/profile`, que trae el token de vuelta, solo se usa el rol.
- Salidas: 0 bien · 2 configuración/argumentos · 3 API · 4 ALTO.

### Revisión de la #873 (cabeza `b4b76b04d`): lo corregido

| # | Pedido | Commit | Qué quedó |
|---|---|---|---|
| M2 | Macro que manda mensaje llega a WhatsApp/Instagram | `b3e89bf5e`, `aea28e889` | Decisión del Director: «Cerrar caso (portal)», solo resolver. El mensaje de cierre lo escribe el sistema en el hilo del caso (PR D). Runbook §8.6 con el porqué; smoke 10b en otra bandeja |
| M1 | Lo existente y distinto se pisaba | `b3e89bf5e` | ALTO con valores completos; `--actualizar`; parecidos normalizados = ALTO; runbook: un «~»/«?» en la primera corrida detiene el paso |
| M3 | Forma real y rol | `b3e89bf5e` | `{payload}` en macros y objeto en atributos, en guion y dobles; rol por `/api/v1/profile` antes de escribir; el comentario del doble ya no dice que el rescue responde 200 (responde 422) |
| L1 | 401/403 mal explicados | `b3e89bf5e`, `aea28e889` | 401 = sin permiso (`render_unauthorized`, Pundit o token); 403 = `api_and_webhooks` apagado (`Accounts::BaseController`) |
| L2 | Cuenta equivocada | `b3e89bf5e` | `--cuenta` obligatoria con `--aplicar` y comparada con el entorno |
| L3 | Lock encendido no frenaba | `b3e89bf5e`, `aea28e889` | ALTO antes de escribir; runbook: ensayo (paso 6) → lock (7) → aplicar (8) |
| L4 | `chatwoot_portal` antes de encender | `aea28e889` | Paso 11 de §8.1 y §8.3 lo comprueban |
| L5 | Smokes vagos | `aea28e889` | Fila 3 con comando que imprime booleanos y nombres de claves; fila 16 con el procedimiento del campo `adjuntos` y las pruebas de la PR C citadas; filas 10, 10b y 11 |
| L7 | `http://rails` | `b3e89bf5e` | Validación alineada con `chatwoot-origin.ts` |
| L6 | Allowlist de la spec | — | La hace el Director |

## Chatwoot v4.20.1: lo verificado leyendo el código (raw de `chatwoot/chatwoot`, etiqueta `v4.20.1`)

Archivos leídos: `app/models/macro.rb`, `app/services/macros/execution_service.rb`, `app/services/action_service.rb`,
`app/controllers/api/v1/accounts/macros_controller.rb`, `app/controllers/concerns/attachment_concern.rb`,
`app/policies/macro_policy.rb`, `app/views/api/v1/models/_macro.json.jbuilder`, `…/macros/index.json.jbuilder`,
`app/models/concerns/liquidable.rb`, `app/drops/conversation_drop.rb`, `app/drops/base_drop.rb`, `app/models/message.rb`,
`app/builders/messages/message_builder.rb`, `app/models/custom_attribute_definition.rb`,
`app/controllers/api/v1/accounts/custom_attribute_definitions_controller.rb`, `app/policies/custom_attribute_definition_policy.rb`,
`…/_custom_attribute_definition.json.jbuilder`, `app/views/api/v1/models/_inbox.json.jbuilder`,
`app/builders/conversation_builder.rb`, `app/models/attachment.rb`, `config/installation_config.yml`, `config/routes.rb`,
`Gemfile.lock` (Liquid 5.4.0) y, del panel, `macros/macroHelper.js`, `MacroEditor.vue`, `macros/constants.js`,
`shared/helpers/FileHelper.js` y `dashboard/composables/useFileUpload.js`.

| Qué | Verificado por lectura | Queda para el smoke |
|---|---|---|
| La macro podría leer el atributo `caso` (**ya no se usa**, M2) | `send_message` → `Messages::MessageBuilder` → `outgoing`; `Message` incluye `Liquidable` (`process_liquid_in_content` en `before_create`), con `conversation` = `ConversationDrop`, cuyo `custom_attribute` devuelve los atributos. Descartado porque la macro vale en todas las bandejas | — |
| Acciones válidas y forma | `Macro::ACTIONS_ATTRS` incluye `resolve_conversation`; `ActionService#resolve_conversation(_params)` ignora los parámetros. El editor manda `action_params: []` | — |
| API de macros | `GET /macros` → `{ payload: [...] }`; `POST /macros` y `PATCH /macros/:id` responden `{ payload: {...} }` (`macros/create|update.json.jbuilder`); el `rescue` de `update` responde 422 | Que el `PATCH` real deje `actions` igual a lo mandado (el guion relee) |
| Rol | `GET /api/v1/profile` (`Api::V1::ProfilesController#show`, `_user.json.jbuilder`) trae `accounts[]` con `id` y `role`; también trae el `access_token` y el correo, que el guion no imprime | Que el usuario del `CHATWOOT_ROUTER_TOKEN` sea `administrator` en cada cuenta; si tiene MFA obligatoria, `/profile` puede negarse (sale en 3) |
| Permisos | `Macro#set_visibility` baja a `personal` si el usuario es agente; `MacroPolicy#update?` de una global y `CustomAttributeDefinitionPolicy` exigen administrador | — |
| Códigos | Pundit → `render_unauthorized` = 401; cuenta sin `api_and_webhooks` → 403 (`Api::V1::Accounts::BaseController`); `RecordInvalid` → 422 | — |
| API de atributos | `GET …?attribute_model=conversation_attribute` → arreglo; crear y actualizar responden el objeto solo (`create|update.json.jbuilder`); cuerpo `{ custom_attribute_definition: {...} }` | Que el panel muestre `caso` y `titulo` con su nombre (NV-8, §9 fila 2) |
| Macro y bandejas | `Macro` no tiene bandeja: una macro global sirve en toda la cuenta | Fila 10b de §9: en otra bandeja solo resuelve |
| «Lock to single conversation» | El JSON de la bandeja trae `lock_to_single_conversation`; `ConversationBuilder` devuelve `contact_inbox.conversations.last` si está encendido | Medirlo en cada cuenta (§8.1 paso 6) |
| Contacto (fila 3) | `GET /contacts/:id` → `{ payload: { email, phone_number, identifier, additional_attributes, custom_attributes } }`; `GET /conversations/:id` trae `meta.sender.id` y `custom_attributes` | Correr el comando de §9 |
| **NV-2, nuevo** | En la bandeja API el modelo `Attachment` no valida tamaño (solo en `Channel::WebWidget`), pero **el panel del agente** compara con `MAXIMUM_FILE_UPLOAD_SIZE` (40 MB por defecto) antes de subir (`useFileUpload.js`). Con el valor por defecto, un agente no puede mandar un video de más de 40 MB | Leer el valor en cada instancia y que Sam decida (§8.7). `getMaxUploadSizeByChannel` de `@chatwoot/utils` no se leyó: se supone que para el canal API devuelve el valor por defecto |

## Decisiones y desvíos

1. **Se extendió el runbook vigente** (§8 y §9 nuevas) en vez de crear otro: cabe en su estructura y está en la
   allowlist §9 de la spec.
2. **`CHATWOOT_URL` obligatoria en el guion.** El puente cae al origen de producción si falta; un guion que escribe no
   debería.
3. **Lectura de la bandeja agregada al guion**, solo lectura. No estaba pedida; desde la revisión de la #873 frena
   `--aplicar` si no está lista.
4. **El interruptor no se puede encender por cliente** (`feature_flags` por tenant): el runbook lo dice y propone el
   recorrido completo en el tenant de prueba y, en producción, una ventana controlada con un smoke corto y la vuelta
   atrás a mano (§8.3).
5. **Días 6 y 8 y 13 meses**: SQL de escritura solo para la base de prueba, con OK; en producción, el contrato de la
   0574 y de la 0576, o el reloj de verdad.
6. **La palabra visible** sigue «caso» (D-1 pendiente de Sam). Cambiar el nombre de la macro con el guion crearía una
   nueva (el nombre viejo ya no coincide ni normalizado): la vieja se borra a mano.
7. **Sin `CHATWOOT_INBOX_PORTAL_ID` es ALTO** (no solo aviso): la variable la necesita el puente igual, y sin ella no se
   midió el lock. Es más estricto que lo pedido en L3.
8. **Un «distinto» en seco también sale en 4** (no se puede pedir `--actualizar` sin `--aplicar`), así el ensayo en seco
   de la primera corrida ya detiene el paso.

## VALIDACIÓN (después de la revisión de la #873)

| Comprobación | Resultado | Comando y cifra |
|---|---|---|
| Pruebas del guion | **PASÓ** | `npx vitest run scripts/chatwoot`: 1 archivo, **26 de 26**. Nuevas: forma real `{payload}` y objeto de atributos, nombres parecidos (espacios, mayúsculas, repetidos, clave «Caso»), distinto con y sin `--actualizar` mostrando los valores actuales, 200 que no es JSON, redirección (lanzada y 302), 401 y 403 con su significado, agente y usuario de otra cuenta sin escrituras, lock encendido / otro canal / sin dato / sin variable sin escrituras, `--cuenta` que falta o no coincide, http que no es local, token y correo de `/profile` ausentes de lo impreso, la macro sin `send_message` |
| Mutantes manuales | **PASÓ** | 21 mutaciones (cada ALTO anulado, normalización quitada, rol, cuenta, `--cuenta`, `--actualizar`, `redirect`, 3xx, `{payload}`, visibilidad, comprobación posterior, lock, variable de bandeja, `http://rails`): 19 caen a la primera. Las otras 2: una era equivalente (el filtro de pendientes detrás de un ALTO que ya cortó) y se simplificó el código; la otra (el texto del ALTO sin variable) tenía la prueba floja y se reforzó; ahora cae |
| Corrida en seco del guion con `fetch` simulado | **PASÓ** | por stdin con `--cuenta 1`: `GET /api/v1/profile`, `inboxes/4`, definiciones y macros; «= rol … administrator», «= bandeja … apagado», «= caso», «+ titulo», «+ macro «Cerrar caso (portal)»», «Pendientes: 2», salida 0. `--aplicar` sin `--cuenta` → 2; `--cuenta 2` con la cuenta 1 → 2; `CHATWOOT_URL=http://rails:3000` → 2 |
| Lint | **PASÓ** | `npx eslint scripts/chatwoot`: 0 errores, 0 advertencias |
| Tipos (`tsc`) | **NO APLICA** | `allowJs: false`; no hay TypeScript en el diff |
| Índice de specs | **PASÓ** | `node scripts/build-docs-index.mjs --check`: 699 specs |
| `git diff --check` | **PASÓ** | sin salida |
| Voseo | **PASÓ** | `node scripts/buscar-voseo.mjs`: 0 apariciones en los archivos de esta tarea |
| Chatwoot real, VPS, bases | **NO EJECUTADO**, a propósito | ninguna conexión |
| `pnpm verify` | **NO EJECUTADO** | el diff no toca producto |

## PENDIENTES DE ESTA TAREA (corte histórico del 2026-12-01)

1. Segunda vuelta de la revisión independiente sobre la cabeza nueva.
2. **Criterio histórico, sustituido el 2026-12-06 en §9 del runbook.** **El mensaje de cierre del sistema** al pasar a resuelta: es de la PR D (decisión del Director). Hasta que exista, las
   filas 10 y 11 de §9 pasan con el caso Cerrado y «sin mensaje de cierre».
3. Lo que solo el smoke confirma: NV-1, NV-3, NV-8, el lock y el rol del token en cada cuenta, que `/profile` responda
   (MFA obligatoria lo frenaría) y NV-2 por tramos.
4. **Decisión de Sam en NV-2** si algún tramo queda bajo 50 MB, en particular `MAXIMUM_FILE_UPLOAD_SIZE` (40 MB por
   defecto) para el video que manda el agente.
5. Correr el guion en la cuenta 2 (prueba) y en la cuenta 1 (producción), cada una con su OK nominal (runbook §8.1
   pasos 6 a 8).

## FUERA DE ALCANCE DETECTADO

- **El panel de Chatwoot frena en 40 MB** lo que sube el agente: la spec promete video de 50 MB en los dos sentidos
  (S-3, S-5). Va a Sam como parte de NV-2.
- La allowlist §9 de la spec nombra `.agents/handoffs/0719-soporte-casos-con-archivos.md`, no este handoff
  (`0719-e-encendido.md`). La corrige el Director (L6).

## COMMITS

Sobre `d489eb858` (cabeza de la PR D):

- `9679f62f4` chore(ops): SDD-0719 — guion idempotente de la macro «Cerrar caso» y los atributos caso y titulo
- `5ab7a22b7` chore(ops): SDD-0719 — el guion lee «lock to single conversation» de la bandeja del portal
- `d03fec6fd` docs(runbook): SDD-0719 — encendido de soporte_casos y guion de smokes
- `b4b76b04d` docs(handoff): SDD-0719 — la PR E, … (cabeza revisada)
- `b3e89bf5e` fix(ops): SDD-0719 — revisión de la #873: macro que solo resuelve, ALTO ante lo existente y rol antes de escribir
- `aea28e889` docs(runbook): SDD-0719 — revisión de la #873: macro que solo resuelve, bandeja antes de aplicar y smokes concretos
- el de esta actualización del handoff

## PR / BRANCH

Rama `codex/0719-e-encendido`, **PR #873** (la publicó el Director). Las correcciones se suben con `git push` de avance
rápido. Base: `main`, después de la PR D, que esta rama contiene.

## HANDOFF AL DIRECTOR

- **Impacto documental:** `docs/runbooks/chatwoot-portal-encendido.md` es el documento canónico del encendido de la
  0719 (§8 y §9). La spec §4.6 dice que la macro «envía el mensaje de cierre»: con M2 ya no; pide su línea (dueño: PR A).
  También podría citar en §6 «Medido» el tope de 40 MB del panel.
- Los números de PR del runbook (#865 la B, #871 la C, #872 la D) salen del encargo y de los handoffs.
- Claim liberado al cerrar. No se borró worktree ni rama.


## Corrección de la revisión independiente E-1 / E-2 · 2026-12-06

Worker de la tarea `task_97b2356824d9`. Origen de E `be2a9385e`, con D `e1bf752da`. Los recibos del 1 de diciembre documentan aquel corte.

- **E-1.** En la fila 10 de la cabeza anterior, el caso cerrado sin mensaje podía aprobar. Las filas 10 (macro), 11 (Resolver) y 13 (segundo cierre) usan ahora el mismo veredicto. Se exige un único mensaje nuevo del sistema en el hilo del caso, con su número completo, y el estado Cerrado en el portal. La fila 12b verifica por separado que una respuesta pendiente en la reapertura mantiene abierto el caso y no añade un cierre.
- **E-2.** §8.1, §8.4 y §8.5 cubren seis funciones de la 0576. El contrato compara todos los pares firma/MD5 de la consulta auxiliar con los del preflight. En el corte anterior faltaban `chatwoot_portal_estado_hilo(uuid, bigint)` y `portal_casos_listar()`.
- **Control negativo.** Sobre el runbook de origen se observó la salida permisiva literal y la diferencia de cuatro pares frente a seis. En la tabla corregida se repuso temporalmente el veredicto PASÓ para cero cierres y, por separado, para el número ajeno. Cada mutante falló con «expected 'PASÓ' to be 'FALLÓ'». Cambiar un dígito de la huella de estado del hilo conservando seis filas también hizo fallar la comparación.
- **Control positivo.** Restaurado el documento, `vitest run scripts/chatwoot/__tests__/runbook-soporte-casos.test.mjs scripts/chatwoot/__tests__/configurar-soporte-casos.test.mjs` pasó 35/35 con observaciones ficticias y API simulada. En PGlite pasó el contrato íntegro de la 0576 y se detectaron los tres mutantes seleccionados (cierre sin código, omitir la espera y permitir un único cierre durante toda la vida del caso). Resultado de ese filtro: 4/4 ejecutados, 100 fuera del filtro. ESLint del nuevo contrato, índice de 699 specs y `git diff --check` pasaron.
- **Pendiente.** CI de la nueva cabeza, nueva revisión independiente y, en su ventana autorizada, el smoke observado en el portal y la bandeja. Las pruebas locales se hicieron sin servicios reales ni base compartida. La corrección solo cambia el runbook, su prueba documental y este handoff.
