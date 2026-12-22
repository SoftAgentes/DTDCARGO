# Handoff · SDD-0732 · Regla de sobrepeso configurable y automatización

- **Task ID actual:** task_a97d4f0cb2ea (ronda de corrección de hallazgos ALTOS del revisor en la automatización; antes task_8d6ec9169799, task_a1482b9a72d9, task_b8bacd10f84f y task_fbdb04e93ac0)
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

- **Migración `0602_sobrepeso_unificado_0732.sql` (NO aplicada; requiere OK nominal de Sam).** Lee la regla de `calculator_settings` (defaults 1000/2 si no hay fila), conserva filas viejas con `DROP EXPRESSION`, amplía `included_kg_per_cbm` a positivo, agrega fuente `publico`, columna `warehouse_receipts_cn.rate_pending_reason` (solo `'medida'`), actualiza la RPC manual y el guardián, y crea `congelar_tarifa_recepcion_automatica` (solo `service_role`) con auditoría `system`. Resuelve estimado aceptado de la OV directa **o vía `prealertas.sales_order_id`** → cliente → precio público. No toca manuales/Excel ni lo ya facturado; reemplaza una tarifa automática pública cuando el consolidado/medida da una fuente mejor (fila nueva, anterior `superseded`, motivo) y, si falta CBM/peso, marca pendiente de medida sin crear monto cero.
- **Settings:** se reutiliza `calculator_settings` (sin sistema nuevo). `getReglaSobrepeso` en `lib/studio/calculator-settings-queries.ts`; `calcQuoteTotal` recibe la regla desde páginas/acciones del Cotizador; el cajón de tarifa muestra los valores configurados.
- **Automatización y orden:** `app/studio/(app)/cn/actions.ts` y `app/m/cn/nueva/actions.ts` **primero** vinculan prealerta/OV y **después** llaman `congelarTarifaAutomaticaRecepcion`; `app/m/cn/recibir/actions.ts` guarda la medida del escaneo antes de congelar; `changeReceiptStatusAction` persiste destino/envío y luego congela con `consolidado_lcl` (que reemplaza el fallback público si corresponde). Tolera la 0602 ausente (`no_disponible`) sin bloquear recepción/consolidación. La consolidación usa servicio `consolidado_lcl`; la recepción, `puerta_a_puerta_DDP`.
- **Escaneo PWA:** `RecibirClient` exige CBM total y peso total (botón bloqueado sin ambos); la acción los guarda en la recepción antes de congelar. Si el llamador no manda medida, la RPC deja `rate_pending_reason='medida'` en vez de calcular vacío/cero; `editReceiptAction` re-invoca la automática al corregir medida/destino. La columna Tarifa del Almacén muestra «Pendiente de medida» cuando no hay tarifa y falta CBM/peso.
- **Redondeo:** `lib/shared/sobrepeso.ts` usa aritmética decimal escalada (mitad hacia arriba, `included` entero como SQL) y `calcQuoteTotal` redondea base y recargo por separado; prueba PGlite y unitaria con tasa 333,33 kg/m³, $1,25/kg, 0,123 m³ y 123,45 kg.
- **Propuesta manual:** `proponerTarifa` usa estimado aceptado (directo o vía prealerta) → tarifa propia/pactada/descuento del cliente → precio público DDP/consolidado con `valid_from` vigente (fecha Caracas); la casa ya no compite contra el público. La fuente `publico` es congelable por la vía común.
- **Copy público:** `public/guias/comprar-en-alibaba.html` y su prueba quedaron en 1.000 kg/CBM y $2/kg extra (de la ronda anterior).
- **Nota en Ajustes:** `ParametrosPanel.tsx` muestra en «Modelo de peso» la nota «Afecta a todo el sistema» (calculadora, estimados, recepción en China y consolidados; solo montos nuevos, no históricos ni congelados), con prueba de texto en `ParametrosPanel.test.tsx`.
- **Reutilización para SDD-0734 (Portal del cliente):** no se implementó el Portal; quedó documentado el enganche en la spec de 0732 (leer `shipment_rate_snapshots.amount_to_invoice` viva, o reutilizar `congelarTarifaAutomaticaRecepcion` / `leerEstimadosDeEmbarques` / `getReglaSobrepeso` + `recargoExcesoUsd`). La consolidación manual de recepciones (`changeReceiptStatusAction` → `consolidado_lcl`) y la recepción manual de Studio/PWA están cubiertas por la misma automática.

## Validación real

