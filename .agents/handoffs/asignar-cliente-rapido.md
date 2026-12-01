# Handoff · Asignación rápida de cliente (SDD-0662, enmienda 2026-12-01)

Estado: implementado, PR abierta. No se fusiona sin el tren del Director.

## Qué cambió
- `AsignarClienteDialog.tsx` (nuevo): ventana flotante única. En `DTD-0000` el motivo se elige con un clic, el botón dice «Guardar», y con cola aparece «Guardar y siguiente».
- `ReassignClientPanel.tsx`: usa la ventana; la franja no cambia.
- Embarques (`page.tsx` + `EmbarquesClient.tsx`): con `reassign_shipment_owner` y viendo nombres, «Asignar cliente» abre la ventana en la misma lista, con cola de los demás en `DTD-0000`.

## Evidencia
- `tsc --noEmit`: PASÓ.
- ESLint de los archivos tocados: PASÓ.
- Vitest (tracking/[id], embarques, clientes, ocultar-nombres-cn): PASÓ, 40 archivos y 515 pruebas.
- `pnpm verify`: NO EJECUTADO localmente. El portón es el CI.

## Pendiente de esta tarea
- Sam: darle a la persona del equipo que asigna clientes el rol Operaciones (o Comercial) en Studio → Usuarios. Sin eso, no ve el botón.
- Smoke visual con un usuario de Operaciones sobre un embarque en DTD-0000, después de publicar.

## FUERA DE ALCANCE DETECTADO
- El aviso «sin permiso» de la ficha nombra los roles. Si Sam quiere ocultarlo, es otra tarea.

## Segunda tanda (menores de la revisión de #859, 2026-12-01)
- El freno del guardado es un ref (`guardandoRef`). `guardando` se fija dentro de la transición de ActionButton y React no lo pinta hasta que termina la acción. Por eso dos clics seguidos guardaban dos veces, y el fondo, Escape o Cancelar podían cerrar la ventana a mitad del guardado.
- Pruebas: «Guardar» deshabilitado hasta que llega la vista previa; dos clics seguidos = un solo guardado; ni el fondo ni Escape cierran mientras guarda. Mutante: con el freno sobre el estado en vez del ref, la prueba falla (2 llamadas).
- Evidencia: tsc PASÓ; ESLint PASÓ; Vitest de tracking, embarques y clientes PASÓ (74 archivos, 829 pruebas). `pnpm verify`: NO EJECUTADO.

## Seguimiento (necesita migración, con OK nominal de Sam)
- Carrera residual entre la vista previa y el guardado: si otra persona asigna el embarque en ese intervalo, `reassign_shipment_client` (0551) lo pasa igual, con el motivo de la asignación rápida. Para cerrarla, la RPC tiene que recibir el Shipping Mark esperado (por ejemplo `p_expected_markbox`) y rechazar si ya no coincide. Es una migración nueva.
- Revisión de #862: hay pruebas de que el freno se suelta («Guardar y siguiente» y después «Guardar» = 2 llamadas, la segunda con el embarque siguiente; tras un error o una excepción, Escape y Cancelar cierran). Mutante: sin `guardandoRef.current = false` en el `finally`, fallan las tres. Vitest del archivo PASÓ (14 pruebas).
- Seguimiento opcional (carril rápido): mostrar «Guardando…» y deshabilitar Cancelar durante el guardado. Hoy `guardando` no se pinta hasta que termina la transición de ActionButton; haría falta fijarlo fuera de ella.
