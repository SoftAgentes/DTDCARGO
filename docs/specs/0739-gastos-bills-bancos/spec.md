---
sdd: "0739"
title: "Gastos con CxP y bancos (Fase 1)"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-22
updated: 2026-12-22
supersedes: null
superseded_by: null
related: ["0039", "0243", "0044", "0569", "0580", "0624", "0738"]
confidencialidad: interno
---

# SDD-0739 - Gastos con CxP y bancos (Fase 1)

> Rediseño de Gastos en su Fase 1: el gasto deja de duplicar contabilidad
> cuando el costo va a una CxP y la cuenta de salida (banco, caja o tarjeta)
> manda el haber del asiento pagado.

## Objetivo

Un costo = **un solo documento contable**. Al cargar un gasto en Studio se
elige el tercero (cliente o proveedor) y, si es proveedor, su liquidación:

- **paid:** gasto directo; asienta DR cuenta de gasto / CR cuenta de salida
  elegida (banco/caja o tarjeta de crédito). `method` queda como nota y solo es
  fallback para filas viejas o móvil sin actualizar.
- **bill_created:** crea una CxP 1:1 en la misma transacción que el gasto; la
  CxP asienta DR gasto / CR 2.1.1 y el gasto **no** emite asiento propio.
- **bill_linked:** solo atribución/soporte a una CxP abierta del mismo
  proveedor; no modifica total ni asiento de la CxP.

## Alcance

1. Columnas aditivas en `expenses`: `supplier_id`, `supplier_bill_id`,
   `billing_mode` (`paid` | `bill_created` | `bill_linked`, default `paid`),
   `bank_account_id`. `supplier_bills` gana `expense_id` con índice único
   parcial (evita doble CxP por doble submit) y FK diferida para la inserción
   atómica.
2. `expense_consolidation_id` queda como dimensión de contenedor/clase también
   en `shipment`/`external`: se relaja el CHECK de 0580 sin romper `container`.
3. Triggers en `expenses`:
   - `guard_expense_bank_account`: cuenta de salida postable del mismo tenant,
     `qbo_type='Bank'` o código `1.1.1%`, o `qbo_type='Credit Card'` o código
     `2.1.2%`; prohibida en `bill_created`/`bill_linked`.
   - `guard_expense_settlement`: mismo tenant/proveedor/CxP, `paid` sin CxP,
     `bill_*` con CxP viva, `bill_created` ligado a su propio gasto,
     `bill_linked` a CxP pendiente/parcial con moneda igual y monto ≤ saldo.
     Con CxP viva bloquea cambios de monto, moneda, fx, proveedor, cuenta,
     contenedor/cliente, modo y banco.
4. RPC `create_expense_with_supplier_bill_0739`: alta atómica gasto + CxP.
   Solo `accounting`/`admin`; proveedor y cuenta del mismo tenant; copia
   moneda/fx del gasto sin recalcular; `issue_date = fechaCaracas(occurred_at)`
   y `due_date` del formulario o igual a `issue_date`; `concept` desde la nota
   o categoría; categoría de Costing: aduana→`customs`, flete→`freight`,
   transporte local→`transport`, resto→`other`. Si falla la CxP no queda gasto.
5. Lista de CxP abiertas por proveedor (`bill_linked`) solo para
   `accounting`/`admin`; a los demás roles no se le exponen ni lista ni saldos.
6. Posteo: `postExpenseJournalEntry` se salta por completo en
   `bill_created`/`bill_linked`; con `bank_account_id` valida y usa esa cuenta
   como haber; sin banco mantiene el fallback por `method`.
7. Edición y anulación: con CxP viva, acción y trigger bloquean la edición
   sensible; `void_expense_governed` desvincula en `bill_linked`, y en
   `bill_created` anula gasto, CxP y asientos en una transacción si no hay
   pagos (con pagos rechaza con SQLSTATE 55000). El cruce de libro-control
   considera contabilizado por la CxP a un gasto con `supplier_bill_id` cuya
   CxP tiene asiento vivo.
8. UI: selector de cuenta de salida agrupado en **Bancos y caja** y
   **Tarjetas de crédito** (sin saldos) usando `listCashAccounts` y
   `listCreditCardAccounts`; oculto en modos con CxP. `PartyCombobox` con
   búsqueda debounced de `searchClientsAction` + nueva `searchSuppliersAction`,
   panel de 2 columnas Clientes | Proveedores, badge de tipo a la derecha,
   teclado/ARIA y selección excluyente. Al elegir proveedor se habilita el
   bloque de liquidación con las tres opciones según rol.
