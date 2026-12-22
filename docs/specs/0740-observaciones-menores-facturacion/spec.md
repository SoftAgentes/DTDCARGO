---
sdd: "0740"
title: "Observaciones menores de precio manual y catálogo al facturar"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-22
updated: 2026-12-22
supersedes: null
superseded_by: null
related: ["0725", "0726", "0727", "0718"]
confidencialidad: interno
---

# SDD-0740 - Observaciones menores de precio manual y catálogo al facturar

## Contexto

Revisión de la PR #920 (SDD-0725 alta de cliente desde «Asignar cliente» y SDD-0726
precio editable al facturar). Quedaron observaciones menores de validación y
permisos que no cambian el comportamiento acordado, pero deben cerrarse antes de
dar esas entregas por cerradas:

- `validarItemsVenta` acepta cualquier `unitPrice` cuando la línea tiene
  `precioManual`: no exige positivo, finito ni máximo dos decimales.
- «+ Crear cliente nuevo» se ofrece a cualquier rol que vea el diálogo, aunque su
  rol no tenga permiso de edición de Clientes (la server action sí lo rechaza).
- «Precio ajustado» sólo aparecía en líneas con `itemId` y se ocultaba cuando la
  línea tenía cierre de grupo.
- El reinicio de `precioManual` al elegir otro ítem ya está cubierto por
  `SelectorItem.test.tsx` (SDD-0727), pero faltaba la prueba de denegación de la
  acción nueva `createClientForAssignmentAction` para un rol sin permiso de
  Clientes.
- `leerCatalogo` expande `incluirIds` antes del `try/catch`; un cliente
  malformado con algo distinto a un array puede lanzar fuera del manejo de errores.

## Alcance

Solo aplicación. Sin migraciones, sin cambios de permisos ni de la matriz de roles.

1. **Precio manual validado en el servidor.** `validarItemsVenta` comprueba, para
   toda línea con `precioManual`, que `unitPrice` sea finito, mayor que cero y con
   máximo dos decimales (`Number(unitPrice.toFixed(2)) === unitPrice`). Aplica a
   líneas del catálogo y líneas libres, antes de leer el catálogo. No cambia la
   lógica de `precioManual` ni el cálculo de totales.
2. **Alta de cliente según permiso de Clientes.** Las páginas que montan
   `ClienteDelEmbarque` / `EmbarquesClient` calculan en servidor el permiso
   efectivo de edición de Clientes (`moduleEditGate("clients")` o
   `canEditModule(role, "clients", overrides, grants)`) y lo pasan por
   `ClienteDelEmbarque` → `ReassignClientPanel` → `AsignarClienteDialog` (y por
   `EmbarquesClient` → `AsignarClienteDialog`). Sin permiso no se renderiza
   «+ Crear cliente nuevo». La server action
   `createClientForAssignmentAction` conserva `moduleEditDenial(supabase, "clients")`
   y `createClientAction` repite el candado.
3. **Etiqueta «Precio ajustado» siempre visible con ajuste.** `AjustesLinea`
   muestra la etiqueta para cualquier línea con `precioManual`, tenga o no
   `itemId`, y también cuando la línea tiene `cierre` (subtotal o descuento).
4. **Pruebas de reinicio y denegación.** Se conserva la prueba existente de
   `SelectorItem` que reinicia `precioManual: false` al elegir otro ítem. Se añade
   prueba de rol sin permiso de Clientes (`support`, `warehouse`, `marketing`)
   que no crea nada en `createClientForAssignmentAction`.
5. **Defensa de `leerCatalogo`.** `incluirIds` se valida con `Array.isArray` antes
   de expandirlo; cualquier otro valor se trata como lista vacía. Prueba con
   cliente que manda `null`, texto, objeto y número.

## No entra

- Cambiar la matriz de roles, capabilities, RLS ni migraciones.
- Cambiar el cálculo de totales, descuentos, IVA o emisión.
- Cambiar la lógica de tarifas por volumen ni el reinicio de `precioManual` al
  elegir otro ítem (ya vigente desde SDD-0726/0727).
