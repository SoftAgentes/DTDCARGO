# Handoff - SDD-0752 Reportes QBO Fase 3C (estado de flujos de efectivo de 3 secciones)

- Fecha: 2026-12-23 · Owner: Worker Orca `task_b314ea9dc61c`
  (sesión `orca_session_id:464dc8fe-bbe3-4d7d-a70d-469ce505f187`; claim
  `orca-464dc8fe-bbe3-4d7d-a70d-469ce505f187`, liberado al cerrar).
- Worktree: `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\porgy`.
- Rama: `codex/sdd-0752-estado-flujos-efectivo-fase3c`.
- Base: `6472a7392641dd10d05248e66d719c9c04c5901c` (merge de la PR #949,
  Fase 3B inicial; `main` de origen).
- SDD: `docs/specs/0752-estado-flujos-efectivo-fase3c/spec.md`
  (`sdd: "0752"`, estado `in-progress`). Reserva local creada el 2026-12-23
  con `prepareReservation` de `scripts/next-number.mjs`
  (`refs/heads/codex/sdd-reserve-0752-estado-flujos-efectivo-fase3c`,
  commit `3e48a4e30b98ab96b88d0502778bd2f70ad9f7f0`); inventario manual
  comprobado con `git for-each-ref`, `git ls-remote origin`, búsqueda de
  `0752*` en refs y `gh pr list --state open` (sin PRs abiertas; máximo
  integrado 0751). `pnpm sdd:next` falla en este entorno por el worktree ajeno
  inexistente/locked
  `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`.
- Estado de la tarea: lista-para-revision.
- Versionado diario: `2026.12.23.12` en `docs/actualizaciones/2026-12-23.json`
  (conserva `.1` a `.11`; solo este Worker integró `.12` hoy).
- Autorización: implementar, commits locales, publicar la rama propia y abrir
  una sola PR; sin merge, sin publicación web y sin migraciones a producción.

## OBJETIVO ORIGINAL

Implementar la Fase 3C (estado de flujos de efectivo de 3 secciones) de la
propuesta de reportes estilo QuickBooks en Finanzas de ERP Studio: un reporte
nuevo en el Módulo Reportes con secciones de operación, inversión y
financiamiento clasificadas por reglas documentadas en código, suma de las tres
secciones igual al cambio neto de efectivo y conciliada contra la diferencia de
saldos de efectivo del Balance, partidas no clasificadas visibles, neteo de
transferencias entre cuentas propias, tratamiento documentado de efectivo fuera
de banco (efectivo/USDT) y comisiones, filtros de rango y cuenta, comparativo
contra el período anterior, CSV/PDF con marca, drill-down a recibo, pago, gasto
y asiento, etiqueta honesta «Estado de flujos de efectivo (3 secciones)»,
permisos de lectura de dinero y versión diaria `2026.12.23.12`.

## COMPLETADO

- **Motor puro** (`lib/studio/reports/contables/flujo-efectivo.ts`):
  - `TITULO_ESTADO_FLUJOS` = «Estado de flujos de efectivo (3 secciones)» y
    `NOTA_BASE_ESTADO_FLUJOS` con reglas y límites.
  - `clasificarCuentaContraparte`: operación = resultado (I/CGS/G), activo
    corriente distinto de efectivo (1.1.*, A/R, corriente) y pasivo corriente
    operativo (2.1.*, A/P, tarjeta, impuestos), incluye comisiones bancarias;
    inversión = activo fijo (1.2.*, Fixed Assets, subtipo activo_fijo);
    financiamiento = patrimonio PT y pasivo no corriente o préstamos (2.2.*,
    Long Term Liabilities, subtipo pasivo_largo); sin contraparte, cuenta
    ausente o cuenta sin regla = no clasificada. Cada fila expone la regla.
  - `calcularEstadoFlujosEfectivo`: reutiliza `calcularFlujoCajaDirecto` para
    saldos, entradas/salidas, verificación y conciliación contra el Balance; y
    agrega la clasificación por sección con reparto proporcional en centavos
    cuando el asiento tiene varias cuentas contraparte, neteo de transferencias
    entre cuentas propias igual al flujo directo, sección «Partidas no
    clasificadas» visible, cuadre (`suma tres secciones`, no clasificadas,
    transferencias netas, cambio neto, diferencias), conciliación contra el
    Balance con diferencia de tres secciones, comparativo por sección contra el
    período anterior, movimientos enriquecidos con sección principal, mixta y
    asignaciones, y avisos en voz alta por no clasificadas, diferencias,
    transferencias netas, clasificación y descuadres.
  - `hrefPdfEstadoFlujos` / `queryEstadoFlujos` y `SECCION_ETIQUETA`.
