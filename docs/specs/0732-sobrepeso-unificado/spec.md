---
sdd: "0732"
title: "Regla de sobrepeso configurable y automatización de tarifa al recibir/consolidar"
status: in-progress
author: "Worker (Orca)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0571", "0574", "0673", "0726", "0729", "0728"]
confidencialidad: interno
---

# SDD-0732 - Regla de sobrepeso configurable

## Contexto

Sam aprobó el 2026-12-21 la regla de sobrepeso: **1.000 kg por CBM incluidos y $2 por cada kilo extra**, y aclaró que es **configurable dentro del sistema** (Ajustes > Calculadora pública > Modelo de peso: `calculator_settings.peso_incluido_kg` y `recargo_excedente_kg`), con 1.000/$2 como defecto aprobado. Esa configuración debe regir la automatización de precios al recibir mercancía en China y al montar un consolidado.

Al verificar `main`:

- La calculadora web (`lib/calculadora.ts`) y el estimado del importador (`lib/studio/document-import/estimate.ts`) ya leen `calculator_settings` y cobran sobrepeso con `calcularEnvioLCL`.
- `lib/studio/embarques-precio-estimado.ts` (SDD-0729) ya resuelve tarifa del cliente primero y precio público como fallback para los embarques/consolidados sin factura, usando `calcularEnvioLCL` con la configuración.
- La tarifa congelada del embarque (`0496`, `congelar_tarifa_recepcion`) usaba `included_kg_per_cbm = 500` por defecto (1.000 era excepción con motivo y rol elevado), no cobraba el exceso en `amount_to_invoice`, tenía el umbral y el precio escritos en SQL y solo se congelaba manualmente (cajón o lote). En los contenedores 59 y 64 los montos salen del Excel de Yiwu (`excel_yiwu`) y no deben cambiar.
- El helper de estimados del Studio (`calcQuoteTotal`) cobraba solo CBM × tarifa, sin sobrepeso configurable.

## Decisión y fórmula final

Los valores se leen de `calculator_settings` del tenant (Ajustes; sin fila aplican los defaults aprobados 1.000 kg/CBM y $2/kg):

```
incluidos_kg  = calculator_settings.peso_incluido_kg        (default 1.000; entero positivo al congelar)
precio_kg     = calculator_settings.recargo_excedente_kg    (default 2)
exceso_kg     = max(coalesce(weight_kg, 0) − round(cbm × incluidos_kg, 2), 0)
amount        = max(round(cbm × per_cbm, 2) + round(exceso_kg × precio_kg, 2), min_charge)
```

- `included_kg_per_cbm` de una tarifa nueva guarda el valor configurado. Ya no es excepción ni exige motivo; el CHECK pasa de `(500, 1000)` a `> 0`.
- El mínimo de la tarifa (`min_charge`) sigue siendo piso del total, también con exceso.
- Sin exceso (o sin peso) el monto es `max(round(cbm × per_cbm, 2), min_charge)`.
- `calcQuoteTotal` de Estimados recibe la regla configurada (`getReglaSobrepeso`): para servicios por CBM suma `recargoExcesoUsd(cbm, peso, regla)`; el embalaje se suma aparte. Los servicios de tarifa fija no aplican la fórmula por CBM.

## Alcance

