---
sdd: "0748"
title: "Módulo Reportes Fase 2A: estado de resultados, balance general y balance de comprobación"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0557", "0572", "0687", "0040", "0041", "0747"]
confidencialidad: interno
---

# SDD-0748 — Módulo Reportes Fase 2A (estados financieros base)

Implementa la Fase 2A de la propuesta de reportes estilo QuickBooks para
Finanzas del ERP Studio (2026-12-23): tres reportes dentro del Módulo Reportes
(`/studio/reportes`, categoría `mod`), con la metodología ya adoptada en la
Fase 1 (SDD-0736): un solo motor puro por reporte, comparativos, filtros de
fecha y moneda, CSV y PDF con marca, drill-down al mayor/asiento/documento y
permisos estrictos.

## 1. Alcance y decisiones

### 1.1 Estado de resultados del período (P&L)

- **Fuente:** mayor en USD funcional (`accountBalances` del rango `desde..hasta`
  con `listAccountsComplete`), totales con `profitAndLoss` (ya probado) y
  detalle por cuenta con jerarquía padre-hijo por código. Cada fila muestra su
  saldo directo (saldo con rollup menos hijas directas, igual patrón que
  `balanceDeComprobacion`) y, si es cuenta grupo, el total con hijas; los
  totales de sección salen de `profitAndLoss` para no duplicar rollup.
- **Secciones:** Ingresos (tipo I), Costo de ventas (CGS, utilidad bruta =
  I − CGS), Gastos operativos (G) y Utilidad neta (bruta − G).
- **Tarjeta de ingreso oficial:** `ingresoDelPeriodo` con control contra la
  cuenta 4.5 (`controlDelPeriodo` sobre los saldos del mismo rango). Se muestra
  siempre aparte del P&L del mayor; si el control no cuadra (mayor incompleto o
  en cero, conversión incompleta, requiere revisión o no comparable), se
  muestra el aviso explícito y el estado del control. No se reemplaza la cifra
  oficial por la del mayor. El período anterior de la cifra oficial se compara
  con `ingresoDelPeriodo(..., { mayor: null })` (solo facturas, sin inventar
  control).
- **Comparativo:** período anterior inmediato de igual duración en días
  naturales (`rangoAnterior`), en monto y porcentaje; si la base es 0 el
  porcentaje queda `null` y se muestra «—».
- **Filtros:** rango `desde`/`hasta` validado (fechas inválidas o rango
  invertido: error visible y sin cálculo) y moneda USD / VES / CNY con tasa
  explícita > 0 solo fuera de USD.
- **Drill-down:** cada cuenta enlaza a `/studio/reportes/cuenta/[id]` con los
  filtros (movimientos del mayor, enlace al asiento y al documento origen) y
  desde ahí al libro mayor de Contabilidad; el asiento usa
  `/studio/reportes/asiento/[id]` con `volver` validado.
- **Exportación:** CSV y PDF con marca, filtros aplicados, moneda/tasa, avisos y
  secciones; mismo cálculo puro que la pantalla.

### 1.2 Balance general a una fecha

- **Fuente:** `accountBalances` con `upToDate = corte` y `balanceSheet` para
  Activo (A), Pasivo (P), Patrimonio (PT) y Resultado acumulado.
- **Verificación:** `A = P + PT + R` visible con estado «cuadra» o la diferencia;
  se muestra también el total del lado derecho.
- **Resultado acumulado:** se etiqueta «Resultado acumulado (sin cierre contra
  3.4)»; no se inventa cierre de período.
- **Comparativo:** contra un corte anterior; por defecto el último día del mes
  anterior al corte, y editable con el parámetro `comparar` (validado como
  fecha real estrictamente anterior al corte). Se compara por cuenta y en
  totales, con variación en monto y porcentaje (sin porcentaje si la base es 0).
- **Detalle por cuenta:** jerarquía padre-hijo por código para A, P y PT, con
  saldo directo y total con hijas; filas sin movimiento en ambos cortes no se
  muestran. El resultado acumulado se presenta como línea aparte.
- **Filtros:** fecha de corte validada (predeterminada hoy en Caracas; errores
  visibles y sin cálculo) y moneda/tasa explícita.
- **Drill-down:** por cuenta a `/studio/reportes/cuenta/[id]` arrastrando el
  corte y el volver; enlace al asiento y documento origen.
- **Exportación:** CSV y PDF con marca, filtros, verificación y avisos.

### 1.3 Balance de comprobación al corte

- **Fuente:** `balanceDeComprobacion` con los saldos acumulados hasta el corte
  (`accountBalances({ upToDate: corte })`), que ya devuelve por cuenta Debe,
  Haber, saldo deudor y saldo acreedor directos (sin rollup duplicado), con
  totales, `cuadra` y `diferencia`. Las cuentas de resultado están incluidas
  porque es antes del cierre y se documenta en pantalla/exportación.
