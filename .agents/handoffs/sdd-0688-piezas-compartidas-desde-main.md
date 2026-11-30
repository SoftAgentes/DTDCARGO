# sdd-0688-piezas-compartidas-desde-main — corte 9 del rescate del rebrand

## OBJETIVO ORIGINAL
Encargo del Director (Dir_DTD), 2026-11-30: traer SOLO las piezas compartidas de SDD-0688 desde la cadena no fusionable del rebrand (punta `5227e7bb2`, base `fc36b40c5`, respaldada en origin) a un corte limpio desde `main` `89f2694dc`, revisable como una PR. Piezas como componentes `proposed` (CMP-01), sin adoptarlas en pantallas.

- Owner: `agent-a5dc0cca2f64937fa` (subagente Worker; claim adquirido con `harness-worktree.mjs claim`, guard OK).
- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a5dc0cca2f64937fa`.
- Rama: `SoftAgentes/0688-piezas-compartidas-desde-main`, creada desde `origin/main` = `89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e` (sin fetch, sin upstream).
- Método: `git checkout 5227e7bb2 -- <archivo>` por archivo y lectura de cada uno; `tokens.css` aplicado a mano. Entre `fc36b40c5` y `main` solo cambiaron, en estas rutas, `CityPicker` (#815) y la spec 0688 (§13): ninguna pieza del corte choca.

## COMPLETADO
Allowlist real (fijada con `git diff --stat fc36b40c5 5227e7bb2 -- <rutas>`; detalle en la spec 0688 §14):

Producto (18):
- `app/studio/_components/ui/`: `Ficha.tsx`, `Ficha.module.css`, `Campo.tsx`, `Pila.tsx`, `Migas.tsx`, `Migas.module.css`, `CopiarCodigo.tsx` (igual a la cadena); `ActionButton.tsx` (prop `aria-describedby`), `SplitActionButton.tsx` (`data-escape-owner="split-action"`, inerte sin `DrawerShell`).
- `app/studio/(app)/_components/`: `EsqueletoOperacion.tsx`, `OperacionCargando.tsx`, `OperacionCargando.module.css`, `PresentacionCarga.tsx` (igual a la cadena).
- `app/studio/_components/EstadoNoDisponible.tsx`, `app/studio/error.tsx`, `app/studio/not-found.tsx`, `app/studio/(app)/not-found.tsx` (igual a la cadena).
- `app/studio/tokens.css`: solo `--panel-md: 640px` (lo usan `EstadoNoDisponible` y `error.tsx`).

Pruebas (9):
- Iguales a la cadena: `Ficha.test.tsx`, `ActionButton.test.tsx`, `SplitActionButton.test.tsx`, `PresentacionCarga.test.tsx`.
- Adaptadas a un corte sin consumidores (sin quitar casos del componente): `Pila.test.tsx` (los dos consumidores de Academia pasan a una composición sintética y dos separaciones), `Migas.test.tsx` (casos ficticios en línea en vez de `scripts/fixtures/migas.tsx`), `CopiarCodigo.test.tsx` (se quitan los dos bloques de adopción en Tracking/Facturación/Clientes/Embarques; se suma un caso por cada `tipo`).
- Nueva: `Campo.test.tsx` (la prueba de la cadena vivía en TMS y probaba la adopción).
- `scripts/__tests__/component-registry.test.ts`: 8 → 13 componentes y comprobación de que los cinco nuevos son `proposed` sin consumidores.

Gobernanza y documentos:
- Fichas reescritas `docs/governance/components/{campo,copiar-codigo,ficha,migas,pila}.json`: `consumers: []`, ejemplos y evidencia solo con rutas que existen en este corte, revisión apuntando a este handoff, fechas 2026-11-30 → 2026-12-30. Se corrigió el mojibake (`revisiÃ³n`) y el formato de 4 espacios de `pila.json`.
- `docs/governance/generated/component-registry.json` regenerado con un script propio sin dependencias que reproduce `buildRegistry()` (ver VALIDACIÓN).
- Spec 0688: adenda corta §14 con la allowlist y lo que queda fuera. Front matter sin tocar (no cambia el índice).

## VALIDACIÓN
- `pnpm install`, `pnpm verify`, build, vitest, lint, typecheck y cualquier `pnpm <script>`: NO EJECUTADO (encargo: sin turno de corrida pesada; el worktree no tiene `node_modules`). La validación es el CI de la PR.
- `components:check` real (ajv): NO EJECUTADO. Sustituto: script en el scratchpad que reproduce `buildRegistry()` y las comprobaciones sin ajv de `validateSourceRecords()` (rutas existentes, export, tokens consumidos y declarados, largos de `summary`/`case`/`reviewer`, mojibake): PASÓ, 13 fichas, 0 errores. El esquema JSON se revisó a mano (campos requeridos, `minItems`, enums).
- `docs:check`, `governance:check`, `sdd:check`: NO EJECUTADO (son `pnpm <script>`). `governance:check` no lee las fichas de componentes (`build-governance-capsule.mjs` solo apunta a `components:check`); el front matter de la spec no cambió.
- Lectura de compatibilidad con main: PASÓ. Imports de cada pieza existen en main (`EncabezadoPagina` con `titulo`/`subtitulo` ReactNode, `next/link`, `react-dom`); tokens usados declarados en `tokens.css` (`--s-*`, `--r-sm`, `--r-lg`, `--f-mono`, `--f-sans`, `--ink*`, `--bg-*`, `--ctl-border`, `--accion`, `--border`, `--dur`, `--danger`, y el nuevo `--panel-md`); clases `studio-label`, `t-dato`, `studio-btn-*` existen en `studio.css`; `Object.hasOwn` cubierto por `target ES2022`; `import ts from "typescript"` igual que otras 10 pruebas de main; `toHaveBeenCalledExactlyOnceWith` disponible en Vitest 5.
- Contratos de main que recorren `app/studio` revisados a mano contra los archivos nuevos: `page-gates-sensibles`, `rbac-subroute-guard`, `pestanas-contract`, `vis-02-font-tokens`, `color-accion-fase2*`, `dark-theme-contrast`, `fechas-contract`, `estilos-texto-contract`, `dashboard-enlaces-existen`. Sin choque previsto, salvo el comodín (dejado fuera, ver abajo).
- `git diff --check`: ver COMMITS.
- `node scripts/harness-worktree.mjs guard` y `claim`: PASÓ.

## COMMITS
Commits selectivos en la rama (`git add <archivo>`), sobre `89f2694dc`:
1. `7d5b15ad0` — piezas `Ficha`, `Campo`, `Pila`, `Migas`, `CopiarCodigo`, `ActionButton`, `SplitActionButton` y sus pruebas.
2. `476f558ce` — esqueleto de carga, `EstadoNoDisponible`, `error.tsx`, `not-found.tsx` y `--panel-md`.
3. Cabeza de la rama — fichas CMP-01, registro, prueba del registro, adenda §14 y este handoff.

`git diff --check` sobre cada commit: PASÓ.

## PR / BRANCH
Rama `SoftAgentes/0688-piezas-compartidas-desde-main`, solo local. Sin push, PR, merge ni publicación: los decide el Director tras la revisión independiente. Carril medido con `node scripts/carril.mjs --json --diff --base 89f2694dc --head HEAD` (PASÓ la ejecución): **revisión previa**, 10 de 35 archivos. Causas: contenido sensible por coincidencia textual (`.delete(` de un `WeakSet` en `PresentacionCarga`, que arrastra a `OperacionCargando`; `ActionButton` importa `@/lib/i18n`, que llega a `headers()`), «ficha» en la ruta de `Ficha.tsx` (regla de datos personales) y las fichas de gobernanza. Ninguna toca datos, sesión ni permisos; el clasificador es conservador y se respeta.

## PENDIENTES DE ESTA TAREA
- CI de la PR: es la primera ejecución de lint, tipos, Vitest, build y `components:check` sobre este corte.
- Revisión independiente (la lanza el Director).
- Si el CI pide regenerar el registro: `pnpm components:index` y commit del JSON; solo cambiaría `sourceCommit` si el generador se corre desde otra cabeza (el validador conserva el `sourceCommit` del archivo).

## FUERA DE ALCANCE DETECTADO
- **Ruta comodín `app/studio/(app)/[...rutaNoDisponible]/page.tsx` (fase 15): dejada fuera.** Con ella, `app/studio/(app)/dashboard/__tests__/dashboard-enlaces-existen.test.ts` deja de distinguir enlaces rotos: sus controles rojos (`/studio/invoices`, `/studio/calendar`, `/studio/quotes/nuevo`) pasarían a resolver y la prueba fallaría. La cadena lo arregló cambiando esa prueba de Dashboard con `nextNotFoundOnly` de `scripts/qa/encabezados.mjs`; ambas cosas están fuera de esta allowlist. Va con el corte de Dashboard o con uno propio de la fase 15.
- **Envoltorio de `app/studio/(app)/layout.tsx` con `PresentacionCarga`: dejado fuera.** Sin `loading.tsx` que monten `OperacionCargando` (21 en la cadena, todos de módulos), envolver el layout solo suma un `Suspense` y un `MutationObserver` sobre todo el Studio. Riesgo para el corte que adopte: `CargaVisible` nace con `visibility: hidden` y solo se muestra dentro de `PresentacionCarga`; el layout y el primer `loading.tsx` deben entrar juntos.
- **`studio.css`**: lo de la cadena (`.studio-panel-medido`, `.academia-inscripcion*`) es de `DrawerShell` y de Academia. Fuera.
- **`lib/i18n` `chrome.sidebar.open_menu`**: lo usa `StudioSidebar`. Fuera.
- **`--panel-sm` y `--panel-lg`**: sin consumidor en este corte; llegan con los paneles (fase 3).
- **`(app)/error.tsx`**: la cadena solo añadía un `eslint-disable` para `no-html-link-for-pages`; main no lo necesita hoy. Fuera.
- **Pruebas y fixtures de adopción de la cadena**: `Migas.consumidores.test.tsx`, los bloques de adopción de `CopiarCodigo.test.tsx`, `Campo.tms.test.tsx`, `ficha-consumidores.test.tsx`, `scripts/fixtures/migas.tsx` y demás fixtures/checks de `scripts/`: dependen de `ShipmentHeader` con `nombresOcultos`, `segunVisibilidad` y pantallas de módulos que main no tiene así. Van con cada corte de módulo.
- **Accesibilidad declarada en las fichas**: el esquema solo admite `verified` o `not-applicable`. Se marcó `verified` solo lo que cubren las pruebas DOM de este corte; el contraste figura `not-applicable` porque sale de tokens ya medidos, pero la medición visual de la cadena (Chromium, claro/oscuro, 320/390/1280) no se trajo. Debe repetirse al adoptar.

## HANDOFF AL DIRECTOR
Corte listo para revisión independiente y CI. Riesgos para el CI: (1) el registro generado a mano, si el orden de claves o el `generatedAt` difieren del generador real (se reprodujo la misma función, con el mismo `JSON.stringify(…, null, 2)`); (2) las pruebas adaptadas o nuevas (`Campo`, `Pila`, `Migas`, `CopiarCodigo`) no se corrieron nunca; (3) `PresentacionCarga.test.tsx` depende de `requestAnimationFrame` simulado y de `getComputedStyle`, igual que en la cadena.

Impacto documental: spec 0688 §14 (adenda corta), cinco fichas CMP-01 y el registro generado. `app/studio/CLAUDE.md`, `BRAND.md` y docs de diseño: no aplica (piezas `proposed` sin adopción ni regla nueva). Conocimiento para otros cortes: el comodín choca con `dashboard-enlaces-existen` y `CargaVisible` exige el envoltorio del layout.

## CI rojo y corrección
Cabeza `8d9e834f7`: 1 fallo de 22.621 en el CI de la #822. Causa: `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs` («representa A11Y-01, NumericInput y el ciclo deprecated») fijaba 8 componentes en `registry.components`; el corte añadió 5 `proposed` (campo, copiar-codigo, ficha, migas, pila) y el registro da 13. La prueba no lee el JSON del plugin: `buildPolicyRegistry()` proyecta en vivo `docs/governance/generated/component-registry.json`, que ya trae los 13. Arreglo: la prueba cuenta 13, lista los ids ordenados y afirma `pila` (ruta, export, CMP-01 1.1), `copiar-codigo` y `migas` como `proposed`; el comentario histórico suma «13 con SDD-0688». `scripts/__tests__/component-registry.test.ts` ya contaba 13; no hay otra prueba que fije 8.
No se regeneró `references/policy-registry.json` del plugin: ninguna prueba lo lee, lleva `sourceCommit` de HEAD y ya estaba desactualizado antes de este corte (BTN-01); regenerarlo es otra tarea. Pruebas NO EJECUTADAS por orden del encargo; la verificación fue contra los datos reales del registro generado.
