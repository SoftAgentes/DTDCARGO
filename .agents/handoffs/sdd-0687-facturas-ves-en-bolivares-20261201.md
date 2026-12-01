# Handoff · SDD-0687 §20 · Facturas en bolívares, sin `$` ni sumas mezcladas (2026-12-01)

- Owner: Worker (subagente del Director), sesión `worker-facturas-ves`.
- Worktree aislado del agente; rama `SoftAgentes/facturas-ves-en-bolivares`, base `origin/main` 21f9618f4.
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`, enmienda §20 (no se reservó número nuevo).
- Permisos del encargo: push de la rama propia y PR a `main`. Sin merge ni publicación.
- Carril: con revisión previa (toca montos de facturación y cobranza).

## OBJETIVO ORIGINAL

Decisión de Sam (2026-12-01): «lo arreglas después, pero no puede ir con signo
de dólar, tiene que ir en bolívares». Una factura VES se mostraba con `$` en
Facturación y Cobranzas y se sumaba a los KPI en dólares; el Portal mostraba
solo la moneda dominante cuando había facturas en USD y VES.

## COMPLETADO

Solo presentación y agregación en pantalla. No cambian cálculos guardados,
migraciones, RLS, payloads, `lib/shared/cifras.ts` ni `lib/money.ts`.

- `lib/studio/montos-por-moneda.ts` (nuevo): `fmtMontoEnMoneda` (`$1.234,50` en
  USD; `VES 5.220,00`, `CNY 300,00` en las demás, el prefijo que ya usaban el
  Portal y el estado de cuenta), suma por moneda y el texto «Aparte: VES 5.220».
- `app/studio/_components/KpiSubOtrasMonedas.tsx` (nuevo): sub-texto del KPI
  con las otras monedas.
- Facturación: lista, detalle, drawer de creación, modal de cobro y reportes de
  pago del Portal en la moneda de la factura. KPI «Facturado YTD», «Por
  cobrar» y «Vencido» solo USD (`invoiceKpis`), VES aparte. El adorno del campo
  de monto dice `Bs.` en una factura VES.
- Cobranzas: cola, drawer (saldo, total/pagado, recibos, abono parcial,
  promesa), «Identificar pago» y aviso de reportes pendientes en su moneda
  (antes `VES $5.220,00`). KPI «Por cobrar», «Vencido» y «En promesa» solo
  USD, VES aparte. La tasa de cobro se calcula sobre `balanceUsd` (tasa de cada
  factura, SDD-0572) en vez de la suma mezclada.
- Dashboard: «Saldo por cobrar» solo USD; sub «aparte VES 5,2K».
- Reportes → Facturado contra cobrado: «Por cobrar»/«Vencido» solo USD con
  otras monedas aparte; con solo VES ya no dice «sin facturación».
- Portal: `resumenDeCuenta` trae `otrasMonedas`; Mis facturas y Finanzas
  muestran cada moneda en su KPI (dominante grande, las demás debajo); Inicio
  Norte (tarjetas y tarjeta de saldo) e Inicio simple («VES 5.220,00 y USD
  1.000,00») también. Nota nueva: «Tienes facturas en más de una moneda: cada
  monto va en la suya y no se suman entre sí.»

Decisiones tomadas:

1. Prefijo: `VES 5.220,00` (código de moneda), el que ya usaban el Portal y
   el estado de cuenta del cliente en el Studio; así la misma factura se ve
   igual en los dos. USD sigue con `$` en el Studio y `USD` en el Portal, como
   estaban.
2. Las otras monedas van como sub-texto del KPI, sin convertir.
3. Tasa de cobro sobre saldos normalizados con la tasa de cada factura.
4. Dirección no cambia: ya usa `porCobrarUsd` normalizado (SDD-0572).

## VALIDACIÓN

- Pruebas nuevas en rojo con el código viejo: PASÓ (17 casos fallan al cambiar
  los 10 fuentes principales por los de `main`; restaurados después).
- Enfocadas (Facturación, Cobranzas, Dashboard, Reportes, Portal, saldo de
  cuenta, inicio simple): PASÓ.
- `pnpm exec vitest run app/studio app/portal lib/studio lib/portal`: primera
  corrida 1147 archivos verdes, 2 en rojo (3 casos): dos mutantes de
  `kpi-cifra-en-tinta-contract.test.tsx` anclados al texto viejo
  (`{fmtUsd(balance)}` y `status={kpis.vencido > 0 ?`), reanclados a la misma
  mutación sobre el texto nuevo → PASÓ (13/13); y un timeout de 20 s de
  `correo-comprobacion.test.ts` bajo carga, que sola pasa 29/29 en 3 s (no
  toca nada de esta tarea).
- `pnpm exec eslint --max-warnings=0` sobre los archivos TS tocados: PASÓ.
- `pnpm exec tsc --noEmit -p .`: PASÓ.
- `pnpm docs:check`: PASÓ. `pnpm sdd:check`: PASÓ (sin números repetidos).
- `pnpm verify`: NO EJECUTADO (fuera del encargo).

## COMMITS

Ver la rama; commits selectivos con co-autoría.

## PR / BRANCH

Rama `SoftAgentes/facturas-ves-en-bolivares`; PR a `main` (carril con revisión previa).

## Corrección tras la revisión del Director (#861 en 7896eb131)

- Tasa de cobro: con casos abiertos y todos sin tasa salía 100 % y «Meta
  cumplida». Ahora es `null`, la tarjeta dice «—» y avisa «N sin tasa» (también
  cuando la tasa es parcial). Pruebas: USD vencida 1000 + VES al día 3650 a
  36,5 → 9 % (la suma mezclada daba 78 %, solo USD 0 %), el caso `null` y la
  tarjeta sin «Meta cumplida».
- Se trajo `origin/main` 498f7db9a por merge (sin conflicto; #860 aún no
  estaba en main).
- Validación de la corrección: cobranzas + payment 94/94 PASÓ;
  `vitest run app/studio lib/studio` 993 archivos verdes y 2 casos en rojo por
  timeout bajo carga (`kpi-cifra-en-tinta-contract` y `comercial-csv`), que
  solos pasan (13/13 y verde); eslint, tsc y docs:check PASÓ.

## PENDIENTES DE ESTA TAREA

- Revisión independiente y CI verde en la cabeza exacta (los lanza el Director).
- Smoke visual con una factura VES real o de prueba en Facturación, Cobranzas
  y Portal (no se hizo en navegador).

## FUERA DE ALCANCE DETECTADO

- Fidelización `ReferralDrawer.tsx`: «saldo $X VES» (fmtUsd con el código detrás).
- Órdenes de venta `OvDrawer.tsx`: total de factura con `fmtUsd` sin mirar la moneda.
- Tesorería (CxP): `BillDrawer.tsx` y `TesoreriaClient.tsx` muestran saldos de
  facturas de proveedor con `$` sin mirar su moneda; no se revisó si los KPI
  de CxP mezclan.
- Conversaciones/ficha del chat: `SaldoPendienteContexto.tsx` usa `outstanding`
  de otro origen; no se revisó su moneda.
- Adorno de los campos de monto para USDT/CNY: `NumericInput` solo conoce
  USD/EUR/VES, así que en esas monedas el adorno sigue siendo `$` (el rótulo sí
  dice la moneda).
- El CSV de Facturado contra cobrado no exporta por cobrar/vencido; con solo
  facturas VES vivas y sin movimientos del período devuelve vacío.

## Impacto documental

- Actualizado: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §20.
- No aplica: runbooks, BRAND, diseño (no cambia el formato, solo qué moneda se muestra).

## HANDOFF AL DIRECTOR

Listo para revisión independiente. Es carril con revisión previa. No hay
migraciones ni interruptores. Al revisar, comprobar sobre todo el cambio de
`InvoiceKpis` y `CollectionKpis` (ahora solo USD + `otrasMonedas`) y que
Reportes, que reusa `invoiceKpis`, dice lo mismo que Facturación.
