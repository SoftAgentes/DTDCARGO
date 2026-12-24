---
sdd: "0757"
title: "Unificación de superficies de reportes financieros en el Módulo Reportes"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0748", "0749", "0750", "0751", "0752", "0753", "0754", "0755", "0756", "0557", "0572", "0687"]
confidencialidad: interno
---

# SDD-0757 — Unificación de superficies de reportes financieros

Cierra la unificación de superficies del plan de reportes financieros estilo
QuickBooks: las cuatro pestañas de la central «Contables & financieros»
(Estado de resultados, Aging CxC/CxP, Posición IVA, Facturado contra cobrado) y
los cuatro bloques de «Contabilidad › Reportes» (Ingreso del período, Estado de
resultados, Balance general, Balance de comprobación) pasan al Módulo Reportes
con un solo cálculo y registro por reporte, redirecciones que conservan los
filtros, tramos de aging unificados a cinco y dos correcciones menores de la
Fase 3C. Sin migración, sin cambios de RLS/roles/permisos, sin integración QBO
y sin tocar reglas contables.

## 1. Alcance y decisiones

### 1.1 Unificación al Módulo Reportes

- **Registro único:** `REPORTES_CONTABLES` agrega `posicion-iva` y
  `facturado-contra-cobrado` como reportes disponibles. Estado de resultados,
  Aging CxC/CxP (CxC y CxP), Balance general, Balance de comprobación e Ingreso
  del período ya viven en el módulo; el registro y la central `cat=mod` los
  muestran con un solo cálculo cada uno.
- **Posición IVA:** nueva página `/studio/reportes/posicion-iva` y PDF
  `/studio/reportes/posicion-iva/pdf`. Reutiliza la clasificación fiscal ya
  publicada (`toSalesRow`/`salesTotals`, `toPurchaseRow`/`purchaseTotals`) y
  conserva la regla vigente: ventas emitidas del rango por `created_at`,
  compras por `issue_date`, V1 sin discriminar IVA en compras, retenciones en 0
  y sin normalizar monedas (avisa si mezcla). Filtra por `desde`/`hasta`
  validados; moneda/tasa no se aplica a este reporte para no inventar una
  conversión que el motor no hace. CSV/PDF con marca y misma base.
- **Facturado contra cobrado:** nueva página
  `/studio/reportes/facturado-contra-cobrado` y PDF
  `/studio/reportes/facturado-contra-cobrado/pdf`. Reutiliza el motor ya
  publicado (`invoiceUsdAmount`, `monthlyCashflow`, `invoiceKpis`): facturado
  con IVA y cobrado normalizados a USD, fecha de referencia
  `issued_at ?? created_at`, recibos por `received_at`, saldos vivos por cobrar
  y vencido, sin tasa fuera de totales y contados aparte. Filtros `desde`/
  `hasta` validados y moneda USD/VES/CNY con tasa explícita; CSV/PDF con marca
  y misma base.
- **Un solo cálculo por reporte:** los wrappers heredados de la central
  (`ivaPosition`, `cashflowReport`) delegan en los lectores del módulo; no hay
  una segunda implementación de cálculo ni de exportación para estos reportes.
- **Ingreso del período y estados financieros:** el bloque de ingreso oficial
  de Contabilidad es la tarjeta `IngresoDelPeriodoCard` ya presente en la
  página del Estado de resultados del módulo; el Estado de resultados, el
  Balance general y el Balance de comprobación son las páginas publicadas en
  SDD-0748. Esas páginas enlazan entre sí conservando el período/corte.
