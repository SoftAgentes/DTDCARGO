---
sdd: "0734"
title: "Portal del cliente: precio estimado desde la recepción en China o el consolidado"
status: in-progress
author: "Worker (Orca)"
created: 2026-12-22
updated: 2026-12-22
supersedes: null
superseded_by: null
related: ["0571", "0729", "0732"]
confidencialidad: interno
---

# SDD-0734 - Portal del cliente: precio estimado en China

## Contexto

SDD-0732 dejó `calculator_settings` con la regla de sobrepeso configurable
(1.000 kg/CBM incluidos y $2/kg extra por defecto en Ajustes), la congelación
automática de la tarifa de la recepción en China y del consolidado
(`congelar_tarifa_recepcion_automatica`), y el monto en
`shipment_rate_snapshots.amount_to_invoice`. SDD-0729 mostró el estimado en
Studio › Embarques sólo para `accounting`/`admin`.

El cliente del Portal todavía no veía ese monto: en `/portal/compras/[code]` veía
cajas, CBM y peso de cada recepción, y en `/portal/envios/[code]` veía el volumen
y el peso del envío, pero ningún precio hasta que apareciera la factura.

## Decisión

1. **Superficie del Portal, sólo en los detalles.**
   - `/portal/compras/[code]`: bajo cada recepción en bodega (China) se muestra
     su precio estimado, o «Pendiente de medida», o el monto real si esa
     recepción ya está facturada. Si la compra tiene factura viva
     (`prealertas.invoice_id` o su orden de venta), se muestra una sola vez el
     monto real de la factura y no se estiman las recepciones.
   - `/portal/envios/[code]`: en «Detalle de la carga» se muestra el estimado del
     envío (suma de los snapshots vivos de sus recepciones, o cálculo con la
     medida del envío si es un consolidado sin recepciones vinculadas). Con
     factura viva que cubre el envío se muestra el monto real y no el estimado.
     Si hay recepciones vinculadas, los snapshots parciales se usan por
     recepción (no se descartan para recalcular el envío entero) y una recepción
     que no resuelve como estimado (sin medida o sin precio) deja el envío en
     `pendiente_medida` o `sin_precio`, nunca en un monto inventado con la
     medida del envío.
   - No se cambian las listas de Mis compras / Mis envíos ni el estado de cuenta.
2. **Etiqueta y copy.** El bloque se rotula «Precio estimado» con la palabra
   «Estimado» visible y la aclaración «Es un estimado, no un cargo ni un saldo.
   El monto final se confirma al facturar.». El estado sin medida dice
   «Pendiente de medida» y nunca pinta un monto. El estado sin precio no pinta
   nada.
3. **Fuente de cálculo, sin fórmulas nuevas.**
   - Primero se lee la fila viva de `shipment_rate_snapshots` por recepción
     (`superseded_at is null`, con `tenant_id`, `client_markbox` y `client_id`
     explícitos). Ese monto ya se congeló con tarifa del cliente → precio
     público y sobrepeso de `calculator_settings`; cambiar Ajustes no altera
     montos congelados.
   - Si falta el snapshot y la recepción tiene CBM y peso (> 0), se llama a
     `congelarTarifaAutomaticaRecepcion` (misma RPC de SDD-0732, service_role,
     best-effort) y se relee el snapshot. Un fallo de la RPC no rompe la
     pantalla.
   - Si aun así no hay snapshot, se calcula con `estimarPrecioConTarifa`
     (SDD-0729), que usa `calcularEnvioLCL` de la calculadora. Orden de tarifa:
     tarifa del cliente (propia/pactada/descuento; la casa no compite con el
     precio público) → precio público de `/tarifas` → respaldo de `CONFIG`.
     Para el consolidado público sin tarifa del cliente se usa
     `CONSOLIDADO_CBM_RATE`, igual que `/tarifas` y SDD-0729. La regla de
     sobrepeso sale de `getReglaSobrepeso(tenant)` (Ajustes) sobre los parámetros
     públicos de la calculadora.
   - `resolveRateForClient` acepta un `tenantId` opcional para lecturas con
     service_role: agrega `tenant_id` explícito en lista de la casa, lista del
     cliente y búsqueda de tarifas, manteniendo igual el camino del Studio.
   - Medida completa = CBM > 0 y peso > 0 (el mismo criterio de SDD-0732). Si
     falta alguna, el estado es `pendiente_medida`.
