---
sdd: "0732"
title: "Regla única de sobrepeso: 1.000 kg por CBM incluidos y $2 por kilo extra"
status: in-progress
author: "Worker (Orca)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0571", "0574", "0673", "0726"]
confidencialidad: interno
---

# SDD-0732 - Regla única de sobrepeso

## Contexto

Sam aprobó el 2026-12-21 una sola regla de sobrepeso para todo el cálculo hacia adelante: **1.000 kg por CBM incluidos y $2 por cada kilo que exceda ese peso**.

Al verificar `main` antes de esta SDD:

- La calculadora web (`lib/calculadora.ts`) ya cobra sobre 1.000 kg/m³ a $2/kg. Su respaldo `CONFIG` y la configuración de producción (`calculator_settings.peso_incluido_kg = 1000`, `recargo_excedente_kg = 2`) coinciden.
- El estimado del importador de documentos (`lib/studio/document-import/estimate.ts`) llama a `calcularEnvioLCL`, así que ya usaba 1.000/$2.
- La tarifa congelada del embarque (migración `0496` y la RPC `public.congelar_tarifa_recepcion`) usaba `included_kg_per_cbm = 500` por defecto (1.000 era excepción con motivo y rol elevado), calculaba `excess_weight_kg` pero **no lo cobraba** en `amount_to_invoice`.
- En los contenedores 59 y 64 los montos salen del Excel de Yiwu (`source = excel_yiwu`); son tarifas congeladas existentes y **no deben cambiar**.
- El helper de estimados del Studio (`calcQuoteTotal`) cobraba solo CBM × tarifa, sin sobrepeso.

## Decisión y fórmula final

La regla hacia adelante es única:

```
incluido_kg   = cbm × 1000
exceso_kg     = max(coalesce(weight_kg, 0) − round(cbm × 1000, 2), 0)
recargo_usd   = exceso_kg × 2
amount        = max(round(cbm × per_cbm, 2) + round(recargo_usd, 2), min_charge)
```

- `included_kg_per_cbm` de una tarifa nueva es **1.000**. Ya no es excepción, no exige motivo ni rol elevado.
- El mínimo de la tarifa (`min_charge`) sigue siendo piso del total, también cuando hay exceso.
- Sin exceso (o sin peso declarado) el monto es `max(round(cbm × per_cbm, 2), min_charge)`.
- En `calcQuoteTotal` de Estimados, para servicios por CBM: `subtotal = round(cbm × tarifa + exceso × $2, 2)`, redondeando el recargo a centavos; el embalaje se suma aparte como antes. Los servicios de tarifa fija (`fcl_*`, `transporte_terrestre`) no aplican la fórmula por CBM.

## Alcance

1. **Migración `0602_sobrepeso_unificado_0732.sql` (NO APLICADA; requiere OK nominal de Sam).**
   - Convierte `amount_to_invoice` de columna generada a columna normal con `DROP EXPRESSION`, que conserva el valor almacenado de cada fila existente sin recalcularla. Las tarifas congeladas antes de la 0602 (incluidos los contenedores 59 y 64) conservan `included_kg_per_cbm`, `excess_weight_kg` y `amount_to_invoice`.
   - Cambia el default de `included_kg_per_cbm` a 1000 y elimina el CHECK que exigía motivo para 1.000. El CHECK de valores (500 o 1.000) se conserva para las filas históricas con 500.
   - Reemplaza `congelar_tarifa_recepcion`: calcula `excess_weight_kg` y `amount_to_invoice` con la fórmula anterior. Acepta `p_included_kg_per_cbm = 500` o `1000` por compatibilidad de firma durante el despliegue, pero **normaliza siempre a 1000** y rechaza otros valores; no existe un segundo umbral efectivo.
   - Quita 1.000 kg/m³ de la vía elevada: solo `manual`, `excel_yiwu` y el reemplazo de una tarifa viva siguen pidiendo motivo y admin o contabilidad.
   - Actualiza el guardián `shipment_rate_snapshots_guard()` para que `amount_to_invoice`, ahora columna normal, también sea inmutable por API.
   - Cambia los defaults de `calculator_settings.peso_incluido_kg` a 1000 y `recargo_excedente_kg` a 2 para tenants nuevos; no toca filas existentes.
   - Declaración de espera en `supabase/migrations-baseline.json > pendingBelowCutoff`. No se aplica sin OK nominal nuevo de Sam; el Director la aplica con el runbook de producción.
