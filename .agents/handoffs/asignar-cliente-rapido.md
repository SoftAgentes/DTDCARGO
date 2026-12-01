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
