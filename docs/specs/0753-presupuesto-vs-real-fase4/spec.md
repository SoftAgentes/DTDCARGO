---
sdd: "0753"
title: "Módulo Reportes Fase 4: presupuesto vs real por cuenta y mes"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0748", "0749", "0750", "0751", "0752", "0744"]
confidencialidad: interno
---

# SDD-0753 - Módulo Reportes Fase 4 (presupuesto vs real)

Implementa la Fase 4 de la propuesta de reportes estilo QuickBooks para
Finanzas del ERP Studio (2026-12-23): presupuesto financiero por tenant,
cuenta contable (con jerarquía), período/mes, monto, moneda, responsable y
versión; pantalla de captura e importación CSV dentro del Studio; y reporte
«Presupuesto vs real» por cuenta y mes con presupuesto, real (desde el P&L
por cuenta del mayor), variación en monto y porcentaje, % de cumplimiento,
comparativo contra el período anterior, filtros de período, cuenta y moneda,
estado vacío honesto, CSV y PDF con marca y drill-down a la cuenta.

## 1. Alcance y decisiones

### 1.1 Esquema nuevo (`0605_presupuesto_finanzas_0753.sql`)

- **Tabla `public.budgets`**: una fila por tenant + versión + cuenta +
  período/mes. Columnas: `id`, `tenant_id`, `account_id`, `period_month`
  (primer día del mes), `amount` (`numeric(14,2)` >= 0), `currency`
  (`USD` | `VES` | `CNY`), `fx_rate` (`numeric(20,8)`; obligatoria y > 0 cuando
  la moneda no es USD, nula en USD), `responsible` (texto 1..120 sin espacios
  extremos), `version` (texto 1..60 sin espacios extremos), `created_by`,
  `created_at`, `updated_at`; única por `(tenant_id, version, account_id,
  period_month)`.
- **Integridad**: trigger `budgets_account_guard` exige que la cuenta exista
  en el mismo tenant, sea de resultado (`I`, `CGS` o `G`) y sea postable
  (hoja); los presupuestos se cargan en hojas y el reporte agrega la jerarquía
  padre-hijo por código. Trigger `touch_updated_at` mantiene `updated_at`.
- **RLS coherente con dinero**: lectura solo con `tenant_id =
  get_user_tenant_id()` y `studio_can_read_money()` (hoy `accounting` o
  `admin`, nunca se amplía); escritura (insert/update/delete) solo con
  `tenant_id = get_user_tenant_id()` y `current_studio_role() in
  ('accounting', 'admin')`. Sin políticas para `anon`; sin rol de servicio en
  el código de reportes ni de captura. No se cambian RLS de tablas existentes.
- **Migración idempotente**: `create table if not exists`, `create index if not
  exists`, `drop trigger if exists`/`create trigger`, `create or replace
  function`, `drop policy if exists`/`create policy`, `comment on`; preflight y
  postflight verifican prerrequisitos y el resultado, y aplicar dos veces no
  falla ni pierde filas. Lleva su prueba PGlite con fixtures sintéticos.
- **Migración aplicada**: se declaró en `supabase/migrations-baseline.json ›
  pendingBelowCutoff` mientras esperaba el OK nominal y el runbook; se aplicó
  en producción el 2026-12-24T00:49:08Z (ver «Aplicación a producción y retiro
  de espera») y se retiró de `pendingBelowCutoff` y de
  `supabase/pending-migration-symbol-declarations.json` al sellarla en
  `supabase/migrations.lock.json`. El código conserva la degradación para
  entornos donde la 0605 aún no esté aplicada.

### 1.2 Motor puro (`lib/studio/reports/contables/presupuesto.ts`)

- **Filtros** (`parseFiltrosPresupuesto`): rango `desde`/`hasta` validado
  (fechas reales, rango invertido informado sin calcular; por defecto el mes en
  curso), cuenta opcional (id o código; incluye la cuenta y sus hijas), versión
  opcional (sin versión se usa la más reciente por `updated_at`/`created_at`),
  moneda USD canónica o VES/CNY con tasa explícita > 0. Barra de filtros con
  `DateField` y `NumericInput modo="tasa"`.