- **Redirecciones que conservan filtros:**
  - `/studio/reportes?cat=con&rep=income|aging|iva|cashflow` (y `cat=con` sin
    `rep`, default `income`) redirige a la página del módulo correspondiente
    traduciendo `period` (MES/1M/3M/1A/YTD) a `desde`/`hasta` y conservando
    `moneda`/`tasa`/`cliente`/`contenedor` si vinieran.
  - `/studio/contabilidad?tab=reportes&desde=...&hasta=...` redirige a
    `/studio/reportes/estado-resultados?desde=...&hasta=...` conservando el
    rango; desde allí se llega a Balance general y Balance de comprobación con
    el corte en `hasta`.
  - Las URLs viejas siguen respondiendo (no se rompen enlaces existentes).
- **Navegación y ayudas:** la central retira la categoría «Contables &
  financieros» y sus vistas duplicadas; la hoja de ruta, el texto de ayuda del
  agente y la pestaña de Contabilidad apuntan al Módulo Reportes. Las vistas
  antiguas (`ReportesTab` y las vistas contables de `ReportesClient`) se
  retiran; no queda una segunda pantalla de cálculo.

### 1.2 Tramos de aging unificados a cinco

- Se comparte una sola definición de tramos:
  `Al día` (`al_dia`), `1-30` (`1_30`), `31-60` (`31_60`), `61-90` (`61_90`),
  `90+` (`90_plus`), con los bordes 0, 1-30, 31-60, 61-90 y 91+ de la Fase 1.
- La clasificación de reportes de la central, los saldos derivados y la ficha
  de cliente usan los mismos tramos y etiquetas. No se cambia ninguna regla de
  cálculo de Aging Fase 1 (`calcularAging`), ni sus filtros, pagos, créditos o
  prorrateos.

### 1.3 Menores de Fase 3C

- En el CSV del estado de flujos de efectivo (`buildEstadoFlujosCsv`), la
  columna «Asignaciones de sección» convierte el neto de cada asignación a la
  moneda elegida (VES/CNY con tasa explícita), en lugar de imprimir el neto en
  USD crudo.
- Se elimina la línea en blanco final de
  `lib/studio/reports/contables/flujo-efectivo.ts` para que
  `git diff --check` quede limpio.

### 1.4 Permisos

- Todas las páginas y rutas PDF nuevas exigen `requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)` (aviso o 403). Sin
  `createAdminClient` ni rol de servicio; lectores con cliente de sesión/RLS.
- Las redirecciones no amplían acceso: el destino aplica la misma puerta de
  dinero; ningún reporte queda más abierto que Contabilidad.

### 1.5 Fuera de alcance

Cambios de RLS/roles/permisos, migraciones, integración QBO, modificación de
reglas contables o de cálculo del Aging Fase 1, P&L por contenedor y
`docs/actualizaciones/2026-12-23.json` (Dirección asigna la versión diaria al
integrar).

## 2. Sin migración