- Nuevas pantallas, textos de copy ajenos o cambios de diseño.

## Reglas que se conservan

- SDD-0725: el alta rápida sigue usando `createClientAction`, sin email ni
  invitación al Portal.
- SDD-0726: con `precioManual` el precio escrito se acepta aunque difiera de la
  tarifa; sin `precioManual` sigue exigiendo la tarifa aplicable.
- SDD-0727: `leerCatalogo` sólo devuelve vendibles/activos más los históricos
  pedidos por id, y el selector conserva `precioManual: false` al elegir ítem.
- `normalizeLines` sigue normalizando como antes; la nueva validación sólo agrega
  rechazo cuando el precio manual resultante no cumple la regla.

## Versionado diario

La entrada de SDD-0740 vive en `docs/actualizaciones/2026-12-22.json` como
versión `2026.12.22.4`, después de `2026.12.22.1` (#933), `2026.12.22.2`
(Tracking #936) y `2026.12.22.3` (Reportes #934), que se conservan completas.
El registro `lib/studio/actualizaciones/registro.ts` mantiene el import del
archivo del día y las pruebas de menú y sección verifican cada versión dentro
de la fila real de su cambio en el tabpanel.

## Allowlist

- `lib/studio/validar-items-venta.ts`
- `lib/studio/__tests__/tarifa-volumen.test.ts`
- `app/studio/(app)/facturacion/catalogo-actions.ts`
- `app/studio/(app)/facturacion/__tests__/catalogo-actions.test.ts`
- `app/studio/(app)/facturacion/_components/AjustesLinea.tsx`
- `app/studio/(app)/facturacion/_components/AjustesLinea.test.tsx` (nuevo)
- `app/studio/(app)/tracking/[id]/_components/AsignarClienteDialog.tsx`
- `app/studio/(app)/tracking/[id]/_components/ReassignClientPanel.tsx`
- `app/studio/(app)/tracking/[id]/_components/ClienteDelEmbarque.tsx`
- `app/studio/(app)/tracking/[id]/_components/__tests__/ReassignClientPanel.test.tsx`
- `app/studio/(app)/tracking/[id]/_components/__tests__/ClienteDelEmbarque.test.tsx`
- `app/studio/(app)/tracking/[id]/__tests__/reasignar-actions.test.ts`
- `app/studio/(app)/clientes/__tests__/panel-routes.test.tsx`
- `app/studio/(app)/tracking/[id]/page.tsx`
- `app/studio/(app)/embarques/@ficha/(.)ficha-cliente/[markbox]/page.tsx`
- `app/studio/(app)/embarques/page.tsx`
- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`
- `app/studio/(app)/clientes/_components/ClientDetailContent.tsx`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
- `docs/specs/0740-observaciones-menores-facturacion/`, `docs/specs/README.md`
- `docs/actualizaciones/2026-12-22.json`
- `.agents/handoffs/task_84b8979185a7.md`

## Criterios de aceptación

1. `validarItemsVenta` rechaza `unitPrice` negativo, cero, `NaN`, infinito o con
   más de dos decimales cuando `precioManual` es verdadero, tanto en líneas de
   catálogo como en líneas libres; acepta un precio positivo de hasta dos
   decimales y no altera los totales.
2. El botón «+ Crear cliente nuevo» no se renderiza sin permiso de edición de
   Clientes; la server action `createClientForAssignmentAction` devuelve
   denegación para un rol sin ese permiso y no escribe nada.
3. «Precio ajustado» se muestra en líneas con `precioManual` aunque sean libres
   o cierren un grupo, con prueba de ambos casos.
4. La prueba de reinicio de `precioManual` al elegir otro ítem sigue pasando sin
   debilitar aserciones.
5. `leerCatalogo` no lanza cuando `incluirIds` no es un array y devuelve el
   catálogo activo/vendible normal.
6. La spec 0740 está registrada y `docs/specs/README.md` regenerado con
   `pnpm docs:index`.
