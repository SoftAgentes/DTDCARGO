# Handoff · SDD-0732 · Regla única de sobrepeso

- **Task ID:** task_b8bacd10f84f
- **Orca session:** orca_session_id:141f760a-1c93-457c-9e1d-7703383a972c
- **Coordinador:** orca_session_id:5eb61b68-2f63-45bd-800e-2a7baa388680
- **Owner del worktree:** orca_141f760a-1c93-457c-9e1d-7703383a972c
- **Ruta:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\sobrepeso-unificado-0732`
- **Rama:** `codex/sobrepeso-unificado-0732` (desde `origin/main` `91560a8539aa10281758ee1a801da2d2cf6b1104`)
- **SDD:** `docs/specs/0732-sobrepeso-unificado/spec.md`
- **PR:** https://github.com/SoftAgentes/DTDCARGO/pull/927 (abierta, sin fusionar)
- **Commit de la implementación:** `3a9982276283d2e6bb80020fa3d2fdd8f7773ed6`

## Objetivo

Unificar hacia adelante la regla de sobrepeso aprobada por Sam el 2026-12-21: 1.000 kg por CBM incluidos y $2 por kilo extra en la tarifa congelada (`amount_to_invoice`) y en helpers de estimados, sin recalcular tarifas congeladas existentes ni los montos de los contenedores 59 y 64.

## Alcance

- Migración `0602_sobrepeso_unificado_0732.sql` creada, **NO aplicada**; requiere OK nominal nuevo de Sam y aplicación con el runbook por el Director. Verifica numero libre tras 0600 (`catalogo_items_qbo`) y 0601 (`nota_entrega_numeracion`, ambos en ramas abiertas).
- Aplicación: regla en `lib/shared/sobrepeso.ts`, tarifa congelada (tipos, acciones, cajón, i18n), helper de estimados `calcQuoteTotal`.
- Calculadora web revisada sin cambios (ya 1.000/$2; espeja `calculator_settings` con defaults alineados por la 0602).

## Permisos y dependencias

- Publicación de rama/PR autorizada por el encargo. Sin merge, sin publicación web y sin aplicar migración.
- Sin lectura de filas reales de producción ni datos personales.

## Validación

| Comprobación | Resultado | Evidencia |
|---|---|---|
| `pnpm test lib/studio/__tests__/sobrepeso-unificado.migration.test.ts` | **PASÓ** | 2/2 pruebas: 0496 + 0602 en PGlite; filas viejas intactas (59/64 incluidos), fórmula con exceso, mínimo, sin exceso, normalización de 500, guardián y doble aplicación; control rojo sin 0496 |
| `pnpm test lib/studio/rate-snapshots/__tests__/types.test.ts` + acciones y cajón de tarifa | **PASÓ** | 3 archivos, 53/53 pruebas (types reejecutado: 15/15) |
| `pnpm test` de `quote-sobrepeso`, `document-import/estimate`, calculadora y respaldo alineado | **PASÓ** | 4 archivos, 137/137 pruebas |
| `pnpm test` de `rate-snapshots`, contrato PGlite 0496, `ReceiptRateCell`, `cotizador`, quote-delete y quote-whatsapp | **PASÓ** | 15 archivos, 181/181 pruebas |
| `pnpm test "app/studio/(app)/cn"` | **PASÓ** | 15 archivos, 150/150 pruebas |
| ESLint de archivos tocados | **PASÓ** | `pnpm exec eslint ...` sin errores; repetido en i18n y `types.ts` tras ajustes |
| `pnpm typecheck` | **PASÓ** | `tsc --noEmit` sin errores sobre el estado final del árbol |
| `pnpm docs:index` / `pnpm docs:check` | **PASÓ** | índice regenerado con 708 specs y sincronizado |
| `pnpm sdd:check` | **PASÓ** | 708 specs · 574 migraciones, sin números repetidos |
| `node scripts/check-pending-migration-symbols.mjs` | **PASÓ** | 0 ROJO · 0 AMARILLO declarado |
| `node --test scripts/tests/migrations-lock.node.mjs` | **PASÓ** | 23/23 pruebas; 573 selladas, la mayor 599 |
| `node scripts/check-migrations-applied.mjs` | **NO DISPONIBLE** | SKIP sin credenciales en el worktree; no se consultó producción |
| `git diff --check` | **PASÓ** | sin espacios ni conflictos |
| `pnpm verify`, build y e2e completos | **NO EJECUTADO** | fuera de la instrucción expresa de la tarea; queda para la CI/revisión |

## Pendientes de esta tarea

- Revisión independiente del Director y OK nominal de Sam para aplicar la 0602 si se fusiona.
- La migración 0602 NO se aplicó; queda con espera declarada en `migrations-baseline.json`.

## FUERA DE ALCANCE DETECTADO

- El mínimo de tarifa en estimados del Studio no se aplica en `calcQuoteTotal` (preexistente; al congelar desde un estimado la RPC sí lo toma de `rate_used_id`). Documentado en la spec; no se cambió para no alterar el contrato de estimados más allá del sobrepeso.
- La calculadora pública conserva sus parámetros editables en `calculator_settings`; producción y el respaldo están en 1.000/$2 y la 0602 alinea los defaults de esquema, sin tocar filas existentes.