- **Lector server-only** (`lib/studio/reports/contables/queries.ts`):
  - `leerInsumosFlujoCaja` compartido (extraído de SDD-0751 sin cambiar su
    comportamiento ni mensajes) con plan completo y subtipo, líneas de efectivo
    hasta `hasta`, líneas completas del período actual y anterior, orígenes
    documentales y `accountBalances` al `hasta` y al día anterior.
  - `consultarEstadoFlujosEfectivo`: cliente de sesión/RLS, sin
    `createAdminClient` ni rol de servicio; topes de lectura fallan en voz alta
    con prefijo «Estado de flujos de efectivo · …»; degradación conocida solo
    de enlaces documentales; errores desconocidos se propagan.
- **Exportaciones** (`lib/studio/reports/contables/export.ts`):
  `buildEstadoFlujosCsv` y `buildEstadoFlujosPdf` con marca DTD Cargo, título
  honesto, filtros, moneda/tasa, avisos, resumen de secciones, cuadre, detalle
  por sección con regla, partidas no clasificadas, comparativo, conciliación
  contra el Balance, cuentas de efectivo y movimientos con enlaces; reutiliza
  `csvCell`/`rowsToCsv`, `reportFilename` y `ReporteContablePdfInput`.
- **Pantalla, filtros, ruta y registro**:
  - `/studio/reportes/estado-flujos-efectivo` (`page.tsx`,
    `EstadoFlujosEfectivoView.tsx`) con KPIs por sección, cuadre, conciliación,
    comparativo, detalle por sección, partidas no clasificadas siempre
    visibles, cuentas de efectivo con transferencias y movimientos con
    drill-down a asiento y documentos origen; reutiliza `FiltrosFlujoCaja`
    (`DateField` y `NumericInput modo="tasa"`).
  - `/studio/reportes/estado-flujos-efectivo/pdf/route.ts`: 403 sin lectura de
    dinero, 400 con filtros inválidos/cuenta no efectiva/sin cuentas de
    efectivo, 200 con `Cache-Control: private, no-store` y nombre
    `dtd-cargo-estado-flujos-efectivo-*.pdf`.
  - Permisos: `requireModuleView("reports")` y
    `denegacionLecturaReportesContables` en página y ruta PDF.
  - Registro: `estado-flujos-efectivo` disponible en `registry.ts` (categoría
    Tesorería), tab en `ReportesClient` (16 en `mod`) y tarjeta en
    `ModuloReportesView`; se conserva intacto el flujo directo de SDD-0751.
- **Pruebas**:
  - `lib/studio/reports/contables/__tests__/flujo-efectivo.test.ts`:
    clasificación por reglas, query/URL, cálculo por secciones, suma = cambio
    neto con todo clasificado, partidas no clasificadas visibles y avisos,
    transferencias puras y con comisión, filtro de cuenta con transferencias
    netas fuera de secciones, conciliación cuadrada/descuadrada, comparativo
    por sección, cuenta inválida, degradación, drill-down y CSV/PDF.
  - `lib/studio/reports/contables/__tests__/flujo-efectivo-queries.test.ts`:
    lector con sesión/RLS y clasificación por subtipo/qbo_type, conciliación
    contra `accountBalances`, orígenes/contrapartes, filtro por cuenta, cuenta
    inválida/no efectiva, degradación/error desconocido y topes de lectura de
    movimientos y líneas del período.
  - `app/studio/(app)/reportes/__tests__/estado-flujos-efectivo-acceso.test.tsx`:
    gate `reports`, `SinPermisoReportes`, validación y filtros normalizados.
  - `app/studio/(app)/reportes/estado-flujos-efectivo/pdf/__tests__/route.test.ts`:
    403/400/200 y filtros aplicados.
  - `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`: `.12` sin
    alterar `.1` a `.11`.
- **Spec e índice**: `docs/specs/0752-estado-flujos-efectivo-fase3c/spec.md` y
  `docs/specs/README.md` regenerado con `pnpm docs:index` (733 specs).
- **Migración**: ninguna. La clasificación es determinista por cuenta
  contraparte con reglas en código; no se creó tabla persistente ni se tocó el
  esquema.

## VALIDACIÓN

