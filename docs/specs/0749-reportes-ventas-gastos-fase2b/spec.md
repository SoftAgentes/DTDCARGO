---
sdd: "0749"
title: "Módulo Reportes Fase 2B: ventas por cliente, ingresos por cliente, ventas por producto/servicio, gastos por proveedor y por cuenta/categoría"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0736", "0748", "0557", "0727", "0739", "0744"]
confidencialidad: interno
---

# SDD-0749 — Módulo Reportes Fase 2B (ventas y gastos estilo QuickBooks)

Implementa la Fase 2B de la propuesta de reportes estilo QuickBooks para Finanzas
del ERP Studio (2026-12-23): cinco reportes dentro del Módulo Reportes
(`/studio/reportes`, categoría `mod`) y la separación de Aging CxC y Aging CxP
como entradas propias en el registro, sin recalcular el Aging Fase 1.

## 1. Alcance y decisiones

### 1.1 Ventas por cliente (resumen y detalle)

- **Fuente:** `invoices` vivas (sin `deleted_at`) en estados `emitida`,
  `parcial`, `pagada`, `vencida` (excluye `borrador` y `anulada`), `clients`
  (cadena `merged_into_client_id`), `payment_receipts` vivas, créditos de
  referido aplicados y reportes de pago legados confirmados.
- **Fecha de referencia:** `issued_at ?? created_at` (día ISO), coherente con
  «Facturado contra cobrado».
- **Cálculo:** facturado base sin IVA, IVA informativo, total facturado,
  cobrado (recibos vivos + créditos de referido + reportes de pago legados de
  la factura) y saldo por cobrar (`total − cobrado`, nunca negativo). Montos en
  USD con la moneda y tasa guardada en cada documento; documentos sin tasa
  quedan fuera de totales y se cuentan aparte. Comparativo contra el período
  anterior de igual duración en monto y porcentaje (sin porcentaje si la base
  es 0).
- **Clientes fusionados:** se sigue `merged_into_client_id` con tope para
  agrupar facturas bajo el cliente vigente; el filtro acepta Shipping Mark
  viejo o vigente.
- **Filtros:** período, cliente, contenedor (prorrateo por fracción del
  contenedor en los embarques, igual que Fase 1), moneda y tasa explícita > 0.
- **Drill-down:** cliente → `/studio/reportes/ventas-cliente/[cliente]` con
  facturas, recibos, enlace a nota de entrega, recibo, asiento y ficha.
- **Exportación:** CSV y PDF con marca, filtros, avisos y detalle.

### 1.2 Ingresos por cliente

- **Fuente:** misma base sin IVA por cliente de ventas por cliente y el
  ingreso de cuentas tipo I del P&L del mayor (`profitAndLoss` sobre saldos del
  rango actual y anterior).
- **Conciliación:** sin filtro de cliente ni contenedor, la diferencia positiva
  `P&L − facturado por cliente` se presenta como fila «Sin cliente / no
  atribuible» (asientos manuales u otros ingresos); el total conciliado y la
  diferencia se muestran aparte. Si el P&L está en cero/incompleto o lo
  facturado lo supera, se avisa y no se asigna la diferencia a clientes. Con
  filtros activos, la conciliación global no aplica: los campos de conciliación
  (`sinClienteUsd`, `totalConciliadoUsd`, `diferenciaUsd`) quedan en `null`, y
  pantalla, CSV y PDF muestran «No aplica con filtros activos (cliente o
  contenedor)» sin una diferencia 0 falsa.
- **Exportación:** CSV y PDF con marca, tabla por cliente y conciliación (o el
  aviso de no aplica con filtros activos).

### 1.3 Ventas por producto / servicio (resumen y detalle)

- **Fuente:** `invoices.lines[]` (`itemId`, `desc`, `unit`, `qty`,
  `unitPrice`, `descuento`, `subtotal`, `precioManual`, `shipmentCode`) e
  `invoice_catalog` (si falta la tabla se degrada a etiqueta por `itemId`).
- **Agrupación:** por `itemId` del catálogo; líneas sin `itemId` van al grupo
  explícito «Sin ítem / descripción libre»; las líneas de descuento van al
  grupo separado «Descuentos» (negativo). La marca `subtotal: true` es el cierre
  de grupo sobre la última línea facturable (modelo de `draftToLines`): esa
  línea suma una sola vez su `qty × unitPrice`, sin crear ni sumar una fila
  marcador adicional; se cuenta en `lineasConMarcaSubtotal`. No se ignora una
  línea que sí suma a `base_amount`.
- **Reconciliación:** la suma de líneas (incluidos descuentos) se compara con
  `base_amount` de las mismas facturas; la diferencia se informa y se explica
  cuando supera 0,01 USD.
- **Filtros, comparativo, moneda, sin tasa y drill-down:** período, cliente,
  contenedor, moneda; comparativo contra período anterior; líneas sin tasa
  fuera de totales y contadas; detalle del grupo con factura y asiento.
- **Drill-down:** grupo → `/studio/reportes/ventas-producto/[grupo]` con
  líneas y enlaces a factura y asiento.