Solo se reutilizan tablas y motores existentes. No hay cambios de esquema.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0757-unificacion-reportes-financieros/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_2663718e4fd3.md` | handoff de la tarea |
| `lib/studio/reports/aging-tramos.ts` | definición compartida de los cinco tramos de aging |
| `lib/studio/reports/types.ts` | tramos de aging a cinco; tipos y helpers de la central alineados |
| `lib/studio/reports/queries.ts` | `ivaPosition` y `cashflowReport` delegan en los lectores del módulo; aging con cinco tramos |
| `lib/studio/reports/contables/types.ts` | reutiliza la definición compartida de tramos |
| `lib/studio/reports/contables/iva.ts` | motor puro de Posición IVA |
| `lib/studio/reports/contables/facturado.ts` | motor puro de Facturado contra cobrado |
| `lib/studio/reports/contables/queries.ts` | lectores de Posición IVA y Facturado contra cobrado |
| `lib/studio/reports/contables/export.ts` | CSV/PDF de los dos reportes y corrección de asignaciones en el CSV de flujos |
| `lib/studio/reports/contables/flujo-efectivo.ts` | quitar línea en blanco final |
| `lib/studio/reports/contables/registry.ts` | registro de Posición IVA y Facturado contra cobrado |
| `lib/studio/reports/redirects.ts` | destinos puros de redirecciones heredadas |
| `app/studio/(app)/reportes/page.tsx` | redirección de `cat=con`; sin carga duplicada de reportes contables |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | retiro de la categoría y vistas contables duplicadas |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | registro, hoja de ruta y ayudas actualizadas |
| `app/studio/(app)/reportes/_components/FiltrosEstadosReportes.tsx` | opción para ocultar moneda/tasa en reportes sin normalización |
| `app/studio/(app)/reportes/posicion-iva/page.tsx` | página de Posición IVA |
| `app/studio/(app)/reportes/posicion-iva/_components/PosicionIvaView.tsx` | vista de Posición IVA |
| `app/studio/(app)/reportes/posicion-iva/pdf/route.ts` | PDF de Posición IVA con permisos |
| `app/studio/(app)/reportes/posicion-iva/pdf/__tests__/route.test.ts` | pruebas 403/400/200 del PDF |
| `app/studio/(app)/reportes/facturado-contra-cobrado/page.tsx` | página de Facturado contra cobrado |
| `app/studio/(app)/reportes/facturado-contra-cobrado/_components/FacturadoContraCobradoView.tsx` | vista de Facturado contra cobrado |
| `app/studio/(app)/reportes/facturado-contra-cobrado/pdf/route.ts` | PDF de Facturado contra cobrado con permisos |
| `app/studio/(app)/reportes/facturado-contra-cobrado/pdf/__tests__/route.test.ts` | pruebas 403/400/200 del PDF |
| `app/studio/(app)/reportes/estado-resultados/_components/EstadoResultadosView.tsx` | enlaces a Balance general y Balance de comprobación conservando filtros |
| `app/studio/(app)/reportes/balance-general/_components/BalanceGeneralView.tsx` | enlace a Balance de comprobación conservando corte |
| `app/studio/(app)/reportes/balance-comprobacion/_components/BalanceComprobacionView.tsx` | enlace a Balance general conservando corte |
| `app/studio/(app)/reportes/embarques-sin-facturar/page.tsx` | enlace de vuelta al Módulo Reportes |
| `app/studio/(app)/reportes/cobertura-contenedor/page.tsx` | enlace de vuelta al Módulo Reportes |
| `lib/studio/acciones-rapidas/catalogo.ts` | acceso rápido al Módulo Reportes |
| `lib/studio/asistente/contenido/guias/reports.ts` | ayuda actualizada al Módulo Reportes |
| `app/studio/(app)/contabilidad/page.tsx` | redirección de `tab=reportes` conservando rango; sin cálculo duplicado |
| `app/studio/(app)/contabilidad/_components/ContabilidadClient.tsx` | retiro de la pestaña duplicada; acceso al Módulo Reportes |
| `app/studio/(app)/contabilidad/_components/ReportesTab.tsx` | retirada (sin pantalla duplicada) |
| `lib/studio/reports/contables/__tests__/iva.test.ts` | pruebas puras de Posición IVA, CSV y PDF |
| `lib/studio/reports/contables/__tests__/facturado.test.ts` | pruebas puras de Facturado contra cobrado, CSV y PDF |
| `lib/studio/reports/contables/__tests__/flujo-efectivo.test.ts` | prueba de asignaciones en moneda elegida |
| `lib/studio/reports/__tests__/redirects.test.ts` | pruebas puras de redirecciones con filtros |
| `lib/studio/reports/__tests__/types.test.ts` | expectativas de cinco tramos |
| `lib/studio/reports/__tests__/queries.test.ts` | expectativas de cinco tramos y wrappers |
| `lib/studio/reports/__tests__/export-csv.test.ts` | expectativas de cinco tramos |
| `lib/studio/__tests__/client-account.test.ts` | tramo unificado |
| `app/studio/(app)/clientes/_components/ClientAccountHeader.test.tsx` | etiquetas unificadas |
| `app/studio/(app)/reportes/_components/ReportesClient.sin-tasa.test.tsx` | cobertura movida a las vistas del módulo |
| `app/studio/(app)/reportes/__tests__/facturado-contra-cobrado.test.ts` | rótulos y slug heredado con la vista unificada |
| `app/studio/(app)/reportes/__tests__/estado-gerencial-mezclado.test.tsx` | nota de mezcla en el Estado de resultados del módulo |
| `app/studio/(app)/reportes/__tests__/redirecciones-acceso.test.tsx` | redirecciones y acceso de páginas unificadas |
| `app/studio/(app)/contabilidad/__tests__/reportes-tab.test.tsx` | tarjeta de ingreso y destino de la redirección |
| `app/studio/(app)/contabilidad/__tests__/cifras-signos.test.tsx` | signo en la vista del módulo |
| `app/studio/(app)/contabilidad/__tests__/tasas-de-cambio-tab.test.tsx` | props sin la pestaña retirada |
| `app/studio/_components/__tests__/claridad-t5b-contract.test.ts` | allowlist sin `ReportesTab.tsx` |
| `scripts/__tests__/invoice-read-boundary.test.mjs` | BASELINE de callers con el movimiento real de lectores de `invoices` al módulo |
| `app/studio/(app)/__tests__/avisos-finanzas-contract.test.ts` | cuentas de avisos: salida de `ReportesClient` y nuevas vistas de Posición IVA/Facturado |
| `app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx` | mutante N2 apuntando al Vencido del Aging en el Módulo Reportes |
| `docs/governance/components/date-field.json` | consumidor/ejemplo vigente tras retirar `ReportesTab.tsx` |
| `docs/governance/generated/component-registry.json` | registro CMP-01 regenerado con `pnpm components:index` |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.17` de SDD-0757/PR #956 (conserva `.1` a `.16`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.17` sin alterar `.1` a `.16` |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` | fila real de `.17` |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx` | localizador por fila de `.17` |