| Comprobación | Resultado | Evidencia |
|---|---|---|
| PGlite `lib/studio/__tests__/sobrepeso-unificado.migration.test.ts` | **PASÓ** | 3/3: config default 1000/2 y editada 800/3; orden estimado aceptado vía prealerta y sobre tarifa del cliente; escaneo sin medida pendiente y luego congelado; reemplazo de público al consolidar (anterior `superseded`); facturado intacto; redondeo fraccionario TS/SQL; filas viejas y 59/64 intactos; ACL/guardián/doble aplicación/control rojo |
| Focales de tarifa, estimados, Cotizador, CN, móvil, PGlite y `tarifa-congelada` | **PASÓ** | 30 archivos, 351/351 pruebas (incluye propuesta con estimado vía prealerta y `valid_from`, orden vínculo→congelado, escaneo exige CBM/peso, «Pendiente de medida», nota de Ajustes y copy de guía) |
| ESLint de archivos tocados | **PASÓ** | `pnpm exec eslint ... --max-warnings=0` sin errores |
| `pnpm typecheck` | **PASÓ** | `tsc --noEmit` sin errores sobre el estado final |
| `pnpm docs:check` | **PASÓ** | índice sincronizado con 713 specs |
| `pnpm sdd:check` | **PASÓ** | 713 specs · 576 migraciones, sin números repetidos |
| `node scripts/check-pending-migration-symbols.mjs` | **PASÓ con declaración** | 0 ROJO · 1 AMARILLO declarado (`congelar_tarifa_recepcion_automatica` en `automatica.ts:35`) |
| `node --test scripts/tests/migrations-lock.node.mjs` | **PASÓ** | 23/23 |
| `git diff --check` | **PASÓ** | sin espacios ni conflictos |
| `pnpm verify`, build, e2e | **NO EJECUTADO** | fuera de la instrucción de la tarea; queda para CI/revisión |

## Corrección de hallazgos ALTOS del revisor (esta ronda)

1. **Estimado aceptado nunca ganaba:** se movió la automática después de vincular prealerta/OV en Studio y PWA manual (`app/studio/(app)/cn/actions.ts`, `app/m/cn/nueva/actions.ts`) y la RPC + `propuesta.ts` ahora leen `prealertas.sales_order_id` cuando la recepción no trae `sales_order_id`. Pruebas nuevas: orden vínculo→congelado en acciones y PGlite con estimado aceptado vía prealerta (y sobre tarifa propia del cliente) que congela el estimado, no el público.
2. **Studio congelaba público DDP sin destino/OV y el consolidado no lo reemplazaba:** la RPC ahora reemplaza (fila nueva con motivo, anterior `superseded`) solo la tarifa automática de fallback público cuando el consolidado o la medida resuelve una fuente mejor (cliente/estimado o público del consolidado), sin tocar manuales/Excel ni lo ya facturado (`prealertas.invoice_id` o factura viva de la OV). El escaneo PWA exige CBM/peso en pantalla, la acción los guarda antes de congelar y sin medida la RPC marca `rate_pending_reason='medida'` (sin snapshot ni monto cero); al corregir la medida/destino se vuelve a congelar. Pruebas PGlite: reemplazo al consolidar, facturado intacto, escaneo sin medida pendiente y luego congelado con el estimado.
3. **Menores:** redondeo TS/SQL paritario con CBM/kg fraccionarios (helpers decimales y prueba PGlite/TS), `hayPrecioPublico` respeta `valid_from <= hoy` en Caracas, y pruebas de orden/reemplazo/escaneo sin medida.

## Pendientes de esta tarea

- Revisión independiente del Director/revisor y OK nominal de Sam para aplicar la 0602; la 0602 no se aplicó.
- Verificación en CI de la PR #927 tras el push.
- SDD-0734 (Portal del cliente con precios al recibir en China) queda encadenada y fuera de esta PR; el enganche está documentado en la spec 0732.

## Observaciones residuales (documentadas, sin cambio de código)

- **Borradores viejos con exceso:** conservan su `total_usd`; al editarlos, `calcQuoteTotal` recalcula con la configuración vigente y el total puede cambiar. No se migran borradores.
- **`calculator_settings` existentes:** la 0602 solo cambia defaults para tenants nuevos; las filas existentes se leen como configuración vigente (producción 1.000/$2), sin normalizarlas.
- **`min_charge` en `quote-types`:** `calcQuoteTotal` sigue sin aplicar el mínimo de tarifa; es preexistente y al congelar desde un estimado la RPC lo toma de `rate_used_id`.

## FUERA DE ALCANCE DETECTADO

- Renombrar o ajustar los textos estáticos públicos más allá de la guía de Alibaba; la guía muestra la regla aprobada por defecto.
- Recalcular tarifas congeladas existentes o documentos emitidos: por diseño la configuración solo afecta a recepciones/consolidados nuevos.
- Editar recepción móvil existente ya re-invoca la automática (corrige pendiente de medida/reemplaza fallback público); el borrador de estimados viejos sigue igual.
