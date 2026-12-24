---
sdd: "0755"
title: "Módulo Reportes Fase 4: reporte de conciliación bancaria por cuenta y período"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0105", "0352", "0736", "0748", "0749", "0750", "0751", "0752", "0744"]
confidencialidad: interno
---

# SDD-0755 - Módulo Reportes Fase 4 (reporte de conciliación bancaria)

Implementa el reporte de conciliación bancaria estilo QuickBooks de la Fase 4
de la propuesta de reportes para Finanzas del ERP Studio (2026-12-23): un
reporte nuevo en el Módulo Reportes (`/studio/reportes`, categoría `mod`) que
usa `bank_statements`, `bank_statement_lines` y el módulo de conciliación
existente (SDD-0105) sin modificar su motor ni sus reglas. Sin migración.

## 1. Alcance y decisiones

### 1.1 Reporte de conciliación bancaria

- **Ruta:** `/studio/reportes/conciliacion-bancaria` (página) y
  `/studio/reportes/conciliacion-bancaria/pdf` (PDF con marca). Entrada propia
  en `REPORTES_CONTABLES` (id `conciliacion-bancaria`, categoría «Tesorería»,
  fase 4, estado `disponible`), tab en `ReportesClient` (17 en `mod`) y
  tarjeta/enlace en `ModuloReportesView`.
- **Motor puro:** `lib/studio/reports/contables/conciliacion.ts`.
  `calcularConciliacionBancaria` consume extractos y movimientos normalizados y
  produce el único resultado que usan pantalla, CSV y PDF. Reutiliza del módulo
  de conciliación existente `computeStatementBalance`,
  `computeStatementKpis`, `lineStatusLabel`, `lineDirectionLabel` y
  `statementStatusLabel` sin cambiarlos.
- **Filtros:** rango `desde`/`hasta` (por defecto mes en curso; fechas
  validadas y rango invertido informado sin calcular), cuenta con extractos
  (id o código exacto; opcional, null = todas) y moneda USD canónica o VES/CNY
  con tasa explícita > 0. La barra `FiltrosConciliacion` reutiliza `DateField`,
  `NumericInput modo="tasa"`, `ActionButton` y la descarga CSV/PDF.
- **Período por meses de extracto:** los extractos son mensuales (`period_label`
  YYYY-MM, con respaldo en `period_start`/`period_end`). El período selecciona
  los extractos cuyo mes cae entre el mes de `desde` y el mes de `hasta`,
  inclusive; cada extracto se incluye completo para que la tira de saldos y la
  diferencia cuadren contra el extracto declarado. El período anterior son la
  misma cantidad de meses inmediatamente anteriores (p. ej. marzo → febrero;
  ene-mar → oct-dic del año anterior). Extractos sin período válido se cuentan
  y se avisa.
- **Estados de conciliación:** conciliados = `matched` + `manual` (mismo
  criterio de `computeStatementKpis`); pendientes = `pending`; ignorados =
  `ignored`. Se reportan por extracto, por cuenta y en totales: cantidad de
  movimientos, créditos y débitos por grupo, monto neto de pendientes e
  ignorados y porcentaje conciliado.
- **Diferencia contra el extracto (en voz alta):** el saldo conciliado es
  `apertura + créditos conciliados − débitos conciliados`. La diferencia contra
  el extracto es `cierre declarado − saldo conciliado`. Cualquier diferencia
  distinta de cero se muestra en pantalla con `<Aviso tono="error">`, badge de
  estado y valor en rojo, y viaja en CSV, PDF y avisos; nunca se oculta. Además
  se conserva la tira de saldos del extracto (`apertura + créditos − débitos`
  contra el cierre declarado) reutilizando `computeStatementBalance`.
- **Conciliado por extracto y por total:** un extracto está conciliado solo si
  su diferencia contra el extracto es 0 **y** su tira de saldos cuadra. El
  reporte solo está conciliado (y el CSV/PDF lo dicen así) si TODOS los
  extractos en USD cuadran: diferencias que se compensan entre extractos (o
  entre cuentas) no dejan el total en verde. Una cuenta sin extractos actuales
  no queda marcada como conciliada. Si no hay extractos comparables en USD
  (`totales.extractos = 0`, por ejemplo solo extractos no USD), el CSV/PDF usan
  un estado honesto («Sin extractos en USD en el período» / «No aplica (sin
  extractos en USD)»), nunca «Sin diferencia: No» ni «Con diferencia contra el
  extracto».