9. Migración `0604_gastos_bills_bancos_0739.sql` versionada y **aplicada en
   producción** el 2026-12-23T01:24:13Z con OK nominal de Sam; sellada en el
   candado y retirada de `pendingBelowCutoff`. El código conserva la
   degradación para entornos donde la migración aún no está aplicada.
10. Entrada diaria `2026.12.22.5` en `docs/actualizaciones/2026-12-22.json`
    (después de integrar `origin/main` con .1 #933, .2 #936, .3 #934 y .4 #937).

## Fuera de alcance (Fase 1)

- Rediseño visual completo de la tabla de Gastos o fase 2 de CxP/bancos.
- Convertir un gasto existente de `paid` a CxP al editar (se anula y recrea).
- Cambiar la CxP existente al vincular o recalcular tasas/fx al crear desde
  gasto.
- Aplicar la migración a producción.

## PR

https://github.com/SoftAgentes/DTDCARGO/pull/938

Integración final de `origin/main` `1eed884c2` (#937): se conservaron las
versiones diarias .1 (#933), .2 (#936), .3 (#934) y .4 (#937); SDD-0739 pasó a
`2026.12.22.5` en el JSON, registro, pruebas de menú/sección, spec y handoff.
Los conflictos de `docs/actualizaciones/2026-12-22.json` y
`lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` se resolvieron
sin tocar la comportamiento funcional de Gastos; `docs/specs/README.md` se
regeneró (721 specs) y `supabase/pending-migration-symbol-declarations.json` se
actualizó con los sitios nuevos que trajo Reportes para los símbolos pendientes
de 0604.

## Aplicación a producción (2026-12-23)

La migración `0604_gastos_bills_bancos_0739.sql` se aplicó en producción
(servidor propio `dtd-cargo`, VPS Contabo) con el runbook
`docs/runbooks/aplicar-migraciones-prod.md` y el OK nominal literal de Sam
(«AUTRIZO»), sobre la cabeza `5926e0f0addd5152b8342579110254581ba6f635`:

- COMMIT: 2026-12-23T01:24:13Z · ledger `version` `20261223012413`.
- md5 del blob: `36310f6da949faf17b33e5584c749a1c` · bytes: `36883` ·
  sha256 del archivo: `ba84486c8a81742ad0a687fedbb46759f9b095503fa5dfd5ba39014b827550d2`.
- Ledger: 590 filas, una sola de `0604` y sin otras migraciones nuevas.
- Evidencia: `/srv/ops/evidencias/apply-0604-dtd-cargo-20261223T012412Z`
  (previa en `previa-0604-dtd-cargo-20261223T012340Z`).
- Respaldo previo: `/srv/backups/pre-migracion/0604-20261223T012246Z/dtd-cargo-pre-0604-20261223T012246Z.dump`
  (9.980.787 bytes; sha256 `5a2dead268cd5b37482f6e9c76163a93b5e315e0f1e4e28f583ee32842dbb8a1`;
  `pg_restore -l` OK).
- Cierre: `retirar-espera.mjs` quitó la espera de `pendingBelowCutoff` y sus
  declaraciones de símbolos, y selló la 0604 en `migrations.lock.json` con su
  md5 exacto (`ledger` 2026-12-23, forma exacta). La fusión y publicación de la
  PR quedan a cargo del Director.

## Datos y privacidad

No se leen filas de producción ni PII real: pruebas con fixtures sintéticos y
PGlite. La lista de CxP abiertas con saldo solo responde a `accounting`/`admin`.
Los totales y asientos de una CxP existente no se tocan al vincular un gasto.

## Correcciones de la revisión independiente (2026-12-22)

1. **Móvil sin doble asiento:** `app/m/erp/actions.ts` lee `billing_mode` y
   `supplier_bill_id` (con fallback de columnas si la 0604 no está aplicada) y
   solo anula/repostea si `shouldPostExpenseEntry` es verdadero; al postear
   pasa ambos campos. Editar método/monto/etc. de un gasto `bill_created` o
   `bill_linked` ya no crea un asiento de gasto junto al de la CxP.
2. **Idempotencia real del alta:** `expenses.request_ref` con índice único
   parcial por tenant, bloqueo asesor por `tenant+request_ref` y reintento que
   devuelve el mismo gasto/CxP; el índice único y la FK de `supplier_bills`
   son backstop ante carreras. La UI manda un `request_ref` estable por alta.
3. **Posteo dentro de la transacción:** la RPC
   `create_expense_with_supplier_bill_0739` crea gasto, CxP, asiento
   (DR cuenta de gasto / CR 2.1.1) y puntero `journal_entry_id` en una sola
   transacción; un fallo en cualquier etapa revierte todo. La acción ya no
   postea la CxP fuera de la RPC.
4. **Bloqueo completo con CxP viva:** servidor, móvil, trigger y UI bloquean
   cambios de `scope`, `shipment_id`, `expense_consolidation_id`,
   `expense_client_id`, monto, moneda, fx, proveedor, cuenta y banco cuando la
   CxP está viva. En UI se deshabilitan embarque, contenedor, cliente y
   liquidación; para corregir se anula y se vuelve a crear.
5. **Cliente persistido y excluyente:** `expense_client_id` se permite también
   en `shipment`/`external` (CHECK de 0580 y trigger de cliente mismo tenant),
   se envía desde el drawer con el `PartyCombobox` y se limpia al elegir
   proveedor (y viceversa). El servidor rechaza cliente + proveedor a la vez.
   En la re-revisión se cerró la exclusión también en la base (CHECK
   `expenses_party_exclusive_check` y trigger `EXPENSE_PARTY_EXCLUSIVE` para
   cualquier modo, y RPC de `bill_created` cuando llega cliente con proveedor),
   se corrigió la fixture inválida y `listTenantExpenses` ahora selecciona
   `expense_client_id` y `expense_consolidation_id` en `shipment`/`external`
   para conservar el tercero al editar; `updateExpenseAction` además preserva
   el cliente si el formulario no trae el campo y rechaza el cruce con un
   proveedor nuevo.
6. **Baseline y símbolos pendientes:** `0604_gastos_bills_bancos_0739` quedó
   declarada en `pendingBelowCutoff` de `supabase/migrations-baseline.json` y
   sus símbolos en `supabase/pending-migration-symbol-declarations.json`, con
   el gate `check-pending-migration-symbols` en verde (0 rojo).

## Criterios de aceptación

- Un gasto `bill_created`/`bill_linked` no genera asiento `expense`; una CxP
  creada desde gasto asienta su causación una sola vez.
- `bank_account_id` existente manda el haber del asiento pagado aunque
  `method` diga otra cosa; sin banco se conserva el fallback por método.
- Alta `bill_created` es atómica y falla cerrada; índice único parcial y
  triggers impiden doble CxP y cruces de tenant/proveedor/moneda/saldo.
- `bill_linked` no modifica `total_amount`/`paid_amount` ni el asiento de la
  CxP; la lista de CxP abiertas se niega a roles no financieros.
- Edición sensible bloqueada con CxP viva; anulación se comporta por modo.
- Libro-control no marca «Sin asiento» a un gasto cubierto por su CxP.
- `PartyCombobox` accesible por teclado/ARIA, con 2 columnas y exclusión
  mutua; el drawer agrupa banco/caja y tarjetas y oculta banco en modos CxP.

## Allowlist exacta

- `app/studio/(app)/gastos/actions.ts`
- `app/studio/(app)/gastos/page.tsx`
- `app/studio/(app)/gastos/_components/ExpenseDrawer.tsx`
- `app/studio/(app)/gastos/_components/ExpenseDrawer.liquidacion.test.tsx`
- `app/studio/(app)/gastos/_components/GastosClient.tsx`
- `app/studio/(app)/gastos/__tests__/settlement-actions.test.ts`
- `app/studio/_components/ui/PartyCombobox.tsx`
- `app/studio/_components/ui/PartyCombobox.test.tsx`
- `app/m/erp/actions.ts`
- `app/m/erp/__tests__/gastos-settlement-0739.test.ts`
- `lib/i18n/es-VE/expenses.ts`
- `lib/i18n/zh-CN/expenses.ts`
- `lib/studio/expense-settlement.ts`
- `lib/studio/expense-settlement.test.ts`
- `lib/studio/expense-types.ts`
- `lib/studio/expense-queries.ts`
- `lib/studio/expense-void.ts`
- `lib/studio/expense-bill-actions.ts`
- `lib/studio/supplier-search-action.ts`
- `lib/studio/payment-queries.ts`
- `lib/studio/accounting/expense-posting.ts`
- `lib/studio/accounting/libro-control.ts`
- `lib/studio/accounting/libro-control-queries.ts`
- `lib/studio/accounting/__tests__/expense-posting-0739.test.ts`
- `lib/studio/accounting/__tests__/libro-control-0739.test.ts`
- `lib/studio/__tests__/expense-bill-actions.test.ts`
- `lib/studio/__tests__/expense-queries-client-0739.test.ts`
- `lib/studio/__tests__/gastos-bills-bancos-0739.migration.test.ts`
- `supabase/migrations/0604_gastos_bills_bancos_0739.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `docs/specs/0739-gastos-bills-bancos/spec.md`
- `docs/specs/README.md`
- `docs/actualizaciones/2026-12-22.json`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `.agents/handoffs/gastos-bills-bancos-0739.md`
