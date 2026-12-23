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
- Estado de la tarea: correcciones de revisión independiente aplicadas y
  empujadas a la PR #947; pendiente de re-revisión/CI.
- Versionado diario: `2026.12.23.9` en `docs/actualizaciones/2026-12-23.json`
  (conserva `.1` a `.8`; PR #947; sin cambios en esta corrección).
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
    supera; con filtros activos la conciliación global no aplica y los campos
    quedan en `null` (sin diferencia 0 falsa).
  - `calcularVentasPorProducto`: agrupa por `itemId` del catálogo, grupo
    «Sin ítem / descripción libre», grupo separado «Descuentos» (negativo);
    trata `subtotal: true` como marca de cierre sobre la última línea
    facturable (suma una sola vez `qty × unitPrice`, sin fila adicional) y la
    cuenta en `lineasConMarcaSubtotal`; reconcilia suma de líneas con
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
    padre-hijo por código y respaldo por categoría operativa o «Sin cuenta».
    El grupo padre conserva totales con hijas en el resumen pero expone solo
    sus documentos propios; `documentosUnicosGastos` deduplica por tipo e `id`
    al aplanar pantalla, CSV y PDF.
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
  neutralización de fórmulas y `ReporteContablePdfInput`; con filtros activos
  Ingresos por cliente muestra «No aplica con filtros activos» sin diferencia 0
  falsa; `buildAgingCsv` acepta `lado` para exportar solo CxC o CxP sin
  recalcular; gastos usa `documentosUnicosGastos`.
- **Pantallas y rutas**:
  - `/studio/reportes/ventas-cliente`, `/[cliente]`, `/pdf` + vista.
  - `/studio/reportes/ingresos-cliente`, `/pdf` + vista (oculta KPIs/tabla de
    conciliación y muestra «No aplica con filtros activos» cuando corresponde).
  - `/studio/reportes/ventas-producto`, `/[grupo]`, `/pdf` + vista; el enlace
    de detalle conserva cliente y contenedor.
  - `/studio/reportes/gastos-proveedor`, `/[proveedor]`, `/pdf` + vista
    compartida `GastosReporteView` con documentos deduplicados.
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
  - `lib/studio/reports/contables/__tests__/ventas.test.ts`: filtros, clientes
    fusionados, ventas por cliente, prorrateo por contenedor, sin tasa,
    conciliación de ingresos y «No aplica» en CSV/PDF con filtros, enlaces de
    detalle que conservan filtros, agrupación de productos, caso `draftToLines`
    con subtotal + descuento reconciliado con `base_amount`, diferencia real y
    CSV/PDF.
  - `lib/studio/reports/contables/__tests__/gastos.test.ts`: filtros, dedupe,
    causado/pagado/directo, prorrateo, jerarquía de cuentas con documentos
    únicos en detalle (CSV/PDF incluidos), respaldo por categoría, CSV/PDF y
    nota de IVA.
  - `lib/studio/reports/contables/__tests__/ventas-gastos-queries.test.ts`:
    lectores con sesión, degradación de `invoice_catalog` y columnas opcionales,
    propagación de errores desconocidos y conciliación con el P&L.
  - `app/studio/(app)/reportes/__tests__/ventas-gastos-acceso.test.tsx`:
    `reports`, `SinPermisoReportes`, filtros inválidos, filtros normalizados,
    detalles y `lado` de Aging.
  - Rutas PDF de los cinco reportes (3 pruebas cada una).
- **Spec e índice**: `docs/specs/0749-reportes-ventas-gastos-fase2b/spec.md` y
  `docs/specs/README.md` regenerado con `pnpm docs:index`.
- **Actualización diaria**: `2026.12.23.9` en
  `docs/actualizaciones/2026-12-23.json` con PR #947 y prueba de
  actualizaciones actualizada (sin cambios en esta corrección).

## CORRECCIONES DE REVISIÓN INDEPENDIENTE (PR #947)

1. **H1 (bloqueante) — Ventas por producto y líneas con `subtotal: true`:**
   se eliminó el `continue` que descartaba la línea; ahora `subtotal` es marca
   de cierre sobre la última línea facturable y su `qty × unitPrice` suma una
   sola vez, sin fila adicional. Se renombró el contador a
   `lineasConMarcaSubtotal` y la interfaz/CSV/PDF muestran «Líneas con marca
   subtotal (cierre)» con el aviso de que se contaron una sola vez. Prueba
   nueva con `draftToLines` (Despacho 25 con cierre subtotal + Flete 120 con
   descuento 10 % = 133) reconcilia exactamente con `base_amount`; se conserva
   la prueba de diferencia real (`base_amount` 200 vs líneas 190).
2. **H2 — Gastos por cuenta duplicaba documentos en detalle:** `gruposCuenta`
   mantiene el total con hijas en el grupo padre pero ahora expone solo sus
   documentos propios; `documentosUnicosGastos` deduplica por tipo e `id` al
   aplanar en `GastosReporteView`, CSV y PDF. Prueba con jerarquía `6`/`6.1`/`6.2`
   verifica que cada CxP, pago, gasto directo y vinculado aparece una sola vez
   (y que el padre solo tiene sus documentos propios) sin alterar totales.
3. **H3 — Drill-down de Ventas por producto perdía el filtro de cliente:**
   `hrefDetalleVentasProducto` ahora conserva `cliente` y `contenedor`; solo
   `hrefDetalleVentasCliente` limpia `cliente` porque la ruta lo fija. Prueba
   del constructor de enlaces con cliente y contenedor añadida.
4. **H4 — Ingresos por cliente con filtros mostraba diferencia 0 falsa:**
   `sinClienteUsd`, `sinClienteAnteriorUsd`, `totalConciliadoUsd` y
   `diferenciaUsd` pasan a `number | null` y quedan en `null` cuando
   `conciliado` es false. La vista reemplaza KPIs y tabla de conciliación por
   «No aplica con filtros activos (cliente o contenedor)»; CSV y PDF muestran
   la fila «No aplica con filtros activos» sin presentar ingresos globales del
   P&L ni diferencia 0. Pruebas actualizadas para cliente y contenedor.

## VALIDACIÓN

| Comprobación | Resultado | Evidencia / observación |
|---|---|---|
| Pruebas focales nuevas + acceso (4 archivos) | **PASÓ** | 38 pruebas (`ventas.test.ts`, `gastos.test.ts`, `ventas-gastos-queries.test.ts`, `ventas-gastos-acceso.test.tsx`). |
| Suite relacionada (reportes, contables, actualizaciones y últimas actualizaciones) | **PASÓ** | 33 archivos, 251 pruebas con `--maxWorkers=2`; incluye las 5 rutas PDF nuevas. |
| `pnpm lint` | **PASÓ** | 0 errores; 57 advertencias preexistentes en archivos ajenos; sin advertencias nuevas en archivos tocados. |
| `pnpm typecheck` | **PASÓ** | `tsc --noEmit` sin errores; tipos de ruta sanos. |
| `pnpm docs:check` | **PASÓ** | índice sincronizado con 730 specs. |
| `pnpm sdd:check` | **PASÓ** | 730 specs, 578 migraciones; sin números repetidos. |
| `pnpm governance:check` | **PASÓ** | 29 políticas aprobadas, cápsula vigente. |
| `pnpm components:check` | **PASÓ** | CMP-01 válido, 14 fuentes, cero rutas rotas. |
| `git diff --check` | **PASÓ** | sin espacios/errores. |
| `pnpm sdd:next` | **FALLÓ** | `ENOENT` por worktree ajeno inexistente/locked en `git worktree list` (`C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`); inventario manual y reserva hechos con `prepareReservation` y verificación git/gh. No se podó ni borró el worktree ajeno. |
| `pnpm verify` / build / e2e | **NO EJECUTADO** | No requerido por el procedimiento de la tarea (validación focal, lint, typecheck y checks documentales/SDD). |
| Supabase/producción | **NO EJECUTADO / NO DISPONIBLE** | Obligado por AGENTS.md: no se leyeron filas reales ni se tocó producción; pruebas con fixtures sintéticos. |
| Merge / publicación / despliegue | **NO EJECUTADO** | Prohibido por el encargo; solo rama y PR. |
| CI de la PR | **PENDIENTE** | El push de correcciones dispara una corrida nueva de `quality.yml` sobre la cabeza; no se esperó su resultado en esta sesión. |

## COMMITS

- `26c16a14d` — `feat(studio): SDD-0749 — Fase 2B ventas y gastos en Reportes`
  (implementación, pruebas, spec, índice, versión diaria con PR pendiente y
  handoff inicial).
- `68501a412` — `docs(studio): SDD-0749 completa PR #947` (enlace de PR en la
  versión diaria, expectativa de prueba y cierre del handoff).
- Commit que contiene este documento — `fix(studio): SDD-0749 corrige hallazgos
  de revisión` (correcciones H1–H4, pruebas focales y handoff actualizado).

## PR / BRANCH

- PR: https://github.com/SoftAgentes/DTDCARGO/pull/947 (base `main`, rama
  `SoftAgentes/plankton`, worktree `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\plankton`).
