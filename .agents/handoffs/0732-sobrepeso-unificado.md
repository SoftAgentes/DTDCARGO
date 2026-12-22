# Handoff · SDD-0732 · Regla de sobrepeso configurable y automatización

- **Task ID actual:** task_8d6ec9169799 (ronda de nota en calculadora y enganche Portal SDD-0734; antes task_a1482b9a72d9, task_b8bacd10f84f y task_fbdb04e93ac0)
- **Orca session:** orca_session_id:141f760a-1c93-457c-9e1d-7703383a972c
- **Coordinador:** orca_session_id:5eb61b68-2f63-45bd-800e-2a7baa388680
- **Owner del worktree:** orca_141f760a-1c93-457c-9e1d-7703383a972c
- **Ruta:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\sobrepeso-unificado-0732`
- **Rama:** `codex/sobrepeso-unificado-0732` (base `91560a8539`; incorpora `origin/main` `62b1c29a8` y `062616735`)
- **SDD:** `docs/specs/0732-sobrepeso-unificado/spec.md`
- **PR:** https://github.com/SoftAgentes/DTDCARGO/pull/927 (abierta, sin fusionar)

## Objetivo

Regla de sobrepeso configurable en `calculator_settings` (Ajustes > Calculadora pública > Modelo de peso), con defaults aprobados por Sam el 2026-12-21 (1.000 kg/CBM incluidos y $2/kg de exceso), aplicada hacia adelante a la tarifa congelada y a los helpers de estimados. La recepción en China (Studio y PWA) y el consolidado calculan y congelan la tarifa automáticamente: estimado aceptado → tarifa del cliente → precio público como fallback, con el sobrepeso configurado. No se toca lo ya congelado ni los contenedores 59 y 64.

## Alcance implementado

- **Migración `0602_sobrepeso_unificado_0732.sql` (NO aplicada; requiere OK nominal de Sam).** Lee la regla de `calculator_settings` (defaults 1000/2 si no hay fila), conserva filas viejas con `DROP EXPRESSION`, amplía `included_kg_per_cbm` a positivo, agrega fuente `publico`, actualiza la RPC manual y el guardián, y crea `congelar_tarifa_recepcion_automatica` (solo `service_role`) con auditoría `system` y resolución estimado → cliente → precio público. No reemplaza tarifas vivas.
- **Settings:** se reutiliza `calculator_settings` (sin sistema nuevo). `getReglaSobrepeso` en `lib/studio/calculator-settings-queries.ts`; `calcQuoteTotal` recibe la regla desde páginas/acciones del Cotizador; el cajón de tarifa muestra los valores configurados.
- **Automatización:** `app/studio/(app)/cn/actions.ts` (recepción y consolidación), `app/m/cn/nueva/actions.ts` y `app/m/cn/recibir/actions.ts` llaman `congelarTarifaAutomaticaRecepcion` best-effort. Tolera la 0602 ausente (`no_disponible`) sin bloquear recepción/consolidación. La consolidación usa servicio `consolidado_lcl`; la recepción, `puerta_a_puerta_DDP`.
- **Propuesta manual:** `proponerTarifa` usa estimado aceptado → tarifa propia/pactada/descuento del cliente → precio público DDP/consolidado; la casa ya no compite contra el público. La fuente `publico` es congelable por la vía común.
- **Copy público:** `public/guias/comprar-en-alibaba.html` y su prueba quedaron en 1.000 kg/CBM y $2/kg extra (de la ronda anterior).
- **Nota en Ajustes:** `ParametrosPanel.tsx` muestra en «Modelo de peso» la nota «Afecta a todo el sistema» (calculadora, estimados, recepción en China y consolidados; solo montos nuevos, no históricos ni congelados), con prueba de texto en `ParametrosPanel.test.tsx`.
- **Reutilización para SDD-0734 (Portal del cliente):** no se implementó el Portal; quedó documentado el enganche en la spec de 0732 (leer `shipment_rate_snapshots.amount_to_invoice` viva, o reutilizar `congelarTarifaAutomaticaRecepcion` / `leerEstimadosDeEmbarques` / `getReglaSobrepeso` + `recargoExcesoUsd`). La consolidación manual de recepciones (`changeReceiptStatusAction` → `consolidado_lcl`) y la recepción manual de Studio/PWA están cubiertas por la misma automática.

## Validación real

| Comprobación | Resultado | Evidencia |
|---|---|---|
| PGlite `lib/studio/__tests__/sobrepeso-unificado.migration.test.ts` | **PASÓ** | 2/2: config default 1000/2 y editada 800/3; recepción automática cliente vs público; fallback público sin destino; consolidado `consolidado_lcl`; idempotencia; filas viejas y contenedores 59/64 intactos; ACL service_role; guardián; doble aplicación aborta; control rojo sin 0496 |
| Focales de tarifa, estimados, Cotizador, CN y móvil | **PASÓ** | 28 archivos, 258/258 pruebas (incluye copy de guía 14/14, propuesta cliente vs público, acciones y cajón) |
| Regresión focal amplia (`rate-snapshots`, 0496 PGlite, cotizador, estimador de importación, calculadora) | **PASÓ** | 18 archivos, 315/315 pruebas |
| Focales tras la nota de Ajustes (`ParametrosPanel`, CN, móvil y PGlite) | **PASÓ** | 19 archivos, 176/176 pruebas |
| ESLint de archivos tocados | **PASÓ** | `pnpm exec eslint ... --max-warnings=0` sin errores |
| `pnpm typecheck` | **PASÓ** | `tsc --noEmit` sin errores sobre el estado final |
| `pnpm docs:index` / `pnpm docs:check` | **PASÓ** | índice sincronizado con 713 specs |
| `pnpm sdd:check` | **PASÓ** | 713 specs · 576 migraciones, sin números repetidos |
| `node scripts/check-pending-migration-symbols.mjs` | **PASÓ con declaración** | 0 ROJO · 1 AMARILLO declarado (`congelar_tarifa_recepcion_automatica` en `automatica.ts:35`) |
| `node --test scripts/tests/migrations-lock.node.mjs` | **PASÓ** | 23/23 |
| `git diff --check` | **PASÓ** | sin espacios ni conflictos |
| `pnpm verify`, build, e2e | **NO EJECUTADO** | fuera de la instrucción de la tarea; queda para CI/revisión |

## Pendientes de esta tarea

- Revisión independiente del Director y OK nominal de Sam para aplicar la 0602; la 0602 no se aplicó.
- Verificación en CI de la PR #927 tras el push.
- SDD-0734 (Portal del cliente con precios al recibir en China) queda encadenada y fuera de esta PR; el enganche está documentado en la spec 0732.

## Observaciones residuales (documentadas, sin cambio de código)

- **Borradores viejos con exceso:** conservan su `total_usd`; al editarlos, `calcQuoteTotal` recalcula con la configuración vigente y el total puede cambiar. No se migran borradores.
- **`calculator_settings` existentes:** la 0602 solo cambia defaults para tenants nuevos; las filas existentes se leen como configuración vigente (producción 1.000/$2), sin normalizarlas.
- **`min_charge` en `quote-types`:** `calcQuoteTotal` sigue sin aplicar el mínimo de tarifa; es preexistente y al congelar desde un estimado la RPC lo toma de `rate_used_id`.

## FUERA DE ALCANCE DETECTADO

- Renombrar o ajustar los textos estáticos públicos más allá de la guía de Alibaba; la guía muestra la regla aprobada por defecto.
- Recalcular tarifas congeladas existentes o documentos emitidos: por diseño la configuración solo afecta a recepciones/consolidados nuevos.
- Editar recepción móvil existente no recalcula tarifa (solo recepción y consolidación, según el encargo).
