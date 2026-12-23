---
sdd: "0754"
title: "Módulo Reportes Fase 4: compras por proveedor y por producto (resumen y detalle)"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0748", "0749", "0577", "0579", "0584", "0739", "0744"]
confidencialidad: interno
---

# SDD-0754 — Compras por proveedor / producto (Fase 4, estilo QuickBooks)

Implementa el reporte «Purchases by Vendor / Product» de la propuesta de
reportes estilo QuickBooks para Finanzas del ERP Studio (2026-12-23, sección 7
Fase 4), dentro del Módulo Reportes (`/studio/reportes`, categoría `mod`), como
dos entradas —por proveedor y por producto— con resumen, detalle, comparativo,
CSV/PDF con marca y drill-down.

## 1. Alcance y decisiones

### 1.1 Fuentes y fechas de referencia

- **Ordenado (OC):** `purchase_orders` vivas (`deleted_at is null`) en estados
  `confirmada`, `recibida`, `facturada` o `cerrada` (excluye `borrador` y
  `cancelada`), por `created_at` (día Caracas). Importe = `total_cost_usd`; si
  es 0 o falta, la suma de líneas (`qty * unit_cost_usd`).
- **Líneas de producto:** `purchase_order_items` de la orden (`description`,
  `qty`, `unit_cost_usd`, `position`). El importe de una OC o de una CxP
  vinculada se reparte entre las líneas en proporción a su costo, con ajuste
  de redondeo en la última; sin líneas va a «Sin producto (CxP o gasto sin
  orden)».
- **Causado (CxP):** `supplier_bills` vivas no anuladas por `issue_date`
  (fallback `created_at`), con `total_amount` convertido con su `currency` y
  `fx_rate` guardados.
- **Pagado:** `supplier_payments` vivas por `paid_at`, con su moneda y tasa.
- **Pendiente:** saldo actual de las CxP del período (`total_amount −
  paid_amount`, nunca negativo) convertido con la tasa del documento.
- **Gasto directo:** `expenses` vivas por `occurred_at` (día Caracas), con la
  misma deduplicación gasto–CxP de la Fase 2B.
- **Costo sin doble conteo:** causado + gasto directo no vinculado. Lo ordenado
  es compromiso y no se suma al costo.

### 1.2 Conciliación y deduplicación

- Una CxP vinculada a una OC —por `supplier_bills.purchase_order_id` (0577) o
  por `purchase_orders.bill_id`— se atribuye al proveedor y a los productos de
  esa orden, una sola vez, y se marca en el detalle como vinculada.
- El filtro por proveedor agrupa por `suppliers` (Tesorería) o `suppliers_cn`
  (proveedores chinos, con degradación a `supplier_name`); una CxP vinculada
  hereda el proveedor de su OC para reconciliar OC y CxP. Los proveedores sin
  ficha se agrupan por nombre normalizado; sin proveedor va a «Sin proveedor».
- Por producto: se agrupa por descripción normalizada de la línea
  (`desc:<NORMALIZADA>`); CxP sin orden y gastos directos van al grupo explícito
  «Sin producto (CxP o gasto sin orden)».
- Un gasto con `supplier_bill_id`, modo `bill_created`/`bill_linked` o
  referenciado por `supplier_bills.expense_id` queda fuera del gasto directo y
  se muestra aparte como vinculado excluido (misma regla `esGastoVinculadoCxp`
  de la Fase 2B).
- Sin doble conteo entre una OC y su CxP: `ordenadoUsd` es informativo; el
  costo solo suma causado y gasto directo no vinculado. Se muestra además
  «ordenado con CxP» (OC con CxP viva vinculada) y «ordenado sin CxP» para
  conciliar compromiso contra causado.
- El IVA de CxP no se fabrica: el total de la CxP se toma como costo.

### 1.3 Filtros, comparativo y moneda

- Período `desde`/`hasta` (día Caracas) y comparación contra el período
  anterior inmediato de igual duración en monto y porcentaje (sin % si la base
  es 0).
- Filtros: proveedor, producto, contenedor y moneda con tasa explícita > 0
  (USD canónico). Fechas inválidas o rango invertido muestran el error y no
  calculan nada.
- Contenedor: una OC entra si su CxP vinculada tiene contenedor (prorrateo por
  fracción del embarque, igual que Fase 1/2B); CxP, pagos y gastos se prorratean
  por su fracción en los embarques. Documentos sin tasa quedan fuera de los
  totales en USD y se cuentan aparte.

### 1.4 Pantalla, CSV y PDF

- Un solo cálculo puro (`compras.ts`) consumido por pantalla, CSV y PDF.
- Resumen por proveedor (`/studio/reportes/compras-proveedor`) o por producto
  (`/studio/reportes/compras-producto`), con detalle en
  `[proveedor]`/`[producto]` que muestra órdenes, CxP, pagos, gastos directos y
  vinculados, con enlaces a orden, CxP, gasto, pago, asiento y origen.
