---
sdd: "0735"
title: "Botón + de acciones rápidas en el topbar del Studio (fase 1)"
status: in-progress
author: "Worker (Orca)"
created: 2026-12-22
updated: 2026-12-22
supersedes: null
superseded_by: null
related: ["0263", "0085", "0139", "0622", "0714"]
confidencialidad: interno
---

# SDD-0735 - Botón + de acciones rápidas (fase 1)

## Contexto y decisión

Sam aprobó el diseño de un botón **+** circular con la marca DTD en el topbar del Studio
que abre un menú con las secciones **Crear / Recibir / Favoritos**. Esta fase 1 no crea
formularios ni mutaciones nuevas: cada acción navega a la pantalla existente (y, cuando
la pantalla ya lo permite, abre su alta con un deep link) y la server action de destino
conserva su guard real.

La implementación reutiliza el patrón canónico de `ActionMenu` (panel en portal con
posición fija, `role="menu"`, roving focus, Escape devuelve foco, clic afuera cierra)
pero introduce `AccionesRapidasMenu` porque este menú necesita secciones, trigger propio
con marca y un diálogo de personalización que `ActionMenu` no ofrece. No se duplica la
lógica de teclado: se replica su contrato y se cubre con pruebas propias.

## Alcance de la fase 1

### 1. Catálogo y permisos (servidor)

- `lib/studio/acciones-rapidas/catalogo.ts`: catálogo puro de 9 acciones y 9 pantallas
  favoritas. Cada entrada declara el módulo RBAC que la habilita.
- `lib/studio/acciones-rapidas/acceso.ts`: filtro **en servidor** con `getStudioAccess`
  (rol de membresía activa, overrides por rol y grants por persona), `canEditModule`
  (acciones que crean/registran), `canAccessModule` (pantallas favoritas), scope de
  almacén (`scopeAllowsModule`, admin exento) y feature flags (`isModuleEnabled`).
- El layout del Studio y el dashboard pasan al menú sólo las acciones/favoritos que la
  persona puede usar. `user_metadata` se lee después y sólo ordena/elige dentro de lo
  disponible: **nunca decide acceso**.
- Defaults de botones por rol:
  - `admin` (Sam): todo lo disponible.
  - `operations` (Alejandro): logística y clientes; por defecto sin botones de finanzas
    (nuevo gasto, pago a proveedor, cobro, nota de entrega). Pago a proveedor ni siquiera
    está disponible por matriz; nuevo gasto puede agregarlo a mano si su módulo lo permite.
  - `accounting` (Joli): finanzas y clientes; por defecto sin botones de operación
    (consolidado) aunque Naviera esté en su matriz y pueda agregarlo a mano.
  - Resto de roles (`commercial`, `warehouse`, `support`, `marketing`): sólo lo que sus
    módulos permitan, sin excepciones duras por persona. `support` es read-only: no recibe
    acciones de creación, pero sí puede marcar favoritos de vista.
- El orden elegido en Personalizar es el que se renderiza: `ContenidoSecciones` recorre la
  lista guardada y sólo agrupa tramos consecutivos de la misma sección (no reagrupa por
  Crear/Recibir). Mover un botón de Recibir por encima de uno de Crear se refleja tal cual.

### 2. Acciones y deep links existentes

| Id | Etiqueta | Sección | Módulo (edición) | Deep link |
|---|---|---|---|---|
| `nuevo-gasto` | Nuevo gasto | Crear | `expenses` | `/studio/gastos?nuevo=1` |
| `pago-proveedor` | Pago a proveedor | Crear | `treasury` | `/studio/tesoreria` |
| `cobro-cliente` | Cobro a cliente | Crear | `collections` | `/studio/cobranzas` |
| `nota-entrega` | Nota de entrega | Crear | `invoices` | `/studio/facturacion?nuevo=1` |
| `cliente-nuevo` | Cliente nuevo | Crear | `clients` | `/studio/clientes?nuevo=1` |
| `invitacion-portal` | Invitación al Portal | Crear | `clients` | `/studio/clientes` (ficha → Configuración) |
| `nuevo-estimado` | Nuevo estimado | Crear | `quotes` | `/studio/cotizador?nuevo=1` |
| `recepcion-cn` | Recepción en China | Recibir | `cn` | `/studio/cn?view=create` |
| `consolidado` | Consolidado | Recibir | `naviera` | `/studio/naviera?nuevo=1` |

