# Handoff de tarea · task_18efdcb220c4 · SDD-0756

- **Fecha:** 2026-12-23
- **Owner:** Orca session `orca_session_id:595481f3-ab69-42c9-80b6-0e90132f7706` (claim del worktree)
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\rasbora`
- **Rama:** `codex/sdd-0756-saldos-cliente-proveedor`
- **Base:** `ce91cffdf` (`origin/main` tras fusionar la PR #951; base original de la rama `04d26b36a`)
- **Objetivo:** implementar Saldos por cliente y Saldos por proveedor (resumen y detalle) estilo QuickBooks en el Módulo Reportes, derivados del Aging CxC/CxP a una fecha de corte, con comparativo, filtros, CSV/PDF con marca, drill-down, clientes fusionados resueltos, documentos sin tasa aparte, estado vacío honesto y permisos estrictos.
- **SDD:** `docs/specs/0756-saldos-cliente-proveedor/spec.md` (reservado con el mecanismo del repo; número coordinado 0756 tras 0754 y 0755 ya reservados).
- **Estado de tarea:** lista-para-revision; integración con `origin/main` y versión diaria `2026.12.23.14` añadidas.
- **Aceptación:** motor puro derivado del Aging sin recalcular reglas; lectores server-only con sesión/RLS; filtros corte/cliente/proveedor/contenedor/moneda; comparativo contra corte anterior; CSV y PDF con marca; drill-down a documento y asiento; clientes fusionados resueltos; sin tasa aparte; estado vacío honesto; `requireModuleView("reports")` + `denegacionLecturaReportesContables` y 403 en PDF; pruebas de cálculo, lectores, acceso, rutas PDF y CSV/PDF; PR única sin merge ni publicación.
- **Alcance:** `lib/studio/reports/contables/{saldos.ts,queries.ts,export.ts,registry.ts}`, `app/studio/(app)/reportes/**` (páginas, vistas, filtros, rutas PDF y pruebas), spec, índice y handoff.
- **Fuera de alcance:** presupuesto, compras por proveedor/producto, conciliación bancaria, RLS/roles/permisos, migraciones, integración QBO y modificar cálculos del Aging Fase 1. La versión diaria `2026.12.23.14` de `docs/actualizaciones/2026-12-23.json` se añadió por indicación de Dirección en la integración, conservando `.1` a `.13`.
- **Dependencias / permisos:** ninguna migración; sin credenciales de servicio; sin datos reales en fixtures.
- **Riesgos/contratos compartidos:** `types.ts` del Aging no se modifica; se reutilizan `calcularAging`, `construirMapaClientes`, `csvCell`/`rowsToCsv`, `ReporteContablePdfInput` y `access.ts`. El lector calcula el Aging al corte y al corte anterior con el mismo motor y datos leídos una vez.
- **Bitácora:**
  - 2026-12-23 · Reserva SDD-0756 (stub en `docs/specs/0756-saldos-cliente-proveedor/spec.md`, branch `codex/sdd-reserve-0756-saldos-cliente-proveedor` y lock `refs/dtd/reservations/0756`). Rama de trabajo creada desde `origin/main`; claim del worktree tomado.
  - 2026-12-23 · Implementación del motor puro, lectores, exportaciones, pantallas, rutas PDF, registro y pruebas focales.
  - 2026-12-23 · Revisión APTA y CI verde; integración de `origin/main` (PR #951 compras y versión `.13`) con resolución de conflictos en `export.ts` y `ModuloReportesView.tsx` conservando compras y saldos; `ReportesClient` queda con 20 pestañas. Se añade la versión diaria `2026.12.23.14` y se actualizan pruebas de actualizaciones, menú y sección.

## OBJETIVO ORIGINAL

Implementar Saldos por cliente y Saldos por proveedor (resumen y detalle) estilo QuickBooks en el Módulo Reportes de ERP Studio, derivados del Aging CxC/CxP a una fecha de corte, sin recalcular el motor de Aging, con filtros corte/cliente/proveedor/contenedor/moneda, comparativo contra corte anterior, CSV y PDF con marca, drill-down al documento y asiento, clientes fusionados resueltos, documentos sin tasa aparte, estado vacío honesto y permisos estrictos; una PR sin merge ni publicación.

## COMPLETADO

- **Motor puro (`lib/studio/reports/contables/saldos.ts`):** agrupa por cliente/proveedor a partir de `AgingResultado` (corte actual y corte anterior), resuelve la cadena `merged_into_client_id` con `construirMapaClientes`, acepta filtro por Shipping Mark viejo o vigente, incluye grupos solo presentes en el corte anterior (0 actual con saldo anterior), calcula variación monto/% (sin % si base 0), separa `documentosConTasa`/`documentosSinTasa`, expone totales, advertencias y opciones de filtro; `parseFiltrosSaldos` valida corte/comparativo/moneda/tasa y arma URLs de PDF/detalle; `filtrosAgingParaSaldos` delega en el Aging sin pasar el filtro de cliente para aplicar fusión después.
- **Lectores (`queries.ts`):** lectura compartida `leerDatosAging` (cliente de sesión/RLS, paginación completa, degradación conocida existente) y `consultarSaldosPorCliente` / `consultarSaldosPorProveedor`; el Aging se calcula con el motor existente al corte y al corte anterior con los datos leídos una vez; opciones de clientes fusionados y proveedores; sin `createAdminClient` ni rol de servicio.
- **Exportaciones (`export.ts`):** `buildSaldosClienteCsv`, `buildSaldosProveedorCsv` (resumen y detalle, marca DTD Cargo, filtros, corte/comparativo, nota, avisos, totales, sección aparte de documentos sin tasa, `csvCell`/`rowsToCsv`) y `buildSaldosClientePdf`, `buildSaldosProveedorPdf` (`ReporteContablePdfInput` con resumen y secciones de detalle, sin tasa aparte).
- **Pantallas y rutas:** `FiltrosSaldosReportes`, `SaldosReporteView` (KPI, resumen, detalle, sin tasa aparte, EmptyState honesto, enlaces a origen y asiento con filtros), páginas `/studio/reportes/saldos-cliente` (+ `[cliente]`, `pdf`) y `/studio/reportes/saldos-proveedor` (+ `[proveedor]`, `pdf`); todas con `requireModuleView("reports")`, `denegacionLecturaReportesContables`, `SinPermisoReportes` y PDF con 403/400/200.
- **Registro y central:** `REPORTES_CONTABLES` con `saldos-cliente` y `saldos-proveedor` (Fase 4), pestañas y tarjetas en `ReportesClient`/`ModuloReportesView` conservando enlaces existentes.
- **Documentación y versión diaria:** spec SDD-0756 completa con allowlist exacta e índice `docs/specs/README.md` regenerado (735 specs). `docs/actualizaciones/2026-12-23.json` registra `2026.12.23.14` conservando `.1` a `.13` sin duplicar; pruebas de `actualizaciones`, `UltimasActualizaciones` y `UltimasActualizaciones.menu` actualizadas con la fila real de `.14`.
- **Integración con `main`:** merge de `origin/main` (`ce91cffdf`, PR #951 incluida) sin perder compras por proveedor/producto; `export.ts` conserva los bloques de compras y saldos; `ModuloReportesView.tsx` describe ambas familias; `ReportesClient` tiene 20 pestañas en `mod`.

## VALIDACIÓN

| Comprobación | Resultado | Evidencia / observación |
|---|---|---|
| Vitest focal de integración (8 archivos: `actualizaciones.test.ts`, `UltimasActualizaciones.test.tsx`, `UltimasActualizaciones.menu.test.tsx` y los 5 archivos de Saldos) | **PASÓ** | `Test Files 8 passed (8)`, `Tests 72 passed (72)`, exit 0; `--pool=threads --maxWorkers=1`; turno de corrida pesada autorizado por Director y devuelto |
| Vitest focal previo de Saldos (5 archivos) y con `queries.test.ts` (6 archivos) | **PASÓ** | `37` pruebas propias verdes y `Tests 48 passed (48)` con `queries.test.ts` existente en la corrida previa a la integración |
| `node scripts/prune-next-types.mjs` + `tsc --noEmit` | **PASÓ** | exit 0; sin errores de tipos tras el merge |
| ESLint focal de archivos de integración y pruebas actualizadas | **PASÓ** | exit 0; sin errores |
| `node scripts/build-docs-index.mjs --check` (`docs:check`) | **PASÓ** | índice sincronizado con 735 specs |
| `node scripts/check-numbering.mjs` (`sdd:check`) | **PASÓ** | sin números repetidos |
| `node scripts/build-governance-capsule.mjs --check` (`governance:check`) | **PASÓ** | 29 políticas aprobadas, cápsula vigente (corrida previa a la integración; sin cambios de gobernanza en la integración) |
| `git diff --check` | **PASÓ** | sin espacios/conflictos pendientes |
| `pnpm verify` completo / suite Vitest completa / build / e2e | **NO EJECUTADO** | Turno de corrida pesada limitado a validación focal (5–7 min) por otros Workers activos; CI de la PR ejecuta la vía que corresponda |
| Migraciones aplicadas / producción | **NO EJECUTADO** | Sin migraciones; no se consultó ni escribió producción |
| SKIP / NO DISPONIBLE | **No hubo SKIP ni NO DISPONIBLE** | Todas las comprobaciones planificadas se ejecutaron y pasaron |

## COMMITS

- `eb6690537` — `feat(studio): SDD-0756 — saldos por cliente y proveedor en Reportes` (implementación, spec, índice, pruebas y handoff inicial).
- `32cfe3cea` — `docs(studio): SDD-0756 — handoff con PR #953`.
- `bfa4d5dfe` — merge de `origin/main` (`ce91cffdf`, incluye PR #951 y versión `.13`) con conflictos resueltos en `export.ts` y `ModuloReportesView.tsx`.
- Commit que contiene este documento — `docs(studio): SDD-0756 integra main y versión 2026.12.23.14` (versión diaria, pruebas de actualizaciones/menú/sección, spec y handoff).

## PR / BRANCH

- **PR:** [#953](https://github.com/SoftAgentes/DTDCARGO/pull/953) — base `main`, sin merge ni publicación desde esta tarea.
- **Rama:** `codex/sdd-0756-saldos-cliente-proveedor` en worktree `rasbora`, actualizada con `origin/main` (`ce91cffdf`).
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\rasbora`.

## PENDIENTES DE ESTA TAREA

- Ninguno propio de implementación o validación focal. Quedan la revisión independiente y el CI a cargo de Dirección; el turno de corrida pesada fue devuelto.
- El índice `docs/specs/README.md` reporta huecos 0753–0755 porque las reservas de otros Workers aún no están en `main`; es el estado normal del índice generado.

## FUERA DE ALCANCE DETECTADO

- El inventario de `node scripts/next-number.mjs` falla con `ENOENT` porque hay worktrees registrados en Git cuyo directorio ya no existe (`C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`, `agent-acc1cb3257a6f8a25` y `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\f9-migas-factura-cotizador-real-0688`). Se mitigó localmente creando directorios vacíos temporales solo durante el inventario y usando las funciones exportadas del mismo script (`inventory`/`prepareReservation`); no se tocó el metadato de worktrees ajenos ni el script. Conviene que el Director limpie o repare esos registros porque afecta a cualquier `pnpm sdd:next` de la máquina.
- No se modificaron los cálculos del Aging Fase 1 ni se unificaron los tramos de la central (`agingReport` usa 4 tramos y el módulo 5); queda como deuda conocida de la Fase 0/consistencia.

## HANDOFF AL DIRECTOR

- **Siguiente acción:** revisar el nuevo head de la PR #953 y correr CI; luego integrar en serie cuando Dirección lo decida (no fusionar ni publicar desde esta tarea).
- **Cambios compartidos:** `lib/studio/reports/contables/queries.ts` refactoriza la lectura del Aging en `leerDatosAging`/`inputAgingDesde` sin cambiar el comportamiento de `consultarAging`; `export.ts` conserva los bloques de compras y saldos; `registry.ts`, `ReportesClient.tsx` y `ModuloReportesView.tsx` agregan entradas/tabs de ambos reportes (20 pestañas en `mod`). Ninguna migración, RLS ni permiso nuevo.
- **Ownership:** worktree `rasbora` reclamado por `orca_session_595481f3-ab69-42c9-80b6-0e90132f7706` para esta integración; se libera al cerrar la escritura después del push. No eliminar worktree ni rama.
