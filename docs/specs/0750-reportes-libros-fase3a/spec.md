---
sdd: "0750"
title: "Módulo Reportes Fase 3A: libro mayor por cuenta y libro diario / lista de transacciones"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0748", "0749", "0557", "0744"]
confidencialidad: interno
---

# SDD-0750 - Módulo Reportes Fase 3A (libros contables)

Implementa la Fase 3A de la propuesta de reportes estilo QuickBooks para
Finanzas del ERP Studio (2026-12-23): dos reportes dentro del Módulo Reportes
(`/studio/reportes`, categoría `mod`), con motor puro compartido por pantalla,
CSV y PDF.

## 1. Alcance y decisiones

### 1.1 Libro mayor por cuenta (General Ledger)

- **Ruta:** `/studio/reportes/libro-mayor` (página), `/studio/reportes/libro-mayor/pdf`
  (PDF con marca). Entrada propia en `REPORTES_CONTABLES` (id `libro-mayor`,
  categoría «Libros contables», fase 3, estado `disponible`).
- **Filtros:** cuenta (id o código; incluye sus subcuentas por prefijo de
  código), rango `desde`/`hasta` (validado; por defecto mes en curso), moneda
  USD canónica o VES/CNY con tasa explícita > 0. Fechas inválidas o rango
  invertido muestran el error y no calculan.
- **Cálculo:** saldo inicial = saldo natural de las líneas de la cuenta y sus
  subcuentas con fecha anterior a `desde`; movimientos del rango ordenados por
  fecha, código de asiento, id de asiento y línea; saldo corrido con signo
  natural por movimiento; totales de debe y haber del rango; saldo final =
  saldo inicial + signo × (debe − haber). Invariante: saldo inicial +
  movimientos = saldo final. Solo asientos `asentado` y no borrados.
- **Drill-down:** cada movimiento enlaza al asiento
  (`/studio/reportes/asiento/[id]`) y a los documentos origen resueltos
  (factura, recibo, CxP, pago a proveedor, gasto); `Sin documento` cuando el
  asiento es manual o no tiene vínculo visible. Enlaces de origen se degradan
  solo si falta una tabla documental conocida, con aviso visible.
- **Estado vacío honesto:** si la cuenta no tiene movimientos en el rango se
  muestra un estado vacío que indica el rango y, si hay saldo inicial distinto
  de cero, el saldo que se mantiene; si no hay cuenta elegida se pide elegir
  una cuenta; si la cuenta no existe se muestra un aviso.
- **Exportación:** CSV y PDF con marca DTD Cargo, filtros aplicados, moneda y
  tasa, avisos, resumen (saldo inicial, debe, haber, saldo final) y
  movimientos con saldo corrido y órdenes de origen.
- **Reutilización:** se extiende `ledgerForAccount` de forma compatible con
  opciones `hasta` y `cuentaIds` (subcuentas) y campos opcionales por
  movimiento (`line_id`, `account_id`, `source`, `deleted_at`); el cálculo del
  reporte vive en `lib/studio/reports/contables/libros.ts`.

### 1.2 Libro diario / lista de transacciones

- **Ruta:** `/studio/reportes/libro-diario` (página), `/studio/reportes/libro-diario/pdf`
  (PDF con marca). Entrada propia en `REPORTES_CONTABLES` (id `diario`,
  categoría «Libros contables», fase 3, estado `disponible`).
- **Filtros:** rango `desde`/`hasta` (validado; por defecto mes en curso),
  cuenta (id o código; incluye subcuentas), origen/tipo de documento (`source`
  del asiento) y moneda/tasa explícita. Fechas inválidas o rango invertido
  muestran el error y no calculan.
- **Cálculo:** asientos vivos (`status = 'asentado'` y `deleted_at` nulo) del
  rango, ordenados por fecha, código e id; una fila por línea ordenada por
  debe antes que haber, código de cuenta e id. Totales de debe y haber del
  conjunto filtrado, diferencia y cuadre. Con filtro de cuenta los totales son
  solo de las líneas de esa cuenta y se marca como diferencia informativa; sin
  filtro de cuenta, el diario debe cuadrar. Excluye borradores, anulados y
  borrados.
- **Sin truncar en silencio:** el motor y las exportaciones contienen todas las
  líneas filtradas; la pantalla muestra un máximo declarado de
  `DIARIO_LINEAS_PANTALLA_MAX` líneas con aviso explícito de «mostrando N de M
  líneas», totales completos y enlace al CSV completo existente de Contabilidad
  (`/api/studio/contabilidad/export?tipo=diario&desde=&hasta=`), cuyo gate
  `accounting` se conserva sin cambios. El CSV y el PDF del reporte incluyen
  todas las líneas filtradas.
- **Drill-down:** cada línea enlaza al asiento y a los documentos origen; nota
  visible de que el CSV completo de Contabilidad no aplica filtros de cuenta ni
  origen.
- **Exportación:** CSV y PDF con marca, filtros, moneda/tasa, avisos, totales y
  todas las líneas.

### 1.3 Conciliación y consistencia

- USD funcional en ambos reportes; la conversión de moneda es solo de
  visualización con tasa explícita.
- Las sumas del diario del rango coinciden con el balance de comprobación y
  con el libro mayor del mismo rango: el total debe/haber del diario es igual a
  la suma de movimientos del rango de los mayores y a la diferencia del
  balance de comprobación entre el corte `hasta` y el día anterior a `desde`;
  el saldo final del mayor de cada cuenta coincide con su saldo neto en el
  balance de comprobación al `hasta`.