- Factura fiscal no existe separada: una sola entrada **Nota de entrega**.
- Los parámetros `?nuevo=1` abren el drawer de alta que ya existe en Gastos, Facturación,
  Clientes, Cotizador y Naviera; `?view=create` ya lo hacía en Almacén CN. Al cerrar el
  drawer se limpia el parámetro. Gastos y Naviera leen `?nuevo=1` con `useSearchParams`
  en cada render para abrir/cerrar el alta también al navegar por cliente o atrás-adelante.
  No se agregaron formularios ni acciones de mutación.

### 3. Personalización y favoritos

- `lib/studio/acciones-rapidas/preferencias.ts`: payload compacto en
  `user_metadata.studio_shortcuts` = `{ acciones: string[], favoritos: string[] }`, sólo
  ids del catálogo. Validación estricta al guardar (rechaza ids desconocidos o duplicados;
  descarta campos de más) y lectura defensiva (descarta ids viejos). Sin migración y sin
  tabla nueva.
- `app/studio/(app)/_actions/acciones-rapidas-actions.ts`:
  `guardarAccionesRapidasAction` exige sesión válida antes de `auth.updateUser`, que sólo
  escribe el metadata del propio JWT. Entra a `EXCEPCIONES` del contrato
  `rbac-actions-guard.test.ts` con la misma justificación que `guardarAparienciaAction`.
- En el menú, un botón pequeño de personalización a la derecha abre un diálogo modal
  (`DrawerShell` centrado) para agregar botones, quitarlos, reordenarlos (subir/bajar) y
  marcar pantallas favoritas. Los cambios son optimistas y se guardan en cola; si falla
  el guardado se avisa con un toast y el cambio queda sólo en la sesión.
- Pantallas favoritas del catálogo: cartera por vencer, embarques sin facturar, gastos por
  contenedor, cobertura por contenedor, reportes contables, clientes por revisar,
  contenedores en camino, estimados y bandeja de conversaciones (esta última respeta el
  flag `chatwoot_inbox`).
- El widget estático `QuickActionsWidget` del dashboard se reemplazó por
  `AccionesRapidasMenu variant="panel"`: mismas secciones, permisos, favoritos y
  personalización que el topbar, sin dos comportamientos distintos. La página del
  dashboard calcula el mismo filtro de servidor y pasa las preferencias iniciales.

### 4. Accesibilidad y móvil

- Trigger circular con marca DTD (`BrandMark` isologo mono-light sobre `--accion`) de
  36 px en escritorio y 44 px en móvil; `aria-label="Acciones rápidas"`,
  `aria-haspopup="menu"`, `aria-expanded` y `aria-controls`.
- Panel `role="menu"` con grupos etiquetados Crear / Recibir / Favoritos; dentro del menú
  sólo hay `group`, `menuitem` y `separator` (sin títulos, párrafos vacíos ni `hr` crudos;
  el título visible de cada grupo sale del pseudo-elemento CSS con `data-seccion`). Un
  favorito vacío es un `menuitem` con `aria-disabled="true"` y fuera del recorrido de
  flechas. Flechas con vuelta, Home/End, Escape cierra y devuelve foco al trigger, Tab
  cierra sin secuestrar, clic afuera cierra sin ejecutar y `Enter`/`Space` activan el
  control nativo.