2. **Aplicación.**
   - `lib/shared/sobrepeso.ts`: constantes y helpers puros de la regla (1.000 kg/CBM, $2/kg, exceso y recargo redondeado a centavos).
   - `lib/studio/rate-snapshots/types.ts`: la regla de congelado es 1.000 sin motivo; 500 u otro valor se rechazan desde la app. El tipo `500 | 1000` se conserva para leer tarifas históricas.
   - `app/studio/(app)/cn/rate-snapshot-actions.ts` y `RateSnapshotDrawer.tsx`: se elimina el selector de peso incluido y la excepción de 1.000; la propuesta y el lote congelan con 1.000 por la vía común. A mano, Excel y reemplazo siguen por la vía elevada.
   - `lib/studio/quote-types.ts` y los dos llamadores del Cotizador aplican la regla en `calcQuoteTotal` cuando el estimado tiene peso y CBM.
   - Textos `es-VE` y `zh-CN` actualizados a la regla única; sin copia vieja de 500/excepción/no cobrado.
3. **Fuera de alcance.** No se recalculan ni editan tarifas congeladas existentes, no se tocan los montos de los contenedores 59 y 64 y no se aplica la migración. La calculadora web no cambia (ya cumple). No se corren `pnpm verify` completo, build ni e2e.

## Flujos legados y límites documentados

- **Tarifas congeladas antes de la 0602:** conservan su umbral histórico (500 o 1.000), su exceso y su monto; la regla nueva solo rige filas nuevas. En particular, los contenedores 59 y 64 (`excel_yiwu`) no se recalculan. Los reportes que leen `amount_to_invoice` siguen mostrando el importe congelado tal como está.
- **Compatibilidad de despliegue:** mientras la 0602 no esté aplicada, el código nuevo pide 1.000 kg/m³ sin motivo y la RPC vieja de 0496 lo rechazaría para roles no elevados; por eso la migración es migrate-first y el gate de publicación impide publicar la imagen con la espera pendiente. Una vez aplicada, un cliente viejo que mande 500 se normaliza a 1000 y no puede usar el umbral viejo.
- **Estimados del Studio:** `calcQuoteTotal` aplica el sobrepeso por CBM, pero sigue sin aplicar `min_charge` porque el estimado no guarda el mínimo en su fila; al congelar desde un estimado, la RPC toma el `min_charge` de la fila del tarifario (`rate_used_id`) como ya definía la SDD-0571. Esta diferencia de mínimo es preexistente y no un segundo umbral de peso.
- **Calculadora pública:** sigue leyendo `calculator_settings` (editable en Admin). Producción y respaldo están en 1.000/$2; los defaults de esquema se alinearon en la 0602.

## Observaciones residuales (documentadas, sin cambio de código)

- **Borradores viejos con exceso:** un estimado ya guardado conserva su `total_usd` hasta que alguien lo edita. Al editarlo, `calcQuoteTotal` recalcula con la regla nueva y el total puede subir si el peso excede 1.000 kg/CBM. No se migran ni recalculan borradores existentes; es el comportamiento esperado de recalcular al guardar.
- **`calculator_settings` existentes:** la 0602 solo cambia los valores por defecto para tenants nuevos; no normaliza filas ya creadas. Si un tenant existente tuviera 500/1, su calculadora seguiría usando eso hasta que se edite en Admin. Producción ya está en 1.000/$2.
- **`min_charge` en `quote-types`:** `calcQuoteTotal` no aplica el mínimo de la tarifa; es preexistente (la SDD-0571 ya lo señalaba) y al congelar desde un estimado la RPC toma el `min_charge` de la fila `rate_used_id`. No se cambió en esta SDD.

## Copy público de la guía de Alibaba

La guía `public/guias/comprar-en-alibaba.html` prometía 500 kg/m³ en el tip del Paso 4 y en el aviso de la calculadora de costo real. Ambos textos y la prueba `__tests__/guia-alibaba-calculadora.test.ts` se actualizaron a 1.000 kg por CBM incluidos y $2 por kilo extra (SDD-0732). No se tocaron otros textos de marketing.

## Allowlist exacta