- **Cálculo** (`calcularPresupuestoVsReal`):
  - Enumera los meses del rango (`YYYY-MM-01`..`hasta`).
  - Presupuesto: filas de la versión elegida para las cuentas de resultado
    (`I`/`CGS`/`G`); cada fila se convierte a USD canónico con su moneda y
    `fx_rate` guardados (`usdOrNull`). Si una fila no convierte (sin tasa o
    monto inválido) queda fuera de los totales, se cuenta en `sinTasa` y se
    avisa en voz alta; nunca se inventa tasa ni se suma el nominal como USD.
  - Real: saldos del mayor en USD funcional (`accountBalances`) del período
    actual y del período anterior de igual duración; se calcula directo (propio
    menos hijas) y rollup por cuenta con el mismo patrón de la Fase 2A, sin
    duplicar saldos.
  - Por cuenta y por mes: presupuesto, real, variación (`real − presupuesto`)
    en monto y porcentaje, % de cumplimiento (`real / presupuesto × 100`). Si
    el presupuesto es 0 o no existe para esa cuenta/mes, ambos porcentajes son
    `null` y se muestran como «—»; no se inventan porcentajes.
  - Por cuenta: filas con jerarquía padre-hijo (grupo = rollup de hijas, hoja =
    directo) y desglose mensual; totales generales y por sección (`I`, `CGS`,
    `G`).
  - Comparativo: real del período anterior de igual duración y variación del
    real en monto y porcentaje (por cuenta y totales); se conserva el
    presupuesto comparativo del período anterior cuando exista en la misma
    versión.
  - **Estado vacío honesto**: si no hay filas de presupuesto para la
    versión/rango/cuenta, `sinPresupuesto = true`, `filas = []` y no se simula
    presupuesto con datos derivados; se informa cuántas cuentas tienen
    movimiento real sin presupuesto. Si la cuenta filtrada no existe o no es de
    resultado, se marca `cuentaFiltradaNoEncontrada` y no se calcula.
  - Advertencias: sin presupuesto, filas sin tasa, cuenta inexistente, período
    sin meses.

### 1.3 Pantalla de captura e importación (`/studio/reportes/presupuesto`)

- Página dentro de Reportes/Finanzas con `requireModuleView("reports")` y
  `denegacionLecturaReportesContables` (solo accounting/admin leen dinero).
- Captura manual por versión, responsable, mes, moneda/tasa y cuenta postable
  de resultado; guarda con `upsert` sobre la clave única
  `(tenant_id, version, account_id, period_month)` y permite borrar una línea
  existente.
- Importación CSV pegada en pantalla: columnas `cuenta,mes,monto,moneda,tasa,
  responsable,version`; parser puro (`parsearCsvPresupuesto`) con validación
  línea a línea (cuenta por código, mes `AAAA-MM`, monto >= 0, moneda, tasa
  coherente, responsable y versión no vacíos); si hay errores no se guarda
  nada y se listan; si todo es válido, un lote idempotente (upsert).
- Acciones server con `createClient()` de sesión/RLS y gate
  `moduleEditGate(supabase, "accounting")` (mismo gate de edición de
  Contabilidad; no se amplía quién edita plata). El tenant sale del gate, nunca
  del cliente. Los errores de lectura/escritura se propagan con mensaje claro.

### 1.4 Reporte Presupuesto vs real (`/studio/reportes/presupuesto-vs-real`)

- **Motor único** consumido por pantalla, CSV y PDF (`buildPresupuestoCsv`,
  `buildPresupuestoPdf` en `export.ts`, reutilizando `csvCell`/`rowsToCsv`,
  `reportFilename` y `ReporteContablePdfInput`).
- **Lector server-only** (`consultarPresupuestoVsReal`) con cliente de
  sesión/RLS, lecturas paginadas completas que fallan en voz alta si superan el
  tope; sin `createAdminClient` ni rol de servicio. Lee `budgets` solo de la
  versión/rango relevantes, plan de cuentas completo y saldos del período actual
  y anterior. Degradación conocida solo si la tabla `budgets` todavía no existe
  en la base (migración pendiente): devuelve estado vacío honesto con aviso de
  migración pendiente; cualquier otro error se propaga (fallo cerrado).
