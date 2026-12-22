---
sdd: "0731"
title: "Blindar la facturación del contenedor: excluir DTD-0000 y evitar el doble motor"
status: in-progress
author: "Dir_DTD"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0674", "0690", "0718", "0128", "0072", "0645", "0662", "0664"]
confidencialidad: interno
---

# SDD-0731 — Blindar la facturación del contenedor

> Antes de facturar el contenedor 64, el comodín `DTD-0000` queda fuera de «Facturar todo» y de
> cualquier emisión, y el motor legado de órdenes de venta deja de emitir si ya existe una
> pre-orden o factura del cliente/embarque.

## Contexto

La facturación de Embarques por contenedor (SDD-0674 → SDD-0690 → SDD-0718) trabaja sobre
pre-órdenes en borrador (`invoices.shipment_id`), con precios de CBM × tarifa, y excluye al comodín
`DTD-0000` al cargar los lotes. En paralelo sigue vivo el motor legado de Órdenes de venta
(SDD-0072): `autoInvoiceForReceipt`, llamado desde `app/studio/(app)/cn/actions.ts` al consolidar
una recepción, prorratea por cajas el total de una OV y emite una factura `emitida` sin
`shipment_id` mediante la RPC `sales_order_claim_and_invoice` (migr 0128).

El análisis de `main` (`91560a853`) confirmó dos riesgos antes de facturar el 64. Esta spec los
reprodujo con pruebas y los corrige sin migraciones, sin tocar montos ya emitidos y sin desactivar
el flujo legítimo de órdenes de venta.

## Hallazgos reproducidos (base `91560a853`)

### A · `DTD-0000` facturable

- `app/studio/(app)/embarques/_components/FacturarContenedor.tsx` tomaba todos los clientes del
  contenedor con `clientMarkbox` no vacío, sin excluir `DTD-0000`. La tabla ofrecía «Facturar» al
  comodín, `pendientes`/`revisables` lo contaban y «Facturar todo» lo incluía.
- `app/studio/(app)/embarques/preorden-actions.ts` permitía crear, guardar y leer una pre-orden
  del comodín; `facturar-actions.ts` aceptaba emitirla o facturarla con monto.
- **Reproducción:** con un contenedor que tiene `DTD-0000` y un cliente real, la prueba de
  `EmbarquesClient.facturar.test.tsx` mostraba la fila `DTD-0000` con su botón «Facturar» y
  «Facturar todo (2 pre-órdenes)», y el contenedor con solo `DTD-0000` pintaba la sección de
  facturación. Las pruebas de acciones llamaban a la RPC sin rechazar el comodín.

### B · Dos motores de facturación

- `lib/studio/sales-orders/actions.ts::autoInvoiceForReceipt` evalúa el gate `canAutoInvoice`
  (CBM, peso, adjuntos, verificación humana) y llama a `sales_order_claim_and_invoice` (0128).
  Esa RPC solo mira `prealertas.invoice_id` y las facturas con el mismo `sales_order_id`; no
  consulta pre-órdenes ni facturas ligadas a un embarque del cliente.
- `emitirPreordenesExc0674Action` / `exc0674_emitir_borradores` (0569) tampoco ven una factura
  legada (no está en `exc0674_facturas`, ni tiene `shipment_id`). Por eso los dos motores podían
  emitir dos facturas para el mismo cliente/embarque, una por cajas y otra por CBM × tarifa.
- **Alcance en el contenedor 64:** las recepciones del cargador (`scripts/consolidados/lote-sql.ts`
  líneas 632-641) nacen con `status = 'consolidado'`, `prealerta_id` nulo e `invoice_verified_at`
  nulo, así que el hook de `changeReceiptStatusAction` no dispara para ellas en el flujo normal.
  Pero el riesgo es real para cualquier recepción con `prealerta_id` que resuelva una OV y esté
  verificada para facturar y consolidada —incluido un embarque que ya tenga pre-orden o factura del
  motor de contenedores—: el gate no mira facturas vivas del cliente y la RPC 0128 sí emite.
