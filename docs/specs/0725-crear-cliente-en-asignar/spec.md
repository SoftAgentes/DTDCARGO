---
sdd: "0725"
title: "Crear un cliente nuevo desde «Asignar cliente»"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0010", "0108", "0645", "0662"]
confidencialidad: interno
---

# SDD-0725 — Crear un cliente nuevo desde «Asignar cliente»

## Contexto

Retroalimentación sobre `/studio/embarques/ficha-cliente/DTD-0000`, campo `input#reasignar-cliente`:

> En esta área debería dejarme crear un nuevo cliente. Parece que estos clientes son nuevos y no están registrados en el sistema, entonces busco los que están registrados y no aparecen. Debería permitirme crear un nuevo cliente y después vemos cómo lo invitamos al portal, pero tiene que dejarme crearlo para avanzar.

El diálogo `AsignarClienteDialog` (SDD-0645, SDD-0662) solo busca clientes existentes con `ClientCombobox`. Si el cliente no está registrado, el operador queda detenido: el mensaje del desplegable incluso prometía «se registrará como cliente nuevo con estos datos», pero ninguna acción creaba nada y el botón de guardar exigía un cliente elegido de la lista.

## Alcance

Solo aplicación. Sin migraciones y sin cambiar permisos ni la invitación al Portal.

1. **Alta en la misma ventana.** En `AsignarClienteDialog` («Asignar cliente» y «Pasar a otro cliente»), junto al campo «Cliente nuevo» hay una acción secundaria «+ Crear cliente nuevo». Abre un formulario breve dentro de la misma ventana, sin salir de la ficha ni perder el embarque.
2. **Campos mínimos.** Tipo de cliente (persona o empresa), nombre o razón social (obligatorio) y cédula o RIF (opcional). El resto de los datos se completa después en su ficha. El Shipping Mark se asigna automáticamente.
3. **Sin invitación al Portal en este paso.** El alta rápida no captura email y no dispara correo de bienvenida ni invitación al Portal. Se indica en el formulario que el cliente se crea sin acceso al Portal y que la invitación se hace después desde su ficha.
4. **Reusa el alta canónica.** La creación pasa por `createClientAction` (validación, permiso de edición de Clientes, unicidad de documento, aliado y Shipping Mark por los RPC de siempre). `createClientAction` devuelve además los datos mínimos del cliente creado (`createdClient`) para seleccionarlo sin otra búsqueda.
5. **Encadena con la asignación.** Al crearse, el cliente queda elegido en el diálogo (`Shipping Mark · nombre`), corre la vista previa de reasignación y el operador elige el motivo y guarda como siempre. Si la creación falla, permanece en el formulario con el error del servidor (nombre obligatorio, documento inválido, documento duplicado, sin permiso).
6. **Un solo alta a la vez.** El botón de crear no se puede disparar dos veces; mientras crea, la ventana no se puede cerrar ni se puede volver al buscador a mitad de la petición.
7. **Mensaje honesto en el buscador.** El desplegable de `ClientCombobox`, cuando no encuentra coincidencias, dice «Sin coincidencias.» y deja de prometer un registro automático que no existe.

## No entra

- Invitar al Portal o enviar correos desde este diálogo.
- Editar el cliente creado (tipo, teléfono, dirección, notas, GPS, foto) desde este formulario: se completa en su ficha.
- Agregar clientes a un aliado desde este formulario: el alta rápida crea un cliente directo de DTD.
- Cambiar la búsqueda, la vista previa, los bloqueos, el motivo o la RPC de reasignación.

## Reglas que se conservan

- SDD-0645 y SDD-0662: la vista previa y el motivo siguen siendo obligatorios antes de guardar; la RPC de reasignación y sus permisos no cambian.
- SDD-0531: sin `puedeVerNombres` el diálogo no se monta; el alta tampoco se ofrece.
- SDD-0010: `validateClientInput` y `createClientAction` siguen siendo la única puerta de alta.
- BTN-01: una sola acción principal por contexto; en el alta breve, «Crear cliente» ocupa el lugar del guardado mientras el guardado está oculto.
- Avisos con `<Aviso>`; tokens `var(--*)`; copy en castellano venezolano neutro con tuteo.

## Allowlist

- `app/studio/(app)/tracking/[id]/_components/AsignarClienteDialog.tsx`
- `app/studio/(app)/tracking/[id]/_components/__tests__/ReassignClientPanel.test.tsx`
- `app/studio/(app)/tracking/[id]/actions.ts`
- `app/studio/(app)/clientes/actions.ts`
- `app/studio/(app)/clientes/__tests__/alta-devuelve-cliente.test.ts` (nuevo)
- `lib/studio/client-types.ts`
- `lib/studio/rbac-actions-guard.test.ts`
- `app/studio/_components/ui/ClientCombobox.tsx`
- `app/studio/_components/ui/ClientCombobox.test.tsx`
- `docs/specs/0725-crear-cliente-en-asignar/`, `docs/specs/README.md`
- `.agents/handoffs/asignar-cliente-crear-0725.md`

## Criterios de aceptación

1. En el diálogo de asignar o pasar a otro cliente, el operador encuentra «+ Crear cliente nuevo» y puede abrir el alta breve sin cerrar la ventana.
2. El alta envía tipo, nombre y documento opcional al alta canónica de Clientes, con tier `regular` y sin email; no llama a correo de bienvenida ni a invitación al Portal.
3. Al crearse el cliente, el diálogo lo selecciona (Shipping Mark · nombre), llama a la vista previa y permite guardar la asignación con su motivo.
4. Un error de validación o del servidor deja al operador en el formulario de alta, con el mensaje correspondiente, sin seleccionar nada ni llamar a la vista previa.
5. Un doble clic en «Crear cliente» produce una sola alta; mientras crea, no se cierra la ventana ni se vuelve al buscador.
6. «Volver a buscar» regresa al buscador con el texto que se había escrito, sin seleccionar a nadie.
7. El desplegable sin coincidencias dice «Sin coincidencias.» y no promete registrar un cliente nuevo solo.
8. Las pruebas existentes de SDD-0645, SDD-0662 y del alta de Clientes siguen pasando.