- **Verificación de identidad:** diferencia contra el extracto = diferencia de
  tira de saldos + neto pendiente + neto ignorado (debe ser 0; se calcula en
  centavos). Se muestra el valor de verificación por extracto y viaja en CSV.
- **Avisos de integridad:** extracto marcado como `reconciled` con pendientes o
  diferencia, movimientos `matched` sin asiento vinculado, extractos sin
  período válido y cuentas ausentes del plan visible se informan con avisos.
- **Moneda:** los extractos e importes se tratan en USD funcional; la moneda
  elegida es de visualización con tasa explícita. Un extracto cuya
  `currency` no sea USD (p. ej. VES/CNY/USDT) no se convierte —no hay tasa
  guardada en el extracto—: queda fuera de los totales en USD y se lista aparte
  con su motivo y aviso explícito. No se suman nominales de monedas distintas.
- **Comparativo:** contra los mismos meses inmediatamente anteriores se compara
  movimientos, conciliados, pendientes, ignorados, créditos, débitos y
  diferencia contra el extracto; variación en monto/cantidad y porcentaje con
  `variacion` (si la base anterior es 0, el porcentaje es «—», no se inventa).
  Se muestra por cuenta y en totales.
- **Drill-down:** cada movimiento enlaza al extracto abierto en
  Contabilidad › Conciliación (`/studio/contabilidad?tab=conciliacion&extracto=<id>`)
  y, si tiene asiento vinculado, al asiento en
  `/studio/reportes/asiento/<id>?volver=...` con vuelta validada al reporte y
  los filtros conservados. El enlace al asiento solo existe si
  `matched_entry_id` está presente. El CSV incluye ambos enlaces y el código o
  id del asiento.
- **Estado vacío honesto:** sin extractos en el período, cuenta filtrada sin
  extractos, o módulo de conciliación no disponible se muestra un `EmptyState`
  explícito; no se muestran ceros silenciosos. Si el período no tiene extractos
  se indica dónde cargarlos (Contabilidad › Conciliación).
- **Exportación:** CSV (`buildConciliacionCsv`) y PDF (`buildConciliacionPdf`)
  con marca DTD Cargo, título, filtros aplicados (período, meses, cuenta,
  moneda y tasa), base, avisos, resumen, resumen por cuenta, detalle por
  extracto, comparativo, movimientos con enlaces y extractos excluidos por
  moneda; reutiliza `csvCell`/`rowsToCsv`, `reportFilename` y
  `ReporteContablePdfInput`. Pantalla, CSV y PDF salen del mismo resultado puro.
  CSV con valores numéricos crudos (moneda elegida) y escape/neutralización de
  fórmulas.

### 1.2 Límites documentados (honestidad contable)

- **Sin cambios al motor de conciliación existente:** no se toca
  `bank-statement-types.ts`, `bank-statement-queries.ts`,
  `reconcile-actions.ts` ni `ConciliacionTab`. El reporte es solo lectura.
- **Sin vínculo con el mayor:** la conciliación existente vincula movimientos a
  asientos existentes (1:1) o los marca manual/ignorado; el reporte no crea,
  cambia ni anula asientos y no calcula saldos del mayor. La diferencia contra
  el extracto es contra el propio extracto declarado, no contra el Balance.
- **Período por mes del extracto:** el rango de fechas se evalúa por meses de
  `period_label` (no recorta líneas por `line_date`), porque el extracto es una
  unidad mensual con apertura y cierre declarados; recortarlo por día rompería
  la tira de saldos. Queda documentado en pantalla, CSV y PDF.
- **Comparativos históricos:** son la foto actual de los extractos cargados en
  cada mes; no hay snapshot histórico inmutable (ningún cambio de esquema).
- **Sin integración QBO ni migraciones:** no hay vínculo con QuickBooks ni
  tablas nuevas; todo se calcula con datos DTD existentes.
