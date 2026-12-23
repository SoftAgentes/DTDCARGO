---
sdd: "0745"
title: "Accesibilidad visual del Portal autenticado"
status: in-progress
author: "Worker UI/UX (Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0741", "0603", "0686"]
confidencialidad: interno
---

# SDD-0745 - Accesibilidad visual del Portal autenticado

## Contexto

La auditoría sintética de la ronda SDD-0741 (52 rutas autenticadas, 209 capturas
BEFORE, preview local contra stub loopback, sin RLS real ni producción) dejó
defectos concretos en el Portal autenticado. Esta tarea corrige los que caen en
`app/portal`, el layout/shell autenticado y la presentación de `lib/portal`, sin
cambiar consultas, permisos, RLS, RPC, server actions ni contratos de datos.

Evidencia privada (fuera del repo, sin PII ni montos reales):
`C:\Users\hailu\AppData\Local\Temp\opencode\ui0741-audit\auth-synth\EVIDENCIA.md`,
`reporte-coordinacion.txt`, `before/` (209 PNG), y la recaptura AFTER de esta
tarea en `auth-synth\after-0745/` (133 PNG: 33 rutas × 4 tamaños + cajón 390,
más `after-0745-results.json`, `after-0745-contrast.txt`).

## Alcance

Solo presentación, accesibilidad visual y manejo visual de estado en el Portal.
No se cambian consultas, permisos, RLS, RPC, migraciones ni lógica financiera.
El versionado diario de SDD-0745/#943 se registra como `2026.12.23.5` en
`docs/actualizaciones/2026-12-23.json`, conservando `.1` de #940, `.2` de #939,
`.3` de #941 y `.4` de #942; no se alteran otros días ni se renumeran entradas.

## Defectos reproducidos y correcciones

