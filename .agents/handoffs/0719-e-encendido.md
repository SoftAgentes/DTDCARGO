# Handoff — SDD-0719 PR E: la macro «Cerrar caso», el encendido y los smokes (2026-12-01)

- **Owner:** `worker-0719-e` (subagente del Worker de la SDD-0719). Sesión escritora única del árbol.
- **Ruta:** `DTD-worktrees/0719-e-encendido` (creado con `scripts/harness-worktree.mjs start 0719-e-encendido --from
  origin/codex/0719-d-puente`). **Rama:** `codex/0719-e-encendido`, nacida de `d489eb858` (cabeza de la PR D, que trae
  la B y la C).
- **SDD:** 0719, PR E (§7). **Carril:** con revisión previa. `scripts/carril.mjs` sobre el diff: `revision` por
  `scripts/chatwoot/configurar-soporte-casos.mjs` (integraciones, «chatwoot» en la ruta); el runbook y la prueba solos
  serían rápidos.
- **Permisos del encargo:** commits y handoff. **Sin push ni PR.** Sin VPS, sin producción y sin ejecutar el guion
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
| Pruebas (20) | `scripts/chatwoot/__tests__/configurar-soporte-casos.test.mjs` |
| Runbook: §8 encendido y §9 smokes, aviso en la cabecera, fila 7 de §3 | `docs/runbooks/chatwoot-portal-encendido.md` (se extendió el vigente; no se creó otro) |

### El guion

- Lee `CHATWOOT_URL` (obligatoria: sin origen por defecto, a diferencia del puente), `CHATWOOT_ACCOUNT_ID`,
  `CHATWOOT_ROUTER_TOKEN` y, opcional, `CHATWOOT_INBOX_PORTAL_ID`: los nombres del puente (`lib/studio/chatwoot/config.ts`,
  `router-api.ts`, `portal.ts`).
- Definiciones de atributo **de conversación** `caso` («Caso») y `titulo` («Título del caso»), tipo `text`. Busca por clave
  y modelo, compara nombre visible, tipo y descripción, y crea (`POST`) o actualiza (`PATCH /:id`) solo lo distinto.
- Macro «Cerrar caso», `visibility: global`, acciones `send_message` (texto de cierre) y `resolve_conversation`
  (`action_params: []`, como el editor del panel; `null` cuenta como igual). Busca por nombre; dos con el mismo nombre =
  ALTO y no toca ninguna.
- **Agregado, solo lectura:** `GET inboxes/:id` de la bandeja del portal. Si no es `Channel::Api` o tiene
  `lock_to_single_conversation` encendido (o no lo dice), ALTO y sale en 4. Nunca escribe en la bandeja.
- Ensayo en seco por defecto (solo GET). `--aplicar` escribe y vuelve a leer: si algo sigue distinto, sale en 4. Si la
  macro vuelve «personal», el token no es de un administrador: sale en 4.
- `redirect: "error"` (el token va en la cabecera `api_access_token`, que `fetch` no quita en una redirección a otro
  origen); 20 s por llamada; los errores dicen método, ruta y código HTTP, nunca el cuerpo ni el token.
- Corre por ruta o por stdin (`docker exec -i <contenedor-web> node --input-type=module - [--aplicar] < …`), así el
  token no sale del contenedor de la web.
