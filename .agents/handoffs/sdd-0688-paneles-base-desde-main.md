# sdd-0688-paneles-base-desde-main — corte 11 del rescate del rebrand

## OBJETIVO ORIGINAL
Encargo del Director (Dir_DTD), 2026-11-30: corte 11 «SDD-0688 fase 3 · base de paneles». Conciliar `DrawerShell` y `useDialogA11y` con #817, traer los paneles de `admin/_components` y `admin/rutas` de la cadena (punta `5227e7bb2`, base `fc36b40c5`), el arreglo de foco de `CityDrawer` de la punta y la vigencia de carga y foco de `CourseEditorDrawer` (`019d9fdcb`, `57bfd3374`) que #817 no trae.

- Owner: `agent-a78a7ba6e46fcb51a` (subagente Worker; `harness-worktree.mjs guard` OK y `claim` adquirido).
- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a78a7ba6e46fcb51a`.
- Rama: `SoftAgentes/0688-paneles-base-desde-main`, desde `8d9e834f7` (corte 9, #822) con `git merge --no-ff 27d762aea` (#817) → `fe1ae15c1`. Sin fetch ni upstream.
- Método: por archivo, tres versiones (cadena, base, `fc36b40c5`); `git checkout 5227e7bb2 -- <archivo>` solo donde la base no cambió el archivo desde `fc36b40c5`; a mano donde sí.

## COMPLETADO
Allowlist real (detalle en spec 0688 §17):

- Conflicto del merge: `app/studio/tokens.css` → bloque de #817 (`--panel-sm/md/lg`), `--panel-md` una sola vez. La spec no chocó (#817 usa adendas en archivos aparte).
- `DrawerShell.tsx`: base (#817: `tamano`, `initialFocusRef`) + `DrawerFooter` de la cadena (`primaryAction`, `destructiveAction`, `className` por unión discriminada). Los ~80 usos con `formId/canSubmit/submitLabel` no cambian de tipo ni de DOM (`git grep`: ningún consumidor fuera del corte usa las props nuevas). Se restauraron los JSDoc de `cancelLabel`/`pendingLabel` que la cadena perdió.
- `useDialogA11y.ts`: base + `export isTopmostDialog` + cesión de Escape al menú `split-action` enfocado (el marcador ya está en `SplitActionButton` desde el corte 9). La rama `shipping-mark` de la cadena queda fuera (consumidor en Clientes).
- Pruebas compartidas: `useDialogA11y.test.tsx` (3 casos nuevos), `__tests__/footer-composicion.test.tsx`, `__tests__/qa-conjunto-escape.test.tsx`. `tamano-academia.test.tsx` y `foco-academia.test.tsx` de #817 se conservan tal cual (la versión de la cadena era más débil).
- Administración (igual a la cadena; solo los tocó `3b4d71cfa` y `5227e7bb2`): `BankAccountDrawer`, `CalendarEventDrawer` (+ `.module.css`), `OfficeDrawer`, `WebhookDrawer`, `calculator/{BulkPriceDrawer, CityDrawer, TariffDrawer}`, `agentes/_components/InstallSkillDrawer` (lo exige `paneles-f3`). Pruebas: `__tests__/paneles-f3.test.tsx`, `calculator/__tests__/CityDrawer.test.tsx`; fixtures que importa la prueba: `scripts/fixtures/admin-paneles.tsx`, `admin-paneles-datos.ts`.
- Rutas: `CityDrawer`, `RouteDrawer` (+ `.module.css`) iguales a la cadena; `CityPicker` = base de #815 + `dd80dd07f` (ciudad completa). `city-picker-focus.test.tsx` intacta.
- Academia: `CourseEditorDrawer.tsx` = base #817 + `019d9fdcb`/`57bfd3374` (contador de versión, refresco sin spinner, foco de respaldo con `isTopmostDialog`). Prueba nueva `__tests__/course-editor-vigencia.test.tsx` (3 casos), porque la cadena solo lo cubría con un banco Playwright que no corre en CI.
- Spec 0688 §17 y este handoff.

## VALIDACIÓN
- `pnpm install`, `pnpm verify`, build, vitest, lint, typecheck, `docs:check`, `sdd:check`, `governance:check`: NO EJECUTADO (encargo: PC con poca memoria, sin turno). La validación es el CI.
- Lectura de compatibilidad: PASÓ. Sin diferencias entre base y cadena en las dependencias de los paneles (`calculator-cities-types`, `freight-carriers`, `dispatch-routes-types`, `ve-catalog-types`, `op-calendar-types`, acciones de admin/rutas, `ConfirmDialog`, `Aviso`, `EtiquetaEstable`, `SplitActionButton`, `CiudadesPanel`). `NumericInput`, `agent-types` y `company-types` sí difieren, pero solo por 0687 y no afectan a los paneles ni al fixture.
- Contratos de main que nombran estos archivos, revisados a mano: `fechas-contract` (2 `type="date"` en Calendario, igual), `color-accion-fase2-g3` (2 `accentColor: "var(--accion)"` en Webhook, igual que la base), `ApiIntegrationSection.test` (simula `WebhookDrawer`). Ningún contrato busca `<footer` o `DrawerFooter`.
- `git diff --cached --check`: PASÓ.
- `node scripts/carril.mjs --json --diff --base fe1ae15c1 --head 6bb10c4a3`: PASÓ la ejecución → **revisión previa** (16 de 24: «admin» y «calculator» en la ruta, `../actions`, `DrawerShell` → `@/lib/i18n`, `useDialogA11y` sin clasificar).

## COMMITS
Sobre `fe1ae15c1` (merge de #817, mensaje en español):
1. `ad72fc937` — pie compuesto y Escape del split (piezas compartidas + pruebas).
2. `e361625a2` — paneles de Administración y Rutas + `CityDrawer` de la punta + fixture.
3. `6bb10c4a3` — vigencia de carga y foco en `CourseEditor` + prueba nueva.
4. Cabeza — adenda §17 y este handoff.

## PR / BRANCH
Solo local. Sin push ni PR (encargo). Base de la PR: depende de #822 y #817; si entran antes, el diff contra main queda en este corte.

## PENDIENTES DE ESTA TAREA
- CI: primera corrida de tipos, lint y Vitest sobre el corte.
- Revisión independiente (la lanza el Director), carril con revisión previa.
- Recorrido visual de los diez paneles en claro y oscuro (A11Y-01, VIS-01): pendiente.

## FUERA DE ALCANCE DETECTADO
- **SDD-0708:** `AdminNav.tsx` (3 commits), `admin/layout.tsx`, `AdminFrame.module.css`.
- **SDD-0687:** `CompanySection.tsx`, `ExchangeRatesSection.tsx` (+ prueba), `NumericInput.tsx` (CNY/USDT), `agent-types.ts`, `company-types.ts`.
- **`shipping-mark` en `useDialogA11y`:** va con Clientes (corte 12), junto con `ShippingMarkChip`.
- **Bancos de navegador y evidencia:** `scripts/academia-paneles-fixture.mjs`, `scripts/fixtures/academia-paneles.tsx` (versiones de la cadena), handoffs, `qa/*.md`, PNG: fuera de esta rama.
- **Cambio de comportamiento a revisar:** siete paneles (Banco, Calendario, Oficina, Webhook, Skill, Ciudad y Ruta de Rutas) pasan de `<form action>` a `onSubmit` con `preventDefault` + `startTransition(formAction(FormData con submitter))`, para que React no borre el borrador ante un error; los tres del calculador ya lo hacían y solo suman el submitter. `paneles-f3` lo cubre (payload, submitter, pending, error y cierre).
- **`DrawerFooter` con `destructiveAction={<div />}`:** en modo crear varios paneles pasan un `div` vacío, lo que activa `space-between`. Visualmente igual que antes; mejorable (pasar `undefined`) en una fase posterior.

## HANDOFF AL DIRECTOR
Corte listo para CI y revisión. Riesgos para el CI: (1) las pruebas nuevas o traídas nunca corrieron sobre esta base (`course-editor-vigencia`, `paneles-f3`, `CityDrawer.test`, `qa-conjunto-escape`); (2) `paneles-f3` monta los diez paneles reales con `LocaleProvider` y depende de que `Cancelar`/`Eliminar`/`Desactivar` se traduzcan igual que en la cadena; (3) `course-editor-vigencia` asume que `getAllByRole("dialog")` ve las dos capas abiertas, igual que las pruebas de #817; (4) tipos de la unión de `DrawerFooter`: un consumidor que mezcle `formId` y `primaryAction` dejaría de compilar (hoy no hay ninguno).

Impacto documental: spec 0688 §17. `app/studio/CLAUDE.md` (sección Drawers) no se tocó: la regla nueva del pie (`primaryAction`/`destructiveAction`) conviene documentarla cuando el Director lo autorice; propuesta, no hecha.
