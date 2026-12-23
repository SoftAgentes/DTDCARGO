---
sdd: "0751"
title: "Módulo Reportes Fase 3B inicial: flujo de caja directo de cuentas de efectivo"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0748", "0749", "0750", "0557", "0744"]
confidencialidad: interno
---

# SDD-0751 - Módulo Reportes Fase 3B inicial (flujo de caja directo)

Implementa la Fase 3B inicial de la propuesta de reportes estilo QuickBooks
para Finanzas del ERP Studio (2026-12-23): un reporte nuevo en el Módulo
Reportes (`/studio/reportes`, categoría `mod`), con motor puro compartido por
pantalla, CSV y PDF. Se etiqueta de forma honesta como **Flujo de caja directo
(cuentas de efectivo)** y no como estado de flujos de efectivo de 3 secciones.

## 1. Alcance y decisiones

### 1.1 Reporte de flujo de caja directo

- **Ruta:** `/studio/reportes/flujo-caja` (página), `/studio/reportes/flujo-caja/pdf`
  (PDF con marca). Entrada propia en `REPORTES_CONTABLES` (id `flujo-caja`,
  categoría `Tesorería`, fase 3, estado `disponible`). Título visible exacto:
  «Flujo de caja directo (cuentas de efectivo)».
- **Filtros:** rango `desde`/`hasta` (validado; por defecto mes en curso),
  cuenta de efectivo opcional (id o código; solo cuentas de efectivo) y moneda
  USD canónica o VES/CNY con tasa explícita > 0. Fechas inválidas o rango
  invertido muestran el error y no calculan. Moneda sin tasa no calcula.
- **Cuentas de efectivo:** un único criterio, el que ya usa el repo
  (`isCashAccount` en `payment-queries.ts` e `isBankOrCashAccount` en
  `expense-settlement.ts`): cuenta postable con `qbo_type === 'Bank'` o código
  que empieza con `1.1.1`. El motor puro expone `esCuentaEfectivo` con esa
  misma regla y la documenta. Las tarjetas de crédito (`2.1.2` / `Credit Card`)
  no son cuentas de efectivo.
- **Cálculo:** saldo inicial = saldo neto (débito − crédito) de las líneas de
  las cuentas de efectivo en alcance con fecha anterior a `desde`; entradas y
  salidas operativas del rango; saldo final = saldo inicial + cambio neto de
  las líneas de efectivo del rango. Solo asientos `asentado` y no borrados.
  Invariante verificada: `saldo inicial + entradas − salidas + transferencias
  netas = saldo final` (sin filtro de cuenta o con todas las cuentas, las
  transferencias netas suman 0 y la ecuación queda `saldo inicial + entradas −
  salidas = saldo final`).
- **Transferencias entre cuentas propias:** los movimientos de asientos con
  débitos y créditos en cuentas de efectivo se netean por min(debe, habrá) de
  efectivo y se reparten proporcionalmente en centavos entre las líneas de
  efectivo; esa porción no entra en entradas ni salidas, se informa aparte por
  cuenta (transferencias de entrada, de salida y netas). Si el asiento mezcla
  transferencia y comisión, solo la comisión queda como salida operativa.
- **Agrupación:** por cuenta de efectivo (saldo inicial, entradas, salidas,
  transferencias netas, saldo final), por categoría = cuenta contraparte
  (código, nombre, tipo, entradas, salidas, neto) y por contraparte = cliente o
  proveedor del documento origen resuelto (o «Sin contraparte»), con entradas,
  salidas y neto. Los importes se calculan en centavos y se reparten entre las
  líneas de contraparte para que los subtotales sumen exactamente.
- **Comparativo:** contra el período anterior inmediato de igual duración en
  días naturales (`rangoAnterior`): entradas, salidas y cambio neto del período
  anterior y variación en monto y porcentaje (sin inventar % si la base es 0).
  Cada cuenta de efectivo lleva además sus entradas, salidas y cambio neto del
  período anterior.
