---
sdd: "0736"
title: "Módulo Reportes Fase 1: P&L por contenedor y Aging CxC/CxP con drill-down"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-22
updated: 2026-12-22
supersedes: null
superseded_by: null
related: ["0052", "0040", "0041", "0044", "0557", "0572", "0580", "0631", "0687"]
confidencialidad: interno
---

# SDD-0736 — Módulo Reportes Fase 1

> Implementación de la Fase 1 aprobada por Sam: **P&L por contenedor** + **Aging
> CxC/CxP con drill-down**, bajo la metodología de QuickBooks (resumen + detalle
> encadenado a libro mayor/asiento/documento, filtros por período con
> comparación, exportación CSV/PDF, USD canónico con VES/CNY por tasa explícita y
> exclusión de borradores/anulados).

## 1. Alcance y decisiones

### 1.1 P&L por contenedor

- **Universo del período:** facturas con estado facturable (`emitida`, `parcial`,
  `pagada`, `vencida`), no borradas y con fecha de emisión (`issued_at`; si falta,
  `created_at`) dentro del rango. Se excluyen `borrador` y `anulada`. Los costos
  usan fecha de emisión de la CxP (`issue_date`), fecha del gasto (`occurred_at`
  en Caracas) y `created_at` del costo manual (`shipment_costs`).
- **Ingresos sin IVA:** se toma `base_amount` de la factura, convertido a USD con
  la moneda y la tasa guardadas en el documento (`usdOrNull`). El IVA facturado
  (`iva_amount`) se informa en una tarjeta y en la columna “IVA (info)” del
  detalle, pero **no suma** a ingresos ni utilidad. Las CxP no discriminan IVA en
  el modelo actual: su total se toma como costo y se documenta así en la pantalla.
- **Pertenencia al contenedor:** `consolidation_items` de contenedores vivos;
  un embarque repartido en varios contenedores prorratea ingresos y costos por
  CBM de su participación en cada contenedor (si no hay CBM, por apariciones),
  sin duplicar el total. Las facturas de varios embarques reparten por
  `lines[].shipmentCode` cuando existe y caen al `shipment_id`/`shipment_code`
  de la cabecera como respaldo.
- **Costos sin doble conteo:**
  - `supplier_bills` vivas (sin `deleted_at`, `status <> anulada`) ligadas por
    `shipment_id` o por `consolidation_id`; una CxP con ambos vínculos cuenta una
    sola vez. Las CxP de solo contenedor se reparten por CBM entre sus embarques;
    sin CBM quedan imputadas al contenedor.
  - `expenses` vivas con `expense_consolidation_id` (repartidas por CBM entre los
    embarques del contenedor) y gastos de embarque (`shipment_id`, ámbito
    `shipment`) de los embarques del contenedor.
  - `shipment_costs` (costo manual) solo en las categorías que ninguna CxP viva
    convierta en ese embarque: la CxP reemplaza al costo manual por categoría,
    igual que `effectiveCosts` de Costing. Una CxP sin tasa no cubre la categoría
    porque no aporta monto.
  - Documentos sin tasa (`usdOrNull === null`) no suman a los totales en USD, se
    cuentan aparte y se muestran marcados “Sin tasa” en el detalle.
- **Gasto externo mensual:** los gastos con `scope = 'external'` (no atribuibles a
  contenedor) se agrupan por mes y se muestran en una sección aparte, sin entrar
  al margen de ningún contenedor. No dependen del filtro de cliente o contenedor;
  la pantalla lo advierte.
- **Comparación:** período anterior inmediato de igual duración en días
  naturales; variación en monto (moneda elegida) y porcentaje. Si el período
  anterior es 0, el porcentaje queda como “—”, no se inventa.

### 1.2 Aging CxC / CxP

- **Corte:** la fecha “hasta” es el corte de saldos; el corte comparativo es el
  día anterior a “desde” (comparación contra el período previo). El saldo a un
  corte se calcula con los documentos emitidos hasta esa fecha menos los pagos
  registrados hasta esa fecha: `paid_amount` menos los recibos/órdenes de pago
  vivos con fecha posterior al corte.