- **Moneda distinta de USD:** sin tasa guardada en el extracto, no se convierte
  ni se suma; se lista aparte.

### 1.3 Permisos, lectores y degradación

- Página con `await requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)` -> `SinPermisoReportes`.
- Ruta PDF con `denegacionLecturaReportesContables` -> 403; filtros inválidos,
  cuenta filtrada sin extractos, sin extractos en el período o módulo no
  disponible -> 400; `dynamic = "force-dynamic"` y `Cache-Control: private,
  no-store`.
- Lector server-only `consultarConciliacionBancaria` en
  `queries-conciliacion.ts` con el `createClient()` de sesión/RLS que recibe de
  la página o ruta PDF; nunca `createAdminClient` ni rol de servicio, nunca
  tenant del cliente. Lecturas paginadas completas que fallan en voz alta al
  superar el tope (`Conciliación bancaria · extractos...` y
  `Conciliación bancaria · movimientos del extracto...`).
- Degradación cerrada: solo se tolera ausencia conocida de tabla, columna o
  relación embebida del contrato de migraciones (códigos PGRST200/204/205,
  42P01, 42703); si faltan las tablas core se devuelve el reporte con
  `moduloNoDisponible` y aviso honesto; si falta la relación con
  `journal_entries` o `accounts` se reintenta sin el join con aviso explícito.
  Errores de red, permiso o desconocidos se propagan.
- Sin cambios de RLS, roles, permisos ni migraciones. El reporte no queda más
  abierto que Contabilidad.

### 1.4 Registro y navegación

- `registry.ts`: nueva entrada `conciliacion-bancaria` disponible con ruta
  `/studio/reportes/conciliacion-bancaria`, categoría «Tesorería», fase 4.
- `ReportesClient` agrega el tab en `mod` (17 en total) y `ModuloReportesView`
  enlaza el reporte y documenta su lectura.
- Se conservan sin cambios los reportes y rutas previos.

### 1.5 Fuera de alcance

Presupuesto (Fase 4), compras por proveedor/producto, saldos por
cliente/proveedor (otros Workers), cambios de RLS/roles/permisos, migraciones,
integración QBO, modificar el motor de conciliación existente o fases previas,
y `docs/actualizaciones/2026-12-23.json` (Dirección asigna la versión diaria al
integrar).

## 2. Sin migración

