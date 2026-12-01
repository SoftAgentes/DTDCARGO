# Solo dólares en Fidelización, Órdenes de venta y Tesorería

- Fecha: 2026-12-01.
- Task ID: `solo-dolares-fidelizacion-ordenes-tesoreria`.
- Owner / claim: subagente Worker `agent-abf71eb2f6926ba83` (encargo del Director).
- Worktree: `.claude/worktrees/agent-abf71eb2f6926ba83` (aislado; guard PASÓ).
- Rama: `SoftAgentes/solo-dolares-fidelizacion-ordenes-tesoreria`, desde
  `origin/main` = `a9d2412f8` (merge de la PR #861).
- SDD: 0687 (cifras; la PR #861 la usó para su §20). No se editó la spec.
- Permisos: publicar la rama y abrir la PR contra `main`. No fusionar, no publicar.
  Sin migraciones, RLS ni permisos. Sin tocar Facturación ni Portal.

## Objetivo

Decisión de Sam (2026-12-01), textual: «Quitar el signo de dólares de los
bolívares: solamente tenemos que dejar los dólares. Todo el sistema se maneja en
dólares hacia los clientes. El tema de bolívares se manejó solamente en algunos
reportes y en facturación fiscal, que aclaro que no la estamos implementando.»

Regla aplicada: esas tres pantallas muestran solo dólares. Si el registro tiene
su monto en USD, o un equivalente en USD que el sistema ya calcula con la tasa
guardada en el propio documento, se muestra ese. Donde solo existe el monto en
VES, no se cambia: se lista abajo para Sam.

## Inventario

### Fidelización: sin cambios (ya cumple)

| Lugar | Dato | Moneda |
|---|---|---|
| KPI «Créditos emitidos», top referidores, créditos por cliente, drawers de referido | `referrals.reward_usd` | USD por definición |
| Montos de la configuración (`referral_settings`) | `*_reward_usd` | USD |
| Facturado 12 meses y nivel (tab Clientes) | RPC `studio_client_annual_billing_v2` (0527/0534) | Convierte en la base cada factura con su `fx_rate`; sin tasa → estado `sin_tasa` («Subtotal parcial · N facturas sin tasa»), no suma VES como USD |
| Picker «Aplicar crédito a una factura» (`ReferralDrawer.tsx:553`) | facturas filtradas a `currency in (USD, USDT)` (`referral-credit-queries.ts:145`) | Nunca VES |

### Órdenes de venta: un caso espera a Sam, el resto ya cumple

| Lugar | Dato | Moneda |
|---|---|---|
| KPI «Total vendido», columna Total, drawer (subtotal/total), convertir estimado | `sales_orders.total_usd` / `subtotal_usd`, `quotes.total_usd` | USD por definición |
| **Facturas generadas por la OV** (`OvDrawer.tsx:436`, `fmtUsd(inv.total_amount)`) | RPC `sales_order_invoice_refs` (0413) | **La RPC no devuelve `currency` ni `fx_rate`**: si la factura es VES, sale con `$`. No se puede corregir sin migración. Ver «Casos que esperan a Sam». |

### Tesorería: corregido

Fuente: `supplier_bills` y `supplier_payments` guardan `currency` y `fx_rate`
(desde la SDD-0569 la tasa es obligatoria fuera de USD/USDT; la orden de pago
hereda la de su CxP, y el asiento se hace en USD funcional con esa tasa). El
conversor canónico `usdOrNull` / `sumarEnUsd` (`lib/shared/fx.ts`, SDD-0572) ya
calculaba `balanceUsd`, `porPagarUsd` y `vencidoUsd` en el servidor, pero la
pantalla mostraba los montos en moneda de operación con `$`.

| Lugar (antes) | Ahora |
|---|---|
| KPI «Por pagar» `kpis.porPagar` (sumaba VES + USD) | `kpis.porPagarUsd`; sub-texto «N sin tasa, fuera del total» |
| KPI «Vencido» `kpis.vencido` | `kpis.vencidoUsd` |
| KPI «Pagado en el mes» `kpis.pagadoMes` | nuevo `kpis.pagadoMesUsd` + `pagosMesSinTasa` |
| Fila de la cola CxP `fmtUsd(p.balance)` | `p.balanceUsd` |
| Tab Pagos: «Pagado (histórico)» y «Remesas a China» (sumaban VES/CNY como USD, en el navegador) | `paymentTotalsUsd()` en el servidor (`page.tsx`), con conteo de sin tasa |
| Tab Pagos: monto de cada orden `fmtUsd(p.amount)` | `p.amount_usd` (nuevo, calculado en `coercePayment`) |
| Drawer CxP: subtítulo y «Saldo a pagar» | `payable.balanceUsd` |
| Drawer CxP: «Total / pagado» | nuevos `payable.totalUsd` / `payable.paidUsd` |
| Drawer CxP: historial de pagos (`getBillHistory`) | `p.amount_usd` |

CNY y USDT pasan por el mismo conversor (USDT 1:1, CNY con su tasa guardada).

Archivos: `lib/studio/treasury/bill-queries.ts`,
`app/studio/(app)/tesoreria/{page.tsx,actions.ts}`,
`app/studio/(app)/tesoreria/_components/{TesoreriaClient.tsx,BillDrawer.tsx,monto-en-usd.ts}`.

## Casos que esperan a Sam (no se cambiaron)

1. **Órdenes de venta, facturas generadas por la OV** —
   `app/studio/(app)/ordenes-venta/_components/OvDrawer.tsx:436`. La RPC
   `sales_order_invoice_refs` (`supabase/migrations/0413_sales_order_invoice_facade.sql`)
   solo devuelve `total_amount`, sin moneda ni tasa. Propuesta: migración nueva
   que agregue `currency` y `fx_rate` (o `total_usd` ya convertido con
   `annual_billing_private.convertir_factura_anual_usd`) a la RPC, y mostrar el
   USD con «sin tasa» si falta. Requiere migración + OK nominal.
2. **Tesorería, documentos en VES/CNY sin tasa guardada** (CxP o órdenes viejas,
   anteriores a la SDD-0569). Ya no suman a los KPI (se cuentan «sin tasa, fuera
   del total»), pero su fila/drawer siguen mostrando el monto original con `$`
   (`monto-en-usd.ts:16`, fallback de `montoEnUsd`). Propuesta: mostrar «Sin
   tasa» en lugar de la cifra, o cargarles la tasa del día de emisión desde
   `fx_rates` con una corrección de datos autorizada.
3. **Tesorería, formularios que escriben montos en la moneda del documento** —
   `BillDrawer.tsx:416-438` (Registrar pago: «Monto a pagar (VES)» con el campo
   `NumericInput currency="USD"` y «quedan $X pendientes» en bolívares) y
   `BillDrawer.tsx:836` (Nueva CxP: total con prefijo USD aunque la moneda
   elegida sea VES/CNY). El pago se registra en la moneda de la CxP; pasar el
   formulario a dólares cambia lo que se escribe (pagos/montos). Propuesta:
   decidir si en VES se captura en bolívares sin `$` (prefijo de la moneda
   elegida) mostrando el equivalente USD debajo, o si la captura pasa a USD.
   Carril con revisión previa.

## Validación

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit -p .` | PASÓ (exit 0) |
| `eslint` sobre los archivos tocados y `app/studio/(app)/tesoreria` | PASÓ (exit 0) |
| `vitest` `lib/studio/treasury` + `app/studio/(app)/tesoreria` + `fechas-caracas-formularios` | PASÓ (9 archivos, 147 pruebas) |
| `vitest` ampliado: `lib/shared`, `lib/studio/{treasury,direccion,costing}`, `app/studio/(app)/{tesoreria,__tests__}`, `documentos-anulados-cobros-pagos`, `fechas-caracas-actions` | PASÓ (46 archivos, 1007 pruebas) |
| Mutante 1: `montoEnUsd` vuelve a mostrar el original (VES con `$`) | Las 3 pruebas de `TesoreriaClient.solo-dolares.test.tsx` FALLAN, como debe |
| Mutante 2: KPI «Pagado en el mes» y «Pagado (histórico)» vuelven a sumar la moneda de operación | 2 de 3 pruebas FALLAN, como debe |
| `pnpm verify` completo (build y gates) | NO EJECUTADO: el portón es el CI de la PR |
| `docs:check` / `sdd:check` | NO APLICA: no se tocaron docs ni specs |

Pruebas nuevas: `lib/studio/treasury/__tests__/solo-dolares.test.ts` (servidor:
`buildPayable`, `computeTreasuryKpis`, `paymentWithUsd`, `paymentTotalsUsd`) y
`app/studio/(app)/tesoreria/_components/TesoreriaClient.solo-dolares.test.tsx`
(pantalla armada con las funciones del servidor; CxP de 36.500 Bs a 36,5).

## Impacto documental

No se actualizó ningún documento canónico. Propuesta: anotar en la SDD-0687 un
apartado «Tesorería solo dólares» con la decisión de Sam del 2026-12-01 y los
tres casos pendientes, cuando Sam decida.

## Pendientes de esta tarea

- Decisiones de Sam sobre los tres casos de arriba.
- Revisión independiente (carril con revisión previa: toca montos y pagos).

## FUERA DE ALCANCE DETECTADO

- La decisión de Sam («solo dólares») difiere de lo que la PR #861 hizo en
  Facturación y Portal (facturas VES mostradas en bolívares). No se tocó; el
  Director debe confirmar con Sam si esas pantallas también pasan a solo dólares.
- `lib/studio/treasury/bill-queries.ts`: `TreasuryKpis.porPagar`, `vencido` y
  `pagadoMes` siguen existiendo como sumas en moneda mezclada. En Tesorería
  `vencido` solo decide si hay alerta (existencia, no monto); Dirección usa `porPagarUsd`/`vencidoUsd`. Podrían
  retirarse en otra tarea.