| # | Ruta / pantalla | Defecto BEFORE | Cambio | Evidencia / prueba |
| --- | --- | --- | --- | --- |
| D1 | `/portal` (shell móvil, 390/360) | El cajón cerrado dejaba 8 enlaces enfocables fuera de pantalla (`x≈−220`); botón de menú sin `aria-expanded`/`aria-controls`; al abrir el foco no entraba en la navegación; `nav` sin `role="dialog"`/`aria-modal`/`inert`; Escape sí cerraba. | `PortalSidebar.tsx`: en `<1024px` el cajón cerrado lleva `inert` + `aria-hidden`; al abrir se declara `role="dialog"`/`aria-modal`, el foco entra en la navegación (enlace activo), Tab/Shift+Tab ciclan dentro (filtrando `inert`/CSS oculto), los controles solo-escritorio/ solo-móvil quedan `inert` fuera de su breakpoint y Escape devuelve el foco al botón de menú. `PortalTopbar.tsx`: `id="portal-menu-trigger"`, `aria-expanded={menuOpen}`, `aria-controls="portal-sidebar"`. `PortalShell.tsx`: pasa `menuOpen={mobileOpen}`. En escritorio la barra nunca queda inerte. | `app/portal/_components/PortalSidebar.drawer.test.tsx` (4 pruebas) + `ui-portal-0745-estilos.test.ts`; medición AFTER: cerrado `inert=true`, `aria-hidden="true"`, 8 Tab sin sidebar/offscreen; abierto `aria-expanded="true"`, `role="dialog"`, `aria-modal="true"`, foco en `nav` («Inicio»); Escape restaura `inert`/`aria-hidden` y foco en el trigger. Captura `after-0745/390-portal-drawer.png`. |
| D5 | `/portal/referidos` (390 y 360) | Chip «Próximamente» recortado: `right=405` en 390 y `right=390` en 360 (viewport 360); tarjeta termina en 340, 30 px fuera. | `referidos/page.tsx`: las dos cajas del hero pasan a `grid-cols-1 sm:grid-cols-2` (apiladas en móvil); la fila del monto/chip usa `flex-wrap` y `min-w-0`; el chip admite `max-w-full` + `whitespace-normal`; el chip de «Tus créditos» también envuelve y sube de `text-grey-500` a `text-grey-700` (AA). | `page.test.tsx` (prueba D5/D6); medición AFTER: 390 chip `left=142 right=253` dentro de tarjeta `cardRight=370`, créditos `right=341`; 360 chip `right=253` dentro de `cardRight=340`, créditos `right=311`; ambos `fitsViewport`/`fitsCard` true. Capturas `after-0745/{360,390}-portal-referidos.png`. |
| D6 | `/portal`, `/portal/cotizaciones`, `/portal/referidos`, `/portal/club`, `/portal/academia`, `/portal/academia/[courseId]` | Verde de éxito `#1f8a5b` por debajo de 4.5:1 como texto: 4.33:1 sobre blanco, 3.81:1 sobre `#f2f0ec` (chip «Buen espacio disponible», «Convertida en el envío»/código, `+$15,00`, chip «Activa», chips «Preview» y «Completado»). El chip «Completado» de `/portal/academia` lo detectó la revisión independiente de #943: el stub original no mostraba cursos completados. | `app/globals.css`: tokens de Portal `--portal-success-ink: #156a44` (claro) y `var(--color-status-success-on-dark)` (`#6ee7a8`, oscuro). `ConvertedNote.tsx`, `PortalNextSailingCard.tsx`, `referidos/page.tsx`, `club/page.tsx`, `academia/page.tsx` (chip «Completado») y `academia/[courseId]/page.tsx` usan el token AA para texto; el chip de espacio pasa a texto `--color-ink` con punto de color (el estado no depende solo del color). | `ui-portal-0745-estilos.test.ts` mide AA: claro 6.61:1 blanco, 6.25:1 papel, 5.73:1 grey-100, 5.45:1 tinte 12 % blanco, 4.83:1 tinte 12 % grey-100; oscuro 9.69:1 card, 11.93:1 papel, 8.47:1 grey-100, 7.33:1 tinte 12 % card, 6.41:1 tinte 12 % grey-100. `academia/__tests__/page.test.tsx` fija el chip «Completado» con la clase del token AA y el estado incompleto sin él. Barrido de contraste AFTER sin hallazgos en esas rutas. |
| D7 | `/portal/facturas/[code]/comprobante` | Etiquetas `#9b9b9b` 9.5-10 px sobre blanco = 2.78:1; «Pendiente» y saldo en dorado `#b8893a` = 3.14:1; slogan del pie navy con vino `#7f0f1a` = 1.56:1. | `comprobante/page.tsx`: paleta `--doc-*` ajustada a AA: `--doc-ink-mute` `#6B6B6B` (5.33:1), `--doc-success` `#156A44` (6.61:1 / 5.35:1 sobre tinte 14 %), `--doc-warning` `#7A5A1F` (6.34:1 / 5.19:1), `--doc-danger` `#B02A34` (6.51:1 / 5.18:1); nuevo `--doc-wine-on-dark: #D59FA7` para el slogan del pie navy (7.34:1 sobre `#0F1E3D`). Se actualiza el comentario de paleta. | `page.test.tsx` (prueba D7 + paleta); `ui-portal-0745-estilos.test.ts` (contraste de tokens sobre blanco/tinte/ navy); barrido AFTER del comprobante en 1440/768/390/360: 0 hallazgos. Capturas `after-0745/1440-portal-factura-comprobante.png` y `after-0745/360-portal-factura-comprobante.png`. |
| D10 | Sidebar/pie del Portal (escritorio y móvil) | Tinta suave del sidebar `rgba(255,255,255,0.55)` en claro medía 4.48:1 sobre `#243c6b` (límite AA en etiquetas de 8.5-9.5 px); en oscuro `0.5` medía 3.89:1 sobre `#26406f`; el nav no tenía `min-h-0` y el pie del cajón no reservaba safe-area. | `app/globals.css`: `--portal-nav-ink-soft` sube a `rgba(255,255,255,0.72)` en claro (6.48:1) y oscuro (6.22:1). `PortalSidebar.tsx`: nav con `flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain`; `paddingBottom: env(safe-area-inset-bottom, 0px)` en el aside; secciones de pie `flex-shrink-0` para que el nav haga scroll sin empujar/solapar el Shipping Mark ni el botón Colapsar. | `ui-portal-0745-estilos.test.ts` (contraste de alfa sobre extremo claro y clases de layout); medición AFTER: 1440×900 aside 0-900, nav 124-779, Shipping Mark bottom 805, Colapsar bottom 900; 360×800 cajón abierto, Shipping Mark bottom 761 < 800; 1024×520 nav con `overflow-y:auto` (client 275, scroll 567) y pie visible en 425/520 sin solape. |
| D8 | `/m/erp/bitacora/tarea/[id]` | Checklist completado «Paso demo 2» `#9b9b9b` 2.78:1. | **FUERA DE ALCANCE**: pertenece a `app/m`, excluido de esta superficie; asignado explícitamente a SDD-0746 por Dirección. | Confirmado por Dirección en la respuesta de turno; no se editó `app/m`. |

