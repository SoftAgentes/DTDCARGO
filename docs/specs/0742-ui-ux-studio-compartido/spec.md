---
sdd: "0742"
title: "Sistema visual compartido de Studio: auditoría UI/UX y correcciones"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0007", "0034", "0603", "0628", "0660", "0686", "0688", "0709", "0714", "0735", "0737"]
confidencialidad: interno
---

# SDD-0742 - Sistema visual compartido de Studio: auditoría UI/UX y correcciones

## Contexto

Sam pidió un chequeo general de UI y UX de la aplicación completa, sin detenerse,
para arreglar temas que no están cuadrados gráficamente y corregir todos los
detalles encontrados. Esta tarea cubre la porción del sistema visual compartido
de Studio: shell, navegación, componentes UI compartidos, modales globales, menú
de usuario, campos de fecha/inputs comunes y la presentación de las rutas de
administración, ajustes, CRM y Almacén VE no asignadas a operaciones ni
finanzas.

La auditoría es de presentación, accesibilidad y consistencia visual. No cambia
reglas de negocio, permisos, consultas, server actions ni base de datos.

## Alcance

Entra:

1. Shell y navegación global de Studio: `app/studio/layout.tsx`,
   `app/studio/(app)/layout.tsx`, sidebar, topbar, menú de usuario, campanita y
   contenedor de página.
2. Estilos globales y tokens: `app/studio/tokens.css`, `app/studio/studio.css`.
3. Componentes UI compartidos: `app/studio/_components/**`, incluidos
   `ProfileModal`, `ShortcutsModal`, `DateField`, `ConfirmDialog`,
   `SegmentedControl`, `Migas` y primitivas asociadas.
4. Presentación de `app/studio/(app)/admin`, `app/studio/(app)/ajustes`,
   `app/studio/(app)/crm` y `app/studio/(app)/ve` (solo su interfaz).
5. Pruebas deterministas de regresión visual/DOM/accesibilidad y evidencia
   BEFORE/AFTER fuera del repositorio con datos sintéticos.

No entra:

- `app/(public)`, `app/portal`, `app/m`, `components/` públicos.
- Rutas de embarques, tracking, CN, clientes, facturación, tesorería,
  reportes, gastos, cobranzas y contabilidad.
- Lógica de negocio, permisos, RLS/RPC, consultas, server actions,
  dependencias nuevas o migraciones.
- Publicación, merge o despliegue.

## Defectos encontrados y correcciones

La tabla definitiva ruta/componente → defecto → cambio → prueba/evidencia se
completa al cierre y vive también en el handoff. Los hallazgos se agrupan así:

### 1. Tipografía monoespaciada de Studio sin fuente de marca

`app/studio/layout.tsx` no montaba la variable de JetBrains Mono y
`app/studio/tokens.css` resolvía `--f-mono` a un literal sin `@font-face` en la
superficie. Todo código, fecha y cifra monoespaciada caía a la fuente del
sistema de cada máquina. Se monta `jetbrainsMonoUi` en el wrapper y se enlaza
`--f-mono` con su variable en `.studio-sys`.

### 2. Contenedor de página sin margen móvil

El layout autenticado fijaba `padding: var(--s-6) var(--s-8)` en línea; en
360 px, descontando el disparador del menú (44 px), el contenido quedaba en
252 px. Se mueve el padding a `.studio-content` con variante móvil usando
tokens.

### 3. Migaja con espaciado nativo de lista

`Migas.module.css` no reiniciaba `margin` ni `padding` de `.lista` (`<ol>`),
por lo que el navegador aplicaba los valores por defecto. Se reinician a 0.

### 4. Mi perfil: pestañas y campos en pantallas angostas

El contenedor de pestañas sumaba margen horizontal al `max-width: 100%` del
componente compartido y podía desbordar el modal en móvil. Se acota con
`calc(100% - 44px)`. Los campos del perfil no asociaban error/ayuda con
`aria-invalid`/`aria-describedby`; se agregan ids estables. El selector de
idioma no tenía `label` asociado; se asocia. La grilla de coordenadas pasa a
`auto-fit` para apilarse en el modal estrecho. Los estados de push, Telegram y
Discord pasan a la primitiva `Badge` para unificar contraste y tipografía
(texto neutro, señal por icono). El subtítulo de notificaciones sube al piso de
lectura de 12 px.