4. **Factura emitida manda.** Se leen facturas vivas del principal
   (`status` en emitida/parcial/pagada/vencida, no borrador ni anulada) con
   `tenant_id` + `client_markbox` explícitos. Una factura cubre un envío por
   `shipment_id`, `shipment_code`, `lines[].shipmentCode` o la OV del recibo de
   China (`warehouse_receipts_cn.sales_order_id` directo o vía
   `prealertas.sales_order_id`/`invoice_id` de su prealerta); cubre una compra
   por `prealertas.invoice_id`, su orden de venta o la OV del recibo. Con
   factura viva se muestra el monto real (enlace a `/portal/facturas/[code]`) y
   no se pinta el estimado.
5. **Balance y estado de cuenta intactos.** El estimado es sólo presentación:
   no se guarda en `invoices`, no suma al estado de cuenta, no altera montos
   facturados ni saldos. No se tocan los ítems del catálogo al leer líneas
   históricas (comportamiento ya corregido en #921: una factura con un ítem
   desactivado sigue siendo legible y cuenta como emitida).
6. **Aislamiento.** Las lecturas de `warehouse_receipts_cn`,
   `shipment_rate_snapshots`, `invoices` y `shipments` usan el admin client con
   filtro EXPLÍCITO por `tenant_id` y `client_markbox` (y `client_id` en los
   snapshots), a partir del principal resuelto por la sesión del Portal. Los
   ids que llegan al admin son los ya verificados por `getPrealertaByCode` /
   `getMyShipment`. Sin datos de otros clientes ni de otro tenant con el mismo
   Shipping Mark.
7. **Sin migraciones.** No hay cambios de esquema, RLS ni permisos.

## Alcance

### Entra

- `lib/portal/precio-estimado.ts` (nuevo): resolución de precio para compra
  (por recepción) y envío (consolidado), lectura de snapshots, congelación
  automática best-effort, fallback con la lógica de la calculadora/facturación
  existente, cruce de facturas vivas y estados `estimado` / `pendiente_medida` /
  `facturado` / `sin_precio`.
- `lib/studio/price-books/price-book-queries.ts`: `tenantId` opcional en
  `resolveRateForClient` y helpers para lecturas service_role del Portal, con
  resolución de lista por cadena de aliados scopeada al tenant.
- `app/portal/_components/PortalPrecioEstimado.tsx` (nuevo): bloque visual
  reutilizable con la etiqueta «Estimado», el enlace a la factura cuando está
  facturado y «Pendiente de medida».
- `app/portal/(app)/compras/[code]/page.tsx`: cálculo e inserción del bloque
  en la tarjeta de recepción en bodega (por recepción o facturado de la compra).
- `app/portal/(app)/envios/[code]/page.tsx` y
  `app/portal/(app)/envios/[code]/_components/PortalShipmentDetailNorte.tsx`:
  prop `precio` opcional, cálculo en servidor y render en «Detalle de la carga».
- Pruebas focales de resolución, componente y páginas.
- Spec `0734` y handoff en `.agents/handoffs/task_887be224e45b.md`.

### No entra

- Listas de Mis compras / Mis envíos, portada, Finanzas, facturas ni PDF del
  estado de cuenta.
- FCL y transporte terrestre: no tienen fórmula pública por volumen/peso en la
  calculadora; si no hay factura quedan en `sin_precio`.
- Recalcular snapshots congelados existentes, editar facturas, cobros o
  migraciones.
- Nuevas pantallas de detalle ni cambios de navegación.

## Limitaciones documentadas

- Un consolidado sin recepciones vinculadas se calcula al vuelo con la medida
  del propio envío y los Ajustes vigentes; no tiene snapshot propio donde
  congelar la regla. Con recepciones vinculadas no se usa ese fallback: si una
  recepción no resuelve como estimado, el envío queda `pendiente_medida` o
  `sin_precio`.
- En el detalle de la compra, si una recepción quedó facturada por el envío al
  que pertenece, su bloque muestra el monto real de esa factura; si la factura
  cubre varias recepciones del mismo envío, la misma factura puede repetirse
  por recepción (no se inventa un prorrateo).
- La congelación automática invocada desde el Portal es best-effort y sólo corre
  cuando falta la tarifa viva y la medida está completa; si la RPC no está
  disponible, el fallback local muestra el monto calculado sin crear snapshot.

### Hallazgos bajos de la revisión (documentados, sin cambiar ahora)