- Tarjetas KPI de totales, tabla con subtotales y totales, badges de sin tasa,
  avisos con `<Aviso>`, `<EmptyState>` honesto cuando no hay datos.
- CSV con marca y filtros en las primeras líneas, valores numéricos crudos,
  `csvCell`/`rowsToCsv`; PDF con `ReporteContablePdfInput` y membrete de marca.
- Filtros persistentes en URL (`DateField` y `NumericInput modo="tasa"`).

### 1.5 Permisos

- Todas las páginas exigen `await requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)`; las rutas PDF devuelven 403
  con el mismo control y 400 con filtros inválidos. Lectores con
  `createClient()` de sesión y RLS, sin `createAdminClient` ni rol de servicio.
- Sin cambios de RLS, roles, permisos ni migraciones.

### 1.6 Fuera de alcance

Presupuesto, saldos por cliente/proveedor, conciliación bancaria, cambios de
RLS/roles/permisos, migraciones, integración QBO y modificar fases previas. La
versión diaria `2026.12.23.13` se añade al integrar en serie (conserva `.1` a
`.12`).

## 2. Sin migración

No hay cambios de esquema. Solo lectura de tablas existentes.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0754-compras-proveedor-producto-fase4/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_05d7c5078e3b.md` | handoff de la tarea |
| `lib/studio/reports/contables/compras.ts` | motor puro de compras por proveedor y por producto |
| `lib/studio/reports/contables/queries.ts` | lectores server-only de compras con sesión/RLS y degradación conocida |
| `lib/studio/reports/contables/export.ts` | CSV/PDF con marca de compras por proveedor y por producto |
| `lib/studio/reports/contables/registry.ts` | registro de los dos reportes de compras (fase 4) |
| `lib/studio/reports/contables/__tests__/compras.test.ts` | pruebas puras de cálculo, dedupe, filtros, CSV/PDF |
| `lib/studio/reports/contables/__tests__/compras-queries.test.ts` | pruebas de lectores, degradación y fallo cerrado |
| `app/studio/(app)/reportes/_components/FiltrosComprasReportes.tsx` | filtros de compras |
| `app/studio/(app)/reportes/_components/ComprasReporteView.tsx` | vista compartida resumen/detalle |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjetas/enlaces de los nuevos reportes |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tabs y contador de la categoría `mod` |
| `app/studio/(app)/reportes/compras-proveedor/**` | página resumen, detalle, PDF y prueba de ruta |
| `app/studio/(app)/reportes/compras-producto/**` | página resumen, detalle, PDF y prueba de ruta |
| `app/studio/(app)/reportes/__tests__/compras-acceso.test.tsx` | pruebas de acceso, SinPermisoReportes, validación y detalles |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.13` de SDD-0754/PR #951 (conserva `.1` a `.12`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.13` sin alterar `.1` a `.12` |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` | fila de `.13` en la vista de actualizaciones |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx` | fila de `.13` en la apertura desde el menú |

## 4. Criterios de aceptación

1. Motor puro por proveedor y por producto con OC, CxP, pagos, pendiente, gasto
   directo y vinculados separados; comparable y sin doble conteo.
2. Una CxP vinculada a OC se atribuye al proveedor y productos de la orden; el
   reparto de líneas suma exactamente el importe de la orden/CxP.
3. Filtros período/proveedor/producto/contenedor/moneda y tasa; documentos sin
   tasa fuera de totales y contados.
4. CSV y PDF con marca, filtros, avisos y detalle; pantalla, CSV y PDF salen
   del mismo cálculo.
5. Permisos por `reports` + lectura de dinero en páginas; PDF 403/400/200.
6. Lectores con sesión/RLS, paginación completa y degradación conocida sin
   `createAdminClient`.
7. Pruebas focales en verde y gates de documentos/SDD/gobernanza.
8. Una sola PR sin merge ni publicación.
9. Versión diaria `2026.12.23.13` registrada en `docs/actualizaciones/2026-12-23.json` conservando `.1` a `.12`, con pruebas de actualizaciones/menú/sección en verde.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | `requireModuleView("reports")` en páginas; `denegacionLecturaReportesContables` en páginas y rutas PDF (403); cliente de sesión/RLS; sin `createAdminClient` |
| Privacidad y datos personales | cumplimiento | solo lectura bajo RLS; pruebas con fixtures sintéticos sin PII |
| DAT-01 | cumplimiento | fechas con `<DateField>` en filtros |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` |
| NUM-01 / SDD-0687 | cumplimiento | tasa con `<NumericInput modo="tasa">`; montos con `formatearMontoReporte` |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF con membrete de marca |
| Migraciones | no aplica | sin migración |
| Producción | no aplica | no se toca producción ni se publica |

## 6. Validación

Ver `.agents/handoffs/task_05d7c5078e3b.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
