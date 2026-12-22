# Handoff — SDD-0739 — Gastos con CxP y bancos (Fase 1)

- Owner: Worker (Orca task_2aef55a32b4e)
- Sesión: orca_session_id:b71c1417-26c2-4d21-a6f5-cf4f7f5c62f5
- Worktree: `C:\Users\hailu\Desktop\Developer\DTD-worktrees\gastos-bills-bancos-0739`
- Rama: `codex/gastos-bills-bancos-0739` (desde `origin/main` b86d05fd2)
- SDD: `docs/specs/0739-gastos-bills-bancos/spec.md`
- Versión diaria de esta tarea: `2026.12.22.2` en `docs/actualizaciones/2026-12-22.json`
- Migración: `supabase/migrations/0604_gastos_bills_bancos_0739.sql` (**NO aplicada**; requiere OK nominal nuevo de Sam)
- PR: https://github.com/SoftAgentes/DTDCARGO/pull/938 (base main, sin fusionar)
- Commits: `f40bb64b9` feat(studio): SDD-0739 gastos con CxP y bancos; merge de `origin/main` 8c3970d5d; commit de cierre con PR/validación (SHA en la rama)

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
  entrada diaria `2026.12.22.2`.

## Validación

- Pruebas nuevas: `lib/studio/expense-settlement.test.ts`,
  `lib/studio/accounting/__tests__/expense-posting-0739.test.ts`,
  `app/studio/(app)/gastos/__tests__/settlement-actions.test.ts`,
  `app/studio/_components/ui/PartyCombobox.test.tsx`,
  `lib/studio/accounting/__tests__/libro-control-0739.test.ts`,
  `lib/studio/__tests__/expense-bill-actions.test.ts`,
  `lib/studio/__tests__/gastos-bills-bancos-0739.migration.test.ts`,
  `app/studio/(app)/gastos/_components/ExpenseDrawer.liquidacion.test.tsx`.
- Resultados reales:
  - Pruebas nuevas + relacionadas (gastos/accounting/treasury/actualizaciones, 45 archivos previos al merge + 15 archivos tras merge): **PASÓ** (859/859 y luego 114/114).
  - Prueba de migración 0604 en PGlite (8/8): **PASÓ**.
  - ESLint de archivos tocados: **PASÓ** (exit 0, sin warnings).
  - `pnpm typecheck`: **PASÓ**.
  - `pnpm docs:index` / `pnpm docs:check`: **PASÓ** (719 specs tras merge con SDD-0737).
  - `pnpm sdd:check`: **PASÓ**.
  - `git diff --check`: **PASÓ**.
  - `pnpm verify` completo: **NO EJECUTADO** (fuera del encargo).
  - Migración 0604: **NO APLICADA**.

## Pendientes de esta tarea

- Revisión independiente, aplicación de la migración 0604 con OK nominal de Sam,
  fusión y publicación: a cargo del Director.
- Convertir un gasto `paid` existente a CxP al editar (Fase 1 pide anular y
  volver a crear).

## FUERA DE ALCANCE DETECTADO

- La tabla de Gastos no rediseña columnas/acciones de Fase 2 (solo el drawer y
  las acciones de servidor descritas en la spec).
- Cambios de tasas/fx de una CxP existente o recálculo al vincular: explícitamente
  fuera (se copia la moneda/fx del gasto en `bill_created`).
- No se aplicó la migración ni se tocó producción.