## Otros hallazgos revisados

- Overflow horizontal AFTER en 33 rutas del Portal × 1440/768/390/360:
  `scrollWidth === clientWidth`; los únicos nodos fuera de viewport son los SVG
  del indicador de desarrollo de Next.js (`.styles-module__*` / sin clase de
  producto), artefacto de preview documentado en SDD-0741.
- Contraste AFTER en 33 rutas × 4 tamaños: sin hallazgos reales. En `/portal`
  el escáner reporta «Yiwu»/«Valencia» (texto SVG cuyo `fill` es claro; falso
  positivo ya documentado en SDD-0741).
- Observación semántica no bloqueante de SDD-0741 (rutas sin `<h1>`): no se
  tocó en este cambio visual.
- `/portal/compras/PRE-0001/documento` devolvió 404 en el preview local porque
  el interruptor `portalEnabled()` del entorno de preview está apagado; no es
  un defecto de esta tarea ni se cambió esa ruta. El stub además no implementa
  `create_document_workspace` (limitación de preview, no de producción).
- Realtime del stub (`/realtime/v1/websocket` 404) genera un error de consola
  en `/portal/soporte/caso/...`: artefacto del stub, no del cambio.

## No entra

- Cambiar consultas, permisos, RLS, RPC, server actions, migraciones ni lógica
  financiera.
- Editar `app/m`, `app/studio`, `app/(public)`, componentes públicos, lógica
  financiera ni migraciones.
- Rediseñar pantallas o introducir dependencias nuevas.
- Alterar o renumerar las versiones diarias `.1`-`.4` existentes ni otros días.
- Aplicar migraciones, publicar, fusionar o tocar producción.

## Reglas que se conservan

- Tokens y patrones existentes; los tokens nuevos de Portal se declaran en el
  bloque `.portal-sys` / su override oscuro de `app/globals.css`, sin tocar los
  tokens base de otras superficies.
- La frontera público ↔ ERP se mantiene; no se importó `@/lib/studio`,
  `@/lib/db` ni `@supabase/*` en público ni se cambió la lógica de sesión.
- El cajón conserva apertura/cierre, Escape, clic en velo y cierre al navegar;
  ahora además es inerte cerrado, anuncia su estado y administra foco/Tab.
- El comprobante sigue siendo una hoja blanca fija (claro) incluso en modo
  oscuro del Portal.

## Evidencia AFTER

- `C:\Users\hailu\AppData\Local\Temp\opencode\ui0741-audit\auth-synth\after-0745\`
  - 133 PNG: 33 rutas de Portal × 1440×900, 768×1024, 390×844, 360×800 + cajón
    del Portal en 390.
  - `after-0745-results.json`: overflow, contraste, D1 (inert/aria/foco/Escape),
    D5 (rects de chips a 390/360) y D10 (aside/nav/pie a 1440, 360 y 1024×520).
  - `after-0745-contrast.txt`: barrido de contraste AFTER por ruta y tamaño.
  - `{1440,768,390,360}-portal-academia-completado.png` y
    `academia-completado-results.json`: curso demo completado en el stub;
    chip «Completado» presente, en viewport, color `rgb(21,106,68)` y
    contraste 6.61:1 sobre blanco en los cuatro tamaños.
- Preview local `http://localhost:4311` contra stub loopback `127.0.0.1:54329`,
  cookies y datos dummy (`demo.cliente@example.test`, `DTD-9001`); sin PII, sin
  secretos, sin producción. No prueba RLS ni permisos reales.

## Versionado diario

- `docs/actualizaciones/2026-12-23.json` incluye la versión **2026.12.23.5**
  de SDD-0745 / PR #943 y conserva **2026.12.23.1** de #940, **2026.12.23.2**
  de #939, **2026.12.23.3** de #941 y **2026.12.23.4** de #942; no se alteró
  ningún otro día.
