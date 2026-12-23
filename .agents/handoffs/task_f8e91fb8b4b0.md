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
- Estado de la tarea: en-progreso.
- Versionado diario: `2026.12.23.9` en `docs/actualizaciones/2026-12-23.json`
  (conserva `.1` a `.8`).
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

## ACEPTACIÓN

- Facturado base sin IVA, IVA informativo, cobrado y saldo por cobrar;
  conciliación contra el ingreso del P&L con «Sin cliente / no atribuible»;
  clientes fusionados resueltos; documentos sin tasa fuera de totales y
  contados.
- Ventas por producto agrupadas por `itemId` y grupo «Sin ítem / descripción
  libre»; líneas `subtotal` ignoradas; descuentos separados sin inflar; suma de
  líneas reconciliada con `base_amount` o diferencia explicada.
- Gastos: causado (CxP) por `issue_date`, pagado (pagos) por `paid_at`, gasto
  directo por `occurred_at`; deduplicación gasto–CxP (`supplier_bill_id` o
  `billing_mode` `bill_created`/`bill_linked`); IVA de CxP no fabricado.
- Gastos por cuenta con jerarquía de cuentas y misma deduplicación.
- Aging CxC y CxP como entradas propias sin recalcular, compatibilidad con
  `/studio/reportes/aging`.
- Permisos: `requireModuleView("reports")` y
  `denegacionLecturaReportesContables` en páginas y rutas PDF (403); sin
  `createAdminClient`; RLS de sesión.
- Pruebas focales de cálculo, deduplicación, conciliación, lectores con
  degradación, acceso/403, rutas PDF, CSV/PDF; lint, typecheck, docs:check,
  sdd:check.

## ALCANCE

Archivos nuevos/modificados según la allowlist de la spec SDD-0749. Fuera de
alcance: libros (3A), flujo de caja (3B), presupuesto (4), cambios de RLS,
roles o permisos, migraciones, integración QBO, cambios al P&L por contenedor
y cálculos del Aging Fase 1, publicación y despliegue.

## ESTADO

Implementación en curso. Este handoff se actualiza antes del cierre con
validación real, commits, PR y pendientes.
