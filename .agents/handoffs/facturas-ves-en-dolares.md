# Handoff · SDD-0687 §23 · Facturas VES en dólares, con su tasa (2026-12-01, noche)

- Owner: Worker (subagente del Director), sesión `worker-facturas-ves-en-dolares`.
- Worktree aislado del agente; rama `SoftAgentes/facturas-ves-en-dolares`, base `origin/main` 90a69ec60.
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`, enmienda §23 (reemplaza la §20 en lo que se muestra; sin número nuevo).
- Permisos del encargo: push de la rama propia y PR a `main`. Sin merge ni publicación.
- Carril: con revisión previa (toca montos de facturación, cobranza y Portal).

## OBJETIVO ORIGINAL

Decisión de Sam (2026-12-01, noche): las facturas en VES de Facturación
(Studio) y del Portal se ven «En dólares, con su tasa», con el `fx_rate`
guardado en cada factura. Revierte en lo visible la #861 (bolívares). Lo que no
tiene tasa: monto en su moneda con su símbolo y «Sin tasa», nunca con `$`, fuera
de los totales con aviso (regla de Tesorería, #866). Además (mensaje del
Director): registrar el principio de Sam en `project-rules.md`, citarlo en la
enmienda y listar en FUERA DE ALCANCE los reportes que muestran Bs o CNY sin
que se pidieran.

## INVENTARIO (lo que la #861 dejó en Bs y qué pasó)

| Superficie | Antes (#861) | Ahora |
|---|---|---|
| Facturación · lista (total, saldo) | `VES 5.220,00` | `$143,01` con la tasa de la factura; sin tasa `Bs. 5.220,00 · Sin tasa` (mismo formato que Tesorería) |
| Facturación · detalle (total, saldo, base, IVA, pagado, campo Saldo, líneas, recibos) | VES | USD con la tasa de la factura (recibos, con la tasa del recibo) |
| Facturación · KPI (YTD, por cobrar, vencido) | solo USD + «Aparte: VES …» | suma en USD con la tasa de cada factura; sin tasa aparte |
| Facturación · modal «Registrar cobro», toast, abono | VES | **sin cambio** (formulario en la moneda de la factura) |
| Facturación · drawer de creación, pagos reportados | VES | **sin cambio** (formularios) |
| Cobranzas · cola, drawer (saldo, total/pagado, recibos) | VES | USD con su tasa |
| Cobranzas · KPI (por cobrar, vencido, en promesa) | solo USD + aparte | USD con su tasa; sin tasa aparte |
| Cobranzas · abono parcial, «Identificar pago», aviso de reportes pendientes | VES | **sin cambio** (formularios) |
| Dashboard · «Saldo por cobrar» | solo USD + «aparte VES 5,2K» | USD con su tasa; sin tasa en el sub |
| Reportes · Facturado contra cobrado (por cobrar, vencido) | solo USD + aparte | USD con su tasa; sin tasa aparte |
| Studio · estado de cuenta del cliente (pantalla y PDF) | libro en la moneda dominante | libro en USD; aviso de las sin tasa |
| Portal · Mis facturas, Finanzas, Inicio Norte, Inicio simple | cada moneda en la suya | USD; sin tasa aparte, marcada, con aviso |
| Portal · lista de facturas (filas) | moneda de la factura | USD; sin tasa marcada |
| Portal · estado de cuenta y su PDF | moneda dominante | USD; aviso de las sin tasa |
| Portal · detalle de la factura | VES | USD con la tasa de la factura, con nota |
| PDF de la factura (Studio y Portal) y comprobante del Portal | VES | **sin cambio, para Sam** (documento emitido en VES) |

## COMPLETADO

- `lib/shared/montos-en-dolares.ts` (nuevo): `enDolares`, `fmtEnDolares`,
  `fmtDocEnDolares`, `sumarEnDolares`, `avisoSinTasa`, `fmtEnMonedaOriginal`.
  Se apoya en `usdOrNull`/`sumarEnUsd` de `lib/shared/fx.ts` y en `fmtUsd`/
  `fmtAmount` de `lib/shared/cifras.ts`; no repite la aritmética.
- `lib/portal/facturas-en-dolares.ts` (nuevo): `facturaEnDolares`/
  `facturasEnDolares` (se aplican al leer la lista del Portal y en
  `filasParaLedger`), `formatoDeFila`, `formatoEnDolares`, `AVISO_SIN_TASA`.
- `saldo-de-cuenta.ts`: una fila `sinTasa` nunca decide la moneda ni suma;
  va en `otrasMonedas` con `sinTasa: true` y se rotula «Sin tasa».
  `statement-ledger.ts`: el libro excluye las sin tasa, cuenta
  `facturasSinTasa` y trae `avisoFueraDelLibro` (Portal, su PDF y Studio).
- Studio: `invoiceKpis` y `computeCollectionKpis` suman con `sumarEnDolares`;
  `otrasMonedas` → `sinTasa`. `KpiSubOtrasMonedas` → `KpiSubSinTasa`.
  `montos-por-moneda.ts` queda solo con `fmtMontoEnMoneda` para formularios.
- Portal: la consulta de la lista suma `fx_rate` al `select` (sin migración;
  el detalle ya la leía). Inicio simple: una deuda solo sin tasa cuenta como
  «debe».
- `docs/engineering/project-rules.md`: sección «Dinero: todo el sistema en
  dólares» con la cita textual de Sam y la fecha.
- Spec 0687: §23 con la decisión y la cita; nota al inicio de la §20.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| `pnpm exec tsc --noEmit -p .` | PASÓ |
| `pnpm exec eslint --max-warnings=0` sobre los 41 TS/TSX tocados | PASÓ |
| `vitest run lib/shared app/studio/__tests__` (incluye `cifras-salida-contract`) | PASÓ (25 archivos, 614) |
| `vitest run app/studio/_components lib/studio app/studio` | 996 archivos verdes; 1 rojo: el mutante de `kpi-cifra-en-tinta-contract` anclado a `fmtMontoEnMoneda(balance, …)`; reanclado a la misma mutación sobre el texto nuevo → PASÓ (13/13) |
| `vitest run lib/shared lib/portal app/portal app/studio/(app)/clientes lib/studio/pdf app/studio/_components` | PASÓ (298 archivos, 4094 pruebas) |
| Tras traer `origin/main` 1da35936d (#866) y alinear «Sin tasa» al formato de Tesorería: `tsc`, `eslint` de lo tocado y `vitest run lib/shared lib/portal app/portal app/studio/(app)/{clientes,cobranzas,facturacion,reportes,tesoreria} app/studio/_components lib/studio/{pdf,dashboard,treasury}` + `invoice-queries` + `payment` | PASÓ (336 archivos, 4589 pruebas) |
| Mutante: la cifra vuelve a su moneda original (como #861) | 6 casos en rojo |
| Mutante: los KPI suman sin convertir | 12 casos en rojo |
| Mutante: el Portal no convierte al leer | 11 casos en rojo |
| `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check` | PASÓ |
| `pnpm verify` completo | NO EJECUTADO localmente (lo cubre el CI) |
| Smoke visual en navegador con una factura VES | NO EJECUTADO |

## COMMITS

Ver la rama; commits selectivos con co-autoría.

## PR / BRANCH

Rama `SoftAgentes/facturas-ves-en-dolares`; PR a `main` (carril con revisión previa).

## PENDIENTES DE ESTA TAREA

- Revisión independiente y CI verde en la cabeza exacta (los lanza el Director).
- Smoke visual con una factura VES con tasa y otra sin tasa en Facturación,
  Cobranzas, Dashboard, Reportes y Portal (lista, detalle, Inicio, estado de
  cuenta y su PDF).
- Decisión de Sam: el PDF de la factura VES (Studio y Portal) y el comprobante
  del Portal siguen en bolívares. ¿Se emiten en USD, en VES o con los dos?
- Decisión de Sam: los formularios que escriben en la moneda de la factura
  (registrar cobro, abono, identificar pago, crear la factura, revisar el pago
  reportado; en el Portal, «Reportar pago») siguen en VES. Hoy el detalle dice
  `$100,00` y el modal de cobro pide «Monto a cobrar (VES)».

## FUERA DE ALCANCE DETECTADO

- **Saldo por cliente en el Studio** (`ClientAccountHeader`, ficha del chat
  `FichaDtdView`, `SaldoPendienteContexto` en Conversaciones): agrupa por
  moneda desde la función SQL `client_outstanding`; pasarlo a USD con la tasa
  de cada factura pide cambiar esa función (migración). No se tocó.
- **Equivalente en Bs a la tasa del día (SDD-0629)** en el detalle de la
  factura y el saldo de Cobranzas del Studio, el recibo de cobranza, Mis
  facturas y el detalle del Portal: nadie lo pidió como reporte; con el
  principio de Sam («bolívares solo en reportes que se pidan o en la factura
  fiscal») queda para que Sam decida si se retira.
- **Financiero China** (cargos, notas de crédito, libro, conciliación,
  estado de cuenta del socio) y **Proveedores → Packing lists** muestran
  montos en CNY/RMB. Sin revisar si alguien los pidió así; con el principio
  de Sam deberían ir en USD con la tasa del documento salvo que sean reportes
  pedidos en yuanes.
- **Órdenes de venta** (`OvDrawer.tsx`): la RPC `sales_order_invoice_refs` no
  devuelve `currency` ni `fx_rate` (ya listado en #866; pide migración).
- **Fidelización `ReferralDrawer.tsx`** y adorno `NumericInput` para
  USDT/CNY: ya listados en el handoff de la #861.
- El CSV de Facturado contra cobrado no exporta por cobrar/vencido (de la #861).

## Impacto documental

- Actualizado: `docs/engineering/project-rules.md` (regla nueva, autorizada
  por Sam como regla el 2026-12-01) y `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §23.