- **CxC:** `invoices` con estado facturable (`emitida`, `parcial`, `pagada`,
  `vencida`), no borradas, sin `borrador` ni `anulada`. Fecha de emisión y
  vencimiento del modelo (`issued_at`, `due_date`). Los pagos son
  `payment_receipts` vivos de la factura.
- **CxP:** `supplier_bills` no borradas y `status <> anulada`, con `issue_date` y
  `due_date`; pagos `supplier_payments` vivos.
- **Tramos:** `Al día` (incluye no vencido o vence hoy), `1-30`, `31-60`,
  `61-90` y `90+` días vencidos respecto al corte.
- **Resumen:** una fila por cliente (CxC) o proveedor (CxP) con saldo y monto por
  tramo, total, variación contra el corte anterior, cantidad de documentos y
  documentos sin tasa. **Detalle:** documentos del grupo/tramo con pagos, asiento
  contable y enlace al documento origen (ficha de factura, CxP o embarque).
- El filtro de cliente aplica solo a CxC; CxP se muestra completa (filtrada por
  contenedor si se elige). El filtro de contenedor aplica a facturas por sus
  embarques y a CxP por `consolidation_id` o embarque.

### 1.3 Filtros, moneda, permisos y exportación

- Filtros: rango `desde`/`hasta`, cliente (Shipping Mark), contenedor y moneda
  (`USD` canónico; `VES`/`CNY` exigen tasa explícita mayor que 0, unidades de la
  moneda por 1 USD). La conversión de salida usa `deUsdAMoneda` y nunca inventa
  tasa: sin tasa válida el reporte no se calcula y la pantalla pide corregir.
- Permisos: todas las páginas y rutas PDF exigen `reports` (solo `accounting` y
  `admin`, más accesos vigentes del mismo módulo) y leen con el cliente de sesión
  sujeto a RLS. No se usa credencial de servicio ni tenant enviado por el cliente.
- Exportaciones: CSV con marca “DTD Cargo”, filtros aplicados, tasa y tablas en
  la moneda elegida; PDF con membrete de marca, filtros, avisos y secciones
  reutilizables (`ReporteContableDocument`).
- Registro en la central `/studio/reportes`: nueva categoría **“Módulo Reportes”**
  con los dos reportes de la Fase 1, enlaces desde la categoría contable y hoja
  de ruta de fases siguientes (P&L, balance, libro mayor, diario).
- Estructura reutilizable: motor puro `lib/studio/reports/contables/types.ts`,
  lectores `queries.ts`, exportación `export.ts`, registro `registry.ts` y PDF
  genérico `lib/studio/pdf/reporte-contable-pdf.tsx`.

### 1.4 Correcciones de revisión independiente

- **Gasto de contenedor con `expense_client_id`:** se resuelve el cliente (siguiendo
  `merged_into_client_id`) y se atribuye solo a los embarques de ese cliente en
  el contenedor (reparto por CBM si hay varios del mismo cliente). Un gasto sin
  cliente sigue repartiéndose por CBM entre todos los embarques del contenedor.
  Si el cliente no tiene embarque en el contenedor, el gasto no se reparte a
  todos: queda imputado al contenedor bajo ese cliente.
- **Saldo histórico con abonos no monetarios:** además de restar los recibos
  posteriores al corte, el saldo a un corte resta los créditos de referido
  aplicados después del corte (`referrals.applied_at`, `reward_usd`) y los
  reportes de pago confirmados antes de la 0537 que no tienen recibo
  (`payment_reports.confirmed_at`, sin `payment_receipts.payment_report_id`).
  Así el corte comparativo no queda subestimado por abonos que no son caja.
  Los vínculos `payment_report_id` se leen de TODOS los recibos, incluidos los
  anulados, para que un reporte confirmado cuyo recibo se anuló no se
  reclasifique como legado ni se reste dos veces.
