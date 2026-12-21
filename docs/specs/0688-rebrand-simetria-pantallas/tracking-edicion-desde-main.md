# SDD-0688 · candidata local de edición de Tracking sobre main

Fecha: 2026-11-28. Base d26a2e7879d155a87ab3fb0ba9c2d90ea256d02c. Tarea task_82f031c3170c. Estado: candidata local; no cierra el rebrand ni acredita F9.

## Diagnóstico previo por sección

- Datos: la base monta el formulario sin lectura inicial y sin prop de permiso efectivo. El consumidor real page.tsx ya calcula canEditTracking para Plan. El compuesto aporta apertura/cierre, radios completos y recuperación causal, pero depende de Ficha, estilos de ejemplos e identidad del rebrand que no existen en main; esas dependencias no se incorporan. Se preservan acciones, privacidad regional, reserva de medidas, NumericInput y los campos de persistencia de main.
- Plan: la base monta controles incluso en consulta; conserva fechas controladas y versión de props. La candidata recupera lectura semántica, snapshot al abrir, cancelación con props actuales, conflicto conservado y máximo de versión observado, sin cambiar conversión de fechas ni acción. El incremento local tras ok conserva el contrato existente de update_shipment_plan (0305_shipment_planning_dates.sql).

## Contrato y decisión

Se recupera la decisión del prototipo bea7805b6 y 1075ac6e1: una acción por sección, etiquetas Editar datos y Editar plan y categorías canónicas visibles por filas en móvil. Dirección autorizó puntualmente pasar canEditTracking en page.tsx. Datos deniega por defecto y cada instancia conserva su permiso; revocar permiso invalida el editor. No se consulta sesión desde el cliente.

La recuperación A→B→C de task_466008229af1 se conserva: ok no acredita una fila nueva; ninguna prop ni coincidencia desbloquea Guardar después de ok. Actualizar datos solicita una lectura explícita; errores conservan borrador y reintento; props relevantes durante la consulta invalidan el resultado. Cancelar no quita la espera. Se reconcilian campos intactos con lectura acreditada y se conservan campos editados.

El lector proviene exclusivamente del commit local b1cb62c6379f7db02c963956b2d6396c7cef5846, primer commit sobre la base; no se editaron servidor, acciones de escritura, DB, payloads ni guardas. Los dobles son ficticios. Sin env, servicios ni filas reales.

## Allowlist exacta del cambio propio

- app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx
- app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel.tsx
- app/studio/(app)/tracking/[id]/_components/ShipmentEditing.module.css
- app/studio/(app)/tracking/[id]/page.tsx (una prop)
- app/studio/(app)/tracking/[id]/__tests__/shipment-edicion-explicita.test.tsx
- app/studio/(app)/tracking/[id]/__tests__/shipment-data-panel-cifras.test.tsx
- app/studio/(app)/tracking/[id]/__tests__/datos-reservados-actions.test.tsx
- app/studio/(app)/tracking/__tests__/ocultar-nombres-cn.test.tsx
- app/studio/_components/__tests__/claridad-t5c-contract.test.ts
- scripts/fixtures/tracking-edicion-registro.ts
- scripts/fixtures/tracking-edicion-producto.tsx
- scripts/fixtures/tracking-edicion-producto-build.mjs
- docs/specs/0688-rebrand-simetria-pantallas/tracking-edicion-desde-main.md
- docs/specs/0688-rebrand-simetria-pantallas/spec.md (enlace a esta adenda)
- .agents/handoffs/task_82f031c3170c.md

La dependencia integrada solo aporta datos-lectura-actions.ts y __tests__/datos-lectura-actions.test.ts. No se recuperan otras ramas ni SDD.

## Gobernanza y aceptación

Cumplimiento focal: FRM-01/ERR-01/LOD-01 (borrador, validación, espera y reintento), BTN-01 (una acción de apertura, Guardar/Cancelar diferenciados), A11Y-01 (semántica nativa, foco y teclado), VIS-01 (tokens y contraste). PRG-01 no aplica: no hay progreso cuantificable. No se crea componente compartido ni consumidor de componente deprecated. La lectura es un dl local, sin integrar Ficha ni la pila de rebrand.

La evidencia y los pendientes de integración se registran en el handoff propio; esta adenda no declara cumplimiento transversal ni cambia el estado global del SDD.