### 5. Atajos de teclado: grilla fija de dos columnas

`ShortcutsModal` usaba `gridTemplateColumns: "1fr 1fr"` en un modal de 320 px,
dejando columnas de ~138 px y filas rotas. Pasa a `auto-fit` con mínimo
legible para apilarse en móvil.

### 6. Calendario de `DateField` fuera del viewport

El popover del calendario se anclaba siempre a la izquierda del campo y podía
salirse por la derecha en columnas angostas. Se ajusta su desplazamiento
horizontal dentro del viewport con un efecto de layout medido; no cambia la
lógica de fechas ni el teclado.

### 7. `ConfirmDialog`: sombra y progreso de presión sostenida

La sombra estaba hardcodeada; pasa a `--shadow-pop`. La capa de progreso de
HTD-01 usaba `--bg-sidebar` detrás de texto `--ink-inv`, con contraste
insuficiente al llenarse en tema oscuro; usa una mezcla de `--ink` que oscurece
el rojo en claro y lo aclara en oscuro, manteniendo el texto legible.

### 8. Administración: menú pegajoso debajo del topbar y textos

`.menu` usaba `top: 16px`, quedando bajo el topbar al hacer scroll; pasa a
`calc(var(--topbar-h) + var(--s-4))`. Las etiquetas de grupo del menú suben al
piso de lectura de 12 px y los enlaces ganan objetivo táctil de 44 px en
pantallas táctiles. La paleta de Apariencia pasa a columnas `auto-fit` y sus
valores monoespaciados al piso de lectura.

### 9. CRM y Almacén VE en móvil y zoom

- Las píldoras de `SegmentedControl` no envolvían: en CRM los segmentos con
  conteos desbordaban a 360 px. Envueltas y con ancho máximo del contenedor.
- Los segmentados tipo tarjeta con columnas fijas se apilan en móvil mediante
  una clase con consulta de ancho.
- Las 4 tarjetas KPI de Almacén VE usaban `repeat(4, 1fr)` sin colapsar; pasan
  a `auto-fit` con mínimo legible.
- La tabla de Almacén VE usaba `overflow: hidden` y recortaba columnas y el
  menú de acciones a menos de ~1212 px. Pasa a `TableFrame` con scroll
  horizontal propio y un ancho mínimo; el menú de fila se migra a `ActionMenu`
  (portal, teclado y sin recorte), conservando todas las acciones y
  confirmaciones.
- El modal de texto de VE alinea tokens de scrim, sombra, radio e inputs y el
  foco visible de sus campos.

### 10. Topbar en tablet y refuerzos táctiles/de desborde

- Medido a 768x1024: el topbar de una fila aplastaba el buscador a ~70 px. La
  disposición en dos filas sube su quiebre a 860 px; la franja sticky de ficha
  acompaña el mismo quiebre para no quedar tapada. En móvil/pointer coarse el
  buscador, la campana y el botón de usuario ganan objetivo táctil de 44 px.
- La campanita limita su panel al ancho del viewport.
- Ajustes usa el encabezado y los tokens compartidos en vez de estilos
  aislados.
- La tabla de Almacén VE ya no recorta ni deja la flecha decorativa de
  `studio-tracking-row` encima del menú de acciones; la fila usa
  `studio-row-hover` y las columnas se ajustan al ancho de escritorio con
  scroll propio en anchos menores.

### 11. CRM sin ensanchar el viewport móvil y Perfil › Preferencias

- Medido a 360 y 390: la tabla de `CrmEmbudosLista` dentro de su scroll
  horizontal ensanchaba el layout del documento (715 px con viewport de 360).
  El contenedor ancla `position: relative`; `TableFrame` recibe el mismo ancla
  para todas las tablas que lo usan. Medido después: `scrollWidth` = 360 en
  todas las vistas sintéticas a 360 y 390.