| Comprobación | Resultado | Evidencia / observación |
|---|---|---|
| Pruebas focales del motor y lector (2 archivos) | **PASÓ** | 22 pruebas: `flujo-efectivo.test.ts` (15) y `flujo-efectivo-queries.test.ts` (7). |
| Pruebas de acceso, ruta PDF y actualizaciones | **PASÓ** (pendiente URL de PR) | 5 acceso + 4 ruta PDF; `actualizaciones.test.ts` con expectativa de PR #950 a confirmar al abrir la PR. |
| Pruebas de no regresión SDD-0751 (4 archivos) | **PASÓ** | 35 pruebas del flujo directo, lector, acceso y PDF. |
| Suite relacionada (45 archivos) | **PASÓ** salvo URL de PR | 363/364; la única falla es la expectativa de URL de PR aún nula hasta abrir la PR. |
| `pnpm lint` | **PASÓ** | 0 errores; 57 advertencias preexistentes en archivos ajenos; sin advertencias en archivos tocados. |
| `pnpm typecheck` | **PASÓ** | `tsc --noEmit` sin errores. |
| `pnpm docs:index` / `docs:check` | **PASÓ** | índice regenerado con 733 specs y sincronizado. |
| `pnpm sdd:check` | **PASÓ** | 733 specs, 578 migraciones; sin números repetidos. |
| `pnpm governance:check` | **PASÓ** | 29 políticas aprobadas, cápsula vigente. |
| `git diff --check` | **PASÓ** | sin espacios/errores. |
| `pnpm sdd:next` | **FALLÓ** | `ENOENT` por worktree ajeno inexistente/locked en `git worktree list`; inventario manual y reserva con `prepareReservation`, sin tocar ese worktree. |
| `pnpm verify` / build / e2e | **NO EJECUTADO** | Validación focal, lint, typecheck y checks documentales/SDD/gobernanza según procedimiento. |
| Supabase/producción | **NO EJECUTADO / NO DISPONIBLE** | Obligado por AGENTS.md: no se leyeron filas reales ni se tocó producción; pruebas con fixtures sintéticos sin PII. |
| Merge / publicación / despliegue | **NO EJECUTADO** | Prohibido por el encargo; solo rama y PR. |
| CI de la PR | **PENDIENTE** | La PR se marca lista para revisión al cerrar; la corrida `quality.yml` queda pendiente en esta sesión. |

## COMMITS

- Commit de implementación: `feat(studio): SDD-0752 — Fase 3C estado de flujos de efectivo en Reportes`.
- Commit que contiene este documento: `docs(studio): SDD-0752 completa la PR`.

## PR / BRANCH

- PR: por abrir al cerrar este documento (base `main`, rama
  `codex/sdd-0752-estado-flujos-efectivo-fase3c`, worktree
  `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\porgy`).
- Sin merge, sin publicación y sin despliegue.

## PENDIENTES DE ESTA TAREA

- Completar URL de PR en `docs/actualizaciones/2026-12-23.json` y en la prueba
  de actualizaciones.
- CI `quality.yml` de la PR en la cabeza con el cierre documental.
- Revisión independiente a cargo de Dirección (la PR toca lógica contable,
  montos, páginas de Studio y ruta PDF).

## FUERA DE ALCANCE DETECTADO

- `pnpm sdd:next` falla en este entorno por el worktree ajeno locked e
  inexistente `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`.
  Corresponde a Dirección/ownership limpiar o reparar ese registro; no se tocó.
- Las reglas de clasificación por cuenta son deterministas y no admiten
  sobrescritura manual por transacción; si Sam quiere reclasificar partidas
  concretas o editar reglas, hace falta un SDD posterior con tabla persistente
  y migración revisada (no se creó ahora).
- Presupuesto (Fase 4), conciliación bancaria contra extractos, cambios de
  RLS/roles/permisos, integración QBO, migraciones y modificación de fases
  previas (2A/2B/3A/3B), P&L por contenedor o Aging quedan fuera de este SDD.

## HANDOFF AL DIRECTOR

- Listo para revisión independiente y CI. Revisar especialmente:
  1. Permisos: `requireModuleView("reports")` +
     `denegacionLecturaReportesContables` en página y PDF (403/400/200), sin
     `createAdminClient` ni rol de servicio.
  2. Clasificación: reglas por tipo/subtipo/qbo_type/código, reparto
     proporcional de asientos mixtos, partidas no clasificadas visibles y
     avisos; suma de las tres secciones vs cambio neto y vs Balance.
  3. Neteo de transferencias entre cuentas propias (incluidas las que llevan
     comisión) y filtro de una sola cuenta con transferencias netas fuera de
     secciones.
  4. Lector compartido `leerInsumosFlujoCaja`: refactor sin cambio de
     comportamiento de SDD-0751 (pruebas 0751 en verde); topes de lectura y
     degradación conocida.
  5. Etiquetado honesto y límites documentados (efectivo/USDT, comisiones,
     contraparte no decide sección, conciliación bancaria no cubierta).
- Impacto documental: spec SDD-0752 + índice regenerado + handoff + versión
  diaria `2026.12.23.12`; sin documentación de gobernanza modificada.
- Evidencia: focales 22/22, no regresión 0751 35/35, suite relacionada
  363/364 (pendiente URL de PR), lint/typecheck y checks documentales/SDD/
  gobernanza en verde.
- Ownership liberado al cerrar la escritura con
  `node scripts/harness-worktree.mjs release --owner orca-464dc8fe-bbe3-4d7d-a70d-469ce505f187`.
