# Handoff · OV: facturas en dólares con su tasa (migración 0575) · 2026-12-01

> **Migración preparada, NO aplicada; requiere OK nominal de Sam.**
> Ni producción ni ninguna base compartida se tocaron.

- Owner: Worker (subagente), sesión `worker-ov-facturas-en-dolares`.
- Worktree aislado del agente; rama `SoftAgentes/ov-facturas-en-dolares`, base `origin/main` 90a69ec60.
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`, addendum §21 (sin número de SDD nuevo).
- Migración: **0575** (`0575_ov_facturas_moneda_y_tasa.sql`).
- Permisos del encargo: push de la rama propia y PR a `main` con el prefijo
  «[ESPERA OK NOMINAL]». Sin merge, sin publicación, sin aplicar migraciones.
- Carril: con revisión previa (migración y montos de facturación).

## OBJETIVO ORIGINAL

El drawer de Órdenes de venta (`OvDrawer.tsx`) listaba las facturas con
`fmtUsd(inv.total_amount)`; la RPC `sales_order_invoice_refs` (0413) no
devolvía moneda ni tasa, así que una factura VES salía con `$`. Decisión de Sam
(2026-12-01): «Sí, prepárala» a una migración pequeña que devuelva moneda y
tasa para mostrarla en dólares. Aplicarla pide su OK nominal aparte.

## Numeración

- Última en `main`: 0572. La 0573 es de la F18
  (`0573_facturacion_pagina_y_conteos.sql`, ramas `SoftAgentes/f9-*-0688`).
- La **0574 tampoco está libre**: `0574_soporte_casos.sql` vive en
  `origin/codex/0719-b-base` (y en `refs/dtd/respaldo/0719-c-wip`).
- Revisadas todas las refs remotas (`refs/remotes/origin/*` y `refs/dtd/*`) y
  los worktrees locales con archivos sin commit: ninguna 0575. Se usó **0575**.
- `pnpm sdd:check`: sin números repetidos. No se corrió `pnpm sdd:next`.

## COMPLETADO

- `supabase/migrations/0575_ov_facturas_moneda_y_tasa.sql`: `drop function`
  (sin cascade) + `create` de `sales_order_invoice_refs(uuid[])` con la misma
  firma de entrada, SECURITY DEFINER, `search_path = ''`, nombres calificados,
  filtro de tenant y soft-delete (orden y factura), permiso efectivo de
  `sales-orders` con overrides, tope de 500 y los mismos grants (revoke a
  public/anon/authenticated, execute a authenticated). Solo agrega
  `currency text` y `fx_rate numeric` AL FINAL del retorno. Preflight: exige la
  forma exacta de la 0413 e `invoices.currency`/`fx_rate`. Postflight: forma,
  SECURITY DEFINER, `search_path` vacío y ACL. `lock_timeout` 5 s y
  `statement_timeout` 60 s antes del primer DDL.
- Por qué moneda y tasa y no un `total_usd` en SQL: la conversión sigue en el
  conversor canónico de la app (`usdOrNull`, SDD-0572), con una sola regla de
  redondeo, y la pantalla necesita la moneda para mostrar «Sin tasa» con el
  monto original. Es además el cambio más chico de la RPC.
- `supabase/migrations-baseline.json`: espera de la 0575 en
  `pendingBelowCutoff` (motivo, migrate-first, contrato, desarme, OK nominal).
- Pantalla: `lib/studio/sales-orders/monto-factura-ov.ts` (regla pura) y
  `app/studio/(app)/ordenes-venta/_components/MontoFacturaOv.tsx` (pinta).
  USD: `$1.234,50`. VES/CNY con tasa: `$100,00` y debajo
  `VES 3.650,00 · tasa 36,5000`. USDT: 1:1, debajo `USDT 250,00`. Sin tasa:
  `VES 5.220,00` y la etiqueta «Sin tasa», nunca `$`. La columna del monto
  pasó de `110px` a `auto` para que quepa la línea de la tasa.
- `lib/studio/sales-orders/queries.ts`: `SalesOrderInvoiceRef` trae
  `currency` y `fx_rate` (null si faltan; una tasa 0 o vacía es null).
- Degradación antes de aplicar: la RPC vieja no trae `currency`, la fila se ve
  como USD, igual que hoy. Sin error.
- Spec 0687 §21 con la decisión textual de Sam y la allowlist.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| Contrato 0575 en PGlite (`ov-facturas-moneda-y-tasa.pglite.test.ts`): verde 21 aserciones, control rojo sin la 0575, 10 mutantes de la migración | PASÓ (12/12) |
| Mutantes de pantalla (drawer de `main`, helper sin conversión, sin tasa con `$`, mapeo sin moneda, tasa 0 como tasa) | PASÓ: los 5 mueren; restaurado verde |
| `vitest` de lo tocado (helper, componente, batch de la RPC, módulo OV) | PASÓ |
| `vitest` de las 37 suites que leen la baseline o la RPC | PASÓ (1152) |
| `vitest` de los tests de los gates (`check-pending-migration-symbols`, `check-migrations-applied`) | PASÓ (67) |
| `tsc --noEmit -p .` | PASÓ |
| `eslint --max-warnings=0` sobre los archivos TS tocados | PASÓ |
| `check-pending-migration-symbols` | PASÓ: 0 ROJO · 0 AMARILLO (la RPC ya existía) |
| `migrations-lock` | PASÓ: 1 espera sin sellar (0575), 0 nuevas sin sellar |
| `pnpm sdd:check` | PASÓ |
| `pnpm docs:check` | PASÓ |
| `pnpm governance:check` | PASÓ |
| `run-sql-tests.mjs` (contrato en Postgres de Docker) | NO DISPONIBLE: sin Docker en esta PC; lo corre el job «Contratos SQL» del CI |
| `check-schema-rebuild` | NO EJECUTADO (requiere Docker) |
| `check-migrations-applied` | NO DISPONIBLE: worktree sin `.env.local` (SKIP); además daría la 0575 como pendiente, que es lo esperado |
| `pnpm verify` completo | NO EJECUTADO (fuera del encargo; el portón es el CI) |

## COMMITS

- `feat(db): SDD-0687 — 0575, facturas de la OV con moneda y tasa (preparada, sin aplicar)`
- `feat(studio): SDD-0687 — facturas de la OV en dólares con su tasa`
- `docs: SDD-0687 §21 — addendum OV y handoff`

## PR / BRANCH

Rama `SoftAgentes/ov-facturas-en-dolares`; PR a `main` con prefijo
«[ESPERA OK NOMINAL]». No se fusiona.

## PENDIENTES DE ESTA TAREA

- Revisión independiente y CI verde en la cabeza exacta (los lanza el Director).
- **OK nominal de Sam** para aplicar `0575_ov_facturas_moneda_y_tasa` en el
  servidor propio, de a una, con el runbook
  (`docs/runbooks/aplicar-migraciones-prod.md`): paquete con `preparar.mjs`
  desde la cabeza final (`--sdd 0687`), lectura previa, aplicar, verificar.
  Orden migrate-first: aplicar ANTES de publicar la web con esta PR. Después,
  `retirar-espera.mjs` para sacar la espera y sellar el archivo.
- Smoke visual en el drawer de una OV con factura VES con tasa, VES sin tasa y
  USD (no se hizo en navegador).

## FUERA DE ALCANCE DETECTADO

- La §20 dejó otros `$` sin mirar la moneda: Fidelización `ReferralDrawer.tsx`,
  Tesorería `BillDrawer.tsx`/`TesoreriaClient.tsx`, `SaldoPendienteContexto.tsx`
  y el adorno de `NumericInput` para USDT/CNY. No se tocaron.

## Impacto documental

- Actualizado: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §21.
- No aplica: runbooks (el de migraciones ya cubre el procedimiento), BRAND y
  diseño (no cambia el formato de cifras, solo qué moneda se muestra).

## Cierre tras la aplicación (2026-12-02)

- Rama de cierre `SoftAgentes/cierre-0575` desde `origin/main` 8c8289d4d;
  sesión `worker-cierre-0575`.
- **OK literal de Sam:** «OK nominal: aplica la 0575 (Recomendado)».
- **Aplicada** por el Director: COMMIT 2026-12-02 03:00:28Z, con su fila del
  ledger. Verificación PASÓ: una fila, md5 `81bbd0116605635657672977d9735c96`,
  6726 bytes, cuerpos vivos iguales.
- **Evidencia:** `/srv/ops/evidencias/apply-0575-dtd-cargo-20261202T030027Z`.
- **Merge de la #868:** `8c8289d4d`, 2026-12-02 03:00:34Z.
- `retirar-espera.mjs 0575_ov_facturas_moneda_y_tasa --md5 81bbd011…`: exit 0,
  espera retirada, 0 declaraciones de símbolos, sellada (sha256
  `729abdd1e1e8db81c0b7b1df8b17aa3587c6b02f775f76bd1a0e936e5dde8e4d`, 6726
  bytes), `revisarAMano` vacío. El md5 local del archivo coincide.
- `migrations-lock.mjs`: exit 0 (557 selladas, la mayor 0575; 0 esperas).
- Ninguna prueba afirmaba la espera. Se reescribieron a lo vigente los
  comentarios de `monto-factura-ov.ts` y `queries.ts` y dos nombres/comentarios
  de prueba que decían «antes de la 0575». El `.sql` no se tocó.
- Pendiente de la tarea original que sigue abierto: smoke visual del drawer.
