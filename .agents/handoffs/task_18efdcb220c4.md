# Handoff de tarea · task_18efdcb220c4 · SDD-0756

- **Fecha:** 2026-12-23
- **Owner:** Orca session `orca_session_id:595481f3-ab69-42c9-80b6-0e90132f7706` (claim del worktree)
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\rasbora`
- **Rama:** `codex/sdd-0756-saldos-cliente-proveedor`
- **Base:** `04d26b36a` (`origin/main`, merge de PR #950)
- **Objetivo:** implementar Saldos por cliente y Saldos por proveedor (resumen y detalle) estilo QuickBooks en el Módulo Reportes, derivados del Aging CxC/CxP a una fecha de corte, con comparativo, filtros, CSV/PDF con marca, drill-down, clientes fusionados resueltos, documentos sin tasa aparte, estado vacío honesto y permisos estrictos.
- **SDD:** `docs/specs/0756-saldos-cliente-proveedor/spec.md` (reservado con el mecanismo del repo; número coordinado 0756 tras 0754 y 0755 ya reservados).
- **Estado de tarea:** lista-para-revision
- **Aceptación:** motor puro derivado del Aging sin recalcular reglas; lectores server-only con sesión/RLS; filtros corte/cliente/proveedor/contenedor/moneda; comparativo contra corte anterior; CSV y PDF con marca; drill-down a documento y asiento; clientes fusionados resueltos; sin tasa aparte; estado vacío honesto; `requireModuleView("reports")` + `denegacionLecturaReportesContables` y 403 en PDF; pruebas de cálculo, lectores, acceso, rutas PDF y CSV/PDF; PR única sin merge ni publicación.
- **Alcance:** `lib/studio/reports/contables/{saldos.ts,queries.ts,export.ts,registry.ts}`, `app/studio/(app)/reportes/**` (páginas, vistas, filtros, rutas PDF y pruebas), spec, índice y handoff.
- **Fuera de alcance:** presupuesto, compras por proveedor/producto, conciliación bancaria, RLS/roles/permisos, migraciones, integración QBO, modificar cálculos del Aging Fase 1, `docs/actualizaciones/2026-12-23.json` (versión diaria asignada por Dirección al integrar).
- **Dependencias / permisos:** ninguna migración; sin credenciales de servicio; sin datos reales en fixtures.
- **Riesgos/contratos compartidos:** `types.ts` del Aging no se modifica; se reutilizan `calcularAging`, `construirMapaClientes`, `csvCell`/`rowsToCsv`, `ReporteContablePdfInput` y `access.ts`. El lector calcula el Aging al corte y al corte anterior con el mismo motor y datos leídos una vez.
- **Bitácora:**
  - 2026-12-23 · Reserva SDD-0756 (stub en `docs/specs/0756-saldos-cliente-proveedor/spec.md`, branch `codex/sdd-reserve-0756-saldos-cliente-proveedor` y lock `refs/dtd/reservations/0756`). Rama de trabajo creada desde `origin/main`; claim del worktree tomado.
  - 2026-12-23 · Implementación del motor puro, lectores, exportaciones, pantallas, rutas PDF, registro y pruebas focales.

## OBJETIVO ORIGINAL

Implementar Saldos por cliente y Saldos por proveedor (resumen y detalle) estilo QuickBooks en el Módulo Reportes de ERP Studio, derivados del Aging CxC/CxP a una fecha de corte, sin recalcular el motor de Aging, con filtros corte/cliente/proveedor/contenedor/moneda, comparativo contra corte anterior, CSV y PDF con marca, drill-down al documento y asiento, clientes fusionados resueltos, documentos sin tasa aparte, estado vacío honesto y permisos estrictos; una PR sin merge ni publicación.

## COMPLETADO

- **Motor puro (`lib/studio/reports/contables/saldos.ts`):** agrupa por cliente/proveedor a partir de `AgingResultado` (corte actual y corte anterior), resuelve la cadena `merged_into_client_id` con `construirMapaClientes`, acepta filtro por Shipping Mark viejo o vigente, incluye grupos solo presentes en el corte anterior (0 actual con saldo anterior), calcula variación monto/% (sin % si base 0), separa `documentosConTasa`/`documentosSinTasa`, expone totales, advertencias y opciones de filtro; `parseFiltrosSaldos` valida corte/comparativo/moneda/tasa y arma URLs de PDF/detalle; `filtrosAgingParaSaldos` delega en el Aging sin pasar el filtro de cliente para aplicar fusión después.
- **Lectores (`queries.ts`):** lectura compartida `leerDatosAging` (cliente de sesión/RLS, paginación completa, degradación conocida existente) y `consultarSaldosPorCliente` / `consultarSaldosPorProveedor`; el Aging se calcula con el motor existente al corte y al corte anterior con los datos leídos una vez; opciones de clientes fusionados y proveedores; sin `createAdminClient` ni rol de servicio.
- **Exportaciones (`export.ts`):** `buildSaldosClienteCsv`, `buildSaldosProveedorCsv` (resumen y detalle, marca DTD Cargo, filtros, corte/comparativo, nota, avisos, totales, sección aparte de documentos sin tasa, `csvCell`/`rowsToCsv`) y `buildSaldosClientePdf`, `buildSaldosProveedorPdf` (`ReporteContablePdfInput` con resumen y secciones de detalle, sin tasa aparte).
- **Pantallas y rutas:** `FiltrosSaldosReportes`, `SaldosReporteView` (KPI, resumen, detalle, sin tasa aparte, EmptyState honesto, enlaces a origen y asiento con filtros), páginas `/studio/reportes/saldos-cliente` (+ `[cliente]`, `pdf`) y `/studio/reportes/saldos-proveedor` (+ `[proveedor]`, `pdf`); todas con `requireModuleView("reports")`, `denegacionLecturaReportesContables`, `SinPermisoReportes` y PDF con 403/400/200.
- **Registro y central:** `REPORTES_CONTABLES` con `saldos-cliente` y `saldos-proveedor` (Fase 4), pestañas y tarjetas en `ReportesClient`/`ModuloReportesView` conservando enlaces existentes.
- **Documentación:** spec SDD-0756 completa con allowlist exacta e índice `docs/specs/README.md` regenerado. No se tocó `docs/actualizaciones/2026-12-23.json` por instrucción del encargo.

## VALIDACIÓN

| Comprobación | Resultado | Evidencia / observación |
|---|---|---|
| Vitest focal de la tarea (5 archivos: `saldos.test.ts`, `saldos-queries.test.ts`, `saldos-acceso.test.tsx`, rutas PDF de cliente y proveedor) | **PASÓ** | 37 pruebas verdes en la corrida final conjunta (16 puras, 7 lectores, 8 acceso, 3+3 rutas PDF); ver corrida de 6 archivos abajo |
| Vitest focal conjunto con `queries.test.ts` existente (6 archivos) | **PASÓ** | `Test Files 6 passed (6)`, `Tests 48 passed (48)`, exit 0; `--pool=threads --maxWorkers=1`; turno de corrida pesada autorizado por Director |
| `node scripts/prune-next-types.mjs` + `tsc --noEmit` | **PASÓ** | exit 0; sin errores de tipos |
| ESLint focal de los 19 archivos tocados | **PASÓ** | exit 0; sin errores |
| `node scripts/build-docs-index.mjs --check` (`docs:check`) | **PASÓ** | índice sincronizado con 734 specs |
| `node scripts/check-numbering.mjs` (`sdd:check`) | **PASÓ** | sin números repetidos |
| `node scripts/build-governance-capsule.mjs --check` (`governance:check`) | **PASÓ** | 29 políticas aprobadas, cápsula vigente |
| `git diff --check` | **PASÓ** | sin espacios/conflictos pendientes |
| `pnpm verify` completo / suite Vitest completa / build / e2e | **NO EJECUTADO** | Turno de corrida pesada limitado a validación focal (5–8 min) por otros Workers activos; CI de la PR ejecuta la vía que corresponda |
| Migraciones aplicadas / producción | **NO EJECUTADO** | Sin migraciones; no se consultó ni escribió producción |
| SKIP / NO DISPONIBLE | **No hubo SKIP ni NO DISPONIBLE** | Todas las comprobaciones planificadas se ejecutaron y pasaron |

## COMMITS

- `eb6690537` — `feat(studio): SDD-0756 — saldos por cliente y proveedor en Reportes` (implementación, spec, índice, pruebas y handoff inicial).
- Commit que contiene este documento — `docs(studio): SDD-0756 — handoff con PR #953`.

## PR / BRANCH

- **PR:** [#953](https://github.com/SoftAgentes/DTDCARGO/pull/953) — base `main`, sin merge ni publicación desde esta tarea.
- **Rama:** `codex/sdd-0756-saldos-cliente-proveedor` en worktree `rasbora`, base `origin/main` (`04d26b36a`).
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\rasbora`.

## PENDIENTES DE ESTA TAREA

- Ninguno propio de implementación o validación focal. Quedan la revisión independiente y el CI a cargo de Dirección; el turno de corrida pesada fue devuelto.
- El índice `docs/specs/README.md` reporta huecos 0753–0755 porque las reservas de otros Workers aún no están en `main`; es el estado normal del índice generado.

## FUERA DE ALCANCE DETECTADO

- El inventario de `node scripts/next-number.mjs` falla con `ENOENT` porque hay worktrees registrados en Git cuyo directorio ya no existe (`C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`, `agent-acc1cb3257a6f8a25` y `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\f9-migas-factura-cotizador-real-0688`). Se mitigó localmente creando directorios vacíos temporales solo durante el inventario y usando las funciones exportadas del mismo script (`inventory`/`prepareReservation`); no se tocó el metadato de worktrees ajenos ni el script. Conviene que el Director limpie o repare esos registros porque afecta a cualquier `pnpm sdd:next` de la máquina.
- No se modificaron los cálculos del Aging Fase 1 ni se unificaron los tramos de la central (`agingReport` usa 4 tramos y el módulo 5); queda como deuda conocida de la Fase 0/consistencia.

## HANDOFF AL DIRECTOR

- **Siguiente acción:** revisar diff completo, correr CI de la PR y revisión independiente; si aplica, asignar versión diaria de `docs/actualizaciones/2026-12-23.json` e integrar en serie (no se incluyó versión en la PR a propósito).
- **Cambios compartidos:** `lib/studio/reports/contables/queries.ts` refactoriza la lectura del Aging en `leerDatosAging`/`inputAgingDesde` sin cambiar el comportamiento de `consultarAging` (pruebas existentes de `queries.test.ts` verdes); `registry.ts`, `ReportesClient.tsx` y `ModuloReportesView.tsx` agregan entradas/tabs. Ninguna migración, RLS ni permiso nuevo.
- **Ownership:** worktree `rasbora` reclamado por `orca_session_595481f3-ab69-42c9-80b6-0e90132f7706`; se libera al cerrar la escritura (después de la PR y este handoff). No eliminar worktree ni rama.
