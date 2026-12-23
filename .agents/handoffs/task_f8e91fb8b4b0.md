# Handoff - SDD-0749 Reportes QBO Fase 2B (ventas y gastos)

- Fecha: 2026-12-23 · Owner: Worker Orca `task_f8e91fb8b4b0`
  (sesión `orca_session_id:3d0bcf38-b246-4b68-8359-09d7c9368933`; claim
  `orca-3d0bcf38-b246-4b68-8359-09d7c9368933`).
- Worktree: `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\plankton`.
- Rama: `SoftAgentes/plankton`.
- Base: `03b72f42eb6d88895eae5048546bc40ee25e0c1c` (merge de la PR #946, Fase 2A).
- SDD: `docs/specs/0749-reportes-ventas-gastos-fase2b/spec.md`
  (`sdd: "0749"`, estado `in-progress`). Reservado el 2026-12-23 con
  `prepareReservation` de `scripts/next-number.mjs`
  (`refs/heads/codex/sdd-reserve-0749-reportes-ventas-gastos-fase2b`);
  inventario manual comprobado con `git for-each-ref`/`ls-tree` (máximo 0748) y
  `git ls-remote origin` (sin reservas `sdd-reserve` por encima de 0714; sin PRs
  abiertas).
- Estado de la tarea: lista-para-revision.
- Versionado diario: `2026.12.23.9` en `docs/actualizaciones/2026-12-23.json`
  (conserva `.1` a `.8`; PR #947).
- Autorización: implementar, commits locales, publicar la rama propia y abrir
  una sola PR; sin merge, sin publicación web y sin migraciones a producción.

## OBJETIVO ORIGINAL

Implementar la Fase 2B de reportes estilo QuickBooks en Finanzas de ERP Studio:
Ventas por cliente (resumen/detalle), Ingresos por cliente, Ventas por
producto/servicio, Gastos por proveedor (resumen/detalle) y Gastos por
cuenta/categoría (resumen/detalle), más la separación de Aging CxC y Aging CxP
como entradas propias en el registro, con metodología QBO (comparativos,
filtros, moneda USD canónica, CSV/PDF con marca, drill-down y permisos
estrictos).

## COMPLETADO

- **Motor puro de ventas** (`lib/studio/reports/contables/ventas.ts`):
  - Filtros y URLs (`parseFiltrosVentas`, `queryFiltrosVentas`, enlaces de PDF
    y detalle).
  - `construirMapaClientes`: resuelve cadenas `merged_into_client_id` con tope
    y normaliza filtros de Shipping Mark viejo/vigente.
  - `calcularVentasPorCliente`: facturado base sin IVA, IVA informativo, total,
    cobrado (recibos vivos + créditos de referido aplicados + reportes de pago
    legados confirmados) y saldo (`total − cobrado`, nunca negativo); excluye
    borradores, anuladas y borradas; fecha `issued_at ?? created_at` (día ISO);
    comparativo contra período anterior; prorrateo por contenedor con la misma
    fracción de la Fase 1; sin tasa fuera de totales y contado; detalle por
    factura con recibos, asientos y ficha de origen.
  - `calcularIngresosPorCliente`: reutiliza la base de ventas y concilia contra
    el ingreso de cuentas tipo I del P&L del mayor; fila «Sin cliente / no
    atribuible»; avisos si el mayor está en cero/incompleto o lo facturado lo
    supera; desactiva la conciliación global con filtros activos.
  - `calcularVentasPorProducto`: agrupa por `itemId` del catálogo, grupo
    «Sin ítem / descripción libre», grupo separado «Descuentos» (negativo);
    ignora y cuenta líneas marcador `subtotal`; reconcilia suma de líneas con
    `base_amount` y explica la diferencia; comparativo, filtros, sin tasa y
    detalle por línea con factura/asiento.
- **Motor puro de gastos** (`lib/studio/reports/contables/gastos.ts`):
  - Filtros/URLs de gastos (período, proveedor, cuenta, contenedor, moneda,
    tasa).
  - Causado (CxP por `issue_date`), pagado (órdenes de pago por `paid_at`) y
    gasto directo (`occurred_at`, día Caracas) separados; sin tasa fuera de
    totales y contado; comparativo contra período anterior.
  - Deduplicación gasto–CxP por `supplier_bill_id`, `billing_mode`
    (`bill_created`/`bill_linked`) o `supplier_bills.expense_id`; los gastos
    vinculados se listan aparte y no suman al gasto directo; costo = causado +
    directo no vinculado. IVA de CxP no fabricado (nota explícita).
  - Gastos por proveedor y por cuenta comparten motor; cuentas con jerarquía
    padre-hijo por código y respaldo por categoría operativa o «Sin cuenta»;
    detalle de CxP, pagos, gastos directos y vinculados con enlaces a origen y
    asiento.
- **Lectores server-only** (`queries.ts`, sesión/RLS, sin admin):
  - `consultarVentasPorCliente`, `consultarIngresosPorCliente` (con
    `accountBalances` + `profitAndLoss`), `consultarVentasPorProducto`,
    `consultarGastosPorProveedor` y `consultarGastosPorCuenta`.
  - Lectura paginada completa y fallo cerrado; degradación conocida solo por
    ausencia de `invoice_catalog`, `suppliers` o columnas opcionales 0580/0604
    de `expenses`/`supplier_bills`, con aviso en gastos cuando se degrada;
    errores desconocidos se propagan.
- **Exportaciones** (`export.ts`): `buildVentasClienteCsv/Pdf`,
  `buildIngresosClienteCsv/Pdf`, `buildVentasProductoCsv/Pdf`,
  `buildGastosProveedorCsv/Pdf`, `buildGastosCuentaCsv/Pdf` con marca DTD Cargo,
  filtros, moneda/tasa, avisos, secciones de resumen y detalle, reconciliación,
  neutralización de fórmulas y `ReporteContablePdfInput`; `buildAgingCsv` acepta
  `lado` para exportar solo CxC o CxP sin recalcular.
- **Pantallas y rutas**:
  - `/studio/reportes/ventas-cliente`, `/[cliente]`, `/pdf` + vista.
  - `/studio/reportes/ingresos-cliente`, `/pdf` + vista.
  - `/studio/reportes/ventas-producto`, `/[grupo]`, `/pdf` + vista.
  - `/studio/reportes/gastos-proveedor`, `/[proveedor]`, `/pdf` + vista
    compartida `GastosReporteView`.
  - `/studio/reportes/gastos-cuenta`, `/[cuenta]`, `/pdf` + vista compartida.
  - `FiltrosGastosReportes` con `DateField`, `NumericInput modo="tasa"`, CSV y
    PDF; se reutilizó `ReportesContablesFiltros` en ventas.
  - Todas las páginas exigen `requireModuleView("reports")` y
    `denegacionLecturaReportesContables`; rutas PDF devuelven 403 (sin permiso),
    400 (filtros inválidos) y 200 con `Cache-Control: private, no-store`.
  - Registro (`registry.ts`): nuevas categorías «Ventas y clientes» y «Compras
    y gastos», más `aging-cxc` y `aging-cxp`; `ModuloReportesView` y
    `ReportesClient` actualizados (12 tabs en `mod`).
  - Aging: `/studio/reportes/aging` acepta `lado=cxc|cxp` y conserva el
    comportamiento de ambos lados sin `lado`; vista, CSV y PDF por lado sin
    recalcular.
- **Pruebas**:
  - `lib/studio/reports/contables/__tests__/ventas.test.ts` (12 pruebas):
    filtros, clientes fusionados, ventas por cliente (IVA/cobrado/saldo,
    exclusión de borradores/anuladas, prorrateo por contenedor, sin tasa),
    conciliación de ingresos por cliente, agrupación de productos/descuentos/
    subtotal, reconciliación con `base_amount`, CSV/PDF y neutralización.
  - `lib/studio/reports/contables/__tests__/gastos.test.ts` (7 pruebas):
    filtros, dedupe, causado/pagado/directo, prorrateo por contenedor, jerarquía
    de cuentas, respaldo por categoría, CSV/PDF y nota de IVA.
  - `lib/studio/reports/contables/__tests__/ventas-gastos-queries.test.ts`
    (6 pruebas): lectores con sesión, degradación de `invoice_catalog` y
    columnas opcionales, propagación de errores desconocidos y conciliación con
    el P&L.
  - `app/studio/(app)/reportes/__tests__/ventas-gastos-acceso.test.tsx`
    (11 pruebas): `reports`, `SinPermisoReportes`, filtros inválidos, filtros
    normalizados, detalles y `lado` de Aging.
  - Rutas PDF de los cinco reportes (3 pruebas cada una: 403, 400, 200).
- **Spec e índice**: `docs/specs/0749-reportes-ventas-gastos-fase2b/spec.md` y
  `docs/specs/README.md` regenerado con `pnpm docs:index`.
- **Actualización diaria**: `2026.12.23.9` en
  `docs/actualizaciones/2026-12-23.json` con PR #947 y prueba de
  actualizaciones actualizada.

## VALIDACIÓN

| Comprobación | Resultado | Evidencia / observación |
|---|---|---|
| Pruebas focales nuevas + rutas PDF (10 archivos) | **PASÓ** | 74 pruebas (`ventas.test.ts`, `gastos.test.ts`, `ventas-gastos-queries.test.ts`, acceso y 5 rutas PDF). |
| Suite relacionada (reportes, contables, actualizaciones y últimas actualizaciones) | **PASÓ** | 33 archivos, 249 pruebas con `--maxWorkers=2`. |
| Reintento de suite relacionada con workers por defecto | **FALLÓ** por infraestructura | Una corrida inicial con el valor por defecto de workers reportó 24 archivos/139 pruebas pasadas y 9 errores `Failed to start forks worker`/`Timeout waiting for worker to respond` (sin fallo de aserción); se repitió con `--maxWorkers=2` y pasó completo. |
| `pnpm lint` | **PASÓ** | 0 errores; 57 advertencias preexistentes en archivos ajenos; sin advertencias nuevas en archivos tocados. |
| `pnpm typecheck` | **PASÓ** | `tsc --noEmit` sin errores; tipos de ruta sanos. |
| `pnpm docs:check` | **PASÓ** | índice sincronizado con 730 specs. |
| `pnpm sdd:check` | **PASÓ** | 730 specs, 578 migraciones; sin números repetidos. |
| `pnpm governance:check` | **PASÓ** | 29 políticas aprobadas, cápsula vigente. |
| `pnpm components:check` | **PASÓ** | CMP-01 válido, 14 fuentes, cero rutas rotas. |
| `git diff --check` | **PASÓ** | sin espacios/errores. |
| `pnpm sdd:next` | **FALLÓ** | `ENOENT` por worktree ajeno inexistente/locked en `git worktree list` (`C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`); inventario manual y reserva hechos con `prepareReservation` y verificación git/gh. No se podó ni borró el worktree ajeno. |
| `pnpm verify` / build / e2e | **NO EJECUTADO** | No requerido por el procedimiento de la tarea (validación focal, lint, typecheck y checks documentales/SDD); sin cambios de UI que exigieran build. |
| Supabase/producción | **NO EJECUTADO / NO DISPONIBLE** | Obligado por AGENTS.md: no se leyeron filas reales ni se tocó producción; pruebas con fixtures sintéticos. |
| Merge / publicación / despliegue | **NO EJECUTADO** | Prohibido por el encargo; solo rama y PR. |
| CI de la PR | **PENDIENTE** | La PR #947 está creada en borrador; se marca lista para revisión al publicar el cierre; no se esperó su resultado en esta sesión. |

## COMMITS

- `26c16a14d` — `feat(studio): SDD-0749 — Fase 2B ventas y gastos en Reportes`
  (implementación, pruebas, spec, índice, versión diaria con PR pendiente y
  handoff inicial).
- Commit que contiene este documento — `docs(studio): SDD-0749 completa PR #947`
  (enlace de PR en la versión diaria, expectativa de prueba y cierre del
  handoff).

## PR / BRANCH

- PR: https://github.com/SoftAgentes/DTDCARGO/pull/947 (base `main`, rama
  `SoftAgentes/plankton`, worktree `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\plankton`).
- Sin merge, sin publicación y sin despliegue.

## PENDIENTES DE ESTA TAREA

- Marcar la PR #947 lista para revisión y esperar el CI `quality.yml` sobre la
  cabeza publicada.
- Revisión independiente a cargo de Dirección (carril con revisión previa por
  tocar `page.tsx` de Studio, lógica contable y montos).

## FUERA DE ALCANCE DETECTADO

- `pnpm sdd:next` falla en este entorno por el worktree ajeno locked e
  inexistente `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`.
  Corresponde a Dirección/ownership limpiar o reparar ese registro; no se tocó.
- Brechas ya documentadas en la propuesta y el modelo actual que no se
  cambiaron: CxP sin discriminación de IVA (el reporte lo advierte y no lo
  fabrica), `supplier_credit_notes` no incorporado al motor, aging central con
  4 tramos vs 5 en el detalle, fecha de referencia de IVA por `created_at`,
  mayor incompleto (avisos en el P&L), presupuesto sin esquema, sin vínculos
  QBO, y posibles diferencias de conciliación cuando una CxP no tiene vínculo
  con su gasto (el reporte muestra origen y vinculados aparte).
- Cualquier importación/sincronización QBO, libros (3A), flujo de caja (3B),
  presupuesto (4), cambios de RLS/permisos o migraciones quedan fuera de este
  SDD.

## HANDOFF AL DIRECTOR

- Listo para revisión independiente. Revisar especialmente:
  1. Criterio de `cobrado` de ventas por cliente (recibos vivos + créditos de
     referido aplicados + reportes de pago legados; saldo = total − cobrado,
     nunca negativo) y su relación con `paid_amount` de la factura.
  2. Conciliación de ingresos por cliente contra cuentas tipo I del mayor y el
     tratamiento de filtros activos (se desactiva la conciliación global).
  3. Agrupación de ventas por producto: grupo separado «Descuentos» y
     reconciliación con `base_amount` (diferencia explicada en avisos).
  4. Deduplicación gasto–CxP (tres señales de vínculo) y tratamiento de gastos
     vinculados a CxP annuladas/ausentes; jerarquía de cuentas con respaldo por
     categoría.
  5. Degradación conocida de lectores (columnas opcionales 0580/0604 e
     `invoice_catalog`) y fallo cerrado ante errores desconocidos.
- Impacto documental: spec SDD-0749 + índice de specs + entrada diaria
  `2026.12.23.9`; sin documentación de gobernanza modificada.
- Evidencia: pruebas focales y suite relacionada en verde con `--maxWorkers=2`;
  lint/typecheck y `docs:check`/`sdd:check`/`governance:check`/`components:check`
  en verde; CI y revisión pendientes.
- Ownership: claim liberado al cerrar la escritura con
  `node scripts/harness-worktree.mjs release --owner orca-3d0bcf38-b246-4b68-8359-09d7c9368933`.
