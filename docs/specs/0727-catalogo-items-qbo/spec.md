---
sdd: "0727"
title: "Catálogo de productos y servicios completo en Inventario (modelo QuickBooks)"
status: draft
author: "SoftAgentes"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0718", "0726", "0674", "0081", "0077"]
confidencialidad: interno
---

# SDD-0727 · Catálogo de productos y servicios completo en Inventario (modelo QuickBooks)

> Sam, 2026-12-21, revisando `/studio/facturacion/F-2026-0001`: quiere el módulo de
> productos y servicios «como lo tiene QuickBooks», con una ventana de creación
> **dentro de Inventario**, para productos, servicios y la mercancía que DTD pueda
> tener algún día. Pide las unidades del servicio y las lógicas de cobro: porcentaje
> sobre un número, valor que se suma a otro valor y el mínimo de carga del SmallBox.
> Pide además marcar si un ítem **se vende, se compra o ambos** («el CBM lo vendemos,
> pero a veces transporta otra empresa y nos cobra por CBM: es compra y venta») y un
> comentario extra por ítem. Y que se pueda vender sin precio de venta establecido
> (ejemplo visas).

## Estado previo verificado (2026-12-21)

- El catálogo de la SDD-0718 (`invoice_catalog`, migración 0598) solo permite leer y
  crear: sin editar, desactivar ni borrar, y solo desde una línea de factura o de
  Embarques. No existe página propia.
- Producción: `invoice_catalog` estaba **vacía**. Se leyeron los 14 ítems activos del
  QuickBooks Online real (más uno eliminado) y se cruzaron con el ERP.
- **Alta ya aplicada y verificada en producción** con OK nominal de Sam (opción 1 de
  la conversación, precio del marítimo confirmado en $800/m³), por SQL, solo esas
  cinco filas, `created_by` = usuario admin más antiguo del tenant:

  | code | name | kind | unit | price USD | cuenta |
  |---|---|---|---|---|---|
  | MARITIMO-CBM | Envío marítimo (CBM) | Flete | m³ | 800 | 4.1.1 |
  | SMALL-BOX | Carga mínima de 0,01 hasta 0,06 CBM | Servicio | servicio | 50 | 4.1.1 |
  | PESO-EXTRA | Peso extra | Servicio | kg | 1 | 4.5 |
  | BODEGAJE | Cobro de bodegaje después de 15 días en almacén | Servicio | día | 2 | 4.3.3 |
  | VISA-CN | Trámite de visa de negocios china | Servicio | servicio | 300 | 4.5 |

- No se crean: DESCUENTO (ya hay línea negativa con cuenta 4.9), SALDO INICIAL y
  SALDO INICIAL-EMPLEADOS (ajustes contables), PAGO A PROVEEDOR (no es venta).
- QBO usa por ítem: tipo, categoría, clase, unidad de medida, descripción de ventas,
  precio/tasa, cuenta de ingresos, descripción de compras, costo, cuenta de gastos,
  proveedor preferido, reglas de precios, imagen y activar/desactivar.
- Brecha contable conocida (auditoría 2026-10-18): el asiento de venta acredita todo a
  4.5 aunque el ítem ya tenga cuenta (`invoice-posting.ts`, `SALES_INCOME_CODE`).

## Alcance por slices

### Slice 1 · Página del catálogo en Inventario + edición, desactivación y compra/venta (esta rama)

1. **Página nueva `/studio/inventario/catalogo`** dentro del módulo Inventario:
   lista de todos los ítems de la empresa (todas las monedas), búsqueda por código,
   nombre o tipo, filtros por tipo, moneda y estado (activo/inactivo), y acciones
   «Nuevo producto o servicio», «Editar» y «Desactivar/Activar». Columnas: código,
   nombre, tipo, unidad, precio y moneda, costo, vende/compra, cuenta de ingresos y
   estado. Enlace «Administrar catálogo» desde el selector de la factura.
2. **Ficha del ítem** (drawer con `DrawerShell`): tipo, código (solo al crear),
   nombre, descripción de ventas, descripción de compras, comentario interno, unidad
   de cobro, moneda (solo al crear), precio y tramos si es m³, cuenta de ingresos,
   «Lo vendemos», «Lo compramos» y, al comprarlo: costo, cuenta de gasto y proveedor
   preferido (texto, sin FK en este slice).
3. **Tipos**: se agrega `Mercancía` a `Servicio`, `Producto` y `Flete`, para la
   mercancía propia que DTD pueda tener (sin valor de inventario ni cantidades en
   este slice; el WMS sigue igual).
4. **Editar y desactivar**: actualización permitida por RLS solo a admin/contabilidad
   con edición de Facturación, con lista de columnas actualizables y sin DELETE. El
   código, la moneda, el tenant y `created_by` no cambian. Desactivar no borra: las
   líneas históricas conservan su copia y el ítem inactivo deja de ofrecerse en el
   selector de nuevas líneas.
5. **Validación de servidor** sin Zod, con el mismo gate de la SDD-0718
   (`moduleEditGate("invoices")` + rol admin/contabilidad): nombre y descripciones con
   longitud máxima, precio y costo no negativos con dos decimales, cuentas del mismo
   tenant, de ingresos (`type='I'`) para la venta y de gasto/costo (`type IN ('G','CGS')`)
   para la compra, ambas `is_postable`. Si `purchases` es falso se limpian costo,
   cuenta de gasto y proveedor; si `sells` es falso el ítem no aparece en el selector
   de la factura.
