---
sdd: "0752"
title: "Módulo Reportes Fase 3C: estado de flujos de efectivo de 3 secciones"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0751", "0736", "0748", "0749", "0750", "0744"]
confidencialidad: interno
---

# SDD-0752 - Módulo Reportes Fase 3C (estado de flujos de efectivo de 3 secciones)

Implementa la Fase 3C de la propuesta de reportes estilo QuickBooks para
Finanzas del ERP Studio (2026-12-23): un reporte nuevo en el Módulo Reportes
(`/studio/reportes`, categoría `mod`) que clasifica el flujo de caja directo ya
publicado (SDD-0751) en tres secciones —operación, inversión y financiamiento—
con reglas deterministas por cuenta contraparte en código, sin migración. Se
etiqueta de forma honesta como **«Estado de flujos de efectivo (3 secciones)»**,
distinto del **«Flujo de caja directo (cuentas de efectivo)»** existente.

## 1. Alcance y decisiones

### 1.1 Reporte de estado de flujos de efectivo de 3 secciones

- **Ruta:** `/studio/reportes/estado-flujos-efectivo` (página),
  `/studio/reportes/estado-flujos-efectivo/pdf` (PDF con marca). Entrada propia
  en `REPORTES_CONTABLES` (id `estado-flujos-efectivo`, categoría `Tesorería`,
  fase 3, estado `disponible`). Título visible exacto: «Estado de flujos de
  efectivo (3 secciones)».
- **Motor puro:** `lib/studio/reports/contables/flujo-efectivo.ts`.
  `calcularEstadoFlujosEfectivo` reutiliza el cálculo puro del flujo directo
  (`calcularFlujoCajaDirecto`, SDD-0751) para saldos inicial/final, entradas,
  salidas, verificaciones y conciliación contra el Balance, y agrega la
  clasificación de cada movimiento de efectivo. Pantalla, CSV y PDF salen del
  mismo resultado puro.
- **Filtros:** los mismos del flujo directo (`parseFiltrosFlujo`): rango
  `desde`/`hasta` (por defecto mes en curso, fechas validadas y rango
  invertido informado sin calcular), cuenta de efectivo opcional (id o código;
  solo cuentas de efectivo) y moneda USD canónica o VES/CNY con tasa explícita
  > 0. La barra de filtros reutiliza `FiltrosFlujoCaja` (`DateField` y
  `NumericInput modo="tasa"`).
- **Cuentas de efectivo:** mismo criterio único `esCuentaEfectivo` de SDD-0751:
  cuenta postable con `qbo_type === 'Bank'` o código que empieza con `1.1.1`.
  Incluye caja chica y banco USDT si están en el plan; las tarjetas de crédito
  (`2.1.2` / `Credit Card`) no son cuentas de efectivo.
- **Reglas de clasificación por cuenta contraparte (categoría):** cada porción
  del movimiento de efectivo se asigna a la sección de la cuenta contraparte
  que la origina. Si un asiento tiene varias cuentas contraparte, el importe de
  efectivo se reparte en proporción a sus importes (en centavos, residuo por
  mayor fracción), igual que el flujo directo. La contraparte
  (cliente/proveedor) se usa para agrupación y drill-down, no cambia la sección.
  La regla aplicada se muestra y exporta en la columna «Regla».

  | Señal de la cuenta contraparte | Sección | Regla documentada |
  |---|---|---|
  | Tipo `PT` (Patrimonio) | Financiamiento | Capital, aportes y retiros del propietario |
  | Tipo `I`, `CGS` o `G` (resultado) | Operación | Ingresos, costo de ventas y gastos del período (incluye comisiones bancarias 6.10) |
  | Tipo `A` con subtipo `activo_fijo`, `qbo_type` `Fixed Assets` o código `1.2.*` | Inversión | Compras y ventas de activo fijo |
  | Tipo `A` con subtipo `banco_caja`/`cuentas_cobrar`/`activo_corriente`, `qbo_type` de activo corriente/A/R/Bank o código `1.1.*` | Operación | Activo corriente distinto de efectivo (CxC, inventario, anticipos, etc.) |
  | Tipo `P` con subtipo `pasivo_largo`, `qbo_type` `Long Term Liabilities` o código `2.2.*` | Financiamiento | Préstamos y pasivo no corriente |
  | Tipo `P` con subtipo `cuentas_pagar`/`tarjeta_credito`/`impuestos_pagar`/`pasivo_corriente`, `qbo_type` de pasivo corriente/A/P/Credit Card o código `2.1.*` | Operación | Pasivo corriente operativo (CxP, tarjeta, impuestos, etc.) |
  | Sin cuenta contraparte, cuenta ausente del plan, tipo/subtipo/código no reconocido | No clasificada | Visible en «Partidas no clasificadas» y con aviso en voz alta |