### 1.4 Permisos, lectores y degradación

- Páginas con `await requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)` -> `SinPermisoReportes`.
- Rutas PDF con `denegacionLecturaReportesContables` -> 403, filtros inválidos
  -> 400, `dynamic = "force-dynamic"` y `Cache-Control: private, no-store`.
- Lectores server-only con `createClient()` de sesión/RLS; nunca
  `createAdminClient` ni rol de servicio. Lecturas paginadas completas que
  fallan en voz alta al superar el tope; degradación conocida solo por ausencia
  de tabla/columna del contrato para enlaces documentales.
- Sin cambios de RLS, roles, permisos ni migraciones. El nuevo reporte no queda
  más abierto que Contabilidad.

### 1.5 Registro y navegación

- `registry.ts`: `libro-mayor` y `diario` pasan a `disponible` con rutas
  `/studio/reportes/libro-mayor` y `/studio/reportes/libro-diario`.
- `ReportesClient` agrega los dos tabs en `mod` (14 en total) y
  `ModuloReportesView` enlaza ambos reportes y actualiza su texto de fase.

### 1.6 Fuera de alcance

Flujo de caja (3B), presupuesto (4), cambios de RLS/roles/permisos,
migraciones, integración QBO, modificar P&L por contenedor, Aging, Fase 2A o
2B, y modificar el endpoint o el gate del CSV completo de Contabilidad.

## 2. Sin migración

No hay cambios de esquema. Solo lectura de tablas existentes.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0750-reportes-libros-fase3a/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_51cd3218f4f0.md` | handoff de la tarea |
| `lib/studio/reports/contables/libros.ts` | motor puro de libro mayor y libro diario, filtros y URLs |
| `lib/studio/reports/contables/queries.ts` | lectores server-only de libro mayor y libro diario con sesión/RLS y orígenes documentales |
| `lib/studio/reports/contables/export.ts` | CSV/PDF con marca de libro mayor y libro diario |
| `lib/studio/reports/contables/registry.ts` | registro de los dos reportes como disponibles |
| `lib/studio/journal-queries.ts` | extensión compatible de `ledgerForAccount` con rango, subcuentas y campos opcionales |
| `lib/studio/reports/contables/__tests__/libros.test.ts` | pruebas puras de cálculo, saldo corrido, filtros, conciliación, CSV/PDF |
| `lib/studio/reports/contables/__tests__/libros-queries.test.ts` | pruebas de lectores, tope de lectura, degradación y fallo cerrado |
| `lib/studio/__tests__/journal-queries-ledger.test.ts` | pruebas de `ledgerForAccount` con rango y subcuentas |
| `app/studio/(app)/reportes/_components/FiltrosLibrosReportes.tsx` | barra de filtros de libros (fechas, cuenta, origen, moneda/tasa, CSV/PDF) |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjetas/enlaces de los dos reportes de libros |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tabs y contador de la categoría `mod` |
| `app/studio/(app)/reportes/libro-mayor/page.tsx` | página del libro mayor |
| `app/studio/(app)/reportes/libro-mayor/_components/LibroMayorView.tsx` | vista del libro mayor |
| `app/studio/(app)/reportes/libro-mayor/pdf/route.ts` | ruta PDF del libro mayor (403/400/200) |
| `app/studio/(app)/reportes/libro-mayor/pdf/__tests__/route.test.ts` | pruebas de la ruta PDF del libro mayor |
| `app/studio/(app)/reportes/libro-diario/page.tsx` | página del libro diario |
| `app/studio/(app)/reportes/libro-diario/_components/LibroDiarioView.tsx` | vista del libro diario |
| `app/studio/(app)/reportes/libro-diario/pdf/route.ts` | ruta PDF del libro diario (403/400/200) |
| `app/studio/(app)/reportes/libro-diario/pdf/__tests__/route.test.ts` | pruebas de la ruta PDF del libro diario |
| `app/studio/(app)/reportes/__tests__/libros-acceso.test.tsx` | pruebas de acceso, validación y filtros normalizados de las páginas |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.10` (conserva `.1` a `.9`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.10` sin alterar `.1` a `.9` |

## 4. Criterios de aceptación

1. Libro mayor: saldo inicial + movimientos = saldo final; saldo corrido;
   filtros cuenta/rango/moneda; enlaces a asiento y documento origen; cuentas
   sin movimiento con estado vacío honesto; CSV/PDF con marca.
2. Libro diario: asientos vivos del rango con líneas; filtros fecha/cuenta/
   origen; totales debe y haber; sin truncar en silencio (total visible y
   enlace al CSV completo existente de Contabilidad); CSV/PDF con marca;
   drill-down a asiento y documento.
3. Conciliación: sumas del diario coinciden con el balance de comprobación y
   el libro mayor del mismo rango; asientos en USD funcional; se excluyen
   borradores, anulados y borrados.
4. Permisos: `requireModuleView("reports")` y
   `denegacionLecturaReportesContables` en páginas y rutas PDF (403); sin
   `createAdminClient`; RLS de sesión; gate del CSV completo existente intacto.
5. Pruebas focales de cálculo, conciliación, tope de lectura, acceso/403,
   rutas PDF, CSV/PDF; lint, typecheck, `docs:check`, `sdd:check` y
   `governance:check` en verde.
6. Registro diario con `2026.12.23.10` conservando `.1` a `.9`; una sola PR sin
   merge ni publicación.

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

Ver `.agents/handoffs/task_51cd3218f4f0.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