### 1.4 Gastos por proveedor (resumen y detalle)

- **Fuentes y fechas de referencia:** causado = `supplier_bills` vivas no
  anuladas por `issue_date` (con `total_amount` convertido por su `fx_rate`);
  pagado = `supplier_payments` vivas por `paid_at` (con su moneda y tasa);
  gasto directo = `expenses` vivas por `occurred_at` (día Caracas).
- **Deduplicación gasto–CxP:** un gasto con `supplier_bill_id`, modo
  `bill_created`/`bill_linked` o referenciado por `supplier_bills.expense_id`
  queda fuera del gasto directo y se muestra aparte como vinculado excluido;
  el costo sin doble conteo es causado + gasto directo no vinculado.
- **IVA de CxP:** no se fabrica; el total de la CxP se toma como costo y se
  muestra la nota.
- **Filtros:** período, proveedor, cuenta/categoría, contenedor (prorrateo por
  fracción del contenedor) y moneda/tasa. Comparativo contra período anterior.
- **Drill-down:** proveedor → `/studio/reportes/gastos-proveedor/[proveedor]`
  con CxP, pagos, gastos directos, vinculados, enlaces a origen y asiento.
- **Exportación:** CSV y PDF con marca, filtros, avisos y detalle.

### 1.5 Gastos por cuenta / categoría (resumen y detalle)

- **Agrupación:** CxP por `supplier_bills.expense_account_id` y gastos por
  `expenses.account_id`; si falta cuenta se agrupa por categoría operativa
  (`cat:<categoria>`, etiqueta «Sin cuenta · …») o «Sin cuenta (sin
  clasificar)». Jerarquía padre-hijo por código de cuenta: las cuentas grupo
  muestran el total con hijas y su detalle incluye subcuentas; las hojas y
  sintéticas muestran su importe directo.
- **Detalle sin duplicados:** el grupo padre muestra totales con hijas en el
  resumen, pero expone solo sus documentos propios; los de las hijas quedan en
  sus grupos. Pantalla, CSV y PDF aplanan deduplicando por tipo e `id`
  (`documentosUnicosGastos`), de modo que cada CxP, pago, gasto directo y
  vinculado aparece una sola vez.
- **Deduplicación y fechas:** la misma de gastos por proveedor; los pagos se
  atribuyen a la cuenta de su CxP.
- **Filtros:** período, proveedor, cuenta (incluye subcuentas), contenedor y
  moneda/tasa; comparativo y drill-down a
  `/studio/reportes/gastos-cuenta/[cuenta]`.

### 1.6 Aging CxC y Aging CxP como entradas propias (opcional)

- `REPORTES_CONTABLES` agrega `aging-cxc` y `aging-cxp` con enlaces
  `/studio/reportes/aging?lado=cxc` y `/studio/reportes/aging?lado=cxp`.
- La página `/studio/reportes/aging` acepta `lado` y muestra solo el lado
  elegido; sin `lado` conserva el comportamiento anterior (ambos lados). El
  cálculo no cambia. CSV y PDF por lado reutilizan el mismo resultado.

### 1.7 Moneda, exclusiones y degradación

- USD es canónico; VES/CNY solo con tasa explícita > 0 (`tasaValida`);
  documentos sin tasa quedan fuera de totales y se cuentan. No se mezclan
  nominales.
- Se excluyen borradores, anuladas y borrados en facturas y CxP; gastos,
  recibos y pagos borrados.
- Lectores server-only con cliente de sesión/RLS, paginación completa y fallo
  cerrado. Degradación conocida solo por ausencia de tabla/columna del contrato
  (`invoice_catalog`, `suppliers`, columnas opcionales 0580/0604 de `expenses`,
  `consolidation_id`/`cost_category`/`expense_id` de `supplier_bills`); errores
  desconocidos se propagan.

### 1.8 Permisos

- Todas las páginas exigen `await requireModuleView("reports")` y
  `denegacionLecturaReportesContables(supabase)`; las rutas PDF devuelven 403
  con el mismo control y filtros inválidos 400. Sin `createAdminClient`, sin
  rol de servicio y sin cambios de RLS/roles/permisos.

### 1.9 Registro y navegación

- `registry.ts` amplía ids, categorías «Ventas y clientes» y «Compras y
  gastos»; `ModuloReportesView` y los tabs de la central incluyen los cinco
  reportes y las dos entradas de Aging. Los enlaces existentes no cambian.

### 1.10 Fuera de alcance

Libros (3A), flujo de caja (3B), presupuesto (4), cambios de RLS, roles o
permisos, migraciones, integración QBO, modificar el P&L por contenedor y los
cálculos del Aging Fase 1.

## 2. Sin migración