- **Transferencias entre cuentas propias:** se netean exactamente como en el
  flujo directo (por `min(debe, haber)` de efectivo, repartido en centavos
  entre las líneas de efectivo) y quedan fuera de las tres secciones. Si un
  asiento mezcla transferencia y comisión, solo la comisión se clasifica como
  operación. Con filtro de una sola cuenta, las transferencias netas siguen
  fuera de las secciones y se muestran como componente explícito del cuadre.
- **Efectivo fuera de banco (efectivo/USDT) y comisiones:** los pagos/cobros en
  caja o USDT entran cuando su asiento usa una cuenta de efectivo identificada
  (criterio `esCuentaEfectivo`); el reporte no reclasifica métodos de pago. Las
  comisiones bancarias y de procesador son salida de operación porque su cuenta
  contraparte es una cuenta de gasto (6.10 / 6.*). Queda documentado en la nota
  de base de pantalla, CSV y PDF.
- **Cuadre y conciliación:** `cuadre` expone suma de las tres secciones,
  partidas no clasificadas, transferencias netas, entradas − salidas, cambio
  neto de efectivo, diferencia de clasificación (debe ser 0), diferencia tres
  secciones − cambio neto (0 cuando todo está clasificado y sin filtro de
  cuenta) y banderas de cuadre/clasificación completa. La conciliación contra el
  Balance compara el cambio neto de efectivo contra la diferencia de saldos de
  las cuentas de efectivo del Balance (`accountBalances` al `hasta` menos al día
  anterior al `desde`) y agrega la diferencia suma de las tres secciones −
  Balance. Cualquier diferencia (partidas no clasificadas, transferencias netas
  por filtro, descuadre contra Balance o error de clasificación) se muestra en
  voz alta en pantalla, CSV y PDF; nunca se oculta.
- **Partidas no clasificadas:** tienen su propia sección visible con filas por
  cuenta y regla, totales, y aviso explícito; nunca se descartan en silencio.
  Si no hay partidas no clasificadas se informa explícitamente.
- **Agrupación por sección:** cada sección presenta filas por cuenta
  contraparte (código, nombre, tipo, regla, entradas, salidas y neto) y sus
  totales; el desglose por cuenta de efectivo conserva saldo inicial, entradas,
  salidas, transferencias de entrada/salida/netas, saldo final y cambio neto del
  período anterior.
- **Comparativo:** contra el período anterior inmediato de igual duración en
  días naturales (`rangoAnterior`): por sección (entradas, salidas y neto
  actual/anterior, variación en monto y porcentaje; sin inventar % si la base es
  0) y para entradas, salidas y cambio neto del flujo directo.
- **Drill-down:** cada movimiento enlaza al asiento
  (`/studio/reportes/asiento/[id]?volver=...`, con vuelta validada al reporte) y
  a sus documentos origen resueltos (recibo, orden de pago, gasto, factura o
  CxP), con «Sin documento» cuando no tiene vínculo visible. Los enlaces de
  origen se degradan solo si falta una tabla documental conocida, con aviso
  visible. La fila muestra la sección (o el desglose si es mixta) y el CSV
  incluye las asignaciones por sección.
- **Estado vacío honesto:** sin cuentas de efectivo en el plan, sin movimientos
  en el rango o con cuenta filtrada inexistente/no efectiva se muestra un aviso
  o estado vacío explícito; no se muestran ceros silenciosos.
- **Exportación:** CSV (`buildEstadoFlujosCsv`) y PDF (`buildEstadoFlujosPdf`)
  con marca DTD Cargo, título honesto, filtros aplicados, moneda/tasa, avisos,
  resumen de secciones, cuadre, detalle por sección, partidas no clasificadas,
  comparativo, conciliación contra el Balance, cuentas de efectivo y movimientos
  con enlaces; reutiliza `csvCell`/`rowsToCsv`, `reportFilename` y
  `ReporteContablePdfInput`.

