---
sdd: "0718"
title: "Facturar desde el embarque con previsualización y edición flotantes"
status: approved
author: "Dir_DTD"
created: 2026-12-01
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0674", "0690", "0564", "0555", "0687"]
confidencialidad: interno
---

# SDD-0718 — Facturar desde el embarque con previsualización y edición flotantes

> Antes de emitir, quien factura desde Embarques ve la factura tal como saldría y puede corregir
> ítems y precios en una ventana flotante aparte, sin salir del contenedor.

## Contexto

Hoy (SDD-0674 y SDD-0690) el botón «Facturar» de un contenedor en Embarques emite la pre-orden tal como
está, con doble confirmación, y **el precio se corrige solo en Facturación**. Sam pidió el 2026-12-01
cambiar esa regla:

> «Tiene que haber una previsualización y edición antes de facturar, y que sean siempre flotantes (que
> salgan flotantes). Si va a editar, sí que abra otra ventana.»
> «Ahí mismo en la previsualización debe poder editar y hacer cambios dentro de los ítems que escoja en
> el sistema y los precios, y ya después que facture.»
> Aprobación de la tarea: «OK, conviértelo en tarea con su spec. Dale prioridad a este cambio de inmediato.»

La maqueta que Sam aprobó: seis pantallas (contenedor → previsualización → editor encima →
previsualización corregida → último sí → facturado). Fuera de Git, en el chat del Director del 2026-12-01.

Esta spec **reemplaza** la frase de la 0690 «El precio se corrige en Facturación, no aquí». El resto de
la 0674 y la 0690 sigue vigente: permisos, «pre-orden» en pantalla (nunca «borrador»), el cálculo sobre el
contenedor entero, la facturación al aliado raíz y «Facturado» sin botones.

## Alcance

### 1. Previsualización flotante (siempre)
- «Facturar» de un cliente **no emite**: abre una ventana flotante (diálogo modal con foco atrapado y Esc
  que cierra) con la factura tal como saldría: datos del cliente (markbox, nombre, contenedor, cajas,
  CBM), líneas (concepto, cantidad, precio, importe), subtotal, IVA y total, más un sello
  «PREVISUALIZACIÓN» y «sin número hasta emitir».
- Los montos se calculan con la misma función que usa la emisión (`calcInvoiceTotals` y el IVA del
  tenant): lo que se ve es lo que se emite. Cifras en formato `1.234,50` (SDD-0687).
- Botones: «Cancelar», «Editar ítems y precios» y «Facturar».

### 2. Editor en otra ventana flotante
- «Editar ítems y precios» abre una **segunda** ventana flotante encima de la previsualización (no
  reemplaza la previsualización ni navega a Facturación).
- Por línea: concepto escogido del catálogo que ya usa el editor de facturas del Studio (el Worker
  reutiliza el de `InvoiceDrawer`, no inventa otro), cantidad y precio. Se pueden agregar y quitar líneas.
- «Guardar y volver a la previsualización» persiste en la pre-orden (estado `borrador`) con la acción
  existente `updateInvoice` o una envoltura que respete sus mismas reglas: solo borrador, `write_version`
  para detectar conflictos, misma moneda y permisos de edición de facturas. **No emite.**
- «Descartar cambios» cierra el editor sin tocar nada.
- De vuelta en la previsualización, las líneas distintas de las que tenía la pre-orden al abrirla se
  resaltan, con la nota «lo que cambiaste respecto de la pre-orden».

### 3. Último sí y emisión
- «Facturar» en la previsualización abre una ventana flotante pequeña con el cliente y el total grande,
  el aviso «va al portal del cliente y a la contabilidad» y los botones «Volver» y «Sí, emitir». Se
  conserva así la doble confirmación de la 0674 (decisión por defecto; Sam puede pedir quitarla).
- Emite por la misma vía que hoy (`emitirPreordenesExc0674Action` o la que corresponda), con correo,
  asiento y aviso igual que hoy. La fila pasa a «Facturado».

### 4. Cliente sin pre-orden
- Por defecto: «Facturar» abre el editor directamente con una línea vacía. Al guardar se crea la pre-orden
  ligada al embarque y se pasa a la previsualización. Sustituye el monto tecleado de la 0564 en esta
  pantalla. Si esto exige una migración o un cambio de RLS, el Worker **se detiene y lo reporta**.

### 5. «Facturar todo»
- Por defecto: abre una ventana flotante con la lista de clientes pendientes y el total de cada uno.
  Cada fila tiene «Revisar», que abre la previsualización de ese cliente (con su editor). Un último sí
  emite todas a la vez, como hoy.