- **Degradación de lectores opcionales:** `leerCreditosReferido`,
  `leerReportesPago`, `leerVinculosReporteRecibo` y el respaldo
  `payment_receipts.payment_report_id` solo degradan a lista vacía ante
  ausencia conocida de tabla/columna del contrato de migraciones
  (`42P01`/`PGRST205` para tabla o `42703`/`PGRST204` para una columna
  concreta de la tabla). Un error transitorio, de red, de permiso u otro
  desconocido se propaga con contexto y falla cerrado: un reporte financiero no
  presenta saldos históricos incompletos como válidos.
- **Facturas multi-embarque/multi-contenedor en aging:** el saldo se prorratea
  por la fracción de los embarques de la factura que caen en el contenedor
  filtrado (peso por líneas `shipmentCode` × fracción CBM del embarque en el
  contenedor), igual que el P&L. El detalle muestra todos los contenedores de
  la factura y la fracción atribuida, no solo el primero.
- **Acceso por persona vs. RLS de dinero:** un rol no contable con un extra
  `reports` (grant SDD-0622) recibe un aviso explícito en las páginas y un
  **403** en las rutas PDF, en vez de ceros o filas parciales de
  `studio_can_read_money()` (0528).

### 1.5 Límites conocidos y residuales (sin cambiar)

- No existe en el esquema un vínculo entre `expenses` y `supplier_bills`: si un
  gasto y una CxP representan el mismo costo, no se deduplica entre sí; solo se
  evita el doble conteo CxP ↔ `shipment_costs` por categoría.
- Las lecturas cargan las tablas completas del tenant en memoria (paginadas
  hasta 60.000 filas); en volúmenes grandes puede ser lento o topar el tope de
  lectura y fallar en voz alta.
- El aging comparativo se recalcula con los estados actuales de los documentos
  (no es una foto histórica inmutable): una factura anulada hoy no se incluye en
  cortes anteriores.
- La lista de pagos del detalle de aging no muestra los créditos de referido ni
  los reportes de pago legados (solo recibos/órdenes del ledger); el saldo sí
  los considera. No se amplió la UI en esta ronda.
- Un documento sin CBM asignado o sin fecha de vencimiento cae a “Al día” (o se
  imputa al contenedor en el P&L) para no inventar un vencimiento ni una
  fracción.

### 1.6 Drill-down

1. Del total del contenedor o del tramo/grupo al detalle de documentos.
2. De cada documento al asiento contable (`/studio/reportes/asiento/[id]`, que
   lee el asiento y sus líneas con RLS y enlaza al libro diario de Contabilidad).
3. Del asiento o del documento a la ficha origen: factura
   (`/studio/facturacion/[code]`), CxP (`/studio/tesoreria?tab=previos&cxp=[id]`),
   gasto (`/studio/gastos?q=[code]&month=…&scope=…`), embarque
   (`/studio/tracking/[id]`), cliente (`/studio/clientes/[markbox]`) o
   proveedores en Tesorería.
4. Los filtros viajan en la URL y se conservan al navegar; el detalle de asiento
   recibe `volver` validado a una ruta `/studio/reportes/...`.

## 2. Sin migración