- **UI**: tarjetas KPI (presupuesto, real, variación, % cumplimiento, cuentas
  sin presupuesto), avisos con `<Aviso>`, tabla jerárquica cuenta × mes con
  columnas de presupuesto, real, variación monto/%, % cumplimiento y
  comparativo contra período anterior; enlaces de drill-down a
  `/studio/reportes/cuenta/[id]` con filtros y `volver` validado; botón y
  enlace a la captura. Estado vacío con `EmptyState` honesto y sin cifras
  simuladas.
- **Rutas**: `/studio/reportes/presupuesto-vs-real` y
  `/studio/reportes/presupuesto-vs-real/pdf`. La ruta PDF exige
  `denegacionLecturaReportesContables` (403), responde 400 ante filtros
  inválidos o cuenta filtrada inexistente, usa `dynamic = "force-dynamic"` y
  `Cache-Control: private, no-store` vía `respuestaPdf`.
- **Registro y navegación**: nueva entrada `presupuesto-vs-real` en
  `REPORTES_CONTABLES` (fase 4, categoría «Estados financieros», disponible) y
  tab en la central `ReportesClient` (`mod`, 17 en total) y
  `ModuloReportesView`.

### 1.5 Versión diaria y fuera de alcance

- **Versión diaria:** `2026.12.23.15` en `docs/actualizaciones/2026-12-23.json`
  conservando `.1` a `.14` sin duplicar (asignada por Dirección al integrar la
  PR #952), con su expectativa en
  `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` y la fila
  correspondiente en las pruebas de menú y sección de Últimas actualizaciones.
- **Fuera de alcance**: integración QBO, cambios de RLS de lectura de dinero
  existentes, modificar fases previas (2A/2B/3A/3B/3C), P&L por contenedor,
  Aging, nómina e inventario. La migración se aplicó en producción en la tarea
  de cierre posterior con respaldo, lectura previa y el runbook
  `docs/runbooks/aplicar-migraciones-prod.md` (ver «Aplicación a producción y
  retiro de espera»).

## 2. Migración y numeración

- **SDD-0753** reservado con `prepareReservation` de `scripts/next-number.mjs`
  (inventario manual: `pnpm sdd:next` falla en este entorno por un worktree
  ajeno inexistente; se verificó con `git for-each-ref`, `git ls-remote` y
  `gh pr list` que 0753 está libre y el máximo integrado es 0752).
- **Migración `0605`** (`0605_presupuesto_finanzas_0753.sql`): siguiente número
  tras `0604_gastos_bills_bancos_0739`; sin archivos `0605*` en refs, otros
  worktrees ni PR abiertas. Se registra en el handoff y en la PR.

## 2.1 Aplicación a producción y retiro de espera (2026-12-24)

La migración `0605_presupuesto_finanzas_0753.sql` se aplicó en producción
(servidor propio `dtd-cargo`, VPS Contabo) con el runbook
`docs/runbooks/aplicar-migraciones-prod.md` y la autorización de Sam
transcrita en el despacho de Dirección (task `task_a803592ef07a`), sobre la
cabeza `e110424d5135489731c58226cc4e9c20dc8deaed` (PR #952 ya fusionada):

- COMMIT: 2026-12-24T00:49:08.729Z · ledger `version` `20261224004908`.
- Archivo: blob `0be4db8308074db6cfc0d04828cbe47de5245ab7` · md5
  `3c146538ed3436fa9e580667ae3160c6` · bytes `9050` · sha256
  `328dd242d6adb76325eace815ccb82e6b2ec258f447a52dd239ceb2aa84c8199`.
- Ledger: 591 filas, una sola de `0605` y sin otras migraciones nuevas;
  `created_by` `servidor-propio:psql:SDD-0753`.
- Lectura previa: PASÓ (`/srv/ops/evidencias/previa-0605-dtd-cargo-20261224T004812Z`),
  ledger previo de 590 filas, `public.budgets` ausente, prerrequisitos y
  `accounts.type` (`I`/`CGS`/`G`) OK, función `budgets_account_guard` nueva.
- Evidencia del apply:
  `/srv/ops/evidencias/apply-0605-dtd-cargo-20261224T004907Z`; verificación
  PASÓ (una fila, md5 y bytes iguales al archivo, cuerpo vivo igual,
  `SECURITY DEFINER`, `search_path` vacío, `EXECUTE` revocado a anon y
  authenticated).
- Respaldo previo: `pg_dump -Fc` verificado con `pg_restore -l` (10.037.957
  bytes, sha256 `89eb707dea3bfcd379dc198ffa0519045e6bf143d909f22c6fa162a2898e70c2`),
  copia cifrada con `age` en
  `/srv/backups/dtd-cargo/pre-0605-20261224T004831Z.dump.age` (10.040.899
  bytes, sha256 `6dd8a8d6183debf276d4bf5e516333789fc554e471cfc3c3ad6448e084174d19`),
  metadatos en `RESPALDO.txt` de la evidencia.
- Verificación posterior: metadatos de `public.budgets` (12 columnas, FKs,
  CHECK, unique, índices, RLS activa, 4 políticas de dinero, grants), idempotencia
  en PGlite (4/4), smoke web 14/0 y salud de contenedores y publicador.
- La publicación automática publicó `e110424d5135` como `dtd-cargo-web-46`
  healthy a las 2026-12-24T00:49:59Z, tras retenerla mientras faltaba `0605`
  en el ledger.
- Cierre: `retirar-espera.mjs 0605_presupuesto_finanzas_0753 --md5
  3c146538ed3436fa9e580667ae3160c6` quitó la espera de `pendingBelowCutoff`,
  quitó 1 declaración de símbolos y selló la 0605 en
  `supabase/migrations.lock.json` (`ledger` 2026-12-24, forma exacta). La
  fusión de la PR de cierre queda a cargo del Director.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0753-presupuesto-vs-real-fase4/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_54df2f6240a8.md` | handoff de la tarea |
| `supabase/migrations/0605_presupuesto_finanzas_0753.sql` | migración idempotente de `public.budgets`, triggers, RLS y permisos |
| `supabase/migrations-baseline.json` | espera declarada de la 0605 en `pendingBelowCutoff` y retirada tras aplicarla |
| `supabase/migrations.lock.json` | sello de la 0605 aplicada (`ledger` 2026-12-24, forma exacta) |
| `supabase/pending-migration-symbol-declarations.json` | declaración de símbolos de `budgets` usados por código alcanzable mientras la 0605 está pendiente; retirada tras aplicarla |
| `lib/studio/__tests__/presupuesto-0753.migration.test.ts` | pruebas PGlite: idempotencia, constraints, trigger, RLS/grants, aislamiento |
| `lib/studio/reports/contables/presupuesto.ts` | motor puro, filtros, jerarquía, variaciones, % cumplimiento, CSV parser y URLs |
| `lib/studio/reports/contables/queries.ts` | lector `consultarPresupuestoVsReal` y lectores de captura con sesión/RLS |
| `lib/studio/reports/contables/export.ts` | `buildPresupuestoCsv` y `buildPresupuestoPdf` con marca |
| `lib/studio/reports/contables/registry.ts` | registro del reporte como disponible, fase 4 |
| `lib/studio/reports/contables/__tests__/presupuesto.test.ts` | pruebas puras: variaciones, porcentajes sin inventar, meses, jerarquía, filtros, CSV/PDF, estado vacío, parser CSV |
| `lib/studio/reports/contables/__tests__/presupuesto-queries.test.ts` | pruebas del lector: datos, degradación por tabla pendiente, topes, propagación de errores |
| `app/studio/(app)/reportes/presupuesto-vs-real/page.tsx` | página del reporte |
| `app/studio/(app)/reportes/presupuesto-vs-real/_components/PresupuestoVsRealView.tsx` | vista del reporte |
| `app/studio/(app)/reportes/presupuesto-vs-real/pdf/route.ts` | ruta PDF (403/400/200) |
| `app/studio/(app)/reportes/presupuesto-vs-real/pdf/__tests__/route.test.ts` | pruebas de la ruta PDF |
| `app/studio/(app)/reportes/_components/FiltrosPresupuesto.tsx` | barra de filtros del reporte |
| `app/studio/(app)/reportes/presupuesto/page.tsx` | página de captura e importación |
| `app/studio/(app)/reportes/presupuesto/actions.ts` | server actions de captura e importación con gate de edición |
| `app/studio/(app)/reportes/presupuesto/_components/PresupuestoCapturaClient.tsx` | pantalla cliente de captura e importación |
| `app/studio/(app)/reportes/presupuesto/__tests__/presupuesto-acciones.test.ts` | pruebas de permisos y validación de acciones |
| `app/studio/(app)/reportes/presupuesto/__tests__/presupuesto-captura-render.test.tsx` | prueba de render del nominal VES/CNY/USD en las líneas cargadas |
| `app/studio/(app)/reportes/__tests__/presupuesto-acceso.test.tsx` | pruebas de acceso, validación y filtros normalizados del reporte y la captura |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tab y contador de la categoría `mod` |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjeta/enlace del reporte, enlace a captura y texto de reglas |
| `lib/studio/rbac-actions-guard.test.ts` | contrato RBAC: superficie 96 → 97 (`reportes/presupuesto/actions.ts`), acciones 537 → 540 y verificación de las tres acciones con `moduleEditGate` |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.15` (conserva `.1` a `.14`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativa de `.15` sin alterar `.1` a `.14` |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx` | fila de `2026.12.23.15` en el menú |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` | fila de `2026.12.23.15` en la sección de Mi perfil |

## 4. Criterios de aceptación

1. Migración 0605 idempotente (aplicar dos veces) con tabla, constraints,
   trigger de cuenta de resultado postable, RLS de lectura de dinero y
   escritura accounting/admin, grants a authenticated y sin anon; prueba
   PGlite con fixtures sintéticos.
2. Pantalla de captura e importación CSV dentro de Reportes/Finanzas con
   permisos de edición `accounting`/`admin` y tenant resuelto por el gate.
3. Motor puro por cuenta y mes con presupuesto, real desde el P&L por cuenta,
   variación en monto y %, % de cumplimiento, comparativo contra el período
   anterior, filtros de período, cuenta y moneda, y estado vacío honesto sin
   presupuesto simulado.
4. CSV y PDF con marca DTD Cargo, filtros, avisos y secciones; reutilizan
   `csvCell`/`rowsToCsv` y `ReporteContablePdfInput`. Pantalla, CSV y PDF salen
   del mismo resultado puro.
5. Drill-down a la cuenta (`/studio/reportes/cuenta/[id]`) conservando filtros.
6. Permisos: `requireModuleView("reports")` y
   `denegacionLecturaReportesContables` en páginas y PDF (403); sin
   `createAdminClient` ni rol de servicio; RLS de sesión.
7. Pruebas focales de cálculo, porcentajes sin inventar, migración idempotente,
   RLS, acceso y 403, rutas PDF, CSV/PDF y estado vacío; lint, typecheck,
   `docs:check`, `sdd:check`, `governance:check`, `components:check` y gate de
   símbolos pendientes en verde.
8. Versión diaria `2026.12.23.15` conservando `.1` a `.14` sin duplicar; una
   sola PR sin merge ni publicación.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | páginas con `requireModuleView("reports")` y `denegacionLecturaReportesContables`; PDF con 403; acciones con `moduleEditGate(supabase, "accounting")`; RLS de sesión; sin `createAdminClient` |
| Base de datos y migraciones | cumplimiento | migración 0605 idempotente, `pendingBelowCutoff` retirada, runbook de producción, prueba PGlite, aplicada en producción el 2026-12-24 y sellada en `migrations.lock.json` |
| Privacidad y datos personales | cumplimiento | solo lectura/escritura bajo RLS; fixtures sintéticos sin PII; el responsable es texto operativo, no dato de contacto |
| DAT-01 | cumplimiento | fechas con `<DateField>` en filtros y captura |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` |
| NUM-01 / SDD-0687 | cumplimiento | montos con `NumericInput` (dinero/tasa); `formatearMontoReporte` |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF con membrete de marca |
| Producción | no aplica | no se toca producción ni se publica |

## 6. Validación

Ver `.agents/handoffs/task_54df2f6240a8.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