### Excepción EXC-0674
Esta spec amplía la excepción EXC-0674 a pre-órdenes editadas y creadas desde Embarques: ver
[«6 ter · Ampliación SDD-0718»](../../governance/reviews/excepcion-0674-facturar-embarques-2026-11-18.md#6-ter-ampliación-sdd-0718--pre-órdenes-editadas-y-creadas-desde-embarques).
Sam la aprobó el 2026-12-01: a la pregunta de si la excepción cubre también pre-órdenes con precios editados
en la previsualización y pre-órdenes creadas desde cero en el editor, respondió «Sí, ampliar (Recomendado)».
La auditoría sigue marcándolas como «borrador»; separar el origen con una migración es una mejora futura
opcional, no pedida.

### Fuera de alcance
- Cambiar Facturación (`/studio/facturacion`), el PDF o los correos.
- Migraciones, RLS o permisos nuevos. Si hacen falta, se para y se reporta.
- Cambiar el catálogo de conceptos.

## Criterios de aceptación
1. Ningún clic antes de «Sí, emitir» cambia el estado de la factura a emitida (prueba).
2. Lo que muestra la previsualización coincide al centavo con lo que se emite (prueba con IVA).
3. Editar y guardar persiste en la pre-orden; si otra persona la cambió antes, aparece el aviso de
   conflicto y no se pisa nada (prueba con `write_version`).
4. El editor es un segundo diálogo encima del primero; Esc cierra solo el de arriba (prueba).
5. Un rol sin permiso de facturación no ve el botón (las pruebas existentes de la 0674 siguen en verde).
6. Accesibilidad: ambos diálogos con `role="dialog"`, título, foco inicial y foco devuelto al cerrar.
7. `pnpm verify` en verde y `/ui-check` sobre el diff.

## Carril
Facturación y montos: **carril con revisión previa** (revisión independiente APPROVED + CI verde).

## Diseño
Studio con la marca vigente (BRAND.md, rebrand índigo). Ventanas flotantes con el componente de diálogo
del Studio (`useDialogA11y`), no uno nuevo.

## Adenda del 2026-12-21 · Vista de la nota de entrega

Facturar sigue siendo la acción externa. La previsualización muestra encabezado, cliente, contenedor, carga, conceptos, cantidades, precios, importes y totales. Vista del cliente oculta las marcas de edición y el identificador de pre-orden. Editar ítems y precios conserva la edición, el guardado y la revisión previos al último sí. La vista es una representación en pantalla sin emitir. No cambia el PDF oficial, el correo ni el registro contable.

### Análisis del catálogo pendiente de decisión

La hipótesis del apartado 2 no se cumple en la base revisada. InvoiceDrawer.tsx usa una descripción libre. InvoiceLine en lib/studio/invoice-types.ts conserva descripción, cantidad, precio y código de envío opcional. La normalización convierte negativos en cero. El plan de cuentas sí existe en lib/studio/account-queries.ts. La ruta de PDF de Facturación rechaza documentos sin emitir.

Propuesta para Embarques y Facturación, todavía sin implementar

1. Reutilizar un catálogo por empresa. Cada ficha guarda código único, nombre comercial, tipo, unidad de cobro, moneda, tarifa vigente, cuenta contable habilitada y estado. Separar flete por m³, exceso por kg, despacho por servicio y artículos por unidad. Los valores reales y las cuentas los define el equipo responsable.
2. Agregar línea abre un buscador de ítems activos. Crear ítem abre un formulario en el mismo flujo para quien tenga permiso de catálogo. Al guardar se selecciona el nuevo ítem sin borrar el resto de la pre-orden. Mantener legibles las líneas históricas sin asignarles un código por coincidencia de texto.
3. Calcular la cantidad desde la carga cuando exista la métrica y pedirla cuando falte. Guardar en cada línea la referencia al ítem y una copia de su descripción, unidad, precio, moneda, cuenta y envío. Los cambios posteriores de tarifa no reescriben documentos. Validar permisos, empresa, vigencia, moneda y versión en servidor.
4. Descuento fijo o porcentual como operación explícita sobre una base elegida. Definir su orden respecto del impuesto, límites y cuenta antes de implementarlo. Una suma interna agrupa líneas para revisión, sin duplicar el cobro ni aparecer al cliente. Probar redondeo y conciliación entre pantalla, emisión y contabilidad.
5. Reutilizar una misma plantilla de nota de entrega para revisión y salida al cliente. Acordar primero si se permite una copia previa marcada Sin emitir y qué referencias internas se excluyen. Conservar el bloqueo actual del PDF de pre-órdenes hasta resolverlo.

La persistencia requiere diseño de permisos y aislamiento por empresa, migración revisada y pruebas de edición concurrente. La creación de ítems, el cálculo de descuentos y la emisión de documentos quedan fuera de esta adenda visual.

### Archivos autorizados por la adenda

- `app/studio/(app)/embarques/_components/FacturarFlotantes.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `docs/specs/0718-facturar-con-previsualizacion/spec.md`
- `.agents/handoffs/cambios-crm-operacion.md`

## Ampliación del 2026-12-21 · Productos y servicios desde la línea

Se implementa la primera parte del análisis anterior. El catálogo es propio de cada empresa y lo comparten los editores de Embarques y Facturación. No se requiere conexión con QuickBooks. La migración 0598 era una dependencia previa del despliegue; quedó aplicada y verificada antes de la publicación, como se registra en el cierre de esta spec.

### Flujo y aceptación

- Agregar línea deja elegir un producto, servicio o flete por su código, tipo o nombre. Se filtra por la moneda de la nota. La cantidad se introduce en la unidad del ítem. El precio del catálogo queda fijo.
- Crear y usar persiste un ítem único por empresa y código, selecciona la nueva referencia y conserva las otras líneas, la cantidad y el código del envío. Cancelar el alta no modifica la nota. Si se descarta la nota después de crear un ítem, el ítem se conserva. La creación no emite ni contabiliza el documento.
- La ficha asocia una cuenta imputable de ingresos de la misma empresa. El vínculo contable queda en el catálogo, fuera de la presentación al cliente. No se cambia la contabilización vigente ni se crean asientos al dar de alta.
- La referencia y la unidad sobreviven al ciclo de lectura, edición y guardado del JSON. La descripción y el precio se comprueban contra la tarifa almacenada. En Embarques, una línea sin referencia solo se admite si se conserva la descripción de una línea previa y su envío. Los documentos históricos no se recatalogan.
- RLS y acciones de servidor restringen lectura y alta a administración o contabilidad con edición de Facturación. La tabla no concede actualización ni borrado a la sesión. Credenciales, empresas y usuarios reales quedan fuera de las pruebas.

### Gobernanza

Cumplimiento de A11Y-01 y BTN-01 mediante diálogo con control de foco, salida por Escape, botones explícitos y búsqueda con resultados accionables. FRM-01 y ERR-01 mediante campos etiquetados y conservación de la ficha ante fallos. BUS-01 mediante filtro local del catálogo autorizado. Los descuentos, subtotales internos, edición de tarifas, cálculo automático de la cantidad por carga y cambios de asientos o PDF no forman parte de esta primera entrega.

### Archivos autorizados por la ampliación

- `app/studio/(app)/facturacion/_components/SelectorItem.test.tsx`
- `app/studio/(app)/facturacion/_components/SelectorItem.tsx`
- `app/studio/(app)/facturacion/catalogo-actions.ts`
- `lib/studio/__tests__/catalogo-venta.migration.test.ts`
- `lib/studio/__tests__/catalogo-venta.test.ts`
- `lib/studio/catalogo-venta.ts`
- `lib/studio/validar-items-venta.ts`
- `supabase/migrations/0598_catalogo_productos_servicios.sql`
- `app/studio/(app)/embarques/__tests__/preorden-actions.test.ts`
- `app/studio/(app)/embarques/_components/FacturarFlotantes.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `app/studio/(app)/embarques/preorden-actions.ts`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.conserva-embarque.test.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/actions.ts`
- `lib/studio/invoice-types.ts`
- `docs/specs/0718-facturar-con-previsualizacion/spec.md`
- `.agents/handoffs/cambios-crm-operacion.md`

## Ampliación del 2026-12-21 · Subtotales, descuentos y cantidades de carga

Esta ampliación cubre los ajustes y la cantidad automática pendientes en la anterior. Se comparte entre el editor de pre-órdenes en Embarques y el de Facturación. La migración 0598 del catálogo, ya aplicada, es una dependencia para usar los ítems. No requiere otra migración.

### Reglas de la primera versión

- Subtotal marca el fin de un grupo. La marca interna se guarda en la última línea ordinaria. Se excluye de los cargos y no se imprime como un artículo.
- Descuento también cierra el grupo y afecta desde la línea siguiente al cierre anterior hasta la elegida, ambas incluidas. Se puede cambiar el tipo de cierre o quitarlo. Se calcula antes del IVA como importe fijo en la moneda de la nota o porcentaje del subtotal redondeado a centavos. Con un único grupo se descuenta la nota completa.
- El servidor reconstruye el descuento con su tipo y valor y descarta cualquier precio firmado que envíe el navegador. La fila resultante se guarda con cantidad uno e importe negativo para que la lean el portal y el PDF. No se admiten descuentos sin base, mayores que el grupo, de más de dos decimales, que redondeen a cero o que dejen la nota sin importe positivo. Los otros precios negativos siguen sin aceptarse como descuentos.
- La referencia del ítem, unidad, envío y cierre se conservan al reabrir. Si se cambia la cantidad, se recalcula el porcentaje. Si el usuario elimina una línea que cierra un grupo, elimina también su ajuste.
- Embarques toma la carga del cliente en el contenedor completo. Una línea vinculada a un código solo toma ese envío. Facturación utiliza el envío buscado si coincide el Shipping Mark. Para m³, kg y cajas se propone la suma al elegir el ítem. Si alguna medida no está disponible o no es positiva se debe ingresar la cantidad. No se extrapolan valores. Las otras unidades conservan la introducción manual.
- La propuesta de cantidad se puede corregir y recuperar con Usar. Una cantidad ya guardada no se sustituye al abrir la nota. No hay refresco automático de documentos emitidos.
- BTN-01, FRM-01 y A11Y-01. Botones de ajuste identificados por línea, controles numéricos del Studio, estado anunciado y validación del grupo antes de guardar. La revisión independiente incluye la base de descuento, redondeo, visibilidad de los subtotales y datos parciales de carga.

### Archivos autorizados para estos ajustes

- `app/studio/(app)/facturacion/_components/AjustesLinea.tsx`
- `lib/studio/__tests__/ajustes-nota.test.ts`
- `lib/studio/carga-nota.ts`
- `app/studio/(app)/embarques/_components/FacturarFlotantes.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/actions.ts`
- `lib/portal/__tests__/comprobante.test.ts`
- `lib/studio/__tests__/invoice-lines-shipment-code.test.ts`
- `lib/studio/catalogo-venta.ts`
- `lib/studio/embarques-contenedores.ts`
- `lib/studio/invoice-queries.ts`
- `lib/studio/invoice-types.ts`
- `lib/studio/pdf/__tests__/factura-pdf.test.ts`
- `docs/specs/0718-facturar-con-previsualizacion/spec.md`
- `.agents/handoffs/cambios-crm-operacion.md`

## Ampliación del 2026-12-21 · Precio por volumen

En la ficha de un ítem con unidad m³ se registra el precio base. Agregar tramo incorpora un mínimo inclusivo en m³ y el precio por m³ en la misma moneda del ítem. Cada mínimo debe ser positivo, estrictamente mayor que el anterior y con hasta cuatro decimales. Los precios son positivos con hasta dos decimales. La ficha no trae tarifas comerciales predefinidas.

### Comportamiento y aceptación

- Al seleccionar el ítem se toma el volumen de la línea según la regla de carga anterior. El mayor mínimo alcanzado fija un precio unitario para todo el volumen de esa línea. Por debajo del primer mínimo se usa el precio base. El último tramo no tiene tope. El precio no se prorratea por intervalos. Una tarifa decreciente puede reducir el importe total justo al pasar un umbral.
- Se muestra el tramo activo y se recalcula al cambiar la cantidad o recuperar la carga. Se aplican después los descuentos de grupo y el IVA configurado. No se agregan otras líneas para alcanzar un mínimo. Sin medida se solicita la cantidad y no se permite guardar un cargo sin cantidad positiva.
- Las reglas pertenecen al catálogo de la empresa. Los borradores guardan referencia, cantidad, unidad y precio aplicado. Al reabrir en el editor se recuperan las reglas del catálogo en la misma moneda. Sin acceso a la tarifa no se puede guardar. La tabla no viaja al documento del cliente. Las notas emitidas no se modifican.
- Validación en servidor de la tarifa para la cantidad recibida. El catálogo queda en la migración 0598, aplicada en producción el 2026-12-21, con control SQL de tramos. Los ítems sin tramos mantienen precio fijo. No se introducen nuevas capacidades de actualización o borrado.
- FRM-01 y ERR-01 mediante campos numéricos, etiquetas y mensajes de validación. A11Y-01 y BTN-01 mediante controles identificados por tramo y anuncio del precio aplicado. Pruebas locales de fronteras, cambios de volumen, restauración, relectura, precios incompatibles, validación de base de datos y pantalla con datos ficticios.

### Archivos autorizados para tarifas escalonadas

- `app/studio/(app)/facturacion/_components/useTarifasVolumen.ts`
- `lib/studio/__tests__/tarifa-volumen.test.ts`
- `lib/studio/tarifa-volumen.ts`
- `app/studio/(app)/embarques/_components/FacturarFlotantes.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `app/studio/(app)/facturacion/_components/AjustesLinea.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.conserva-embarque.test.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/_components/SelectorItem.test.tsx`
- `app/studio/(app)/facturacion/_components/SelectorItem.tsx`
- `app/studio/(app)/facturacion/catalogo-actions.ts`
- `lib/studio/__tests__/catalogo-venta.migration.test.ts`
- `lib/studio/catalogo-venta.ts`
- `lib/studio/invoice-types.ts`
- `lib/studio/validar-items-venta.ts`
- `supabase/migrations/0598_catalogo_productos_servicios.sql`
- `docs/specs/0718-facturar-con-previsualizacion/spec.md`
- `.agents/handoffs/cambios-crm-operacion.md`

## Preparación de publicación

La dependencia de 0598 se declaró en el inventario y se anclaron las rutas afectadas con su gestión de errores. La transacción de la migración se delegó al envoltorio del runbook. La interfaz se publicó únicamente después de verificar la migración en el destino autorizado.

### Archivos adicionales para la entrega

- `supabase/migrations/0598_catalogo_productos_servicios.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `docs/specs/0718-facturar-con-previsualizacion/spec.md`
- `.agents/handoffs/cambios-crm-operacion.md`

### Verificación del inventario de permisos

El catálogo agrega tres acciones a la superficie auditada. El guard de SDD-0500 debe contarlas por nombre, exigir el control de edición para las tres y mantener el número de excepciones y deudas. El panel de usuarios identifica Soporte mediante el rótulo vigente y sigue enviando el identificador histórico de módulo.

Archivos de prueba de esta comprobación

- `lib/studio/rbac-actions-guard.test.ts`
- `app/studio/(app)/usuarios/_components/acceso/AccesoPanel.test.tsx`

## Cierre de la dependencia y publicación · 2026-12-21

La PR #911 quedó fusionada en `main` mediante `fd52c040d4c3b74c961ddc5efe895b3d903eb98e` el 2026-12-21T08:25:32Z, con revisión independiente APPROVED y CI verde. Estos hitos de integración, aplicación y publicación fueron verificados por el Director; no forman parte de las pruebas locales de este cierre documental.

- **Migración aplicada:** `0598_catalogo_productos_servicios` quedó instalada en producción el 2026-12-21T08:29:18Z con `aplicar-remoto.sh`/`aplicar.sh`, en COMMIT y con su fila del ledger. La verificación encontró una sola fila con MD5 `183557c7d83171b45f30d84126b2ce78`, 3211 bytes y cuerpos vivos iguales al archivo. Evidencia: `/srv/ops/evidencias/apply-0598-dtd-cargo-20261221T082918Z`. El paquete se preparó desde la cabeza de la PR `802d56c17149ecb3bfeda6dc2bb75296f79e450e`; el blob del SQL fue `c16ec34484cd2a22355cce659b8dc1cc539c2ad4` y el MD5 de `aplicar.sql`, `d73a36d6372f64ffa16ec007b3330549`.
- **Caché:** PostgREST recibió SIGUSR1 y recargó su schema cache después del apply.
- **Web publicada:** `fd52c040d4c3b74c961ddc5efe895b3d903eb98e` quedó publicada el 2026-12-21T08:31:45Z con `publicar-web.sh publicar … --aunque-congelado`. La prueba rápida registró 14 PASÓ · 0 FALLÓ, el contenedor quedó en la imagen de ese SHA y la web respondió 200. Evidencia: `/srv/ops/evidencias/publicar-web-20261221T083145Z-publicar-fd52c040`.
- **Cierre del inventario:** con esa verificación ya realizada, se retira la espera y la declaración de degradación de 0598 y se conserva su sello en `supabase/migrations.lock.json`: SHA-256 `604c8250aaeeadc2b9d4ab89573d4445704e34c0212add886cb7442843ae5ac2`, MD5 y bytes idénticos al ledger. El archivo SQL no se modifica, porque sus bytes son los registrados en el ledger. No se habilitaron banderas ni se cambiaron roles.