No hace falta migración: se leen tablas existentes (`consolidations`,
`consolidation_items`, `shipments`, `invoices`, `payment_receipts`,
`supplier_bills`, `supplier_payments`, `expenses`, `shipment_costs`,
`journal_entries`, `journal_lines`, `accounts`). Si la base no tiene aún las
columnas de vínculo de la 0536 (`supplier_bills.consolidation_id/cost_category`)
o de la 0580 (`expenses.expense_consolidation_id/expense_client_id`), las
lecturas reintentan sin esas columnas y la pantalla avisa que el P&L muestra
solo lo vinculado por embarque.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `lib/studio/reports/contables/types.ts` | motor puro: filtros, fechas, moneda, P&L por contenedor, gasto externo, aging por tramos, enlaces y recorte |
| `lib/studio/reports/contables/queries.ts` | lectores con sesión/RLS, paginación completa, clientes/créditos/reportes de pago y degradación por columnas opcionales; detalle de asiento |
| `lib/studio/reports/contables/access.ts` | puerta explícita de Reportes contables: grant no-accounting → aviso/403 |
| `lib/studio/reports/contables/export.ts` | CSV con marca/filtros y contenido PDF de ambos reportes |
| `lib/studio/reports/contables/display.ts` | formato de variaciones, porcentajes y montos |
| `lib/studio/reports/contables/pdf-types.ts` | contrato de secciones del PDF reutilizable |
| `lib/studio/reports/contables/registry.ts` | registro de reportes de Fase 1 y hoja de ruta |
| `lib/studio/reports/contables/__tests__/calculo.test.ts` | pruebas de cálculo, atribución de gasto por cliente, créditos de referido, multi-contenedor, exclusión, aging, drill-down y exportación |
| `lib/studio/reports/contables/__tests__/queries.test.ts` | pruebas de lectores, degradación conocida 0536/0537/0580, error inesperado propagado, recibo anulado con reporte confirmado y asiento |
| `lib/studio/reports/contables/__tests__/access.test.ts` | prueba de rol granted no-accounting y roles de dinero |
| `lib/studio/pdf/reporte-contable-pdf.tsx` | PDF genérico de marca con filtros, avisos y secciones |
| `app/studio/(app)/reportes/_components/ReportesContablesFiltros.tsx` | barra de filtros con DateField/NumericInput y exportación |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | vista de la categoría “Módulo Reportes” con enlaces y hoja de ruta |
| `app/studio/(app)/reportes/_components/SinPermisoReportes.tsx` | aviso explícito para acceso sin lectura de dinero |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | registro de la categoría “mod” y sus tabs |
| `app/studio/(app)/reportes/page.tsx` | resolución de `cat=mod` y enlaces de acceso directo |
| `app/studio/(app)/reportes/pl-contenedor/page.tsx` | página del P&L por contenedor con filtros y exportación |
| `app/studio/(app)/reportes/pl-contenedor/_components/PlContenedorView.tsx` | resumen por contenedor, comparación, gasto externo y CSV/PDF |
| `app/studio/(app)/reportes/pl-contenedor/[id]/page.tsx` | detalle de contenedor con filtros |
| `app/studio/(app)/reportes/pl-contenedor/[id]/_components/PlContenedorDetalleView.tsx` | documentos de ingreso/costo con asiento y origen |
| `app/studio/(app)/reportes/pl-contenedor/pdf/route.ts` | PDF del P&L con RBAC/access explícito y RLS |
| `app/studio/(app)/reportes/pl-contenedor/pdf/__tests__/route.test.ts` | prueba 403 de granted no-accounting y PDF permitido |
| `app/studio/(app)/reportes/aging/page.tsx` | página del aging con corte, comparación y exportación |
| `app/studio/(app)/reportes/aging/_components/AgingView.tsx` | resumen por cliente/proveedor y tramos con drill-down |
| `app/studio/(app)/reportes/aging/[lado]/[grupo]/page.tsx` | detalle por grupo y tramo con filtros |
| `app/studio/(app)/reportes/aging/[lado]/[grupo]/_components/AgingDetalleView.tsx` | documentos, pagos, asiento y origen |
| `app/studio/(app)/reportes/aging/pdf/route.ts` | PDF del aging con RBAC/access explícito y RLS |
| `app/studio/(app)/reportes/aging/pdf/__tests__/route.test.ts` | prueba 403 de granted no-accounting y PDF permitido |
| `app/studio/(app)/reportes/asiento/[id]/page.tsx` | detalle del asiento contable del drill-down |
| `docs/actualizaciones/2026-12-22.json` | versión diaria `2026.12.22.3` (entrada visible de Reportes, PR #934; `.1` de #933 y `.2` de Tracking #936 se conservan) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectation de las tres versiones del día 2026-12-22 (`.3`, `.2`, `.1`) |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` | expectation de tres versiones del día con datos reales, versión por fila de cada cambio |
| `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx` | localizador por fila real de cada cambio con tres versiones en el día (sin ambigüedad) |
| `docs/specs/0736-modulo-reportes-fase1/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_70c65a68882c.md` | handoff de la tarea |

## 4. Criterios de aceptación

1. El P&L por contenedor suma ingresos de facturas emitidas/parciales/pagadas/vencidas
   del período, excluye borradores, anuladas y borradas, y usa la base sin IVA
   (`base_amount`); el IVA facturado se informa aparte sin sumar a utilidad.
2. Los costos incluyen CxP vivas ligadas por embarque o contenedor, gastos de
   contenedor/embarque y costos manuales solo en categorías no cubiertas por una
   CxP con monto; un documento con vínculo doble cuenta una sola vez y un
   embarque en dos contenedores prorratea sin duplicar.
3. El gasto externo mensual (`scope = external`) se agrupa por mes en una sección
   aparte y no altera el margen por contenedor.
4. El aging CxC/CxP calcula saldo y tramos (al día, 1-30, 31-60, 61-90, 90+) a la
   fecha de corte, resta pagos posteriores al corte para comparar cortes, excluye
   borradores/anulados/borrados, separa documentos sin tasa y entrega resumen por
   cliente/proveedor más detalle con pagos.
5. El drill-down encadena contenedor/tramo → documento → asiento → ficha de
   origen y conserva los filtros en la URL.
6. Los filtros de período, cliente, contenedor y moneda funcionan; la comparación
   contra el período anterior muestra variación en monto y %; VES/CNY exigen tasa
   explícita y USD es canónico.
7. CSV y PDF llevan marca, filtros aplicados y moneda/tasa; ambos respetan RBAC y
   RLS (solo quien ya ve dinero). Un rol no contable con grant de Reportes recibe
   aviso explícito en páginas y 403 en las rutas PDF, sin leer ceros silenciosos.
8. La central `/studio/reportes` registra la categoría “Módulo Reportes” con sus
   dos reportes y la estructura queda reutilizable para las fases siguientes.
9. Pruebas focales de cálculo/exportación, ESLint de lo tocado, `tsc --noEmit`,
   `pnpm docs:check` y `pnpm sdd:check` pasan; no se ejecuta `pnpm verify`
   completo por instrucción de la tarea.

## 5. Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| Permisos y dinero | cumplimiento | `requireModuleView("reports")` en páginas, `denegacionLecturaReportesContables` (`access.ts`) en páginas y rutas PDF, cliente de sesión/RLS; `reports` es módulo de dinero solo `accounting`/`admin` |
| Privacidad y datos personales | cumplimiento | solo lectura de datos del tenant bajo RLS; no se capturan ni mueven datos personales nuevos; no se copian datos crudos a git |
| DAT-01 | cumplimiento | fechas con `<DateField>` (no `<input type="date">`) |
| AVS-01 / BD-037 | cumplimiento | avisos con `<Aviso>` en vistas nuevas; sin cajas propias de estado |
| NUM-01 / SDD-0687 | cumplimiento | tasa con `<NumericInput modo="tasa">`; montos con `fmtMonto`/moneda explícita; sin `$` sobre bolívares o yuanes |
| BRAND | cumplimiento | solo tokens `var(--*)`; PDF usa el membrete de marca y colores de `PDF` |
| Migraciones | no aplica | sin migración nueva; lectura tolerante de columnas 0536/0580 ausentes |
| Producción | no aplica | no se tocó producción ni se publicó |

## 6. Validación

Ver `.agents/handoffs/task_70c65a68882c.md` para los comandos ejecutados y sus
resultados reales (PASÓ / FALLÓ / NO EJECUTADO). Límites: no se corrió
`pnpm verify`, build ni e2e completos por instrucción del encargo; no se leyó
producción.