- No aplica: BRAND, diseño, runbooks (no cambia el formato, cambia en qué
  moneda se muestra).

## HANDOFF AL DIRECTOR

Listo para revisión independiente; carril con revisión previa. Sin migraciones
ni interruptores. Al revisar, mirar sobre todo: (1) `monedaDominante` con filas
`sinTasa` (nunca deciden la moneda; si todas lo están, USD en 0); (2) que el
Portal convierte una sola vez, en `listMyInvoicesForPrincipal`, y que el PDF
del estado de cuenta hereda eso; (3) la lista de formularios que se quedaron
en la moneda de la factura.

## Tras la revisión (APPROVED en 7be8fdb52) y la entrada de la #868

- Merge normal de `origin/main` 8c8289d4d (#868, con su §21 de Órdenes de
  venta). Conflicto solo al final de la spec 0687: se conservan las dos; la
  §21 es la de la #868 y este apartado pasa a **§23** (la §22 es de la #869).
  Renumeración mecánica de «§21» a «§23» en código, pruebas, `project-rules.md`
  y este handoff; las menciones de la §21 de la #868 no se tocaron.
- Arreglo de la revisión en `app/portal/(app)/facturas/[code]/page.tsx`: la
  nota de conversión con tasa solo para VES y CNY (`necesitaTasa`); USDT dice
  «Factura emitida en USDT. Los montos están en dólares, 1:1.» y nunca
  «tasa (—)»; USD sin nota. Pruebas nuevas en `page.test.tsx`; el mutante
  (nota para todo lo que no es USD) las pone en rojo.