No hay cambios de esquema ni migraciones. Solo lectura de `bank_statements`,
`bank_statement_lines`, `accounts` y `journal_entries` (código del asiento)
bajo RLS de sesión.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0755-reporte-conciliacion-bancaria/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_dc869b413e21.md` | handoff de la tarea |
| `lib/studio/reports/contables/conciliacion.ts` | motor puro, filtros, período por meses, cálculo de estados, diferencia contra extracto, verificación, comparativo, exclusiones y URLs |
| `lib/studio/reports/contables/queries-conciliacion.ts` | lector server-only con sesión/RLS, paginación con tope y degradación conocida |
| `lib/studio/reports/contables/export-conciliacion.ts` | `buildConciliacionCsv` y `buildConciliacionPdf` con marca |
| `lib/studio/reports/contables/registry.ts` | registro del reporte de conciliación bancaria como disponible (fase 4) |
| `lib/studio/reports/contables/__tests__/conciliacion.test.ts` | pruebas puras: filtros, cálculo, diferencia, tira, verificación, comparativo, moneda, avisos, CSV/PDF |
| `lib/studio/reports/contables/__tests__/conciliacion-queries.test.ts` | pruebas de lector: sesión/RLS, paginación, topes, degradación y fallo cerrado |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tab y contador de la categoría `mod` (17) |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjeta/enlace del reporte y texto de reglas |
| `app/studio/(app)/reportes/_components/FiltrosConciliacion.tsx` | barra de filtros y exportación |
| `app/studio/(app)/reportes/conciliacion-bancaria/page.tsx` | página del reporte |
| `app/studio/(app)/reportes/conciliacion-bancaria/_components/ConciliacionBancariaView.tsx` | vista del reporte |
| `app/studio/(app)/reportes/conciliacion-bancaria/pdf/route.ts` | ruta PDF (403/400/200) |
| `app/studio/(app)/reportes/conciliacion-bancaria/pdf/__tests__/route.test.ts` | pruebas de la ruta PDF |
| `app/studio/(app)/reportes/__tests__/conciliacion-bancaria-acceso.test.tsx` | pruebas de acceso, validación y filtros normalizados de la página |
| `app/studio/(app)/reportes/__tests__/conciliacion-bancaria-vista.test.tsx` | pruebas de la vista: diferencia en voz alta, estados vacíos y drill-down |
| `.github/workflows/quality.yml` | heap explícito del paso build a 6144 MiB para el typecheck de Next dentro de `check-build` (TypeScript sigue en 4096) |
| `scripts/__tests__/ci-workflow-contract.test.mjs` | contrato del heap explícito por paso (TypeScript 4096, build 6144) y rechazo de `ignoreBuildErrors`/`continue-on-error` |
| `docs/specs/0349-ci-calidad-sin-secretos/spec.md` | decisión 6 actualizada y evidencia del OOM de build del 2026-12-24 |

## 4. Criterios de aceptación

1. Motor puro reporta movimientos conciliados (`matched` + `manual`),
   pendientes (`pending`) e ignorados (`ignored`) por cuenta y período, con
   cantidades y montos, reutilizando `computeStatementBalance` y
   `computeStatementKpis` sin modificar el módulo existente.
2. Diferencia contra el extracto = cierre declarado − saldo conciliado; se
   muestra en voz alta en pantalla, CSV y PDF cuando no es cero; la tira de
   saldos y la identidad con pendientes/ignorados se verifican (0 exacto). Un
   extracto está conciliado solo si diferencia 0 y tira de saldos cuadrada; el
   total solo si todos los extractos en USD lo están; con `totales.extractos =
   0` el CSV/PDF muestran estado honesto («No aplica» / «Sin extractos en USD»).
3. Filtros de cuenta y período validados (fechas inválidas o rango invertido
   no calculan; moneda sin tasa no calcula); el período se evalúa por meses de
   extracto y se documenta.
4. Comparativo contra los mismos meses inmediatamente anteriores en monto y
   porcentaje; sin inventar % cuando la base es 0.
5. CSV y PDF con marca DTD Cargo, filtros, avisos, resumen, por cuenta,
   detalle por extracto, comparativo, movimientos con enlaces y excluidos por
   moneda; reutilizan `csvCell`/`rowsToCsv`, `reportFilename` y
   `ReporteContablePdfInput`.
6. Drill-down al movimiento en Contabilidad › Conciliación y al asiento
   vinculado con vuelta validada al reporte; estado vacío honesto en los tres
   casos (módulo no disponible, cuenta filtrada sin extractos, sin extractos en
   el período).
7. Permisos: `requireModuleView("reports")` y
   `denegacionLecturaReportesContables` en página y PDF (403/400/200); sin
   `createAdminClient` ni rol de servicio; lectores con sesión/RLS que fallan
   en voz alta al superar el tope; degradación cerrada.
8. Pruebas focales de cálculo, diferencia, lector, acceso, PDF, vista y
   CSV/PDF con fixtures sintéticos sin datos reales ni PII; lint, typecheck,
   `docs:check`, `sdd:check` y `governance:check` en verde.
9. Una sola PR sin merge ni publicación; sin tocar
   `docs/actualizaciones/2026-12-23.json`.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | `requireModuleView("reports")` en página; `denegacionLecturaReportesContables` en página y ruta PDF (403); cliente de sesión/RLS; sin `createAdminClient` |
| Privacidad y datos personales | cumplimiento | solo lectura bajo RLS; pruebas con fixtures sintéticos sin PII; descripciones de extracto son datos comerciales ya mostrados por Contabilidad |
| DAT-01 | cumplimiento | fechas con `<DateField>` en filtros reutilizados |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` |
| NUM-01 / SDD-0687 | cumplimiento | tasa con `<NumericInput modo="tasa">`; montos con `formatearMontoReporte`; CSV numérico crudo |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF con membrete de marca |
| Migraciones | no aplica | sin migración; solo lectura de tablas existentes |
| Producción | no aplica | no se toca producción ni se publica |

## 6. Validación

Ver `.agents/handoffs/task_dc869b413e21.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