1. **Migración `0602_sobrepeso_unificado_0732.sql` (APLICADA en producción el 2026-12-22 01:26:17 UTC con OK nominal de Sam del 2026-12-21; evidencia en `/srv/ops/evidencias/apply-0602-dtd-cargo-20261222T012616Z`).**
   - Convierte `amount_to_invoice` de generada a normal con `DROP EXPRESSION` (conserva el valor de cada fila existente). Las tarifas congeladas antes de la 0602 (incluidos los contenedores 59 y 64) no cambian ni en monto, ni en exceso, ni en `included_kg_per_cbm`.
   - Default de `included_kg_per_cbm` a 1000; quita el motivo obligatorio de 1.000 y amplía el CHECK de peso incluido a positivo; agrega la fuente `publico` a la constraint de fuentes.
   - `congelar_tarifa_recepcion`: lee `calculator_settings` del tenant (defaults 1000/2 si no hay fila), calcula exceso y monto con esa regla, agrega el camino `publico` (precio público vigente en `rates`: `is_public`, `status='published'`, `public_calc_modo` ddp/consolidado), y mantiene `p_included_kg_per_cbm` solo como parámetro legado de firma (no define el umbral).
   - Quita 1.000 kg/m³ de la vía elevada: solo `manual`, `excel_yiwu` y el reemplazo de una tarifa viva exigen motivo y admin o contabilidad.
   - Nueva RPC `congelar_tarifa_recepcion_automatica(p_receipt_id, p_service default 'puerta_a_puerta_DDP')`, SECURITY DEFINER, solo `service_role`: resuelve **estimado aceptado de la OV (directa en la recepción o vía `prealertas.sales_order_id`) → tarifa del cliente (propia/pactada/descuento) → precio público vigente** y congela con la regla configurada y auditoría `actor_type='system'`. No toca tarifas manuales/Excel ni las ya facturadas (prealerta con `invoice_id` o factura viva de la OV); una tarifa automática de fallback público sí se reemplaza al consolidar o corregir la medida cuando hay una fuente mejor (cliente/estimado o precio público del servicio consolidado), creando fila nueva y marcando la anterior `superseded` con motivo. Sin CBM o sin peso no calcula: marca `warehouse_receipts_cn.rate_pending_reason = 'medida'` y congela cuando la medida exista. Si no hay tarifa resoluble devuelve vacío sin bloquear.
   - Actualiza el guardián para que `amount_to_invoice` sea inmutable; actualiza defaults de `calculator_settings` a 1000/2 sin tocar filas existentes.
   - Aplicada en producción con el runbook `docs/runbooks/aplicar-migraciones-prod.md`: versión del ledger `20261222012617`, name `0602_sobrepeso_unificado_0732`, md5 `d75445e8bf3aa7c4722a7ba1675281c1`, 47268 bytes, `created_by=servidor-propio:psql:SDD-0732`, 589 filas en el ledger. La espera y su degradación se retiraron; quedó sellada con `ledger` exacta en `supabase/migrations.lock.json` (sha256 `63dd223549daee49da22c896fc5e633e9e2a6db27e8def7c61db51dbc89437f6`).