No hay cambios de esquema. Solo lectura de tablas existentes.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0749-reportes-ventas-gastos-fase2b/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_f8e91fb8b4b0.md` | handoff de la tarea |
| `lib/studio/reports/contables/ventas.ts` | motor puro de ventas e ingresos por cliente y ventas por producto |
| `lib/studio/reports/contables/gastos.ts` | motor puro de gastos por proveedor y por cuenta con deduplicación |
| `lib/studio/reports/contables/types.ts` | tipo de línea de factura ampliado y exportación de helpers de contenedores (sin cambio de cálculo Fase 1) |
| `lib/studio/reports/contables/queries.ts` | lectores server-only de ventas/gastos con sesión/RLS y degradación conocida |
| `lib/studio/reports/contables/export.ts` | CSV/PDF con marca de los cinco reportes; CSV de Aging por lado |
| `lib/studio/reports/contables/registry.ts` | registro de los cinco reportes y Aging CxC/CxP |
| `lib/studio/reports/contables/__tests__/ventas.test.ts` | pruebas puras de ventas, ingresos y productos |
| `lib/studio/reports/contables/__tests__/gastos.test.ts` | pruebas puras de gastos, dedupe, jerarquía, CSV/PDF |
| `lib/studio/reports/contables/__tests__/ventas-gastos-queries.test.ts` | pruebas de lectores, degradación y fallo cerrado |
| `app/studio/(app)/reportes/_components/FiltrosGastosReportes.tsx` | filtros de gastos (fechas, proveedor, cuenta, contenedor, moneda, tasa) |
| `app/studio/(app)/reportes/_components/GastosReporteView.tsx` | vista compartida de gastos por proveedor y por cuenta |
| `app/studio/(app)/reportes/_components/ModuloReportesView.tsx` | tarjetas/enlaces de los nuevos reportes |
| `app/studio/(app)/reportes/_components/ReportesClient.tsx` | tabs y contador de la categoría `mod` |
| `app/studio/(app)/reportes/aging/page.tsx` | acepta `lado` para entradas propias |
| `app/studio/(app)/reportes/aging/_components/AgingView.tsx` | muestra lado elegido y exporta por lado sin recalcular |
| `app/studio/(app)/reportes/ventas-cliente/**` | página resumen, detalle, vista, PDF y prueba de ruta |
| `app/studio/(app)/reportes/ingresos-cliente/**` | página, vista, PDF y prueba de ruta |
| `app/studio/(app)/reportes/ventas-producto/**` | página resumen, detalle, vista, PDF y prueba de ruta |
| `app/studio/(app)/reportes/gastos-proveedor/**` | página resumen, detalle, PDF y prueba de ruta |
| `app/studio/(app)/reportes/gastos-cuenta/**` | página resumen, detalle, PDF y prueba de ruta |
| `app/studio/(app)/reportes/__tests__/ventas-gastos-acceso.test.tsx` | pruebas de acceso, SinPermisoReportes, validación, detalles y `lado` de Aging |
| `docs/actualizaciones/2026-12-23.json` | versión diaria `2026.12.23.9` (conserva `.1` a `.8`) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | expectativas de `.9` sin alterar `.1` a `.8` |

## 4. Criterios de aceptación

1. Ventas por cliente: base sin IVA, IVA informativo, cobrado y saldo;
   comparativo; clientes fusionados resueltos; documentos sin tasa fuera de
   totales y contados; filtros período/cliente/contenedor/moneda; CSV/PDF y
   drill-down factura → recibo → asiento → ficha.
2. Ingresos por cliente: base sin IVA conciliada contra el ingreso del P&L,
   con «Sin cliente / no atribuible» cuando corresponde y avisos si el mayor
   está incompleto o lo facturado supera el mayor; con filtros activos muestra
   «No aplica con filtros activos» y no una diferencia 0 falsa.
3. Ventas por producto/servicio: agrupación por `itemId`, «Sin ítem /
   descripción libre» y «Descuentos»; la línea con marca `subtotal: true` suma
   una sola vez (caso `draftToLines` con subtotal + descuento reconcilia con
   `base_amount`); suma de líneas reconciliada con `base_amount` o diferencia
   explicada; comparativo, filtros, CSV/PDF y drill-down a línea y factura
   conservando los filtros de cliente y contenedor.
4. Gastos por proveedor: causado, pagado y directo separados; un solo costo
   cuando gasto y CxP están vinculados; IVA de CxP no fabricado; comparativo,
   filtros, CSV/PDF y drill-down.
5. Gastos por cuenta/categoría: agrupación por cuenta con jerarquía y respaldo
   por categoría; misma deduplicación; filtros, comparativo, CSV/PDF y
   drill-down.
6. Aging CxC y Aging CxP como entradas propias sin recalcular, compatibles con
   `/studio/reportes/aging`.
7. Permisos: `requireModuleView("reports")` y
   `denegacionLecturaReportesContables` en páginas y rutas PDF (403); sin
   `createAdminClient`; RLS de sesión.
8. Pruebas focales de cálculo, deduplicación, conciliación, lectores con
   degradación, acceso/403, rutas PDF, CSV y PDF; lint, typecheck, `docs:check`
   y `sdd:check` en verde.
9. Registro diario con `2026.12.23.9` conservando `.1` a `.8`; una sola PR sin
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

Ver `.agents/handoffs/task_f8e91fb8b4b0.md` para comandos, resultados reales
(PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE) y evidencia al cierre.