- **Conciliación contra el Balance:** el cambio neto de efectivo del flujo se
  compara contra la diferencia de saldos de las cuentas de efectivo en alcance
  del Balance general: `accountBalances` al `hasta` menos `accountBalances` al
  día anterior a `desde`. Si la diferencia supera medio centavo, el reporte
  marca `conciliado: false` y agrega un aviso en voz alta con la diferencia;
  pantalla, CSV y PDF lo muestran como error, nunca lo ocultan.
- **Drill-down:** cada movimiento de efectivo enlaza al asiento
  (`/studio/reportes/asiento/[id]`) y a sus documentos origen resueltos
  (recibo, orden de pago, gasto, nota de entrega o CxP), con «Sin documento»
  cuando es manual o no tiene vínculo visible. Los enlaces de origen se
  degradan solo si falta una tabla documental conocida, con aviso visible.
- **Estado vacío honesto:** sin cuentas de efectivo en el plan, sin movimientos
  en el rango o con cuenta filtrada inexistente/no efectiva se muestra un aviso
  o estado vacío explícito; no se muestran ceros silenciosos.
- **Exportación:** CSV y PDF con marca DTD Cargo, título honesto, filtros
  aplicados, moneda/tasa, avisos, resumen, verificación, conciliación,
  comparativo, tablas por cuenta/categoría/contraparte y movimientos con
  enlaces; reutiliza `csvCell`/`rowsToCsv` y `ReporteContablePdfInput`.

### 1.2 Límites documentados (honestidad contable)

- **No es el estado de flujos de efectivo de 3 secciones** (operación,
  inversión, financiamiento): esa clasificación y su conciliación completa
  quedan para una fase posterior aparte. El reporte presenta únicamente el
  flujo directo de cuentas de efectivo.
- **Pagos fuera de banco (efectivo/USDT):** se incluyen cuando su asiento usa
  una cuenta de efectivo del plan (por ejemplo caja `1.1.1.1` o banco USD/USDT
  `1.1.1.3`, criterio de `isCashAccount`). Si un pago en efectivo o USDT no
  está asentado contra una cuenta de efectivo identificada, no aparece en este
  reporte; el reporte no reclasifica métodos de pago.
- **Conciliación bancaria no cubierta:** el reporte parte del mayor asentado
  (USD funcional) y no usa `bank_statements`/`bank_statement_lines` ni compara
  contra extractos bancarios; la conciliación bancaria es otro reporte/fase.
- **Base monetaria:** asientos en USD funcional; la moneda elegida es solo de
  visualización con tasa explícita. No se convierten documentos por tasa
  histórica porque el asiento ya está en USD funcional.

### 1.3 Permisos, lectores y degradación

- Páginas con `await requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)` -> `SinPermisoReportes`.
- Ruta PDF con `denegacionLecturaReportesContables` -> 403, filtros inválidos
  o cuenta filtrada inexistente/no efectiva -> 400, `dynamic = "force-dynamic"`
  y `Cache-Control: private, no-store`.
- Lector server-only `consultarFlujoCajaDirecto` con `createClient()` de
  sesión/RLS; nunca `createAdminClient` ni rol de servicio. Lecturas paginadas
  completas que fallan en voz alta al superar el tope; degradación conocida
  solo por ausencia de tabla/columna del contrato para enlaces documentales.
- Sin cambios de RLS, roles, permisos ni migraciones. El nuevo reporte no queda
  más abierto que Contabilidad.

### 1.4 Registro y navegación

- `registry.ts`: nueva entrada `flujo-caja` disponible con ruta
  `/studio/reportes/flujo-caja` y categoría «Tesorería».
- `ReportesClient` agrega el tab en `mod` (15 en total) y
  `ModuloReportesView` enlaza el reporte y actualiza su texto de fase.

### 1.5 Fuera de alcance

Estado de flujo de efectivo de 3 secciones, presupuesto (Fase 4), cambios de
RLS/roles/permisos, migraciones, integración QBO, modificar P&L por contenedor,
Aging, Fase 2A, 2B o 3A, y el endpoint/gate del CSV completo de Contabilidad.

## 2. Sin migración

