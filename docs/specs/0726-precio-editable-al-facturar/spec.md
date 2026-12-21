---
sdd: "0726"
title: "Precio editable por carga al facturar"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0718", "0674", "0690"]
confidencialidad: interno
---

# SDD-0726 — Precio editable por carga al facturar

## Contexto

Pedido de Sam sobre «Ítems y precios» de una pre-orden desde Embarques: quien factura (Armando, Alejandro y el propio Sam) necesita poder cambiar el precio de una línea al facturar, porque cada carga puede tener detalles distintos.

Hoy, al elegir un producto o servicio del catálogo, el precio queda bloqueado (`disabled={!!l.itemId}` en los dos editores) y el servidor lo exige igual al de la tarifa. La decisión anterior era «el precio del catálogo queda fijo» (SDD-0718). Este pedido la reemplaza: **el precio del catálogo es el valor sugerido, pero se puede ajustar por línea y por carga.**

## Alcance

Solo aplicación. Sin migraciones, sin cambiar permisos ni roles.

1. **Precio editable.** En el editor de pre-órdenes de Embarques y en el editor de Facturación, el campo de precio queda habilitado también para las líneas con ítem del catálogo. La cantidad, el concepto y el IVA se comportan como antes.
2. **Ajuste explícito por línea.** Al editar el precio se marca `precioManual: true` en esa línea (JSON de `invoice.lines`, sin migración). La línea conserva `itemId`, descripción, unidad y envío.
3. **No se pisa el ajuste.** Con `precioManual`, el editor no recalcula el precio al cambiar la cantidad ni al reabrir la pre-orden. Al elegir otro ítem del catálogo, el ajuste se reinicia y vuelve la tarifa sugerida.
4. **Servidor.** `validarItemsVenta` sigue comprobando referencia, descripción, unidad, cantidad y moneda contra el catálogo, y valida el precio contra la tarifa solo cuando la línea no tiene `precioManual`. Con el ajuste, acepta el precio escrito (normalizado, no negativo) y el total se recalcula como siempre.
5. **Lectura posterior.** `linesToDraft`, `draftToLines` y `normalizeLines` conservan `precioManual`, de modo que al volver a editar la pre-orden el precio ajustado no se pierde. No se imprime ni se muestra como campo separado al cliente.
6. **Referencia visual.** Si la línea tiene ajuste, el editor muestra «Precio ajustado» en lugar del precio de tarifa activo para no presentar la tarifa como si fuera el precio cargado.

## No entra

- Cambiar el catálogo, los permisos de Facturación o quién puede facturar.
- Cambiar la emisión, los asientos, el PDF, el correo o el portal.
- Nuevos campos de descuento, impuestos o notas.
- Editar tarifas del catálogo desde la nota.

## Reglas que se conservan

- Solo borradores/pre-órdenes se editan; emitir sigue por el último sí y con `write_version`.
- El total, los descuentos y el IVA se recalculan con `calcInvoiceTotals`.
- Una línea nueva sin `precioManual` sigue tomando la tarifa del ítem, incluidos los tramos por volumen.
- `validarItemsVenta` sigue rechazando referencias inexistentes, descripciones/unidades que no coinciden y cantidades inválidas.

## Allowlist

- `lib/studio/invoice-types.ts`
- `lib/studio/validar-items-venta.ts`
- `lib/studio/__tests__/invoice-types.test.ts`
- `lib/studio/__tests__/tarifa-volumen.test.ts`
- `app/studio/(app)/facturacion/_components/useTarifasVolumen.ts`
- `app/studio/(app)/facturacion/_components/SelectorItem.tsx`
- `app/studio/(app)/facturacion/_components/AjustesLinea.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.conserva-embarque.test.tsx`
- `app/studio/(app)/embarques/_components/FacturarFlotantes.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `docs/specs/0726-precio-editable-al-facturar/`, `docs/specs/README.md`
- `.agents/handoffs/precio-editable-facturar-0726.md`

## Criterios de aceptación

1. En Embarques, el precio de una línea con ítem del catálogo se puede editar y guardar; el total cambia al nuevo precio y se emite ese total tras el último sí.
2. En Facturación, el precio de una línea con ítem del catálogo también se puede editar y guardar.
3. Cambiar la cantidad después de ajustar el precio no lo reemplaza por la tarifa; reabrir la pre-orden conserva el precio ajustado.
4. Elegir otro ítem reinicia el ajuste y vuelve a la tarifa del catálogo; una línea sin `precioManual` sigue recalculando con tramos por volumen.
5. `validarItemsVenta` acepta una línea con `precioManual` y precio distinto de la tarifa, y sigue rechazando una línea sin ajuste cuyo precio no corresponde a la cantidad.
6. `precioManual` sobrevive a `linesToDraft`, `draftToLines` y `normalizeLines`; no aparece como dato visible del cliente.
7. Las pruebas existentes de SDD-0718, catálogo y volúmenes siguen pasando, con los casos nuevos de precio ajustado.
