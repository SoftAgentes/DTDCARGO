---
sdd: "0718"
title: "Facturar desde el embarque con previsualización y edición flotantes"
status: approved
author: "Dir_DTD"
created: 2026-12-01
updated: 2026-12-01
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