- Sin merge, sin publicación y sin despliegue.

## PENDIENTES DE ESTA TAREA

- CI `quality.yml` de la PR #947 en la cabeza con las correcciones de revisión.
- Re-revisión independiente a cargo de Dirección (carril con revisión previa por
  tocar `page.tsx` de Studio, lógica contable y montos).

## FUERA DE ALCANCE DETECTADO

- `pnpm sdd:next` falla en este entorno por el worktree ajeno locked e
  inexistente `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`.
  Corresponde a Dirección/ownership limpiar o reparar ese registro; no se tocó.
- `resolverEmbarquesDeFactura` (Fase 1, preexistente) también omite líneas con
  `subtotal === true` al calcular pesos por embarque; la revisión lo señala y
  queda fuera de alcance de SDD-0749 (SDD aparte), no se tocó.
- Observaciones no bloqueantes de la revisión no incluidas en este encargo:
  borde de `billsConGasto` con CxP anuladas (evaluar si el flujo de anulación
  puede dejar una CxP anulada referenciando un gasto) y selector de
  proveedor/cuenta editable en páginas de detalle (cosmético). Brechas ya
  documentadas que no se cambiaron: CxP sin IVA discriminado, `supplier_credit_notes`
  no incorporado, aging central 4 vs 5 tramos, fecha de IVA por `created_at`,
  mayor incompleto, presupuesto sin esquema y sin vínculos QBO.
