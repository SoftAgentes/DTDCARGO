# Handoff - SDD-0748 Reportes QBO Fase 2A (estados financieros base)

- Fecha: 2026-12-23 · Owner: Worker Orca `task_c85c4b6e386d`
  (sesión `orca_session_id:d28c4731-7ee1-47ea-987d-c6d109b3abc7`; claim
  `orca-d28c4731-7ee1-47ea-987d-c6d109b3abc7`).
- Worktree: `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\huchen`.
- Rama: `SoftAgentes/huchen`.
- Base: `origin/main` `a3c077076` (merge de la PR #945).
- SDD: `docs/specs/0748-reportes-estados-financieros-fase2a/spec.md`
  (`sdd: "0748"`, estado `in-progress`). Reservado el 2026-12-23 con
  `prepareReservation` de `scripts/next-number.mjs`
  (`refs/heads/codex/sdd-reserve-0748-reportes-estados-financieros-fase2a`);
  inventario comprobado con `git log --all --name-only -- docs/specs` (máximo
  0747) y `git ls-remote origin` (sin reservas `sdd-reserve` por encima de 0714).
- Estado de la tarea: lista para revisión independiente.
- Versionado diario: `2026.12.23.8` en `docs/actualizaciones/2026-12-23.json`
  (conserva `.1` a `.7`; PR #946).
- Autorización: implementar, commits locales, publicar la rama propia y abrir
  una sola PR; sin merge, sin publicación web y sin migraciones a producción.

## OBJETIVO ORIGINAL

Implementar la Fase 2A de reportes estilo QuickBooks en Finanzas de ERP Studio:
Estado de resultados del período, Balance general a una fecha y Balance de
comprobación al corte dentro del Módulo Reportes (`/studio/reportes`, categoría
`mod`), con metodología QBO (comparativos, filtros de fecha y moneda, CSV y PDF
con marca, drill-down al mayor/asiento/documento y permisos estrictos).

## COMPLETADO

- **Motor puro** (`lib/studio/reports/contables/estados.ts`):
  - Parsers validados `parseFiltrosPeriodo`, `parseFiltrosBalance`,
    `parseFiltrosComprobacion`, `parseFiltrosCuenta` y URLs reproducibles.
  - `calcularEstadoResultados`: detalle por cuenta con jerarquía padre-hijo
    (saldo directo = rollup − hijas directas; grupo muestra total con hijas),
    Ingresos, Costo de ventas, Utilidad bruta, Gastos operativos y Utilidad
    neta con `profitAndLoss`; comparativo contra período anterior de igual
    duración en monto y % (pct `null` si base 0); tarjeta de ingreso oficial
    separada con control contra 4.5 (`ingresoDelPeriodo`/`controlDelPeriodo`),
    avisos si el mayor está incompleto o en cero y sin reemplazar la cifra
    oficial; anterior oficial solo con facturas; avisos de sin tasa, terceros,
    otros ingresos y mayor mezclado.
  - `calcularBalanceGeneral`: Activo, Pasivo, Patrimonio y Resultado acumulado
    (etiquetado «sin cierre contra 3.4», nota explícita), verificación
    `A = P + PT + R` con cuadre/diferencia y comparativo contra corte anterior
    (por defecto fin del mes anterior; editable y validado como anterior).
  - `calcularBalanceComprobacion`: filas directas con `balanceDeComprobacion`,
    Debe/Haber/saldo deudor/acreedor, totales, cuadre/diferencia, comparativo
    opcional contra otro corte sobre saldo neto y totales, sin recortes
    silenciosos (`cantidadFilas`).
- **Lectores server-only** (`queries.ts`, sesión/RLS, sin admin):
  - `consultarEstadoResultados`, `consultarBalanceGeneral`,
    `consultarBalanceComprobacion` con `listAccountsComplete` y
    `accountBalances` paginados; cualquier lectura incompleta/error falla
    cerrado.
  - `consultarCuentaReporte`: mayor de la cuenta (incluye subcuentas) con
    saldo corrido natural, enlace a asiento y documento origen enlazado por
    lotes; degradación conocida solo si falta una tabla/columna de origen
    documental (se avisa en pantalla y no altera montos); errores desconocidos
    se propagan.
- **Exportaciones** (`export.ts`): `buildEstadoResultadosCsv/Pdf`,
  `buildBalanceGeneralCsv/Pdf`, `buildBalanceComprobacionCsv/Pdf` con marca
  DTD Cargo, filtros, moneda/tasa explícita, avisos, secciones, totales,
  neutralización de fórmulas (`csvCell`/`rowsToCsv`) y
  `ReporteContablePdfInput`; enlace al diario CSV (`enlaceDelDiario({to})`).
- **Pantallas y rutas**:
  - `/studio/reportes/estado-resultados` + vista + `/pdf` (RBAC reports,
    `denegacionLecturaReportesContables`, 403/400/200).
  - `/studio/reportes/balance-general` + vista + `/pdf`.
  - `/studio/reportes/balance-comprobacion` + vista + `/pdf` (enlace al diario
    CSV hasta el corte; comparativo opcional).
  - `/studio/reportes/cuenta/[id]` + vista del mayor de la cuenta
    (drill-down a asiento y documento origen; enlace al libro mayor de
    Contabilidad).
  - `FiltrosEstadosReportes` con `DateField` y `NumericInput modo="tasa"`.
  - Registro (`registry.ts`), tabs de categoría `mod` y `ModuloReportesView`
    actualizados para los tres reportes; enlaces de Fase 1 intactos.
- **Pruebas**:
  - `lib/studio/reports/contables/__tests__/estados.test.ts` (18 pruebas de
    filtros, jerarquía, comparativos, control oficial, descuadre, sin truncar
    filas, CSV/PDF y neutralización).
  - `lib/studio/reports/contables/__tests__/estados-queries.test.ts` (9
    pruebas de lectores, fallo cerrado, degradación de enlaces y mayor de la
    cuenta).
  - `app/studio/(app)/reportes/__tests__/estados-financieros-acceso.test.tsx`
    (6 pruebas de `reports`, SinPermisoReportes, filtros inválidos y
    normalización).
  - Rutas PDF de los tres reportes (3 pruebas cada una: 403, 400, 200).
- **Spec e índice**: `docs/specs/0748-reportes-estados-financieros-fase2a/spec.md`
  y `docs/specs/README.md` regenerado con `pnpm docs:index`.
- **Actualización diaria**: entrada `2026.12.23.8` en
  `docs/actualizaciones/2026-12-23.json` con PR #946 y pruebas de
  actualizaciones/UltimasActualizaciones actualizadas.

## VALIDACIÓN

| Comprobación | Resultado | Evidencia / observación |
|---|---|---|
| Pruebas focales nuevas + rutas PDF | **PASÓ** | 5 archivos, 36 pruebas (`estados.test.ts`, `estados-queries.test.ts`, 3 rutas PDF). |
| Prueba de acceso de páginas | **PASÓ** | 1 archivo, 6 pruebas. |
| Suite relacionada (accounting, reports, app/reportes) | **PASÓ** | 49 archivos, 952 pruebas. |
| Pruebas de versionado diario | **PASÓ** | 3 archivos, 29 pruebas (actualizaciones + UltimasActualizaciones + menú). |
| `pnpm lint` | **PASÓ** | 0 errores; 57 advertencias preexistentes en archivos ajenos; ningún aviso nuevo en archivos tocados. |
| `pnpm typecheck` | **PASÓ** | `tsc --noEmit` sin errores; router types sanos. |
| `pnpm docs:check` | **PASÓ** | índice sincronizado con 729 specs. |
| `pnpm sdd:check` | **PASÓ** | 729 specs, 578 migraciones; sin números repetidos (choques históricos congelados). |
| `pnpm governance:check` | **PASÓ** | 29 políticas aprobadas, cápsula vigente. |
| `pnpm components:check` | **PASÓ** | CMP-01 válido, 14 fuentes, cero rutas rotas. |
| `pnpm sdd:next` | **FALLÓ** | `ENOENT` por worktree ajeno inexistente/locked en `git worktree list` (`C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`); inventario y reserva hechos con el mismo script (`prepareReservation`) y verificación git/gh. No se podó ni borró el worktree ajeno. |
| `git diff --check` | **PASÓ** | sin espacios/errores. |
| `pnpm verify` / build / e2e | **NO EJECUTADO** | No requerido por el procedimiento de esta tarea (validación focal, lint, typecheck y checks documentales/SDD); sin cambios de UI que exigieran build. |
| Supabase/producción | **NO EJECUTADO / NO DISPONIBLE** | Obligado por AGENTS.md: no se leyeron filas reales ni se tocó producción; pruebas con fixtures sintéticos. |
| Merge / publicación / despliegue | **NO EJECUTADO** | Prohibido por el encargo; solo rama y PR. |
| CI de la PR | **PENDIENTE** | Al marcar la PR lista para revisión se dispara `quality.yml`; no se esperó su resultado en esta sesión. |

## COMMITS

- `a569a7266` — `feat(studio): SDD-0748 — Fase 2A estados financieros en Reportes`
  (implementación, pruebas, spec, índice y handoff inicial).
- Commit que contiene este documento — `docs(studio): SDD-0748 registra versión diaria 2026.12.23.8`
  (entrada diaria, pruebas de actualizaciones y cierre del handoff).

## PR / BRANCH

- PR: https://github.com/SoftAgentes/DTDCARGO/pull/946 (base `main`, rama
  `SoftAgentes/huchen`, worktree `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\huchen`).
- Sin merge, sin publicación y sin despliegue.

## PENDIENTES DE ESTA TAREA

- CI `quality.yml` de la PR #946 en la cabeza publicada (se lanza al marcar la
  PR lista para revisión).
