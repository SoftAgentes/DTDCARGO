# Handoff — SDD-0739 — Gastos con CxP y bancos (Fase 1)

- Owner: Worker (Orca task_2aef55a32b4e)
- Sesión: orca_session_id:b71c1417-26c2-4d21-a6f5-cf4f7f5c62f5
- Worktree: `C:\Users\hailu\Desktop\Developer\DTD-worktrees\gastos-bills-bancos-0739`
- Rama: `codex/gastos-bills-bancos-0739` (desde `origin/main` b86d05fd2)
- SDD: `docs/specs/0739-gastos-bills-bancos/spec.md`
- Versión diaria de esta tarea: `2026.12.22.5` en `docs/actualizaciones/2026-12-22.json` (conserva .1 #933, .2 #936, .3 #934 y .4 #937)
- Migración: `supabase/migrations/0604_gastos_bills_bancos_0739.sql` (**aplicada en producción** el 2026-12-23T01:24:13Z con OK nominal de Sam; sellada y retirada de la espera)
- PR: https://github.com/SoftAgentes/DTDCARGO/pull/938 (base main, sin fusionar)
- Commits: `f40bb64b9` feat(studio): SDD-0739 gastos con CxP y bancos; merge de `origin/main` 8c3970d5d; `ce2f1b4e7` docs(studio): SDD-0739 registrar PR 938 y validación; merge de `origin/main` actualizado `251a4f7f6` (incluye #935 `b0d988eb9`); `2046b6547` fix(studio): SDD-0739 corrige hallazgos de revisión; `eb96926c5` docs(studio): SDD-0739 registrar correcciones en handoff; `9dd174f59` fix(studio): SDD-0739 exclusividad cliente-proveedor y cliente al editar; integración de `origin/main` `1eed884c2` (#937) con versión diaria `2026.12.22.5` (commit de cierre en la rama)

## Objetivo original

Implementar la Fase 1 del rediseño de Gastos (SDD-0739): liquidación `paid` /
`bill_created` / `bill_linked`, cuenta de salida validada y posteo por banco,
alta atómica de CxP desde gasto, vínculo a CxP abierta sin tocar total ni
asiento, edición/anulación protegidas, cruce de libro-control, PartyCombobox
de clientes/proveedores y migración versionada sin aplicar.

## Completado

- Migración 0604: columnas aditivas en `expenses` (`supplier_id`,
  `supplier_bill_id`, `billing_mode`, `bank_account_id`), `supplier_bills.expense_id`
  con único parcial, CHECK de 0580 relajado para dimensión de contenedor,
  triggers de banco y coherencia, RPC atómica
  `create_expense_with_supplier_bill_0739` (solo accounting/admin, moneda/fx
  del gasto, fechas Caracas, categoría Costing) y `void_expense_governed`
  actualizado (bill_linked desvincula; bill_created anula gasto+CxP+asientos
  si no hay pagos, rechaza con 55000 si los hay).
- Posteo: `postExpenseJournalEntry` no asienta en `bill_created`/`bill_linked`;
  `bank_account_id` manda el haber y valida Banco/Caja (1.1.1%/Bank) o
  Tarjeta (2.1.2%/Credit Card); `method` queda como fallback de filas
  viejas/móvil.
- Acciones de Gastos: alta atómica vía RPC para `bill_created` (falla cerrada y
  limpia recibo); `bill_linked` valida CxP viva/abierta/mismo proveedor/moneda
  y saldo sin tocar la CxP; `paid` valida banco y lo pasa al posteo; edición
  bloquea campos sensibles con CxP viva (acción + trigger); listas de CxP
  abiertas solo accounting/admin; `searchSuppliersAction` con campos mínimos.
- Libro-control: gasto con `supplier_bill_id` y CxP con asiento vivo deja de
  aparecer como «Sin asiento».
- UI: `PartyCombobox` (2 columnas Clientes | Proveedores, badge de tipo,
  teclado/ARIA, selección excluyente); `ExpenseDrawer` con bloque de
  liquidación, cuenta de salida agrupada Bancos y caja / Tarjetas de crédito
  (sin saldos) y oculta en modos con CxP; `page.tsx` carga cuentas/rol sin
  exponer saldos.
- Documentación: spec 0739, `docs/specs/README.md` regenerado, handoff y
  entrada diaria `2026.12.22.5`.

## Correcciones de la revisión independiente

Se corrigieron los seis bloqueos en la misma rama/PR, sin fusionar ni aplicar
la 0604:

1. Móvil (`app/m/erp/actions.ts`): lee `billing_mode`/`supplier_bill_id` con
   fallback `42703`, bloquea cambios sensibles con CxP viva y solo
   anula/repostea si corresponde; pasa `billingMode`/`supplierBillId` al
   posteo. Pruebas nuevas en `app/m/erp/__tests__/gastos-settlement-0739.test.ts`.
2. Idempotencia: `expenses.request_ref` único por tenant, advisory lock en la
   RPC, reintento que devuelve el mismo gasto/CxP y limpieza de recibo nuevo;
   la UI manda `request_ref` estable. PGlite prueba reintento, doble submit
   concurrente y backstop del índice único.
3. Posteo atómico: la RPC crea asiento DR gasto / CR 2.1.1 y puntero
   `journal_entry_id` dentro de la misma transacción; se eliminó el posteo
   externo de la acción. PGlite prueba fallo en asiento y fallo en gasto sin
   dejar filas a medias; la acción ya no llama `postBillJournalEntry`.
4. Bloqueo con CxP viva ampliado a `scope`, `shipment_id`, contenedor y
   cliente en acción web, móvil, trigger SQL y UI (drawer deshabilita embarque,
   contenedor, cliente y liquidación). Pruebas de acción, PGlite y drawer.
5. `expense_client_id` se persiste en `shipment`/`external` (CHECK 0580
   relajado y trigger de cliente mismo tenant), exclusión mutua cliente↔proveedor
   en validación/UI y pruebas de persistencia y cambio.
6. `0604_gastos_bills_bancos_0739` declarada en `pendingBelowCutoff` y sus
   símbolos en `pending-migration-symbol-declarations.json`; el gate
   `check-pending-migration-symbols` queda en 0 rojo (1 amarillo declarado).

También se incorporó `origin/main` actualizado con la PR #935
(`b0d988eb9aea71bf598c286851aa9c23169d819c`) mediante merge, sin descartar
cambios de otras PR.

## Integración de origin/main y versionado diario

Se integró `origin/main` `1eed884c20e85103a6ac82ff15c58e6ce9f223fe` (#937) con
merge sin cambios funcionales de 0739. Conflictos reales resueltos: entrada
diaria `docs/actualizaciones/2026-12-22.json` y prueba
`lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`. Se conservaron
.1 (#933), .2 (#936), .3 (#934) y .4 (#937); la entrada de SDD-0739/#938 se
movió a `2026.12.22.5`. Se actualizaron las pruebas de menú y sección con
localizadores fuertes por fila para la nueva versión, y se regeneró
`docs/specs/README.md` con `pnpm docs:index`.

## Segunda re-revisión (punto 5)

Se corrigieron los dos defectos reportados en la re-revisión, sin incorporar
`origin/main` en esta ronda y sin aplicar 0604:

1. **Exclusión cliente↔proveedor en base y RPC:** nueva constraint
   `expenses_party_exclusive_check`, trigger `EXPENSE_PARTY_EXCLUSIVE` para
   cualquier modo (y modos CxP sin cliente) y validación en la RPC de
   `bill_created`. La fixture inválida que creaba un `bill_created` con cliente
   se reemplazó por pruebas negativas SQL/RPC/aplicación y persistencia
   separada de cliente o proveedor.
2. **Edición no borra el cliente:** `listTenantExpenses` incluye
   `expense_client_id` y `expense_consolidation_id` en `shipment`/`external`
   (si 0580 está disponible), `ExpenseDrawer` mantiene el hidden con el id y
   `updateExpenseAction` conserva el cliente guardado si el campo no viene,
   lo limpia si viene vacío y rechaza cliente + proveedor efectivos. Pruebas
   nuevas en `expense-queries-client-0739.test.ts`, acciones y drawer.

## Aplicación a producción y retiro de espera

La 0604 se aplicó en producción (`dtd-cargo`, servidor propio) el
2026-12-23T01:24:13Z con el runbook vigente, sobre la cabeza
`5926e0f0addd5152b8342579110254581ba6f635`, OK nominal literal de Sam
(«AUTRIZO»), `version` de ledger `20261223012413`, md5
`36310f6da949faf17b33e5584c749a1c`, bytes `36883`, sha256
`ba84486c8a81742ad0a687fedbb46759f9b095503fa5dfd5ba39014b827550d2`, 590 filas
en el ledger (una sola de 0604). Evidencia en
`/srv/ops/evidencias/apply-0604-dtd-cargo-20261223T012412Z`; respaldo previo
verificado en `/srv/backups/pre-migracion/0604-20261223T012246Z/`.

Cierre del runbook: `retirar-espera.mjs 0604_gastos_bills_bancos_0739 --md5
36310f6da949faf17b33e5584c749a1c` quitó la espera de
`pendingBelowCutoff` y las declaraciones de
`pending-migration-symbol-declarations.json`, y selló la 0604 en
`supabase/migrations.lock.json` (`ledger` 2026-12-23, forma exacta).
`revisarAMano` quedó vacío: ninguna prueba afirmaba la espera.

## Validación

- Pruebas nuevas: `lib/studio/expense-settlement.test.ts`,
  `lib/studio/accounting/__tests__/expense-posting-0739.test.ts`,
  `app/studio/(app)/gastos/__tests__/settlement-actions.test.ts`,
  `app/studio/_components/ui/PartyCombobox.test.tsx`,
  `lib/studio/accounting/__tests__/libro-control-0739.test.ts`,
  `lib/studio/__tests__/expense-bill-actions.test.ts`,
  `lib/studio/__tests__/gastos-bills-bancos-0739.migration.test.ts`,
  `app/studio/(app)/gastos/_components/ExpenseDrawer.liquidacion.test.tsx`.
- Resultados reales (aplicación de 0604 y retiro de espera):
  - `node infra/ops/migraciones/retirar-espera.mjs 0604_gastos_bills_bancos_0739 --md5 36310f6da949faf17b33e5584c749a1c`: **PASÓ** (espera retirada, 1 declaración quitada, 0 esperas restantes, 0 pruebas a mano, sello creado).
  - `node scripts/migrations-lock.mjs`: **PASÓ** (578 selladas, la mayor 0604; 0 esperas sin sellar; 0 nuevas sin sellar).
  - `node scripts/check-pending-migration-symbols.mjs`: **PASÓ** (0 rojo, 0 amarillo).
  - `pnpm docs:check`: **PASÓ** (721 specs); `pnpm sdd:check`: **PASÓ** (sin números repetidos).
  - `node --test scripts/tests/migrations-lock.node.mjs`: **PASÓ** (23/23).
  - `pnpm vitest run infra/ops/tests/migraciones.test.mjs`: **PASÓ** (31/31).
  - Migración 0604 en PGlite: **PASÓ** (12/12).
  - `git diff --check`: **PASÓ**; `pnpm verify` completo: **NO EJECUTADO**.
  - 0604 **APLICADA** en producción y sellada; falta el merge/publicación del Director.
- Resultados reales (integración de origin/main #937 y versión .5):
  - Pruebas focales/anteriores + actualizaciones/menú/sección (52 archivos): **PASÓ** (1084/1084).
  - Migración 0604 en PGlite (12 casos): **PASÓ** (12/12, incluida en la corrida).
  - ESLint de archivos tocados: **PASÓ**; `pnpm typecheck`: **PASÓ**.
  - `pnpm docs:index` / `pnpm docs:check`: **PASÓ** (721 specs).
  - `pnpm sdd:check`: **PASÓ**.
  - `node scripts/check-pending-migration-symbols.mjs`: **PASÓ** (0 rojo, 1 amarillo declarado, con sitios nuevos de Reportes declarados).
  - `node scripts/migrations-lock.mjs verificar`: **PASÓ** (1 espera sin sellar: 0604).
  - `git diff --check`: **PASÓ**; `pnpm verify` completo: **NO EJECUTADO**.
  - 0604 sigue pendiente en `pendingBelowCutoff` y **NO APLICADA**; sin cambios funcionales de 0739 en este merge.
- Resultados reales (re-revisión punto 5):
  - Pruebas focales y anteriores de estas rutas (24 archivos): **PASÓ** (498/498).
  - Migración 0604 en PGlite (12 casos, con negativos de exclusión y persistencia separada): **PASÓ** (12/12).
  - Suite amplia de rutas relacionadas (50 archivos): **PASÓ** (1077/1077).
  - ESLint de archivos tocados: **PASÓ** (exit 0).
  - `pnpm typecheck`: **PASÓ**.
  - `pnpm docs:check` / `pnpm sdd:check`: **PASÓ** (719 specs / sin choques).
  - `node scripts/check-pending-migration-symbols.mjs`: **PASÓ** (0 rojo, 1 amarillo declarado).
  - `node scripts/migrations-lock.mjs verificar`: **PASÓ** (1 espera sin sellar: 0604).
  - `git diff --check`: **PASÓ**.
  - `pnpm verify` completo: **NO EJECUTADO** (fuera del encargo).
  - Migración 0604: **NO APLICADA**.
- Resultados reales (segunda ronda, correcciones de la revisión anterior):
  - Pruebas nuevas + relacionadas (gastos/móvil/accounting/treasury/actualizaciones, 49 archivos): **PASÓ** (1070/1070).
  - Migración 0604 en PGlite (12 casos, incluida concurrencia/reintento y fallos atómicos): **PASÓ** (12/12).
  - ESLint y `pnpm typecheck`: **PASÓ**.
  - `pnpm docs:check` / `pnpm sdd:check`: **PASÓ**.
  - `git diff --check`: **PASÓ**; `pnpm verify` completo: **NO EJECUTADO**.
  - Migración 0604: **NO APLICADA**.
- Resultados primera ronda (histórico): pruebas 45 archivos/859 tests, migración 8/8, eslint/typecheck/docs/sdd en verde.

## Pendientes de esta tarea

- Fusión de la PR 938 y publicación: a cargo del Director (la 0604 ya está
  aplicada, sellada y retirada de la espera; CI en la cabeza final pendiente).
- Convertir un gasto `paid` existente a CxP al editar (Fase 1 pide anular y
  volver a crear).

## FUERA DE ALCANCE DETECTADO

- La tabla de Gastos no rediseña columnas/acciones de Fase 2 (solo el drawer y
  las acciones de servidor descritas en la spec).
- Cambios de tasas/fx de una CxP existente o recálculo al vincular: explícitamente
  fuera (se copia la moneda/fx del gasto en `bill_created`).
- No se aplicó la migración en las rondas previas; la aplicación en producción
  se hizo en la tarea de cierre posterior (ver «Aplicación a producción y retiro
  de espera»).
