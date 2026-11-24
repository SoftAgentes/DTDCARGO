# SDD-0688 · vigencia y capa superior · task_b2c4a46824ec
Owner: 68b503fc-b665-4998-a912-18a4e22931c7.
Rama: SoftAgentes/rebrand-0688-paneles-academia. Base: 050d5232f.
Alcance: CourseEditor, predicado existente exportado, fixture/arnés, spec y este handoff.
Coordinación del Director recibida: exportar isTopmostDialog; Clientes conserva Escape en su rama.
Sin push, instalación, servicios reales ni verify pesado.

## OBJETIVO ORIGINAL
Evitar sobrescritura por respuesta vieja y toma de foco por editor cubierto.
## COMPLETADO
Versión monotónica compartida entre carga inicial y refresh; respuesta obsoleta se ignora.
Cleanup invalida peticiones al desmontar; key por courseId reinicia estado y ámbito al cambiar curso.
Fallback local reutiliza isTopmostDialog existente: hook solo cambia una línea export, sin selector paralelo ni cambios de Escape.
## VALIDACIÓN
Arnés --nested conserva los 14 casos previos y error inicial, y agrega ambas órdenes de respuestas, cobertura hermana/descendiente, cambio de curso y desmontaje.
Adaptador controla resolutores por solicitud y devuelve copias; evidencia del transporte simulado, no del orden de Server Actions con Next actual.
Pendiente recibo final sobre SHA limpio.
## COMMITS / PR / BRANCH
Commits locales en rama propia; sin PR/push.
## PENDIENTES DE ESTA TAREA
Corrida final, revisión y gates con turno.
## FUERA DE ALCANCE DETECTADO
No se toca Clientes ni autenticación/permisos ni servicios reales.
## HANDOFF AL DIRECTOR
Coordinar exportación con la rama de Clientes; algoritmo de capa superior sigue siendo único.

Primer recorrido ampliado PASÓ: 14 casos previos, error inicial y 6 regresiones nuevas; reporte academia-hidratado-jfoXzZ. Vitest focal PASÓ 30/30 (contrato y hook), serial con un worker. Pendiente recibo sobre commit limpio.