2. **Aplicación.**
   - `lib/shared/sobrepeso.ts`: helpers puros `excesoPesoKg`, `recargoExcesoUsd` y `productoRedondeado2` que reciben la regla y redondean con aritmética decimal escalada (mitad hacia arriba, peso incluido entero como la RPC) para paridad con SQL con CBM/kg fraccionarios; sin umbrales escritos a fuego.
   - `lib/studio/calculator-settings-queries.ts`: `getReglaSobrepeso` lee `calculator_settings` (fallback a defaults de configuración); la usan el cajón de tarifa, Cotizador, sus acciones y el estimado.
   - `app/studio/(app)/cn/rate-snapshot-actions.ts`, `RateSnapshotDrawer.tsx`: muestran la regla configurada; sin selector de peso; la propuesta automática ahora es estimado (directo o vía prealerta) → tarifa del cliente → **precio público vigente** (no casa; `hayPrecioPublico` respeta `valid_from`) ; `source publico` congelable por la vía común.
   - `app/studio/(app)/cn/actions.ts` (recepción de Studio), `app/m/cn/nueva/actions.ts` y `app/m/cn/recibir/actions.ts` (recepción móvil): **primero** vinculan la prealerta/OV y **después** llaman best-effort a `congelarTarifaAutomaticaRecepcion` (servicio DDP); `changeReceiptStatusAction` al consolidar actualiza destino/envío y luego llama la misma automática con servicio `consolidado_lcl`, que reemplaza la tarifa automática pública si corresponde. Si la RPC no está disponible devuelve `no_disponible` sin bloquear la recepción/consolidación (fallback defensivo). El escaneo PWA (`RecibirClient`) exige CBM total y peso total antes de recibir; la acción guarda esa medida en la recepción antes de congelar y, si no viene la medida, la RPC la deja pendiente de medida. Editar la recepción móvil vuelve a invocar la automática. Los contenedores manuales de Naviera (`createConsolidation`/`assignLooseCargo`) siguen sin tarifa por recepción; el estimado de sus embarques usa `leerEstimadosDeEmbarques` (SDD-0729) con la misma configuración.
   - `app/studio/(app)/cn/_components/ReceiptRateCell.tsx`, `AlmacenCnClient.tsx`: muestran «Pendiente de medida» cuando la recepción no tiene tarifa y le falta CBM/peso (estado que la RPC marca en `warehouse_receipts_cn.rate_pending_reason = 'medida'`) en lugar de un monto o «Sin tarifa».
   - `app/studio/(app)/admin/_components/calculator/ParametrosPanel.tsx`: nota visible en "Modelo de peso" que advierte que la configuración afecta a todo el sistema (calculadora, estimados, recepción en China y consolidados) y que editar ahí solo cambia montos nuevos, no históricos ni tarifas ya congeladas, con prueba de texto.
   - `lib/studio/rate-snapshots/automatica.ts`: invocación de la RPC automática con `service_role` y manejo defensivo de RPC no disponible.
   - `lib/studio/quote-types.ts` y llamadores del Cotizador (`page.tsx`, `[code]/page.tsx`, `CotizadorClient`, `QuoteDetailClient`, `QuoteDrawer`, `actions.ts`) pasan la regla configurada a `calcQuoteTotal`.
   - Textos `es-VE` y `zh-CN` con la regla parametrizada y fuente `publico`.
3. **Fuera de alcance.** No se recalculan tarifas congeladas existentes, no se tocan los contenedores 59 y 64 y no se publica ni fusiona. La calculadora web no cambia (ya lee configuración). No se corre `pnpm verify` completo, build ni e2e.

## Flujos legados y límites documentados

- **Tarifas congeladas antes de la 0602:** conservan su umbral histórico (500/1.000), su exceso y su monto; la regla configurada solo rige filas nuevas. Los contenedores 59 y 64 (`excel_yiwu`) no se recalculan ni la automática los toca (ya tienen tarifa viva). Los reportes que leen `amount_to_invoice` siguen mostrando el importe congelado.
- **Reemplazo al consolidar o corregir la medida:** solo aplica a una tarifa viva automática de fallback público (`frozen_by is null` y `source = 'publico'`) que no esté facturada. Crea una fila nueva con motivo y deja la anterior `superseded`; las manuales, Excel, de cliente/estimado y las ya facturadas no se tocan. Si la resolución no cambia, no crea filas ni auditoría.
- **Pendiente de medida:** una recepción sin CBM o sin peso no genera snapshot ni monto cero; queda con `rate_pending_reason = 'medida'`, visible en la columna Tarifa como «Pendiente de medida», hasta que se registre la medida (escaneo con CBM/peso o edición móvil) y se vuelva a invocar la automática.
- **Cambio en Ajustes:** afecta solo a recepciones/consolidados nuevos; las tarifas congeladas existentes y documentos emitidos conservan su monto, y `p_included_kg_per_cbm` legado no cambia el umbral.
- **Tolerancia a la 0602 no disponible:** la 0602 está aplicada en producción desde el 2026-12-22 01:26:17 UTC; la app conserva el fallback defensivo `no_disponible` si la RPC no existe o falla por migración no disponible, sin bloquear recepción ni consolidación.
- **Estimados del Studio:** `calcQuoteTotal` aplica el sobrepeso por CBM con la regla configurada, pero sigue sin aplicar `min_charge` porque el estimado no guarda el mínimo en su fila; al congelar desde un estimado, la RPC toma el `min_charge` de la fila del tarifario (`rate_used_id`) como ya definía la SDD-0571. Es preexistente.
- **Calculadora pública y guía de Alibaba:** la calculadora lee `calculator_settings`; la guía estática muestra la regla aprobada por defecto (1.000/$2). Los defaults de esquema se alinearon en 0602.