## 4. Criterios de aceptación

1. Las URLs heredadas de la central (`cat=con`) redirigen a la página correcta
   del Módulo Reportes conservando el período como fechas; `tab=reportes` de
   Contabilidad redirige al Estado de resultados conservando `desde`/`hasta`.
2. Posición IVA y Facturado contra cobrado existen como reportes del módulo con
   registro, página, PDF, filtros, CSV/PDF con marca, `requireModuleView` y
   denegación (403 en PDF), reutilizando los motores ya publicados.
3. No quedan implementaciones duplicadas activas de esas superficies en la
   central ni en Contabilidad; la hoja de ruta y la ayuda reflejan la unión.
4. Todas las vistas y helpers de aging usan cinco tramos con las etiquetas
   `Al día`, `1-30`, `31-60`, `61-90`, `90+`, sin cambiar las reglas del Aging
   Fase 1.
5. El CSV del estado de flujos formatea las asignaciones en la moneda elegida y
   `git diff --check` no reporta la línea en blanco final de
   `flujo-efectivo.ts`.
6. Pruebas focales nuevas/actualizadas, `pnpm lint`, `pnpm typecheck`,
   `pnpm docs:check`, `pnpm sdd:check` en verde; sin tocar
   `docs/actualizaciones/2026-12-23.json`.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | páginas y PDF con `requireModuleView("reports")` y `denegacionLecturaReportesContables`; sin `createAdminClient` |
| Privacidad y datos personales | cumplimiento | solo lectura bajo RLS; fixtures sintéticos sin PII |
| DAT-01 | cumplimiento | fechas con `<DateField>` y validación sin cálculo ante error |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` |
| NUM-01 / SDD-0687 | cumplimiento | montos con `formatearMontoReporte`/`montoEnMoneda`; tasa con `NumericInput modo="tasa"` |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF con membrete |
| Migraciones | no aplica | sin migración |