- Choque semántico con la #868 (sin conflicto de texto): `monto-factura-ov.ts`
  importa `monedaDe` de `lib/studio/montos-por-moneda.ts`, que esta rama había
  quitado. Se restituye `monedaDe` igual que antes, dentro del merge.
- Validación tras el merge: `tsc` PASÓ; `eslint` de lo tocado PASÓ;
  `docs:check` y `sdd:check` PASÓ; vitest de lib/shared, lib/portal,
  app/portal, Clientes, Cobranzas, Facturación, Reportes, Tesorería, Órdenes
  de venta, sales-orders, PDF, Dashboard, `invoice-queries`, `payment`, la
  prueba PGlite de la 0575 y `app/studio/_components`: PASÓ (335 archivos,
  4552 pruebas).

## Tras la entrada de la #869 (§22) y la #874 (§21.1) — 2026-12-02

- Merge normal de `origin/main` 2f9e8e5eb. Conflicto solo al final de la spec
  0687; orden final: §21, §21.1, §22 y §23 (esta). El texto de las otras no
  cambia (el diff contra `main` no quita ninguna línea).
- Choques de código sin marcar: ninguno. La #869 amplía `NumericInput`
  (CNY, USDT), `monto-en-usd.ts`, `fx-rates.ts` y Tesorería; nada de eso usa lo
  que esta rama cambió. Órdenes de venta sigue usando `monedaDe`, restituida.
- Validación: `tsc` PASÓ; `eslint` de lo tocado por esta rama y por la
  #869/#874 PASÓ; `docs:check` y `sdd:check` PASÓ; vitest de lib/shared,
  lib/portal, app/portal, Tesorería (pantalla y lib), `fx-rates`, Clientes,
  Cobranzas, Facturación, Reportes, Órdenes de venta, sales-orders, PDF,
  Dashboard, `invoice-queries`, `payment`, `orders-relations-batch` y
  `app/studio/_components`: PASÓ (343 archivos, 4719 pruebas);
  `avisos-finanzas-contract` PASÓ (8).