- El diálogo de personalización usa `DrawerShell` (`role="dialog"`, `aria-modal`,
  focus-trap, Escape y restauración de foco); sus controles tienen nombre accesible.
  En escritorio el objetivo mínimo es 32 px; en touch (<= 767 px o `pointer: coarse`)
  todos los controles del menú y del diálogo —trigger, opciones, subir/bajar/quitar,
  agregar, checkbox, cerrar y Listo— suben a 44 px en `studio.css`. Foco visible con
  `:focus-visible`.

### 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| SGE-00 / BTN-01 | cumplimiento focal | Jerarquía, icono+texto, `role="menu"`, teclado y foco en `AccionesRapidasMenu.test.tsx` |
| A11Y-01 v1.1 | cumplimiento focal | Teclado, ARIA, foco visible y restauración; objetivo táctil 44 px móvil; contraste por tokens. Revisión manual/lector en dispositivo NO EJECUTADO |
| CMP-01 v1.1 | cumplimiento | Componente nuevo registrado como `proposed` en `docs/governance/components/acciones-rapidas-menu.json` con `screenReader` y `contrast` en `pending` (revisión manual pendiente; el schema `evidenceState` admite `pending` y `canonical` lo sigue rechazando). No se declara canonical sin revisión de Sam |
| AUD-01 / MP-01 | no aplica | No hay mutaciones de negocio ni borrado; sólo preferencias propias de pantalla |
| DAT-01 / migraciones | no aplica | Sin cambios de DB ni de datos personales; `user_metadata` propio ya existente |

Excepción declarada: `_actions/acciones-rapidas-actions.ts::guardarAccionesRapidasAction`
en `EXCEPCIONES` del contrato RBAC (escribe sólo el metadata propio con sesión válida).

## Pruebas y validación

- Unitarias puras: `lib/studio/acciones-rapidas/__tests__/acceso.test.ts` y
  `preferencias.test.ts` (roles, overrides, grants, scope, flags, defaults, validación).
- Acción: `app/studio/(app)/_actions/acciones-rapidas-actions.test.ts`.
- Componente y teclado/ARIA/personalización (incluye reordenar entre secciones, menú sólo
  con group/menuitem/separator y controles touch de 44 px):
  `app/studio/_components/acciones-rapidas/AccionesRapidasMenu.test.tsx`.
- Integración topbar/dashboard (incluye tarjeta vacía ausente): `StudioTopbar-acciones-rapidas.test.tsx`,
  `DashboardWidgets.claridad.test.tsx`, `dashboard-enlaces-existen.test.ts`.
- Deep links sincronizados y limpieza de query: `GastosClient.nuevo.test.tsx` y
  `NavieraClient.nuevo.test.tsx`.
- Registro CMP-01 con evidencia pendiente honesta:
  `scripts/__tests__/component-registry.test.ts`.
- Permiso bloqueado en servidor: `acciones-rapidas-servidor.test.ts` (commercial no ve
  Nuevo gasto y `createExpenseAction` directo responde denegación sin escribir).
- Contrato RBAC actualizado: `lib/studio/rbac-actions-guard.test.ts`.

Resultados reales de la corrida local: se registran en el handoff
`.agents/handoffs/task_0416638d4697.md` (PASÓ/FALLÓ/NO EJECUTADO por comprobación).

## Fuera de alcance

- Fase 2 (no implementada): favoritos globales por tenant, otras acciones fuera de las
  nueve aprobadas, atajos de teclado globales, cambios en `ActionMenu` canónico.
- Migraciones, tablas nuevas, cambios en server actions de negocio, publicación, merge o
  despliegue.
- No se ejecutó `pnpm verify` completo ni build/e2e por alcance focal de la tarea.

## Allowlist exacta