- Cualquier importación/sincronización QBO, libros (3A), flujo de caja (3B),
  presupuesto (4), cambios de RLS/permisos o migraciones quedan fuera de este
  SDD.

## HANDOFF AL DIRECTOR

- Listo para re-revisión independiente. Revisar especialmente:
  1. H1: línea con `subtotal: true` contada una sola vez y reconciliación con
     `draftToLines` (Despacho 25 + Flete 120 − descuento 12 = 133).
  2. H2: documentos propios por grupo y deduplicación por tipo/id en detalle,
     CSV y PDF, con jerarquía `6`/`6.1`/`6.2` sin documentos repetidos.
  3. H3: enlaces de detalle de producto conservan cliente y contenedor.
  4. H4: Ingresos por cliente con filtros devuelve conciliación `null` y
     pantalla/CSV/PDF muestran «No aplica con filtros activos».
- Impacto documental: spec SDD-0749 actualizada + handoff; índice y versión
  diaria `2026.12.23.9` sin cambios; sin documentación de gobernanza modificada.
- Evidencia: pruebas focales 38/38, suite relacionada 33 archivos/251 pruebas,
  lint/typecheck y checks documentales/SDD/gobernanza/componentes en verde.
- Ownership: claim liberado al cerrar la escritura con
  `node scripts/harness-worktree.mjs release --owner orca-3d0bcf38-b246-4b68-8359-09d7c9368933`.