- **Cuadre visible:** estado «Cuadra» o «Descuadre» con la diferencia.
- **Sin truncar filas:** el lector pagina hasta el tope y falla cerrado si no
  alcanza; pantalla, CSV y PDF muestran todas las filas recibidas sin recortes
  silenciosos, con conteo visible.
- **Enlace al diario CSV hasta el corte:** `enlaceDelDiario({ to: corte })`
  (mismo endpoint de Contabilidad, que exige `accounting`).
- **Comparativo opcional:** si `comparar` trae una fecha válida estrictamente
  anterior al corte, se calcula el balance de comprobación de ese corte y se
  compara el saldo neto por cuenta (deudor − acreedor) y los totales de
  movimiento; sin `comparar` no se muestra comparativo. Las cuentas con
  movimiento solo en el corte comparativo se incluyen como filas con importes
  actuales en cero: cuentan en `cantidadFilas` (filas de la tabla), se
  distinguen en pantalla/exportación de las cuentas con movimiento al corte y
  suman en los totales del corte comparativo; los totales del corte actual son
  los de ese corte.
- **Filtros:** corte validado, `comparar` opcional validado y moneda/tasa
  explícita.
- **Exportación:** CSV y PDF con marca, filtros, cuadre y totales.

### 1.4 Moneda, exclusiones y degradación

- USD es canónico; VES/CNY se muestran solo con tasa explícita mayor que 0
  (`montoEnMoneda`/`deUsdAMoneda`), sin inventar tasas. Los asientos del mayor
  están en USD funcional; la cifra oficial se muestra en USD y se etiqueta así
  cuando el reporte se ve en otra moneda.
- Se reutilizan las funciones contables existentes, que ya excluyen borradores,
  anulados y borrados (solo asientos `asentado` sin `deleted_at`; facturas
  oficiales en estados de ingreso sin borrar). No se reemplaza el control del
  mayor ni se mezclan nominales.
- Los lectores usan cliente de sesión y RLS, `listAccountsComplete` y
  `accountBalances` paginados; errores de red, permiso o lectura incompleta se
  propagan (fallo cerrado). El detalle de cuenta tolera ausencia de tablas de
  origen no esenciales para los enlaces (degrada a sin origen documental, no a
  cifras), y propaga errores desconocidos.

### 1.5 Permisos

- Todas las páginas exigen `await requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)` (aviso `<SinPermisoReportes>`);
  las rutas PDF devuelven 403 explícito con el mismo control y filtros
  inválidos 400. Sin `createAdminClient`, sin rol de servicio y sin ampliar
  quién ve dinero.

### 1.6 Registro y navegación

- `REPORTES_CONTABLES` marca disponibles el P&L del período y el balance
  general, agrega el balance de comprobación y actualiza la hoja de ruta.
- La central `/studio/reportes?cat=mod` agrega los tres reportes en sus tabs y
  en la vista del módulo; los enlaces existentes de la Fase 1 no cambian.

### 1.7 Fuera de alcance

Ventas por cliente/producto, gastos por proveedor/cuenta, libros completos
(3A), flujo de caja (3B), presupuesto (4), cambios de RLS, roles o permisos,
migraciones, integración con QuickBooks y rediseño de P&L por contenedor o
Aging Fase 1.

## 2. Sin migración

