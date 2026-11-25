# SDD-0688 F8 · corrección de mínimo de paradas

## OBJETIVO ORIGINAL
Resolver CHANGES REQUESTED sobre 372b34c8b: la accesibilidad no debe exigir posiciones que el contrato admite vacías. Probar grupo, Guardar y stops_json con dos/tres posiciones y vacío intermedio, sin escrituras; repetir focal sobre SHA final y devolver a revisión.

## COMPLETADO
Owner/sesión c82e03b8-8fac-416c-895e-37751c55a9dd; Task task_dc24b37f82fc, Dispatch ctx_9d594d2e32fc.
Worktree propio C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-campo-tms, rama SoftAgentes/rebrand-0688-campo-tms, base de revisión 372b34c8b674c4e490b61bff6ead78cd5fd39457; inicialmente limpio, guard/claim válidos.
Retirado aria-required por índice. Grupo accesible con nombre y texto del mínimo de dos valores no vacíos; texto también asociado a cada control y combinado con error si existe. Etiquetas de posición, foco y borradores se conservan. No se cambian canSubmit, stops_json, validators, helpers globales, NumericInput, Campo ni Ficha; proposed intacto.
Ocho escenarios nuevos comparan estado de Crear ruta con validateRouteInput real: dos/tres posiciones, vacío intermedio/primera/última, un solo valor y espacios. Afirman descripción de grupo/inputs, ninguna posición required, conservación de cada borrador y payload serializado tras trim/filter. No disparan acciones ni escrituras.

## VALIDACIÓN
- PASÓ revisión estática del contrato real: mínimo de dos valores no vacíos, sin posición obligatoria.
- Suite focal final y lint: recibo autoritativo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_dc24b37f82fc/resultado.json`, con SHA exacto del commit y exit nativo de Node; log al lado. El runner se ejecuta después del commit y antes de worker_done; no se usa una corrida de un SHA anterior para aceptar esta revisión.
- Sin navegador, visual, zoom ni lector manual. La evidencia de esta corrección es DOM y estado de formulario con acciones sintéticas, no backend real. No se atribuye cierre completo FRM-01.

## COMMITS
Commit selectivo local de corrección; SHA en receipt final y HEAD, sin push ni integración.

## PR / BRANCH
Sin PR, push, merge ni producción; rama indicada arriba.

## PENDIENTES DE ESTA TAREA
Revisión independiente del SHA corregido; conservar proposed. Aceptación visual y lector real siguen separados, sin retomarlos en esta corrección.

## FUERA DE ALCANCE DETECTADO
No se absorben cambios de negocio, gramática numérica, formulario, acciones ni catálogo.

## HANDOFF AL DIRECTOR
Volver a revisión con este commit y el recibo de su suite focal. Allowlist exacta en spec, sin promoción. El estado de Guardar y JSON se verifican sin enviar el formulario de los escenarios añadidos.