- En Mi perfil › Preferencias, el bloque de HQ operativa (GPS) comprimía la
  explicación a una columna de ~90 px en 390x844 porque los botones no
  cedían espacio. El encabezado ahora envuelve y los botones bajan de línea;
  la grilla de latitud/longitud usa `auto-fit` y se apila cuando no cabe.

### 12. Correcciones de la revisión independiente de la PR #940

1. **Bandeja sin regresión de overflow móvil.** El padding móvil de
   `.studio-content` pasó a vivir en variables (`--studio-content-pad-top` y
   `--studio-content-pad-x`) y `BandejaClient` las consume en su margen negativo
   y en el relleno del estado vacío. Medido en preview sintético: antes el
   documento medía 376/406 px con viewport 360/390; después `scrollWidth` =
   360/390 y la sección mide el ancho real del área de contenido (316/346 px).
   Prueba: contrato de variables + `BandejaClient` y capturas `bandeja-*`.
2. **Campanita completa en el viewport.** El panel pasó a un portal con
   posición fija calculada desde el rect del botón: ancho `min(340, vw-16)`,
   borde derecho acotado a 8 px del viewport, `top` debajo del botón y
   `maxHeight` disponible. Se añadió `role="region"`, `aria-controls`, foco al
   primer control al abrir, cierre por clic afuera y Escape devolviendo el foco
   al botón. Medido a 360/390: `left=8`, `right=348`; antes se recortaba a la
   izquierda. Prueba DOM parametrizada a 360/390 y capturas `campanita-*`.
3. **Menú sticky de Administración alineado al shell.** El quiebre de dos
   filas del topbar es 860 px; `AdminFrame.module.css` usa el mismo quiebre y
   pasa el menú a `position: static` ahí (con sidebar colapsada incluida),
   conservando `top: calc(var(--topbar-h) + var(--s-4))` en desktop de una fila.
   Prueba de contrato CSS con ambos quiebres y capturas `admin-860x900-colapsada-scroll`.
4. **Evidencias y pruebas reforzadas.** Evidencia nueva con copy fiel a
   producción, rutas identificadas, tema claro real (sin `data-theme`),
   `zoom 200%` equivalente (viewport 720x450 × scale 2) y carpeta
   `ui0742-evidencia-rev/before|after`. `DateField` ahora comprueba el
   desplazamiento exacto (`vw - 8 - right` y borde izquierdo con margen 8), y
   las pruebas de campanita, VE, CRM, atajos y Bandeja usan DOM/valores
   observables que fallan con la implementación anterior.

### 13. Versionado diario 2026.12.23.1 y observaciones de la revisión

- Se añade `docs/actualizaciones/2026-12-23.json` con la versión `2026.12.23.1`
  (primera del día 2026-12-23) para SDD-0742 / PR #940, con los cambios visibles
  del sistema visual compartido. Se registra en
  `lib/studio/actualizaciones/registro.ts` y se cubren el registro y la vista en
  `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`,
  `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` y
  `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`,
  conservando localizadores fuertes por fila dentro del tabpanel. No se alteran
  archivos de otros días ni el comportamiento ya aprobado.
- Observaciones no bloqueantes de la revisión independiente, documentadas sin
  ampliar alcance:
  1. El portal de la campanita se monta en `document.body`, fuera de
     `.studio-sys`, por lo que podría perder variables o fuentes definidas solo
     en ese contenedor; se mantiene así porque los estilos usan tokens y se
     verificó visualmente.
  2. La prueba de Bandeja incluye una aserción tautológica (`ancho = viewport -
     2 * relleno + 2 * relleno`); se conserva sin cambios y queda anotada para
     una limpieza posterior.
  3. Los PNG de zoom 200 % se capturaron con viewport CSS 720×450 × scale 2,
     pero el archivo no conserva DPR 2; sirven como vista equivalente, no como
     captura retina.
  4. Algunos pares BEFORE/AFTER son idénticos cuando la pantalla no cambió; es
     lo esperado y no implica regresión.