- `lib/studio/actualizaciones/registro.ts` importa el archivo del día
  (`2026-12-23.json`) y ya estaba registrado; no requirió cambios.
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`,
  `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
  y `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
  comprueban versiones `.1`-`.5`, contenido de `.3`/`.4`/`.5` y localizadores
  fuertes por fila dentro del `tabpanel` (título, versión, PR y enlace).

## Allowlist

- `app/globals.css`
- `app/portal/_components/PortalSidebar.tsx`
- `app/portal/_components/PortalTopbar.tsx`
- `app/portal/_components/PortalShell.tsx`
- `app/portal/_components/ConvertedNote.tsx`
- `app/portal/_components/PortalSidebar.drawer.test.tsx` (nuevo)
- `app/portal/__tests__/ui-portal-0745-estilos.test.ts` (nuevo)
- `app/portal/(app)/_components/PortalNextSailingCard.tsx`
- `app/portal/(app)/referidos/page.tsx`
- `app/portal/(app)/referidos/__tests__/page.test.tsx`
- `app/portal/(app)/club/page.tsx`
- `app/portal/(app)/academia/page.tsx`
- `app/portal/(app)/academia/[courseId]/page.tsx`
- `app/portal/(app)/academia/__tests__/page.test.tsx` (nuevo)
- `app/portal/(app)/facturas/[code]/comprobante/page.tsx`
- `app/portal/(app)/facturas/[code]/comprobante/page.test.tsx`
- `docs/actualizaciones/2026-12-23.json`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
- `docs/specs/0745-ui-ux-portal-autenticado/`
- `docs/specs/README.md` (índice generado)
- `.agents/handoffs/task_3984906f3018.md`

## Verificación

- `pnpm install --frozen-lockfile`: PASÓ (817 paquetes reutilizados; lockfile congelado).
- `pnpm test` focal (9 archivos, 130 pruebas): PASÓ — `PortalSidebar.drawer.test.tsx`,
  `ui-portal-0745-estilos.test.ts`, `PortalShell.test.tsx`, `PortalTopbar.test.tsx`,
  `referidos/__tests__/page.test.tsx`, `comprobante/page.test.tsx`,
  `claridad-portal-contract.test.ts`, `PortalDashboardNorte.test.tsx`,
  `portal-tracking-0730.test.tsx`.
- ESLint focal de los TSX/TS tocados: PASÓ (0 errores; CSS ignorado por la config).
- `pnpm typecheck`: PASÓ (`tsc --noEmit` sin errores).
- Pruebas de versionado diario `.1`-`.5` (actualizaciones/menú/sección): PASÓ (3 archivos, 26 pruebas).
- ESLint focal de los tests de actualizaciones/menú/sección: PASÓ (0 errores).
- Integración con `origin/main` (`0891970d8`, que trae #941/#942): conflictos resueltos conservando `.1`-`.5`, pruebas de actualizaciones/menú/sección + focales PASÓ (9 archivos, 129 pruebas), ESLint focal y typecheck PASARON.
- `pnpm docs:index` / `pnpm docs:check`: PASÓ (índice regenerado y sincronizado, 726 specs).
- `pnpm sdd:check`: PASÓ (numeración sin repetidos; 726 specs · 578 migraciones).
- `pnpm governance:check` / `pnpm components:check`: PASÓ (29 políticas aprobadas, cápsula vigente; CMP-01 válido).
- `pnpm build` / `pnpm verify` / e2e completos: NO EJECUTADO por instrucción de
  Dirección (turno acotado; CI y revisión independiente los cubren).
- RLS real, permisos reales y producción: NO DISPONIBLE / fuera de alcance.

## Criterios de aceptación

1. D1, D5, D6, D7 y D10 quedan corregidos sin cambiar consultas, permisos,
   contratos ni lógica financiera, con prueba determinista de regresión.
2. D8 queda documentado como fuera de alcance (`/m`, SDD-0746).
3. Capturas AFTER 1440/768/390/360 y mediciones en carpeta privada fuera del
   repo, sin PII ni secretos.
4. Los contrastes corregidos cumplen AA en claro y oscuro; sin desbordes
   horizontales nuevos en las rutas del Portal.
5. Validaciones focales, typecheck, docs:check, sdd:check y governance/components
   reportadas con resultado real.
6. PR abierta contra `main`, sin fusionar ni publicar, sin migraciones, con la
   versión diaria `2026.12.23.5` registrada y conservando `.1`-`.4`.