- Salidas: 0 bien · 2 configuración/argumentos · 3 API · 4 ambigüedad, comprobación o bandeja.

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
| **La macro puede leer el atributo `caso`** | `send_message` → `Messages::MessageBuilder` con `content` y sin `message_type` → `outgoing`. `Message` incluye `Liquidable`: `before_create :process_liquid_in_content` en todo mensaje saliente con contenido, con `conversation` = `ConversationDrop`, cuyo método público `custom_attribute` devuelve el hash de atributos personalizados. Por eso el texto usa `{% if conversation.custom_attribute.caso %} {{ conversation.custom_attribute.caso }}{% endif %}`. Lo que va entre comillas invertidas no se procesa (`modified_liquid_content`); el texto no lleva ninguna | Que el cliente reciba el código resuelto (§9, fila 10) |
| Acciones válidas y forma | `Macro::ACTIONS_ATTRS` incluye `send_message` y `resolve_conversation`; `ActionService#resolve_conversation(_params)` ignora los parámetros; `send_message(message)` usa `message[0]`. El editor manda `action_params: []` para las acciones sin entrada | — |
| API de macros | `GET /macros` → `{ payload: [...] }` (`id`, `name`, `visibility`, `actions`); `POST /macros` y `PATCH /macros/:id` con `name`, `visibility`, `actions` en la raíz | Que el `PATCH` real deje `actions` igual a lo mandado (el guion lo comprueba releyendo) |
| Permisos | `Macro#set_visibility` baja a `personal` si el usuario es agente; `MacroPolicy#update?` de una global exige administrador; `CustomAttributeDefinitionPolicy` exige administrador para crear y actualizar | Que el usuario del `CHATWOOT_ROUTER_TOKEN` sea administrador de cada cuenta (si no, el guion sale en 3 o 4) |
| API de atributos | `GET /custom_attribute_definitions?attribute_model=conversation_attribute` → arreglo; `attribute_display_type` y `attribute_model` salen como texto (`"text"`, `"conversation_attribute"`); crear y actualizar con `{ custom_attribute_definition: {...} }`; clave única por cuenta y modelo | Que el panel muestre `caso` y `titulo` con su nombre (NV-8, §9 fila 2) |
| Macro y bandejas | `Macro` no tiene bandeja: una macro global sirve en toda la cuenta | Riesgo operativo anotado en §8.6 |
| «Lock to single conversation» | El JSON de la bandeja trae `lock_to_single_conversation`; `ConversationBuilder` devuelve `contact_inbox.conversations.last` si está encendido | Medirlo en cada cuenta (§8.1 paso 7) |
| **NV-2, nuevo** | En la bandeja API el modelo `Attachment` no valida tamaño (solo en `Channel::WebWidget`), pero **el panel del agente** compara con `MAXIMUM_FILE_UPLOAD_SIZE` (40 MB por defecto) antes de subir (`useFileUpload.js`). Con el valor por defecto, un agente no puede mandar un video de más de 40 MB | Leer el valor en cada instancia y que Sam decida (§8.7). `getMaxUploadSizeByChannel` de `@chatwoot/utils` no se leyó: se supone que para el canal API devuelve el valor por defecto |

## Decisiones y desvíos

1. **Se extendió el runbook vigente** (§8 y §9 nuevas) en vez de crear otro: cabe en su estructura y está en la
   allowlist §9 de la spec.
2. **`CHATWOOT_URL` obligatoria en el guion.** El puente cae al origen de producción si falta; un guion que escribe no
   debería.
3. **Lectura de la bandeja agregada al guion**, solo lectura. No estaba pedida; sirve al paso 7 del runbook y no amplía
   lo que el guion escribe.
4. **El interruptor no se puede encender por cliente** (`feature_flags` por tenant): el runbook lo dice y propone el
   recorrido completo en el tenant de prueba y, en producción, una ventana controlada con un smoke corto y la vuelta
   atrás a mano (§8.3).
5. **Días 6 y 8 y 13 meses**: SQL de escritura solo para la base de prueba, con OK; en producción, el contrato de la
   0574 y de la 0576, o el reloj de verdad.
6. **La palabra visible** sigue «caso» (D-1 pendiente de Sam). Cambiarla en la macro es cambiar `NOMBRE_MACRO` y
   `MENSAJE_CIERRE` y volver a correr el guion: lo actualiza sin duplicar (`PATCH`) solo si el nombre sigue siendo
   «Cerrar caso»; con otro nombre crearía una macro nueva y la vieja se borra a mano.

## VALIDACIÓN