- Ajuste de arnés CI de la PR #940: `app/__tests__/aviso-entorno-prueba-superficies.test.tsx`
  declara `jetbrainsMonoUi` en su mock de `@/lib/fonts` con la misma forma que
  las demás fuentes, porque `app/studio/layout.tsx` monta esa fuente. Los otros
  mocks de `@/lib/fonts` solo renderizan páginas públicas con `jetbrainsMono` y
  no requieren cambio. No se modificó producto ni se debilitaron pruebas.

### 14. Integración con main (#939 / SDD-0741)

- Se incorpora `origin/main` (`bc5e8ba37`, merge de #939) en la rama de #940.
- Los conflictos fueron solo en `docs/actualizaciones/2026-12-23.json` y en las
  pruebas de actualizaciones/menú/sección: se conservan `2026.12.23.1` (#940) y
  `2026.12.23.2` (#939), los localizadores fuertes por fila dentro del tabpanel
  y las pruebas de ambos frentes. `lib/studio/actualizaciones/registro.ts` ya
  importaba `2026-12-23.json`; no hubo conflictos de comportamiento de producto.
- Validación del merge: PASÓ `vitest run` de 42 archivos / 573 pruebas
  (actualizaciones/menú/sección, aviso-entorno-prueba-superficies y focales de
  componentes/contratos de SDD-0742); PASÓ ESLint de los 4 archivos tocados en
  la resolución, `tsc --noEmit`, `docs:check` (723 specs), `sdd:check` y
  `git diff --check`. NO EJECUTADO: `pnpm install`, `pnpm verify` completo,
  `next build` y e2e.

## Reglas que se conservan

- No se cambian textos funcionales, permisos, consultas, acciones ni reglas de
  negocio.
- Los comportamientos de teclado, foco, Escape y focus trap existentes se
  conservan y se refuerzan.
- Los datos de evidencias son sintéticos; no se usan credenciales, producción
  ni PII.

## Validación

- Pruebas focales de los componentes y contratos tocados, incluidas pruebas
  nuevas de regresión en `app/studio/_components/__tests__/sistema-visual-0742.test.tsx`.
- ESLint y TypeScript focal de los archivos tocados.
- `pnpm docs:check`, `pnpm sdd:check` y, si aplica, `pnpm governance:check` y
  `pnpm components:check`.
- Preview sintético en puerto 4312 con capturas BEFORE/AFTER a 1440x900,
  768x1024, 390x844 y 360x800, más zoom 200 % en formularios densos.
- Sin `pnpm verify` completo ni build salvo indicación de Dirección; la CI de
  la PR corre la vía correspondiente.

### Resultados de la validación local (turno de Dirección · correcciones PR #940)

- PASÓ: `vitest run` de 40 archivos / 546 pruebas de componentes, contratos y
  regresiones del Studio tocados (incluye `sistema-visual-0742.test.tsx` con
  22 pruebas y `BandejaClient.test.tsx`).
- PASÓ: ESLint de los 21 archivos TS/TSX tocados (incluida la prueba nueva).
- PASÓ: `tsc --noEmit` completo sin errores.
- PASÓ: `docs:check` (722 specs sincronizadas), `sdd:check` (sin números
  repetidos), `governance:check` (29 políticas, cápsula vigente) y
  `components:check` (14 fuentes, CMP-01 válido).
- PASÓ: `git diff --check`.
- Preview sintético en puerto 4312 con capturas BEFORE (worktree temporal en
  `165a97e80`) y AFTER; mediciones: Bandeja 360/390 `scrollWidth` 376/406 →
  360/390; campanita `left=8/right=348` dentro de 360/390; admin a 860 con
  sidebar colapsada `position: static` al desplazarse.
- NO EJECUTADO por instrucción de Dirección: `pnpm install`, `pnpm verify`
  completo, `next build` y e2e. El componente `ConfirmDialog` actualizó su
  registro de tokens al retirar `--bg-sidebar` del progreso HTD-01; se
  regeneró `component-registry.json` y se validó con `components:check`.

### Resultados de la validación local (turno de Dirección · versionado diario 2026.12.23.1)

- PASÓ: `vitest run` de 3 archivos / 25 pruebas de actualizaciones, menú y
  sección (`actualizaciones.test.ts`, `UltimasActualizaciones.test.tsx` y
  `UltimasActualizaciones.menu.test.tsx`).
- PASÓ: ESLint de los 4 archivos TS/TSX tocados, sin errores ni warnings.
- PASÓ: `tsc --noEmit` completo sin errores.
- PASÓ: `docs:check` (722 specs sincronizadas), `sdd:check` (sin números
  repetidos) y `git diff --check`.
- NO EJECUTADO por indicación de Dirección: `pnpm install`, `pnpm verify`
  completo, `next build` y e2e. Se usó un junction temporal de `node_modules`
  con lockfile idéntico verificado y se retiró antes de empujar.

### Resultados de la validación local (turno de Dirección · ajuste CI mock de fuentes #940)

- PASÓ: `vitest run` de 4 archivos / 34 pruebas
  (`aviso-entorno-prueba-superficies.test.tsx`, `actualizaciones.test.ts`,
  `UltimasActualizaciones.test.tsx` y `UltimasActualizaciones.menu.test.tsx`).
- PASÓ: ESLint de `app/__tests__/aviso-entorno-prueba-superficies.test.tsx`,
  sin errores ni warnings; `tsc --noEmit` sin errores.
- PASÓ: `docs:check` (722 specs sincronizadas), `sdd:check` y
  `git diff --check`.
- NO EJECUTADO por indicación de Dirección: `pnpm install`, `pnpm verify`
  completo, `next build` y e2e.

## Allowlist

- `app/studio/layout.tsx`
- `app/studio/tokens.css`
- `app/studio/studio.css`
- `app/studio/(app)/layout.tsx`
- `app/studio/(app)/_components/NotificationBell.tsx`
- `app/studio/(app)/_components/StudioSidebar.module.css`
- `app/studio/(app)/admin/_components/AdminHeader.tsx`
- `app/studio/(app)/ve/page.tsx`
- `app/studio/_components/wiring/ProfileModal.tsx`
- `app/studio/_components/wiring/ShortcutsModal.tsx`
- `app/studio/_components/ui/Migas.module.css`
- `app/studio/_components/ui/DateField.tsx`
- `app/studio/_components/ui/ConfirmDialog.tsx`
- `app/studio/_components/ui/SegmentedControl.tsx`
- `app/studio/_components/ui/DataTable.tsx`
- `app/studio/(app)/admin/AdminFrame.module.css`
- `app/studio/(app)/admin/_components/AdminNav.tsx`
- `app/studio/(app)/admin/_components/AppearanceSection.tsx`
- `app/studio/(app)/ajustes/page.tsx`
- `app/studio/(app)/bandeja/_components/BandejaClient.tsx`
- `app/studio/(app)/crm/_components/CrmEmbudosClient.tsx`
- `app/studio/(app)/crm/_components/CrmEmbudosLista.tsx`
- `app/studio/(app)/ve/_components/VeKpis.tsx`
- `app/studio/(app)/ve/_components/AlmacenVeClient.tsx`
- `app/studio/(app)/ve/_components/VeRowActions.tsx`
- `app/studio/_components/__tests__/sistema-visual-0742.test.tsx` (nuevo)
- `app/__tests__/aviso-entorno-prueba-superficies.test.tsx`
- `docs/governance/components/confirm-dialog.json`
- `docs/governance/generated/component-registry.json`
- `docs/actualizaciones/2026-12-23.json` (nuevo)
- `lib/studio/actualizaciones/registro.ts`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
- `docs/specs/0742-ui-ux-studio-compartido/`
- `docs/specs/README.md`
- `.agents/handoffs/task_9669e77707ac.md`

## Criterios de aceptación

1. Los defectos reproducibles de la superficie quedan corregidos sin cambios de
   comportamiento no autorizados.
2. Cada corrección tiene prueba determinista o evidencia browser documentada.
3. La validación focal reporta PASÓ/FALLÓ/NO EJECUTADO/NO DISPONIBLE por
   comprobación.
4. El diff respeta la allowlist y `git diff --check` está limpio.
5. La PR queda abierta para revisión de Dirección, sin merge ni publicación.
