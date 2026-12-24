---
sdd: "0756"
title: "Reportes Fase 4: Saldos por cliente y saldos por proveedor (resumen y detalle)"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0748", "0749", "0752"]
confidencialidad: interno
---

# SDD-0756 - Saldos por cliente y saldos por proveedor (Fase 4)

Implementa los reportes **Saldos por cliente** y **Saldos por proveedor**
(resumen y detalle) del Módulo Reportes de ERP Studio, derivados del Aging
CxC/CxP de la Fase 1 (SDD-0736) sin recalcular su motor, con la metodología
QuickBooks ya adoptada en el módulo: comparativo contra el corte anterior,
filtros persistentes, CSV y PDF con marca, drill-down a documento y asiento,
clientes fusionados resueltos, documentos sin tasa aparte y permisos
estrictos.

## 1. Alcance y decisiones

### 1.1 Saldos por cliente (derivado del Aging CxC)

- **Fuente:** resultado de `calcularAging` (Fase 1) para el lado CxC al corte
  `corte`, reutilizando los lectores existentes con el cliente de sesión/RLS:
  facturas vivas en estados con saldo, recibos, créditos de referido,
  reportes de pago legados, embarques/ítems/contenedores y asientos.
- **Sin recalcular reglas:** el motor puro `saldos.ts` consume los grupos y
  documentos del Aging y agrupa por cliente resuelto. Los saldos, tramos,
  pagos, fechas de emisión/vencimiento y enlaces a origen y asiento son los
  que ya calcula el Aging; no se implementa una segunda resta de pagos.
- **Clientes fusionados:** se reutiliza `construirMapaClientes` de
  `ventas.ts` para seguir `merged_into_client_id` con tope. Los grupos del
  Aging agrupados por Shipping Mark viejo y vigente se consolidan bajo el
  cliente vigente; el filtro de cliente acepta el Shipping Mark viejo o el
  vigente (`normalizarFiltro`) y las opciones de filtro no ofrecen el markbox
  fusionado viejo. Los documentos normalizan nombre y Shipping Mark al cliente
  vigente.
- **Comparativo:** contra el corte anterior (`comparar`, por defecto el último
  día del mes anterior al corte; validado estrictamente anterior al corte). El
  lector calcula el Aging también en el corte anterior con el mismo motor y
  datos ya leídos; el reporte incluye grupos que tenían saldo en el corte
  anterior y hoy quedaron en cero, con variación en monto y porcentaje (sin
  inventar porcentaje si la base es 0: queda «—»). Si el comparativo anterior
  no se entrega al motor puro, usa `anteriorTotalUsd` del Aging actual.
- **Documentos sin tasa:** se cuentan aparte (`sinTasaCount`), quedan fuera de
  los totales en USD y se exponen en `documentosSinTasa`, separados de
  `documentosConTasa`; pantalla, CSV y PDF muestran una sección aparte.
- **Drill-down:** contraparte → detalle
  `/studio/reportes/saldos-cliente/[cliente]` → documento de origen
  (`origenHref`) y asiento (`/studio/reportes/asiento/[id]` con `volver`),
  conservando los filtros en la URL.
- **Estado vacío honesto:** sin grupos al corte muestra `EmptyState` con
  explicación de CxC; en detalle sin documentos al corte explica el saldo del
  corte anterior cuando exista.

### 1.2 Saldos por proveedor (derivado del Aging CxP)

- **Fuente:** resultado de `calcularAging` para el lado CxP al corte `corte`,
  con los lectores existentes (CxP vivas no anuladas, órdenes de pago,
  embarques/ítems/contenedores y asientos) y catálogo de proveedores para
  etiquetas y opciones.
- **Agrupación:** por la clave de proveedor del Aging (`supplier_id`, o la
  clave explícita `SIN-PROVEEDOR:...` para CxP sin proveedor); nombre desde el
  catálogo `suppliers` con respaldo del nombre guardado en la CxP.
- **Mismo comparativo, sin tasa aparte, drill-down y estado vacío** que el
  lado cliente, con `CxP` en las notas y textos. El detalle abre
  `/studio/reportes/saldos-proveedor/[proveedor]`.

### 1.3 Filtros

- Tipo compartido `FiltrosSaldos`: `corte`, `corteAnterior` (público
  `comparar`), `cliente`, `proveedor`, `contenedor`, `moneda` y `tasa`.
- `parseFiltrosSaldos` valida fechas reales, corte comparativo anterior al
  corte, moneda USD/VES/CNY y tasa explícita > 0 fuera de USD. Ante error
  devuelve mensajes visibles y la pantalla/ruta PDF no calcula nada.
- El Aging recibe `cliente: null` para aplicar el filtro de cliente después de
  resolver la fusión; `contenedor`, `moneda` y `tasa` se conservan y el
  prorrateo por contenedor es el del Aging Fase 1. El filtro de proveedor se
  aplica sobre la clave del grupo CxP.
- La barra `FiltrosSaldosReportes` usa `DateField` (atajos QBO),
  `NumericInput modo="tasa"` y navegación por URL; muestra cliente o proveedor
  según el lado y conserva contenedor, moneda y tasa.

### 1.4 Moneda, exportación y permisos

- USD es canónico; VES/CNY se convierten solo con la tasa explícita del
  reporte (`montoEnMoneda`/`formatearMontoReporte`). La base de cada documento
  usa su moneda y tasa guardada; los documentos sin tasa quedan aparte.