| Archivo | Cambio |
|---|---|
| `.agents/handoffs/task_0416638d4697.md` | handoff de la tarea |
| `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs` | prueba PLG-01 con los 14 componentes y evidencia `pending` del alta SDD-0735 |
| `app/studio/(app)/_actions/acciones-rapidas-actions.ts` | server action de preferencias propias |
| `app/studio/(app)/_actions/acciones-rapidas-actions.test.ts` | pruebas de la acción |
| `app/studio/(app)/_components/StudioTopbar.tsx` | monta el menú + en el topbar |
| `app/studio/(app)/_components/__tests__/StudioTopbar-acciones-rapidas.test.tsx` | integración topbar |
| `app/studio/(app)/_components/__tests__/acciones-rapidas-servidor.test.ts` | permiso bloqueado en servidor |
| `app/studio/(app)/layout.tsx` | filtro de servidor con `getStudioAccess` + flags |
| `app/studio/(app)/dashboard/page.tsx` | filtro de servidor para el widget del dashboard |
| `app/studio/(app)/dashboard/_components/DashboardClient.tsx` | pasa la configuración al widget |
| `app/studio/(app)/dashboard/_components/DashboardWidgets.tsx` | reemplaza el widget estático por el menú compartido |
| `app/studio/(app)/dashboard/_components/__tests__/DashboardWidgets.claridad.test.tsx` | prueba del widget reemplazado |
| `app/studio/(app)/dashboard/__tests__/dashboard-enlaces-existen.test.ts` | escanea también el catálogo de acciones |
| `app/studio/(app)/gastos/_components/GastosClient.tsx` | abre/cierra el alta existente con `?nuevo=1` vía `useSearchParams` |
| `app/studio/(app)/gastos/_components/GastosClient.nuevo.test.tsx` | prueba de `?nuevo=1`, sincronización y limpieza de query |
| `app/studio/(app)/facturacion/_components/FacturacionClient.tsx` | abre la nota de entrega existente con `?nuevo=1` |
| `app/studio/(app)/clientes/_components/ClientsClient.tsx` | abre el alta de cliente existente con `?nuevo=1` |
| `app/studio/(app)/cotizador/_components/CotizadorClient.tsx` | abre el estimado existente con `?nuevo=1` |
| `app/studio/(app)/naviera/_components/NavieraClient.tsx` | abre/cierra «Nuevo contenedor» con `?nuevo=1` vía `useSearchParams` |
| `app/studio/(app)/naviera/_components/__tests__/NavieraClient.nuevo.test.tsx` | prueba de `?nuevo=1`, sincronización y limpieza de query |
| `app/studio/(app)/naviera/_components/__tests__/NavieraClient.avance.test.tsx` | mock de `useSearchParams` para la nueva lectura |
| `app/studio/_components/acciones-rapidas/AccionesRapidasMenu.tsx` | componente del menú |
| `app/studio/_components/acciones-rapidas/AccionesRapidasMenu.test.tsx` | pruebas del componente |
| `app/studio/_components/ui/drawer/DrawerShell.tsx` | clase extra opcional en el panel para el objetivo táctil del diálogo |
| `app/studio/studio.css` | estilos, foco visible y objetivos touch de 44 px del menú y diálogo |
| `docs/governance/components/acciones-rapidas-menu.json` | registro CMP-01 `proposed` con `screenReader`/`contrast` `pending` |
| `docs/governance/generated/component-registry.json` | registro generado |
| `docs/governance/templates/component-registry.schema.json` | `evidenceState` admite `pending` (canonical sigue rechazándolo) |
| `scripts/__tests__/component-registry.test.ts` | alta del componente y prueba de `pending` en proposed vs canonical |
| `docs/specs/0735-boton-crear-rapido/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado |
| `lib/studio/acciones-rapidas/acceso.ts` | filtro puro de servidor |
| `lib/studio/acciones-rapidas/catalogo.ts` | catálogo de acciones y favoritos |
| `lib/studio/acciones-rapidas/preferencias.ts` | validación/lectura/resolución de preferencias |
| `lib/studio/acciones-rapidas/__tests__/acceso.test.ts` | pruebas de acceso |
| `lib/studio/acciones-rapidas/__tests__/preferencias.test.ts` | pruebas de preferencias |
| `lib/studio/rbac-actions-guard.test.ts` | excepción justificada y conteos actualizados |