No hay cambios de esquema. Solo se leen `accounts`, `journal_entries`,
`journal_lines`, `invoices` y las tablas de origen documental ya existentes
para enlaces de drill-down.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0748-reportes-estados-financieros-fase2a/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_c85c4b6e386d.md` | handoff de la tarea |
| `lib/studio/reports/contables/estados.ts` | motor puro Fase 2A: parsers de filtros, P&L por cuenta con jerarquía, balance general, comprobación, comparativos, avisos y detalle de cuenta |
| `lib/studio/reports/contables/queries.ts` | lectores server-only con sesión/RLS para los tres reportes y el detalle de cuenta (drill-down) |
| `lib/studio/reports/contables/export.ts` | CSV y PDF con marca de los tres reportes; enlaces de exportación |
| `lib/studio/reports/contables/registry.ts` | registro de los tres reportes disponibles |
| `lib/studio/reports/contables/__tests__/estados.test.ts` | pruebas puras de cálculo, filtros, moneda, comparativos, CSV y PDF |
| `lib/studio/reports/contables/__tests__/estados-queries.test.ts` | pruebas de lectores, fallo cerrado, degradación de enlaces de origen y detalle de cuenta |
| `app/studio/(app)/reportes/_components/FiltrosEstadosReportes.tsx` | barra de filtros de fecha/corte y moneda para los tres reportes |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjetas de los tres reportes en el módulo |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tabs y contador de la categoría `mod` |
| `app/studio/(app)/reportes/estado-resultados/page.tsx` | página del P&L del período |
| `app/studio/(app)/reportes/estado-resultados/_components/EstadoResultadosView.tsx` | vista del P&L con tarjeta oficial, comparativo y drill-down |
| `app/studio/(app)/reportes/estado-resultados/pdf/route.ts` | PDF del P&L con RBAC/access y RLS |
| `app/studio/(app)/reportes/estado-resultados/pdf/__tests__/route.test.ts` | prueba 403/400/200 del PDF |
| `app/studio/(app)/reportes/balance-general/page.tsx` | página del balance general |
| `app/studio/(app)/reportes/balance-general/_components/BalanceGeneralView.tsx` | vista del balance con verificación y comparativo |
| `app/studio/(app)/reportes/balance-general/pdf/route.ts` | PDF del balance con RBAC/access y RLS |
| `app/studio/(app)/reportes/balance-general/pdf/__tests__/route.test.ts` | prueba 403/400/200 del PDF |
| `app/studio/(app)/reportes/balance-comprobacion/page.tsx` | página del balance de comprobación |
| `app/studio/(app)/reportes/balance-comprobacion/_components/BalanceComprobacionView.tsx` | vista de comprobación con cuadre y diario CSV |
| `app/studio/(app)/reportes/balance-comprobacion/pdf/route.ts` | PDF de comprobación con RBAC/access y RLS |
| `app/studio/(app)/reportes/balance-comprobacion/pdf/__tests__/route.test.ts` | prueba 403/400/200 del PDF |
| `app/studio/(app)/reportes/cuenta/[id]/page.tsx` | drill-down de movimientos por cuenta (mayor de la cuenta) |
| `app/studio/(app)/reportes/cuenta/[id]/_components/CuentaMovimientosView.tsx` | vista de movimientos con asiento y documento origen |
| `app/studio/(app)/reportes/__tests__/estados-financieros-acceso.test.tsx` | pruebas de acceso, SinPermisoReportes, validación y filtros de las páginas |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.8` (conserva `.1` a `.7`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.8` sin alterar `.1` a `.7` |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` | fila real de `.8` |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx` | localizador por fila de `.8` |

## 4. Criterios de aceptación

1. P&L del período: detalle por cuenta con jerarquía padre-hijo; Ingresos,
   costo de ventas, utilidad bruta, gastos operativos y utilidad neta;
   tarjeta de ingreso oficial con control contra 4.5 visible y aviso cuando el
   mayor está incompleto o en cero; comparativo contra el período anterior de
   igual duración en monto y porcentaje (sin porcentaje si la base es 0);
   filtros de fecha y moneda; CSV y PDF con marca; drill-down a mayor, asiento
   y documento.
2. Balance general: Activo, Pasivo, Patrimonio y Resultado acumulado;
   verificación `A = P + PT + R` con cuadre o diferencia visible; comparativo
   contra el corte anterior; CSV y PDF; drill-down por cuenta; fecha de corte
   validada; resultado acumulado etiquetado sin cierre contra 3.4.
3. Balance de comprobación: por cuenta Debe, Haber, saldo deudor, saldo
   acreedor y totales; cuadre visible; CSV y PDF; enlace al diario CSV hasta el
   corte; sin truncar filas en silencio; comparativo opcional.
4. Permisos: `requireModuleView("reports")` y
   `denegacionLecturaReportesContables` en páginas y rutas PDF (403); sin
   `createAdminClient`; RLS de sesión.
5. Moneda: USD canónico; VES/CNY solo con tasa explícita > 0; documentos sin
   tasa fuera de totales y contados aparte (cifra oficial).
6. Pruebas focales de cálculo, lectores, acceso/403, rutas PDF, CSV y PDF;
   lint, typecheck, `docs:check` y `sdd:check` en verde.
7. El registro de actualizaciones diarias incluye `2026.12.23.8` y conserva
   `.1` a `.7`; una sola PR sin merge ni publicación.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | `requireModuleView("reports")` en páginas; `denegacionLecturaReportesContables` en páginas y rutas PDF (403); cliente de sesión/RLS; sin `createAdminClient` |
| Privacidad y datos personales | cumplimiento | solo lectura bajo RLS; pruebas con fixtures sintéticos sin PII |
| DAT-01 | cumplimiento | fechas con `<DateField>` en filtros |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` |
| NUM-01 / SDD-0687 | cumplimiento | tasa con `<NumericInput modo="tasa">`; montos con `formatearMontoReporte`/`fmtMonto` |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF con membrete de marca |
| Migraciones | no aplica | sin migración |
| Producción | no aplica | no se toca producción ni se publica |

## 6. Validación

Ver `.agents/handoffs/task_c85c4b6e386d.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