- **Reglas duplicadas en `price-book-queries`:** para la lectura service_role
  del Portal se agregaron `resolvePriceBookForClientScoped` y
  `findRateInBookScoped`, que replican parte de la resolución de
  `resolve_price_book`/`findRateInBook` con `tenant_id` explícito. Conviene
  unificarlas en una sola implementación compartida en una tarea aparte.
- **Consulta de facturas sin paginar:** `leerFacturasVivas` lee todas las
  facturas vivas del principal en una consulta sin paginación; con carteras
  grandes conviene paginar o leer por lote de envíos.
- **Congelación como efecto de un GET:** las páginas de detalle del Portal
  llaman `congelarTarifaAutomaticaRecepcion` cuando falta snapshot y hay
  medida, es decir, una lectura puede crear una fila congelada. Es la
  automatización de SDD-0732 y es best-effort; a futuro puede moverse a una
  acción o job dedicado.

## Allowlist exacta

| Archivo | Cambio |
|---|---|
| `lib/portal/precio-estimado.ts` | resolución de precio estimado/facturado para compras y envíos del Portal |
| `lib/studio/price-books/price-book-queries.ts` | `tenantId` opcional para lectura service_role con filtro explícito |
| `app/portal/_components/PortalPrecioEstimado.tsx` | bloque visual reutilizable (`Estimado`, `Pendiente de medida`, `Facturado`) |
| `app/portal/(app)/compras/[code]/page.tsx` | integra el precio por recepción y el facturado de la compra |
| `app/portal/(app)/envios/[code]/page.tsx` | calcula el precio del envío y lo pasa al detalle |
| `app/portal/(app)/envios/[code]/_components/PortalShipmentDetailNorte.tsx` | prop `precio` y render en Detalle de la carga |
| `lib/portal/__tests__/precio-estimado.test.ts` | pruebas de snapshot, tarifa cliente vs público, sobrepeso, pendiente, factura y aislamiento |
| `app/portal/_components/__tests__/PortalPrecioEstimado.test.tsx` | pruebas del bloque visual |
| `app/portal/(app)/envios/[code]/__tests__/precio-estimado.test.tsx` | integración del detalle del envío |
| `app/portal/(app)/compras/[code]/__tests__/precio-estimado.test.tsx` | integración del detalle de la compra |
| `docs/specs/0734-portal-precio-estimado-china/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_887be224e45b.md` | handoff |

## Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| Cambio de producto no trivial | cumplimiento | esta spec con allowlist exacta y handoff |
| AUD-01 (datos por tenant) | cumplimiento | todas las lecturas admin filtran `tenant_id` + `client_markbox` (+ `client_id` en snapshots); pruebas de aislamiento |
| AUD-02 (sin datos de otros clientes) | cumplimiento | scope derivado del principal Portal; ids ya verificados por sesión |
| Dinero en dólares (SDD-0687) | cumplimiento | estimado y facturado se formatean con `formatInvoiceAmount` / `formatoEnDolares` en USD con la tasa guardada; sin tasa se muestra en su moneda |
| Datos personales | no aplica | no se capturan ni mueven datos personales nuevos |
| Producción / migraciones | no aplica | sin migración; no se tocó Supabase de producción |

## Criterios de aceptación

1. Desde que una recepción en China o un consolidado tiene CBM y peso, el
   cliente ve en el Portal el monto estimado con la etiqueta «Estimado» y la
   aclaración de que no es un cargo ni un saldo.
2. El estimado usa la misma lógica de la calculadora y de SDD-0732: snapshot
   congelado primero (usado por recepción aunque sea parcial), tarifa del
   cliente antes que precio público, y sobrepeso con los valores de Ajustes;
   cambiar Ajustes no altera un snapshot congelado. Una recepción que no
   resuelve como estimado no produce un monto equivocado con la medida del
   envío.
3. Sin CBM o sin peso se muestra «Pendiente de medida» y nunca un monto; una
   factura emitida (incluida la que nace de la OV del recibo de China) muestra
   el monto real y no el estimado.
4. El estimado no entra al estado de cuenta ni altera montos facturados; las
   lecturas no devuelven datos de otro tenant/cliente con el mismo Shipping
   Mark.
5. Una factura con un ítem de catálogo desactivado se sigue leyendo como
   facturada (sin filtrar líneas históricas).
6. Pruebas focales, ESLint de lo tocado, `pnpm typecheck`, `pnpm docs:check` y
   `pnpm sdd:check` pasan; no se corre `pnpm verify` completo por instrucción de
   la tarea.
