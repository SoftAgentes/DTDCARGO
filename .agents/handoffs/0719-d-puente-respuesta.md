# SDD-0719 · Respuesta incierta al registrar un adjunto de Chatwoot

## OBJETIVO ORIGINAL

Evitar que el puente elimine un objeto que ya pudo quedar registrado al perder la respuesta de alta.
La sesión worker-puente-incierto-0719-20261216 trabaja en DTD-worktrees/0719-d-puente-respuesta-20261216
sobre d8943a377dc16b48357e04c911d9fd115f325db6, rama codex/0719-d-puente-respuesta-20261216.
Alcance limitado al manejador del puente, pruebas de archivos y este handoff. Sin cambios de SQL,
purga ni despliegue. Criterio de aceptación según SDD-0719 §4.5 y §4.9. La respuesta incierta
debe poder recuperarse o preservar el objeto para el reintento sin duplicar la entrega.

## COMPLETADO

El manejador reconoce las respuestas definitivas de la RPC. Ante un error, un resultado inesperado
o un duplicado, relee los archivos del mensaje y del tenant mediante la consulta existente de C.
La misma ruta activa confirma el alta. Un duplicado confirmado con otra copia activa descarta solo la
copia sobrante. Cuando la lectura no permite resolverlo, se conserva el objeto y se propaga el error
al procesamiento que ya reintenta el evento. Los rechazos explícitos conservan su tratamiento.

Cumplimiento de la recuperación de intentos de SDD-0719. Sin superficie visual nueva ni cambios
de la política de retención. La ruta de acceso ya estaba contemplada en la capa C del portal.
Impacto documental limitado a esta evidencia de la corrección de integridad.

## VALIDACIÓN

- En la versión anterior fallaron nueve de las 52 pruebas de archivos y pasaron las 43 restantes.
  Con la corrección pasaron 127 de 127 pruebas en cinco suites de archivos, manejadores, conciliación,
  adjuntos y purga de Soporte, con un solo worker.
- PGlite con el registro de 0576, las restricciones y el trigger de 0574, tablas auxiliares sintéticas y
  dobles de red y Storage. Se reprodujo que al perder la respuesta quedaba una fila sin objeto. Tras la
  corrección se conservan una fila y un objeto en los cinco escenarios del puente, incluso ante
  relectura fallida y reintento posterior.
- Pasaron tipos focales con las declaraciones de Next, ESLint focal, gobernanza, componentes,
  documentación, numeración, símbolos pendientes y diff. El control de símbolos conserva dos
  declaraciones de espera, 0574 y 0576.
- No se ejecutaron verify completo, CI oficial, Chatwoot vivo ni Storage real. El ensayo local
  fuerza los órdenes de ejecución y no sustituye las pruebas de concurrencia con servicios reales.

## COMMITS

Una unidad local sobre d8943a377. La identificación exacta queda en el recibo al Director.

## PR / BRANCH

Preparación de la #872 desde codex/0719-d-puente-respuesta-20261216, sin push ni integración.

## PENDIENTES DE ESTA TAREA

Revisar esta corrección sobre la composición final de D y ejecutar el cierre completo en la versión
que se proponga publicar.

## FUERA DE ALCANCE DETECTADO

La limpieza de huérfanos puede competir con la confirmación de un objeto definitivo antiguo después
de su última comprobación. Es una carrera diferente. La prueba de portal la mantiene como control
negativo y el Director la trata por separado antes de habilitar el servicio.

## HANDOFF AL DIRECTOR

Incorporar solo este commit en la preparación de D, comprobar las declaraciones de símbolos al
componer las ramas y mantener la función apagada hasta completar la revisión del flujo completo.