- **CSV:** `buildSaldosClienteCsv` / `buildSaldosProveedorCsv` con marca
  «DTD Cargo», filtros, corte y corte comparativo, nota base, avisos, tabla
  resumen con totales y, en detalle, secciones separadas de documentos con
  saldo y documentos sin tasa. Usa `csvCell`/`rowsToCsv` y
  `reportFilename`.
- **PDF:** `buildSaldosClientePdf` / `buildSaldosProveedorPdf` devuelven
  `ReporteContablePdfInput` con filtros, avisos, sección resumen y secciones
  de detalle (documentos con tasa y sin tasa aparte), reutilizando
  `ReporteContableDocument`.
- **Permisos:** todas las páginas exigen `await requireModuleView("reports")`
  y `denegacionLecturaReportesContables(supabase)` con `<SinPermisoReportes>`;
  las rutas PDF responden **403** con la misma denegación y **400** con
  filtros inválidos. Lectores con `createClient()` de sesión/RLS; nunca
  `createAdminClient` ni rol de servicio.
- **Registro y navegación:** `REPORTES_CONTABLES` agrega `saldos-cliente` y
  `saldos-proveedor` (Fase 4, categoría Contabilidad operativa); la central
  `/studio/reportes?cat=mod` agrega sus pestañas y tarjetas sin cambiar los
  enlaces existentes.

### 1.5 Fuera de alcance

Presupuesto vs real, compras por proveedor/producto, conciliación bancaria,
cambios de RLS/roles/permisos, migraciones, integración QuickBooks y
modificar los cálculos del Aging Fase 1. La versión diaria `2026.12.23.14`
se registra en `docs/actualizaciones/2026-12-23.json` por indicación de
Dirección al integrar; conserva `.1` a `.13` sin duplicar. No se publica,
fusiona ni despliega.

La rama incorpora `origin/main` (que incluye compras por proveedor y producto
de la PR #951 y la versión `.13`), resolviendo los conflictos de `export.ts` y
`ModuloReportesView.tsx` para conservar ambos reportes; la categoría `mod`
queda con 20 pestañas.

## 2. Sin migración

No hay cambios de esquema. Solo se leen tablas existentes (`invoices`,
`payment_receipts`, `referrals`, `payment_reports`, `supplier_bills`,
`supplier_payments`, `clients`, `suppliers`, `consolidations`,
`consolidation_items`, `shipments`, `journal_entries`) con el cliente de
sesión.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0756-saldos-cliente-proveedor/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_18efdcb220c4.md` | handoff de la tarea |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.14` conservando `.1` a `.13` sin duplicar |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.14` sin alterar `.1` a `.13` |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` | fila real de `.14` en la sección Mi perfil |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx` | fila real de `.14` en el menú de usuario |
| `lib/studio/reports/contables/saldos.ts` | motor puro derivado del Aging, filtros, clientes fusionados, opciones, comparativo, sin tasa aparte |
| `lib/studio/reports/contables/queries.ts` | lectura compartida del Aging y lectores `consultarSaldosPorCliente` / `consultarSaldosPorProveedor` con sesión/RLS |
| `lib/studio/reports/contables/export.ts` | CSV y PDF con marca de resumen y detalle de Saldos |
| `lib/studio/reports/contables/registry.ts` | registro de los dos reportes de Fase 4 |
| `lib/studio/reports/contables/__tests__/saldos.test.ts` | pruebas puras de cálculo, fusión, filtros, comparativo, CSV y PDF |
| `lib/studio/reports/contables/__tests__/saldos-queries.test.ts` | pruebas de lectores, degradación conocida y error inesperado |
| `app/studio/(app)/reportes/_components/FiltrosSaldosReportes.tsx` | barra de filtros de corte/comparativo/contraparte/contenedor/moneda/tasa |
| `app/studio/(app)/reportes/_components/SaldosReporteView.tsx` | vista compartida de resumen y detalle con estado vacío honesto |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjetas, botones y ayuda de los nuevos reportes |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | pestañas y contador de la categoría `mod` |
| `app/studio/(app)/reportes/saldos-cliente/page.tsx` | página de resumen de Saldos por cliente |
| `app/studio/(app)/reportes/saldos-cliente/[cliente]/page.tsx` | detalle de Saldos por cliente |
| `app/studio/(app)/reportes/saldos-cliente/pdf/route.ts` | PDF de Saldos por cliente con RBAC/access y RLS |
| `app/studio/(app)/reportes/saldos-cliente/pdf/__tests__/route.test.ts` | prueba 403/400/200 del PDF de cliente |
| `app/studio/(app)/reportes/saldos-proveedor/page.tsx` | página de resumen de Saldos por proveedor |
| `app/studio/(app)/reportes/saldos-proveedor/[proveedor]/page.tsx` | detalle de Saldos por proveedor |
| `app/studio/(app)/reportes/saldos-proveedor/pdf/route.ts` | PDF de Saldos por proveedor con RBAC/access y RLS |
| `app/studio/(app)/reportes/saldos-proveedor/pdf/__tests__/route.test.ts` | prueba 403/400/200 del PDF de proveedor |
| `app/studio/(app)/reportes/__tests__/saldos-acceso.test.tsx` | pruebas de acceso, validación y filtros normalizados de las páginas |

## 4. Validación

Se registra en el handoff de la tarea con resultado real por comprobación
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE).
