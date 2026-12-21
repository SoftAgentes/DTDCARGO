# Handoff · Precio editable por carga al facturar (SDD-0726)

Estado: implementado en la rama `codex/precio-editable-facturar-0726` (worktree `cambios-2`). Sin push ni PR todavía.

## Pedido atendido

En «Ítems y precios» de una pre-orden, Armando necesita cambiar el precio al facturar porque cada carga puede tener detalles distintos. Alejandro y Sam también deben poder editarlo. El campo estaba bloqueado para cualquier línea con ítem del catálogo.

## Qué cambió

- `InvoiceDrawer.tsx` y `FacturarFlotantes.tsx`: el precio queda habilitado también con ítem del catálogo. Al editarlo se marca `precioManual: true`.
- `useTarifasVolumen.ts`: con `precioManual` no recalcula el precio al cambiar cantidad ni al reabrir; sin ajuste, los tramos por volumen siguen igual.
- `SelectorItem.tsx`: elegir otro ítem reinicia el ajuste y vuelve la tarifa sugerida.
- `AjustesLinea.tsx`: una línea del catálogo con ajuste muestra «Precio ajustado» en lugar de presentar la tarifa como activa.
- `invoice-types.ts`: `precioManual` viaja por `linesToDraft`, `draftToLines` y `normalizeLines`, dentro del JSON de la línea. Sin migración.
- `validar-items-venta.ts`: sigue validando referencia, descripción, unidad, cantidad y moneda; exige el precio de tarifa solo si la línea no tiene `precioManual`.

## Evidencia

| Comprobación | Resultado |
|---|---|
| `pnpm test` de `InvoiceDrawer.conserva-embarque.test.tsx`, `EmbarquesClient.facturar.test.tsx`, `tarifa-volumen.test.ts`, `catalogo-venta.test.ts`, `invoice-types.test.ts` | PASÓ — 5 archivos, 107 pruebas |
| Repetición de los dos archivos de UI tras ajustar la etiqueta «Precio ajustado» | PASÓ — 2 archivos, 45 pruebas |
| `pnpm test app/studio/(app)/embarques/__tests__/preorden-actions.test.ts` | PASÓ — 12 pruebas |
| `pnpm typecheck` | PASÓ |
| `pnpm exec eslint` sobre los archivos tocados | PASÓ — 0 errores, 0 advertencias |
| `pnpm docs:check` | PASÓ — índice sincronizado con 704 specs |
| `pnpm sdd:check` | PASÓ — sin números repetidos |
| `pnpm governance:check` / `pnpm components:check` | PASÓ |
| Suite ampliada de `facturacion/_components`, `embarques` y `lib/studio/__tests__` | NO EJECUTADA completa — se detuvo por duración; las pruebas focalizadas de arriba sí corrieron |
| `node scripts/check-build.mjs` | NO EJECUTADO completo — se detuvo por duración para fusionar; `typecheck`, lint y pruebas focalizadas sí pasaron |
| `pnpm verify` completo | NO EJECUTADO — se están corriendo los pasos de producto por separado |

## Pendiente de esta tarea

- Cerrar evidencia con la suite ampliada y el build; actualizar esta tabla.
- Publicar rama / PR si lo autoriza Sam.
- Smoke con Armando/Alejandro: editar el precio de una línea con ítem del catálogo en una pre-orden, cambiar cantidad, reabrir y confirmar que se conserva antes del último sí.

## FUERA DE ALCANCE DETECTADO

- No cambia permisos ni quién puede facturar: siguen siendo los roles de Facturación de SDD-0674.
- No cambia el PDF, el correo, la emisión ni los asientos.
- La tarifa del catálogo sigue siendo la sugerida por defecto; editar el precio no modifica el catálogo.
