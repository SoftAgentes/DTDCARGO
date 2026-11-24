# Corrección de revisión: edición efectiva en Tracking

## OBJETIVO ORIGINAL
CHANGES REQUESTED sobre 586c936cb: quien solo lee Tracking no debe encontrar formularios modificables en Datos ni Plan. Tarea task_2b4e39a4a38f, dispatch ctx_6dd1261da32c, sesión 113d04ce-5612-4dbc-852b-e0549620ffa2, owner codex-identidad-tracking. Worktree hijo rebrand-0688-identidad-tracking, rama SoftAgentes/rebrand-0688-identidad-tracking. SDD-0688 F8 y SDD-0603. Solo local, sin push/PR; turno pesado retenido por Tracking raíz.

## COMPLETADO
Spec actualizada antes de producto y allowlist acumulada ampliada, incluyendo el handoff task_c5fbd0187b3b omitido. page resuelve moduleEditGate para Datos y Plan: predicado idéntico a moduleEditDenial (overrides, grants y scope), más contexto de tenant activo. Sin tocar RBAC ni guards de acciones. La consulta de rol preexistente sigue para capacidades independientes; no se reinterpretan como permiso de módulo.

Datos sin edición retorna section y dl con identidad, origen/destino, GPS según visibilidad, categoría/modelo, notas y medidas con unidad. Sin form, inputs, select, textarea, botones, motivo ni instrucciones de edición. Plan sin edición retorna zona y fechas como lecturas; sin form ni campos ocultos. Con edición se conserva formulario original, nombres y validación; medidas en contenedor se leen y la vía de corrección sigue por capacidad propia en cabecera. El componente Datos falla cerrado si falta canEdit. Consumidores de pruebas existentes ahora declaran edición explícita.

Fixtures nuevos usan gates y matriz reales con DB ficticia: support, operations, override que quita edición, grants, scope cn/ve, membership inactiva y privacidad residual. Tracking no está en WAREHOUSE_SCOPED_MODULES: cn/ve no lo deniegan; no se inventó una restricción. Se comparte JSX de medidas para evitar diferencias entre modos.

## VALIDACIÓN
PASÓ: diff-check, docs:check y governance:check en el corte de edición. NO EJECUTADO: pruebas runtime, navegador, lint/tipos/verify/build; node_modules ausente y turno fuerte aún reservado. Fixtures preparados no equivalen a ejecución. Pendientes nueva revisión independiente y regresiones.

## COMMITS
Pendiente commit local tras revisión del diff y turno de validación.

## PR / BRANCH
Solo rama hija local; sin push/PR ni producción.

## PENDIENTES DE ESTA TAREA
Solicitar turno al coordinador y ejecutar regresiones de cifras, ejemplos, datos-reservados, identidad y permiso efectivo. Navegador con fixtures, sin envío, lectura/editor dentro/fuera de contenedor, Plan, privacidad, reflujo y ambos temas. Revisión independiente sobre SHA final. No aceptar ni declarar completo antes de esta evidencia.

## FUERA DE ALCANCE DETECTADO
La lectura manual de rol y autorización de acciones independientes en la página se conserva. No se amplía este encargo a una refactorización general de RBAC.

## HANDOFF AL DIRECTOR
Implementación preparada; en espera de turno para validar. Impacto documental en spec y este handoff; sin reglas ni promociones compartidas nuevas.