| Archivo | Cambio |
|---|---|
| `supabase/migrations/0602_sobrepeso_unificado_0732.sql` | migración (pendiente de OK nominal) |
| `supabase/migrations-baseline.json` | declaración de espera de la 0602 |
| `lib/shared/sobrepeso.ts` | regla y helpers puros |
| `lib/studio/rate-snapshots/types.ts` | constantes, validación y textos de la regla única |
| `app/studio/(app)/cn/rate-snapshot-actions.ts` | 1.000 por la vía común; 1.000 deja de ser elevado |
| `app/studio/(app)/cn/_components/RateSnapshotDrawer.tsx` | sin selector de peso; 1.000 fijo |
| `lib/i18n/es-VE/warehouse.ts`, `lib/i18n/zh-CN/warehouse.ts` | copy de peso incluido y cobro de exceso |
| `lib/studio/rbac.ts` | comentario de la capability sin la excepción de 1.000 |
| `lib/studio/quote-types.ts` | sobrepeso en `calcQuoteTotal` |
| `app/studio/(app)/cotizador/actions.ts` | pasa `weight_kg` a `calcQuoteTotal` |
| `app/studio/(app)/cotizador/_components/QuoteDrawer.tsx` | pasa el peso a `calcQuoteTotal` |
| `lib/studio/rate-snapshots/__tests__/types.test.ts` | regla única en validación y argumentos |
| `app/studio/(app)/cn/__tests__/rate-snapshot-actions.test.ts` | vía común/elevada con 1.000 |
| `app/studio/(app)/cn/_components/RateSnapshotDrawer.test.tsx` | sin selector, sin motivo para la propuesta |
| `lib/studio/__tests__/quote-sobrepeso.test.ts` | helper de estimados |
| `lib/studio/__tests__/sobrepeso-unificado.migration.test.ts` | 0496 + 0602 en PGlite, filas viejas intactas |
| `public/guias/comprar-en-alibaba.html` | copy del tip y la calculadora: 1.000 kg/CBM y $2/kg extra |
| `__tests__/guia-alibaba-calculadora.test.ts` | prueba del copy actualizado a la regla única |
| `docs/specs/0732-sobrepeso-unificado/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado |
| `.agents/handoffs/0732-sobrepeso-unificado.md` | handoff |

## Criterios de aceptación

1. Una tarifa nueva congela con `included_kg_per_cbm = 1000` y cobra `$2` por cada kilo de exceso en `amount_to_invoice`, con el mínimo como piso.
2. Sin exceso (o sin peso), el monto es `max(round(cbm × tarifa, 2), mínimo)`.
3. `p_included_kg_per_cbm = 500` no crea un segundo umbral: se normaliza a 1000; otros valores se rechazan.
4. 1.000 kg/m³ no exige motivo ni rol elevado; `manual`, `excel_yiwu` y el reemplazo mantienen motivo y admin o contabilidad.
5. Las tarifas congeladas antes de la 0602 no cambian ni en importe ni en exceso ni en umbral; los contenedores 59 y 64 quedan intactos.
6. El guardián rechaza un UPDATE de `amount_to_invoice` por API.
7. La calculadora web sigue igual (1.000/$2) y `calcQuoteTotal` aplica la misma regla por CBM.
8. La migración 0602 tiene espera declarada, no se aplica y la PR queda abierta para revisión y OK nominal de Sam.

## Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio | cumplimiento | esta spec con allowlist exacta |
| AUD-01 | cumplimiento | la tarifa congelada conserva la auditoría de 0496; el guardián sigue inmutable |
| ERR-01 | cumplimiento | los errores propios conservan `hint = 'dtd-tarifa'` |
| Producción | cumplimiento | la 0602 no se aplica; espera declarada y OK nominal pendiente |
| Datos personales | no aplica | no se capturan ni mueven datos personales nuevos |

## Validación

Focal en PGlite (0496 + 0602: filas viejas intactas, 59/64 sin cambios, exceso a $2/kg, mínimo, sin exceso, normalización de 500 y guardián), unitarias de tarifa congelada y estimados, prueba del copy de la guía de Alibaba (14/14), ESLint de lo tocado, `pnpm typecheck`, `pnpm docs:check` (709 specs) y `pnpm sdd:check`: **PASÓ** tras incorporar `origin/main` `62b1c29a8`. No se ejecutaron `pnpm verify`, build ni e2e completos por instrucción de la tarea. Evidencia y límites en `.agents/handoffs/0732-sobrepeso-unificado.md`.