| Comprobación | Resultado | Comando y cifra |
|---|---|---|
| Pruebas del guion | **PASÓ** | `npx vitest run scripts/chatwoot`: 1 archivo, **20 de 20** (crear desde cero e idempotencia en la segunda corrida, igual = sin escrituras, distinto = `PATCH` solo de lo distinto, personal → global, ensayo en seco solo GET, error al leer, error al escribir, sin red, dos macros, macro personal, comprobación posterior, token ausente de lo impreso, texto de la spec, bandeja apagada/encendida/otro canal/sin dato, configuración y argumentos) |
| Mutantes manuales | **PASÓ** | 10 mutaciones del guion (ensayo que escribe, comparación de atributos anulada, sin `redirect: "error"`, ambigüedad anulada, visibilidad ignorada, comprobación posterior anulada, salida de la bandeja ignorada, lock ignorado, canal ignorado, dato ausente ignorado): todas caen. La de la comprobación posterior sobrevivió a la primera tanda y se agregó su prueba |
| Corrida en seco del guion con `fetch` simulado | **PASÓ** | `node --import <fetch-falso> scripts/chatwoot/configurar-soporte-casos.mjs` y por stdin con `--dry-run`: dos GET, plan «= caso / + titulo / + macro», «Pendientes: 2. Nada se escribió», salida 0. `--apply` → salida 2; sin `CHATWOOT_URL` → salida 2 |
| Lint | **PASÓ** | `npx eslint scripts/chatwoot`: 0 errores, 0 advertencias (los dos archivos revisados) |
| Tipos (`tsc`) | **NO APLICA** | `tsconfig.json` tiene `allowJs: false`; no hay TypeScript en el diff |
| Índice de specs | **PASÓ** | `node scripts/build-docs-index.mjs --check`: 699 specs, sincronizado |
| `git diff --check` | **PASÓ** | sin salida |
| Voseo | **PASÓ** | `node scripts/buscar-voseo.mjs`: ninguna aparición en los archivos de esta tarea (las 2 que reporta son ajenas) |
| Literales sensibles | **PASÓ** | sin IP, dominios internos, correos ni tokens nuevos en el diff; el runbook usa `<contenedor-web>`, `<origen-de-chatwoot>`, `<tenant de prueba>` |
| Carril | informativo | `revision` (ver cabecera) |
| `pnpm verify` | **NO EJECUTADO** | el diff no toca producto; se corrieron las comprobaciones que le aplican |
| Chatwoot real, VPS, bases | **NO EJECUTADO**, a propósito | ninguna conexión |

## PENDIENTES DE ESTA TAREA

1. Revisión independiente de la PR (carril con revisión previa).
2. Lo que solo el smoke confirma (tabla de arriba): Liquid resuelto en el mensaje de cierre, NV-1, NV-3, NV-8, el lock en
   cada cuenta, el administrador del token y NV-2 por tramos.
3. **Decisión de Sam en NV-2** si algún tramo queda bajo 50 MB, en particular `MAXIMUM_FILE_UPLOAD_SIZE` (40 MB por
   defecto) para el video que manda el agente.
4. Correr el guion en la cuenta 2 (prueba) y en la cuenta 1 (producción), cada una con su OK nominal (runbook §8.1
   paso 6).

## FUERA DE ALCANCE DETECTADO

- **La macro global aparece en todas las bandejas** (WhatsApp, Instagram, correo). Ejecutarla fuera del portal manda
  «Cerramos tu caso. …» a ese cliente. Chatwoot CE no limita macros por bandeja; solo queda avisar al equipo (anotado en
  el runbook).
- **El panel de Chatwoot frena en 40 MB** lo que sube el agente: la spec promete video de 50 MB en los dos sentidos
  (S-3, S-5). Va a Sam como parte de NV-2.
- La allowlist §9 de la spec nombra `.agents/handoffs/0719-soporte-casos-con-archivos.md`, no este handoff
  (`0719-e-encendido.md`), igual que en las PR C y D. Pide una línea en la spec (dueño: PR A).

## COMMITS

Sobre `d489eb858` (cabeza de la PR D):

- `9679f62f4` chore(ops): SDD-0719 — guion idempotente de la macro «Cerrar caso» y los atributos caso y titulo
- `5ab7a22b7` chore(ops): SDD-0719 — el guion lee «lock to single conversation» de la bandeja del portal
- `d03fec6fd` docs(runbook): SDD-0719 — encendido de soporte_casos y guion de smokes
- el de este handoff (`docs(handoff): SDD-0719 — …`)

## PR / BRANCH

Rama `codex/0719-e-encendido`, **sin publicar**. Base sugerida: `main`, después de la PR D, que esta rama contiene.

## HANDOFF AL DIRECTOR

- **Impacto documental:** `docs/runbooks/chatwoot-portal-encendido.md` es el documento canónico del encendido de la
  0719 (§8 y §9); la cabecera apunta ahí. La spec podría citar en §6 «Medido» lo de Liquid y el tope del panel (no la
  toqué: es de la PR A). Ningún otro documento cambió.
- Los números de PR del runbook (#865 la B, #871 la C, #872 la D) salen del encargo y de los handoffs; confírmalos al
  publicar.
- Claim liberado al cerrar. No se borró worktree ni rama.