No hay cambios de esquema. Solo lectura de tablas existentes.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0751-reportes-flujo-caja-fase3b/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_0b1f44135fb5.md` | handoff de la tarea |
| `lib/studio/reports/contables/flujo.ts` | motor puro de flujo de caja directo, filtros y URLs |
| `lib/studio/reports/contables/queries.ts` | lector server-only del flujo con sesión/RLS, orígenes y conciliación contra `accountBalances` |
| `lib/studio/reports/contables/export.ts` | CSV/PDF con marca del flujo de caja directo |
| `lib/studio/reports/contables/registry.ts` | registro del reporte como disponible |
| `lib/studio/reports/contables/__tests__/flujo.test.ts` | pruebas puras de cálculo, transferencias, conciliación, comparativo, filtros, CSV/PDF |
| `lib/studio/reports/contables/__tests__/flujo-queries.test.ts` | pruebas de lector, topes de lectura, degradación y fallo cerrado |
| `app/studio/(app)/reportes/_components/FiltrosFlujoCaja.tsx` | barra de filtros del flujo (fechas, cuenta, moneda/tasa, CSV/PDF) |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjeta/enlace del reporte de flujo |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tab y contador de la categoría `mod` |
| `app/studio/(app)/reportes/flujo-caja/page.tsx` | página del reporte |
| `app/studio/(app)/reportes/flujo-caja/_components/FlujoCajaView.tsx` | vista del reporte |
| `app/studio/(app)/reportes/flujo-caja/pdf/route.ts` | ruta PDF (403/400/200) |
| `app/studio/(app)/reportes/flujo-caja/pdf/__tests__/route.test.ts` | pruebas de la ruta PDF |
| `app/studio/(app)/reportes/__tests__/flujo-caja-acceso.test.tsx` | pruebas de acceso, validación y filtros normalizados de la página |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.11` (conserva `.1` a `.10`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.11` sin alterar `.1` a `.10` |

## 4. Criterios de aceptación

1. Motor puro: saldo inicial + entradas − salidas (+ transferencias netas si se
   filtra cuenta) = saldo final; cuadre verificable; transferencias internas
   neteadas sin inflar entradas/salidas; agrupación por cuenta, categoría y
   contraparte.
2. Conciliación: cambio neto del flujo contra la diferencia de saldos de las
   cuentas de efectivo del Balance; si no cuadra se muestra la diferencia en
   voz alta en pantalla, CSV y PDF.
3. Filtros rango/cuenta/moneda/tasa; comparativo contra el período anterior de
   igual duración; CSV/PDF con marca; drill-down a recibo, pago, gasto y
   asiento.
4. Etiquetado honesto «Flujo de caja directo (cuentas de efectivo)», con
   criterio de cuenta de efectivo documentado, pagos fuera de banco y
   conciliación bancaria no cubierta.
5. Permisos: `requireModuleView("reports")` y
   `denegacionLecturaReportesContables` en página y PDF (403/400/200); sin
   `createAdminClient`; RLS de sesión; lectores fallan en voz alta al superar
   el tope.
6. Pruebas focales de cálculo, transferencias, conciliación, tope de lectura,
   acceso/403, ruta PDF, CSV/PDF y comparativo; lint, typecheck, `docs:check`,
   `sdd:check` y `governance:check` en verde.
7. Registro diario con `2026.12.23.11` conservando `.1` a `.10`; una sola PR
   sin merge ni publicación.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | `requireModuleView("reports")` en página; `denegacionLecturaReportesContables` en página y ruta PDF (403); cliente de sesión/RLS; sin `createAdminClient` |
| Privacidad y datos personales | cumplimiento | solo lectura bajo RLS; pruebas con fixtures sintéticos sin PII; contrapartes son nombres comerciales ya mostrados por reportes existentes |
| DAT-01 | cumplimiento | fechas con `<DateField>` en filtros |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` |
| NUM-01 / SDD-0687 | cumplimiento | tasa con `<NumericInput modo="tasa">`; montos con `formatearMontoReporte` |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF con membrete de marca |
| Migraciones | no aplica | sin migración |
| Producción | no aplica | no se toca producción ni se publica |

## 6. Validación

Ver `.agents/handoffs/task_0b1f44135fb5.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