### 1.2 Límites documentados (honestidad contable)

- **Sin tabla persistente de clasificación:** las reglas son deterministas por
  cuenta contraparte y se documentan en código y en esta spec; no se necesita
  migración. Si en el futuro se requiere sobrescribir la sección por
  transacción, cuenta o contraparte con reglas editables, será otro SDD con
  migración revisada y OK nominal; no se aplica ninguna migración aquí.
- **Base del mayor:** asientos en USD funcional; la moneda elegida es de
  visualización con tasa explícita. Solo asientos `asentado` y no borrados.
- **Conciliación bancaria no cubierta:** el reporte parte del mayor asentado y
  no usa `bank_statements`/`bank_statement_lines` ni compara contra extractos.
- **Contraparte:** el nombre del cliente/proveedor del documento origen se
  muestra para trazabilidad, pero no decide la sección; la sección sale de la
  cuenta contraparte.
- **Cuentas no reconocidas:** cualquier cuenta con tipo/subtipo/código no
  cubierto por las reglas cae en «Partidas no clasificadas» visible, no en una
  sección por defecto.

### 1.3 Permisos, lectores y degradación

- Páginas con `await requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)` -> `SinPermisoReportes`.
- Ruta PDF con `denegacionLecturaReportesContables` -> 403, filtros inválidos o
  cuenta filtrada inexistente/no efectiva o sin cuentas de efectivo -> 400,
  `dynamic = "force-dynamic"` y `Cache-Control: private, no-store`.
- Lector server-only `consultarEstadoFlujosEfectivo` en `queries.ts` con
  `createClient()` de sesión/RLS; nunca `createAdminClient` ni rol de servicio.
  Comparte con SDD-0751 el lector interno `leerInsumosFlujoCaja` (plan completo
  con subtipo, líneas de efectivo hasta `hasta`, líneas completas de asientos
  del período actual y anterior, orígenes documentales y `accountBalances`),
  sin cambiar el comportamiento ni los mensajes del lector del flujo directo.
  Lecturas paginadas completas que fallan en voz alta al superar el tope
  (`Estado de flujos de efectivo · movimientos de efectivo...` y
  `Estado de flujos de efectivo · líneas de asientos del período...`);
  degradación conocida solo por ausencia de tabla/columna del contrato para
  enlaces documentales; errores desconocidos se propagan.
- Sin cambios de RLS, roles, permisos ni migraciones. El nuevo reporte no queda
  más abierto que Contabilidad.

### 1.4 Registro y navegación

- `registry.ts`: nueva entrada `estado-flujos-efectivo` disponible con ruta
  `/studio/reportes/estado-flujos-efectivo` y categoría «Tesorería».
- `ReportesClient` agrega el tab en `mod` (16 en total) y
  `ModuloReportesView` enlaza el reporte y actualiza su texto de fase y reglas.
- Se conserva sin cambios el reporte «Flujo de caja directo (cuentas de
  efectivo)» y su ruta `/studio/reportes/flujo-caja`.

### 1.5 Fuera de alcance

Presupuesto (Fase 4), cambios de RLS/roles/permisos, integración QBO,
migraciones, modificar fases previas (2A/2B/3A/3B), P&L por contenedor, Aging
y el endpoint/gate del CSV completo de Contabilidad.

## 2. Sin migración