## Observaciones residuales (documentadas, sin cambio de código)

- **Borradores viejos con exceso:** conservan su `total_usd` hasta que se editan. Al editarlos, `calcQuoteTotal` recalcula con la regla configurada vigente y el total puede cambiar si el peso excede el umbral. No se migran ni recalculan borradores existentes.
- **`calculator_settings` existentes:** la 0602 solo cambia defaults para tenants nuevos; no normaliza filas creadas. Las filas existentes ahora se leen como configuración vigente (producción está en 1.000/$2); un tenant con otro valor lo conserva hasta editarlo en Ajustes.
- **`min_charge` en `quote-types`:** `calcQuoteTotal` no aplica el mínimo de tarifa; es preexistente y al congelar desde un estimado la RPC lo toma de `rate_used_id`.

## Enganche para SDD-0734 · Portal del cliente (precios al recibir en China)

El cálculo queda reutilizable para la tarea encadenada SDD-0734 (no se desarrolla en esta SDD):

- **Fuente de verdad:** la recepción en China congela su tarifa automáticamente con `congelar_tarifa_recepcion_automatica` (0602) y guarda el monto en `shipment_rate_snapshots.amount_to_invoice` con `included_kg_per_cbm` y el precio configurado aplicados. El Portal puede leer la fila viva por recepción (con la misma selección de columnas de `RATE_SNAPSHOT_COLUMNS` y un filtro de tenant/cliente del Portal) y mostrar ese monto; no debe recalcularlo ni cambiar al editar Ajustes.
- **Reutilización en servidor:** `congelarTarifaAutomaticaRecepcion(admin, receiptId, service)` en `lib/studio/rate-snapshots/automatica.ts` (service_role) ejecuta la misma resolución estimado → tarifa del cliente → precio público y la misma regla de `calculator_settings`. Para una recepción sin tarifa viva, el Portal puede invocarla antes de leer; si la RPC no está disponible devuelve `no_disponible` sin romper (fallback defensivo).
- **Cálculo sin congelar:** para vistas de solo lectura o consolidadas manuales, `estimarPrecioConTarifa`/`leerEstimadosDeEmbarques` (`lib/studio/embarques-precio-estimado.ts`, SDD-0729) ya usa tarifa del cliente primero, precio público como fallback y `calcularEnvioLCL` con `getPublicCalculatorConfig` (misma regla configurable). La regla pura en TS está en `getReglaSobrepeso` + `excesoPesoKg`/`recargoExcesoUsd`.
- **Límite:** 0734 decide la superficie y permisos del Portal; esta SDD solo deja la RPC, el hook automático, la fuente `shipment_rate_snapshots` y los helpers listos para reutilizar.

## Copy público de la guía de Alibaba

`public/guias/comprar-en-alibaba.html` (tip del Paso 4 y aviso de la calculadora) y `__tests__/guia-alibaba-calculadora.test.ts` se actualizaron de 500 kg/m³ a 1.000 kg por CBM incluidos y $2 por kilo extra. No se tocaron otros textos de marketing.

## Allowlist exacta