- **Reproducción:** la prueba de `invoicing.test.ts` con una pre-orden `borrador` ligada al
  embarque del cliente, una prealerta con OV y la recepción verificada llamaba a la RPC y devolvía
  `{ ok: true, invoiceCode: "F-C1" }`. El mismo resultado se repetía para una factura ya emitida
  de otro embarque del mismo cliente y para el comodín `DTD-0000`.

## Correcciones

### A · Exclusión del comodín en pantalla y servidor

- `lib/studio/exc0674.ts` gana la regla pura `MARKBOX_COMODIN`, `esMarkboxComodin` y
  `MENSAJE_COMODIN_NO_FACTURABLE`.
- `FacturarContenedor.tsx` filtra al comodín de la lista de clientes facturables: no aparece como
  pendiente, no se cuenta en «Facturar todo» ni se emite. Un contenedor donde solo hay comodín no
  pinta la sección de facturación.
- `contenedorFacturado` (`lib/studio/embarques-contenedores.ts`) ignora el comodín, para que la
  insignia «Facturado» del encabezado no quede pendiente de un cliente que no existe.
- Guardas en servidor, no solo en la UI:
  - `facturarExc0674Action`: rechaza cualquier monto para `DTD-0000` antes de la RPC.
  - `emitirPreordenesExc0674Action`: lee las pre-órdenes (la misma lectura que ya usaba para
    `write_version`), comprueba el `client_markbox` de la factura y el `client_markbox` del
    embarque que usa la RPC 0569. Rechaza el lote si el comodín aparece en cualquiera de los dos,
    si el embarque no se puede comprobar o si el markbox de la factura difiere del embarque sin
    ser el caso legítimo de aliado raíz del cliente (se recalcula la cadena `aliados` → cliente
    raíz). No llama a la RPC si rechaza.
  - `crearPreordenExc0674Action` y `guardarPreordenExc0674Action`: rechazan crear o editar una
    pre-orden del comodín.
  - **Facturación directa (revisión de la PR #926):** `createInvoice`, `updateInvoice`,
    `emitInvoice` y `duplicateInvoice` en `app/studio/(app)/facturacion/actions.ts` aplican
    `esMarkboxComodin` con el mismo mensaje. Un borrador viejo del comodín no se emite mientras
    siga en `DTD-0000`, pero sí se puede editar para cambiarlo a un cliente real y después
    emitirlo; tampoco se permite crear, guardar ni duplicar con el comodín.
  - El motor legado (`autoInvoiceForReceipt`) también rechaza `DTD-0000` antes de emitir.
- No hace falta migración para este control: la UI y las server actions cierran los caminos del
  Studio, Facturación y la emisión legada. Una guarda dentro de las RPC `exc0674_*` sería defensa
  en profundidad y exige migración; queda como seguimiento, sin aplicarla.

### B · Guarda del motor legado frente a pre-orden/factura vigente

- `autoInvoiceForReceipt` llama, después del gate y antes de la RPC 0128, a
  `bloqueoPorPreordenOFacturaVigente`. La guarda, acotada al mismo embarque o a la misma
  consolidación de la recepción (corrección de la revisión de la PR #926):
  1. reúne los Shipping Marks de la recepción y de su prealerta (normalizados) y los embarques
     enlazados por `receipt.shipment_id` / `prealerta.shipment_id`;
  2. bloquea si el cliente es `DTD-0000`;
  3. resuelve la consolidación vigente de esos embarques en `consolidation_items` (asignación
     más reciente) y añade los embarques del **mismo cliente** (igualdad normalizada de
     `client_markbox`, sin `ilike` ni tope de 1000) que están en esa consolidación; una factura
     vieja del cliente en otro contenedor no bloquea;
  4. busca en `invoices` del tenant, vivas (`deleted_at is null`) y no anuladas
     (`status <> 'anulada'`), una con `shipment_id` en esos embarques, en tramos de 100 ids y
     `limit 1`.
- **Caso real del llamador CN (revisión posterior de la PR #926):** al consolidar,
  `changeReceiptStatusAction` sobrescribe `warehouse_receipts_cn.shipment_id` con el shipment
  contenedor `consolidado_lcl` (que no está en `consolidation_items`) y
  `prealertas.shipment_id` queda null en el flujo de OV. La guarda ahora:
  - recibe `previousShipmentId` capturado antes de la sobrescritura desde `cn/actions.ts` y lo
    suma a los embarques directos;
  - si aun así no resuelve una consolidación por los embarques directos, busca los embarques
    vivos del cliente por su Shipping Mark normalizado (consulta paginada, sin tope fijo) y mira
    sus `consolidation_items`; toma la consolidación **más reciente** del cliente y acota el
    alcance a sus embarques del mismo cliente en esa consolidación. Así una pre-orden individual
    del mismo cliente en el contenedor bloquea aunque la recepción apunte al contenedor, y un
    cliente de otro contenedor (u otra factura vieja del mismo cliente en un contenedor anterior)
    no bloquea.
- Si existe un documento vivo, devuelve `{ ok: false, reason }` (sin `notApplicable`) con el
  código del documento y no llama a la RPC ni publica asiento; el hook de `changeReceiptStatusAction`
  escribe el motivo en el timeline de la recepción. Si bloquea por `DTD-0000` o si la lectura
  falla, también devuelve motivo visible y no emite (fail-closed). Las pre-órdenes borradas y las
  facturas anuladas no bloquean; un reintento tras una factura legada sin `shipment_id` sigue
  siendo idempotente por la RPC 0128 (`already_invoiced`).
- No cambia montos, líneas, estados ni fechas de facturas ya emitidas. No se toca la migración
  0128 ni la RPC `sales_order_claim_and_invoice`.
- **Impacto de desactivar el hook al consolidar:** se evaluó y no se hizo. Desactivar
  `autoInvoiceForReceipt` en `changeReceiptStatusAction` apagaría también el flujo legítimo de
  órdenes de venta con recepción verificada sin pre-orden (lo cubren las pruebas de
  `auto-invoice-caracas-event.test.ts` y la capa pura de `invoicing.test.ts`). La guarda por
  documento vigente es el cambio mínimo seguro: solo bloquea cuando ya hay pre-orden/factura del
  cliente o embarque.
- Se añadió una lectura literal de `invoices` en `lib/studio/sales-orders/actions.ts` (mismo
  cliente admin del motor, tenant explícito, columnas mínimas `id, invoice_code, status`); queda
  declarada en `scripts/__tests__/invoice-read-boundary.test.mjs` (1 → 2 lecturas en el archivo;
  total 56 → 57).

### Prorrateo por cajas: dónde sigue aplicando

`computeReceiptInvoiceAmount` y el espejo SQL de la 0128 siguen vigentes para el flujo legítimo de
Órdenes de venta: estimado → OV → prealerta atada a la OV → recepción verificada por un operador →
consolidación → factura parcial por cajas (1 OV : N facturas). Las facturas parciales legadas no
llevan `shipment_id`, así que la guarda nueva no las confunde ni bloquea la segunda caja de la
misma OV. El prorrateo por cajas deja de aplicarse cuando ya existe una pre-orden o factura del
motor por contenedor para ese cliente/embarque: ahí manda el precio por CBM × tarifa.

## Migraciones

No requiere migración nueva. No se aplicó ninguna migración. Las RPC 0128/0564/0569 no se
modificaron.

## Archivos autorizados

- `app/studio/(app)/embarques/_components/FacturarContenedor.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `app/studio/(app)/embarques/facturar-actions.ts`
- `app/studio/(app)/embarques/__tests__/facturar-exc0674-action.test.ts`
- `app/studio/(app)/embarques/preorden-actions.ts`
- `app/studio/(app)/embarques/__tests__/preorden-actions.test.ts`
- `app/studio/(app)/cn/actions.ts`
- `app/studio/(app)/facturacion/actions.ts`
- `app/studio/(app)/facturacion/__tests__/factura-congela-la-tasa.test.ts`
- `app/studio/(app)/cn/__tests__/auto-invoice-caracas-event.test.ts`
- `lib/studio/embarques-contenedores.ts`
- `lib/studio/exc0674.ts`
- `lib/studio/sales-orders/actions.ts`
- `lib/studio/sales-orders/__tests__/invoicing.test.ts`
- `lib/studio/__tests__/embarques-cajas-y-monto.test.ts`
- `scripts/__tests__/invoice-read-boundary.test.mjs`
- `docs/specs/0731-blindar-facturacion-contenedor/spec.md`
- `docs/specs/README.md`
- `.agents/handoffs/task_0f73436f5d0b.md`

## Criterios de aceptación y evidencia

1. Un contenedor con `DTD-0000` y un cliente real solo lista y emite para el real; el comodín no
   aparece como pendiente ni en «Facturar todo». **PASÓ** (pruebas de UI).
2. Un contenedor donde solo hay `DTD-0000` no ofrece facturación. **PASÓ**.
3. Las acciones de servidor rechazan crear, guardar, emitir o facturar con monto al comodín sin
   llamar a la RPC; Facturación directa rechaza crear-y-emitir, emitir, guardar y duplicar con
   `DTD-0000`, y permite corregir un borrador del comodín a un cliente real y emitirlo. **PASÓ**.
4. El motor legado no emite si ya existe una pre-orden o factura vigente del mismo embarque o de
   la misma consolidación del cliente (incluida la facturada al aliado raíz); una factura vieja
   en otro contenedor no bloquea; anuladas/borradas no bloquean; no emite para `DTD-0000`;
   fail-closed si no puede comprobar; reintento legado sin `shipment_id` sigue idempotente; y
   sigue emitiendo el flujo legítimo de OV sin pre-orden. **PASÓ**.
5. La insignia «Facturado» del encabezado no cuenta al comodín. **PASÓ**.
6. `emitirPreordenesExc0674Action` comprueba también el markbox del embarque y rechaza comodín
   o divergencia sin aliado raíz. **PASÓ**.
7. El timeline de la recepción registra el motivo cuando bloquea por pre-orden/factura o
   comodín. **PASÓ**.
8. Pruebas focales, embarques, `rbac`/`exc0674`, ESLint, typecheck, `docs:check` y `sdd:check`.
   **PASÓ** (detalle en el handoff).

## Gobernanza

- **AUD-01 / MP-01:** no se añaden escrituras nuevas ni borrados; la guarda solo evita emisiones
  que habrían duplicado o facturado al comodín.
- **No aplica** a datos personales nuevos: no se capturan ni mueven campos personales nuevos.
- **No conformidad detectada:** el inventario de lecturas de facturas exige declarar el nuevo
  lector; se actualizó la línea base con su justificación (mismo patrón de SDD-0576/0718).
- **Fuera de alcance / riesgo residual:** guardas SQL dentro de las RPC 0128/0564/0569
  (requieren migración; no se creó ni aplicó ninguna) y limpieza de pre-órdenes del comodín que
  pudieran existir en producción (no se leyeron ni se tocaron datos de producción). El camino
  inverso (factura legada de OV primero y luego pre-orden moderna) sigue pendiente de criterio
  del Director porque la factura legada no tiene `shipment_id`. `markboxFacturadoCompatible`
  recorre como máximo 10 niveles de aliados frente a 32 de la RPC 0569: es un residuo conservador
  deliberado (si hay una cadena más profunda, la emisión desde Embarques se rechaza y se corrige
  el dato; no se relaja la guarda).