No hay cambios de esquema ni migraciones. La clasificación se hace con reglas
en código sobre cuentas existentes; solo lectura de tablas existentes.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0752-estado-flujos-efectivo-fase3c/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_b314ea9dc61c.md` | handoff de la tarea |
| `lib/studio/reports/contables/flujo-efectivo.ts` | motor puro de 3 secciones, clasificación por cuenta contraparte, cuadre y URLs |
| `lib/studio/reports/contables/queries.ts` | lector compartido `leerInsumosFlujoCaja` y `consultarEstadoFlujosEfectivo` server-only con sesión/RLS |
| `lib/studio/reports/contables/export.ts` | `buildEstadoFlujosCsv` y `buildEstadoFlujosPdf` con marca |
| `lib/studio/reports/contables/registry.ts` | registro del reporte de 3 secciones como disponible |
| `lib/studio/reports/contables/__tests__/flujo-efectivo.test.ts` | pruebas puras de clasificación, cuadre, no clasificadas, transferencias, conciliación, comparativo, CSV/PDF |
| `lib/studio/reports/contables/__tests__/flujo-efectivo-queries.test.ts` | pruebas de lector, subida de secciones por subtipo/qbo, topes, degradación y fallo cerrado |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tab y contador de la categoría `mod` |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjeta/enlace del reporte de 3 secciones y texto de reglas |
| `app/studio/(app)/reportes/estado-flujos-efectivo/page.tsx` | página del reporte |
| `app/studio/(app)/reportes/estado-flujos-efectivo/_components/EstadoFlujosEfectivoView.tsx` | vista del reporte |
| `app/studio/(app)/reportes/estado-flujos-efectivo/pdf/route.ts` | ruta PDF (403/400/200) |
| `app/studio/(app)/reportes/estado-flujos-efectivo/pdf/__tests__/route.test.ts` | pruebas de la ruta PDF |
| `app/studio/(app)/reportes/__tests__/estado-flujos-efectivo-acceso.test.tsx` | pruebas de acceso, validación y filtros normalizados de la página |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.12` (conserva `.1` a `.11`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.12` sin alterar `.1` a `.11` |

## 4. Criterios de aceptación

1. Motor puro clasifica cada movimiento de efectivo en operación, inversión o
   financiamiento por cuenta contraparte con reglas documentadas; los asientos
   con varias contrapartes se reparten proporcionalmente; la regla se muestra.
2. Suma de las tres secciones = cambio neto de efectivo cuando todo está
   clasificado y sin filtro de cuenta; el reporte verifica el cuadre y muestra
   cualquier diferencia en voz alta. Partidas no clasificadas visibles en su
   sección con aviso, nunca descartadas.
3. Conciliación contra la diferencia de saldos de las cuentas de efectivo del
   Balance; si no cuadra, la diferencia aparece en pantalla, CSV y PDF.
4. Transferencias entre cuentas propias neteadas como en el flujo directo;
   comisiones clasificadas como operación; efectivo fuera de banco (caja/USDT)
   incluido si usa cuenta de efectivo; todo documentado.
5. Filtros de rango y cuenta, moneda con tasa explícita, comparativo contra el
   período anterior por sección, CSV/PDF con marca y drill-down a asiento,
   recibo, pago y gasto.
6. Etiqueta honesta «Estado de flujos de efectivo (3 secciones)», distinta del
   «Flujo de caja directo (cuentas de efectivo)» de SDD-0751.
7. Permisos: `requireModuleView("reports")` y
   `denegacionLecturaReportesContables` en página y PDF (403/400/200); sin
   `createAdminClient`; RLS de sesión; lectores fallan en voz alta al superar
   el tope.
8. Pruebas focales de clasificación, cuadre, partidas no clasificadas,
   transferencias, conciliación, tope de lectura, acceso y 403, ruta PDF,
   CSV/PDF y comparativo; lint, typecheck, `docs:check`, `sdd:check` y
   `governance:check` en verde.
9. Registro diario con `2026.12.23.12` conservando `.1` a `.11`; una sola PR
   sin merge ni publicación.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | `requireModuleView("reports")` en página; `denegacionLecturaReportesContables` en página y ruta PDF (403); cliente de sesión/RLS; sin `createAdminClient` |
| Privacidad y datos personales | cumplimiento | solo lectura bajo RLS; pruebas con fixtures sintéticos sin PII; contrapartes son nombres comerciales ya mostrados por reportes existentes |
| DAT-01 | cumplimiento | fechas con `<DateField>` en filtros reutilizados |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` |
| NUM-01 / SDD-0687 | cumplimiento | tasa con `<NumericInput modo="tasa">`; montos con `formatearMontoReporte` |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF con membrete de marca |
| Migraciones | no aplica | sin migración; reglas en código |
| Producción | no aplica | no se toca producción ni se publica |

## 6. Validación

Ver `.agents/handoffs/task_b314ea9dc61c.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
