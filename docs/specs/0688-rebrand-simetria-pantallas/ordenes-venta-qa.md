# SDD-0688 · QA visual de Órdenes de venta

Ajuste focal del listado y el detalle después de SDD-0687 §21. En móvil, el listado desplaza dentro de una región nombrada y enfocada por teclado. El detalle reorganiza prealertas y facturas según el ancho disponible. «Cerrar panel» y «Cerrar orden» identifican acciones distintas, y el texto de facturas describe las vinculadas a la orden.

## Allowlist

- `app/studio/(app)/ordenes-venta/_components/OrdenesVentaClient.tsx`
- `app/studio/(app)/ordenes-venta/_components/OvDrawer.tsx`
- Esta adenda y los [handoffs del ajuste](../../../.agents/handoffs/sdd-0688-ordenes-venta-qa.md) y de su [revalidación](../../../.agents/handoffs/task_8b33d7131444.md).

## Aceptación

- A 390 px, cliente y destino legibles, última columna alcanzable sin desbordar la página, descripción y botón «Quitar» dentro de la tarjeta, y selector de asignación en su propia fila.
- A 1440 px, listado y detalle utilizables sin desplazamiento horizontal de la página.
- En ambos anchos, cinco testigos de SDD-0687 §21 conservan monto, estado, tasa o «Sin tasa», y código en una línea.
- Los rótulos de cierre y el estado sin facturas describen su efecto. Las operaciones, permisos y cálculos existentes siguen el contrato de SDD-0072 y SDD-0687.
- CI de calidad en la cabeza de la PR y revisión independiente conforme al carril de integración.