6. **Convivencia con la SDD-0726**: este slice no cambia el cálculo de las líneas ni
   los asientos; el precio editable por carga de la SDD-0726 (#920) sigue vigente en
   `validar-items-venta.ts`, y el selector conserva `precioManual: false` al elegir un
   ítem del catálogo. Este slice solo suma el enlace «Administrar catálogo» y la unidad
   por defecto `servicio` al crear un ítem desde la factura. El **motivo obligatorio**
   del precio manual, `porcentaje` y `recargo` quedan para el slice 2.
7. **Líneas históricas**: el selector de líneas nuevas solo ofrece ítems vendibles y
   activos; los borradores y pre-órdenes existentes piden por id la tarifa de sus ítems
   (aunque estén inactivos o no se vendan) para seguir guardándose y emitiéndose con su
   tarifa original. `validar-items-venta.ts` no filtra por `sells` ni `deactivated_at`.

### Slice 2 · Lógicas de cobro y unidades (rama siguiente)

- `price_mode`: `fijo`, `editable` (precio abierto por línea **con motivo obligatorio**
  sobre el ajuste que ya introduce la SDD-0726, para visas, inspección, registro de
  marca, comisión y flete interno), `porcentaje` (ej. compra asistida 4 % sobre la
  base de compra) y `recargo` (valor que se suma a otra línea o al subtotal).
  `min_cbm`/cargo mínimo para el SmallBox dentro del flete por m³, como regla
  explícita y no como ítem duplicado si Sam lo prefiere así.
- Unidades del servicio ampliadas (CBM-día, %, etc.) y su validación.
- `validar-items-venta.ts` acepta esos modos y guarda en la línea la traza de la regla
  aplicada y el motivo del precio manual.

### Slice 3 · Contabilidad y reportes por ítem

- Asiento de venta por línea con la cuenta de ingresos del ítem (4.5 solo como
  respaldo), tratamiento de fondos de terceros por ítem (IMP-ADUANA-CN con la
  contadora) y reporte «Ventas por producto/servicio».
- Costo y cuenta de gasto alimentando el costing; proveedor preferido como FK.

## Fuera de alcance

- Conector o sincronización con QuickBooks Online (el match fue manual y ya quedó
  documentado arriba). Inventario valorizado, bundles, imágenes de ítem, clases,
  código de barras y cantidad a la mano.

## Criterios de aceptación del slice 1

1. La página lista los cinco ítems cargados y permite crear, editar y desactivar con
   rol admin/contabilidad; un rol sin edición de Facturación no puede mutar (prueba).
2. Desactivado, el ítem no sale en el selector de la factura; sus líneas históricas se
   siguen leyendo igual (prueba).
3. «Lo compramos» muestra costo, cuenta de gasto y proveedor; al desmarcarlo se limpian
   (prueba de validación).
4. Cuenta de ingresos inválida (gasto, no postable u otro tenant) rechazada (prueba).
5. `pnpm verify` en verde y `/ui-check` sobre el diff.

## Carril

Facturación, montos y escrituras de catálogo: **carril con revisión previa** (revisión
independiente APPROVED + CI verde en la cabeza exacta). La migración 0600 requiere OK
nominal de Sam para aplicarse en producción, con el runbook.

## Riesgos residuales conocidos (slice 1)

- **Invariantes de negocio solo en app y no en BD**: `validarAlta`/`validarFicha`
  exigen al menos uno de `sells` o `purchases`, precio positivo con dos decimales y
  tramos válidos; la migración 0600 valida longitudes, costo, coherencia de compra y
  cuentas por RLS, pero no tiene `check` ni disparador para «al menos uno vende o
  compra», precio ni tramos. Una escritura directa con RLS podría saltarlos.
- **Permisos de página `inventory` view vs `invoices` edit**: la página
  `/studio/inventario/catalogo` exige `requireModuleView("inventory")`, mientras las
  server actions del catálogo exigen `moduleEditGate("invoices")` + rol
  admin/contabilidad. Quien tenga vista de Inventario sin edición de Facturación entra
  y ve errores de acceso; quien tenga edición de Facturación sin vista de Inventario no
  puede abrir la página. Revisar la alineación en un slice posterior.

## Diseño

Studio con la marca vigente. Drawer con `DrawerShell`, `NumericInput` para precio y
costo, `Aviso` para errores, `ActionButton` para desactivar/activar, y las ocho reglas
de botones. El alta desde la factura (SDD-0718) se conserva; la ficha completa vive en
Inventario.

## Archivos previstos del slice 1

- `supabase/migrations/0600_catalogo_items_qbo.sql`
- `lib/studio/catalogo-venta.ts` y sus pruebas
- `lib/studio/__tests__/catalogo-venta.migration.test.ts`
- `app/studio/(app)/inventario/catalogo/page.tsx`
- `app/studio/(app)/inventario/catalogo/actions.ts`
- `app/studio/(app)/inventario/catalogo/_components/*`
- `app/studio/(app)/facturacion/_components/SelectorItem.tsx` (solo enlace al catálogo)
- `docs/specs/0727-catalogo-items-qbo/spec.md` y handoff propio