- Revisión independiente a cargo de Dirección (carril con revisión previa por
  tocar `page.tsx` de Studio y lógica contable/montos).

## FUERA DE ALCANCE DETECTADO

- `pnpm sdd:next` falla en este entorno por un worktree ajeno locked e
  inexistente en `git worktree list`
  (`C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`).
  El script hace `fs.statSync` y aborta. No se prunó ni tocó el worktree ajeno;
  corresponde a Dirección/ownership limpiar o reparar ese registro. Se verificó
  el inventario global de specs/migraciones manualmente con git y se reservó
  SDD-0748 con `prepareReservation`.
- La propuesta documenta brechas ya conocidas (Aging central con 4 tramos vs 5
  en el detalle, fecha de referencia de IVA por `created_at`, mayor incompleto
  B3/B2). No se tocaron por estar fuera del alcance de la Fase 2A; los avisos
  del control de ingreso sí se muestran en el P&L.

## HANDOFF AL DIRECTOR

- Listo para revisión independiente. Revisar especialmente:
  el criterio de comparativo del balance (por defecto fin del mes anterior al
  corte, editable con `comparar`), la degradación solo de enlaces documentales
  en el mayor de la cuenta y la separación entre P&L del mayor y cifra oficial
  de ingreso.
- Impacto documental: spec SDD-0748 + índice de specs + entrada diaria
  `2026.12.23.8`; sin documentación de gobernanza modificada.
- Evidencia: pruebas focales y suite relacionada en verde; lint/typecheck y
  `docs:check`/`sdd:check`/`governance:check`/`components:check` en verde; CI y
  revisión pendientes.
- Ownership: claim liberado al cerrar la escritura con
  `node scripts/harness-worktree.mjs release --owner orca-d28c4731-7ee1-47ea-987d-c6d109b3abc7`.