| Archivo | Cambio |
|---|---|
| `supabase/migrations/0602_sobrepeso_unificado_0732.sql` | migración (aplicada en producción 2026-12-22; sellada) |
| `supabase/migrations-baseline.json` | espera de la 0602 retirada |
| `supabase/pending-migration-symbol-declarations.json` | degradación de la RPC automática retirada |
| `supabase/migrations.lock.json` | sello `ledger` exacta de la 0602 |
| `lib/shared/sobrepeso.ts` | helpers puros con regla recibida y redondeo decimal paritario con SQL |
| `lib/studio/calculator-settings-queries.ts` | `getReglaSobrepeso` sobre calculator_settings |
| `lib/studio/rate-snapshots/types.ts` | fuentes/peso configurable y errores nuevos |
| `lib/studio/rate-snapshots/propuesta.ts` | cliente → precio público como fallback |
| `lib/studio/rate-snapshots/automatica.ts` | invocación service_role con fallback defensivo si la RPC no está disponible |
| `lib/studio/quote-types.ts` | `calcQuoteTotal` con regla configurada |
| `app/studio/(app)/cn/rate-snapshot-actions.ts` | regla en el cajón y source publico |
| `app/studio/(app)/cn/_components/RateSnapshotDrawer.tsx` | muestra la regla configurada |
| `app/studio/(app)/cn/actions.ts` | vincula prealerta/OV antes de congelar; recepción y consolidado automáticos |
| `app/m/cn/nueva/actions.ts`, `app/m/cn/recibir/actions.ts` | recepción móvil: vincula antes de congelar; escaneo guarda CBM/peso o deja pendiente |
| `app/m/cn/recibir/_components/RecibirClient.tsx` | escaneo exige CBM y peso totales |
| `app/m/cn/recepcion/[id]/editar/actions.ts` | re-congela automáticamente al corregir medida/destino |
| `app/studio/(app)/cn/_components/ReceiptRateCell.tsx`, `AlmacenCnClient.tsx` | estado «Pendiente de medida» derivado de la falta de medida y tarifa |
| `app/studio/(app)/admin/_components/calculator/ParametrosPanel.tsx` | nota visible de impacto de la configuración |
| `app/studio/(app)/admin/_components/calculator/__tests__/ParametrosPanel.test.tsx` | prueba de texto de la nota |
| `app/studio/(app)/cotizador/page.tsx`, `[code]/page.tsx`, `actions.ts`, `_components/CotizadorClient.tsx`, `QuoteDetailClient.tsx`, `QuoteDrawer.tsx` | regla configurada en Estimados |
| `lib/i18n/es-VE/warehouse.ts`, `lib/i18n/zh-CN/warehouse.ts` | copy parametrizado, fuente público y errores |
| `lib/studio/rbac.ts` | comentario de capability |
| `public/guias/comprar-en-alibaba.html`, `__tests__/guia-alibaba-calculadora.test.ts` | copy a la regla aprobada |
| `lib/studio/rate-snapshots/__tests__/types.test.ts` | validación y argumentos sin umbral fijo |
| `lib/studio/rate-snapshots/__tests__/propuesta.test.ts` | cliente vs público |
| `app/studio/(app)/cn/__tests__/rate-snapshot-actions.test.ts` | vía común/elevada y source publico |
| `app/studio/(app)/cn/_components/RateSnapshotDrawer.test.tsx` | sin selector ni argumento de peso |
| `app/studio/(app)/cn/__tests__/create-receipt-code.test.ts` | recepción automática |
| `app/studio/(app)/cn/__tests__/auto-invoice-caracas-event.test.ts` | consolidado automático |
| `app/m/cn/nueva/actions.test.ts`, `app/m/cn/recibir/actions.test.ts` | orden vínculo→congelado; medida del escaneo y pendiente |
| `app/m/cn/recibir/_components/RecibirClient.test.tsx` | exige CBM/peso y envía la medida |
| `app/studio/(app)/cn/_components/ReceiptRateCell.test.tsx` | «Pendiente de medida» |
| `lib/studio/__tests__/quote-sobrepeso.test.ts` | helper con regla por defecto/editada y CBM/kg fraccionarios |
| `lib/studio/__tests__/sobrepeso-unificado.migration.test.ts` | PGlite: config, orden estimado>cliente>público (vía prealerta y directo), escaneo sin medida, reemplazo al consolidar, facturado intacto, redondeo fraccionario; cierre aplicado/sellado |
| `docs/specs/0732-sobrepeso-unificado/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado |
| `.agents/handoffs/0732-sobrepeso-unificado.md` | handoff |

## Criterios de aceptación

1. Con la configuración por defecto (1.000 kg/CBM y $2/kg), una tarifa nueva congela con `included_kg_per_cbm = 1000` y cobra `$2` por kilo de exceso, con el mínimo como piso; sin exceso o sin peso, `max(round(cbm × tarifa, 2), mínimo)`.
2. Editada la configuración en Ajustes (p. ej. 800 kg/CBM y $3/kg), las recepciones/consolidados nuevos usan esos valores; las tarifas ya congeladas, incluyendo contenedores 59 y 64, no cambian.
3. La recepción en China (Studio y PWA) y el consolidado ejecutan la congelación automática **después** de vincular la prealerta/OV: estimado aceptado (directo o vía `prealertas.sales_order_id`) → tarifa propia/pactada/descuento del cliente → precio público vigente DDP/consolidado; sin tarifa resoluble no bloquean y no inventan monto.
4. `congelar_tarifa_recepcion_automatica` es solo de `service_role`, audita como `system` y no toca tarifas manuales/Excel ni lo ya facturado; reemplaza con fila nueva (anterior `superseded` con motivo) una tarifa automática pública cuando el consolidado o la medida da una fuente mejor. Si falta CBM/peso no crea monto vacío: marca `rate_pending_reason = 'medida'`; el escaneo PWA exige CBM/peso. El guardián sigue impidiendo editar `amount_to_invoice`.
5. `calcQuoteTotal` recibe la regla configurada y la aplica por CBM; los servicios de tarifa fija no cambian.
6. El redondeo TS (`productoRedondeado2`, `excesoPesoKg`, `recargoExcesoUsd`, `calcQuoteTotal`) coincide con el SQL para CBM/kg y regla fraccionarios; la propuesta manual respeta `valid_from` del precio público.
7. La 0602 está aplicada en producción con OK nominal de Sam del 2026-12-21, fuera de `pendingBelowCutoff`, sin degradación declarada y sellada con `ledger` exacta; la app conserva el fallback defensivo `no_disponible`.
8. Las pruebas focales, PGlite, ESLint, `pnpm typecheck`, `pnpm docs:check` y `pnpm sdd:check` pasan; `pending-migration-symbols` queda 0 ROJO · 0 AMARILLO y `migrations-lock` en verde.

## Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| AUD-01 | cumplimiento | tarifa congelada con auditoría de usuario en RPC manual y `system` en automática; guardián inmutable |
| ERR-01 | cumplimiento | errores propios con `hint = 'dtd-tarifa'` |
| Producción | cumplimiento | 0602 aplicada en producción el 2026-12-22 01:26:17 UTC con OK nominal de Sam del 2026-12-21; espera retirada y sellada; sin filas de negocio leídas |
| Datos personales | no aplica | no se capturan ni mueven datos personales nuevos |

## Validación

Focal en PGlite (config default/editada, orden estimado aceptado → cliente → público leyendo prealerta y OV directa, escaneo sin medida marcado pendiente, reemplazo de la tarifa automática pública al consolidar, facturado intacto, redondeo fraccionario TS/SQL, filas viejas y 59/64 intactos, ACL y guardián, cierre aplicado/sellado), 29 archivos / 304 pruebas focales (tarifa, estimados, Cotizador, CN, móvil y PGlite), ESLint de lo tocado, `pnpm typecheck`, `pnpm docs:check`, `pnpm sdd:check`, `pending-migration-symbols` (0 ROJO · 0 AMARILLO), `migrations-lock` (576 selladas, mayor 0602) y `migrations-lock.node.mjs`: **PASÓ**. La lectura previa y el apply por el runbook de producción PASARON con verificación OK en `/srv/ops/evidencias/apply-0602-dtd-cargo-20261222T012616Z`; PostgREST recargó el caché y ve la RPC automática y las columnas nuevas. No se ejecutaron `pnpm verify`, build ni e2e completos por instrucción de la tarea. Evidencia y límites en `.agents/handoffs/0732-sobrepeso-unificado.md`.
