# Tracking · labels y controles hermanos

Encargo msg_9e88ce44f183, añadido a task_9699034a1fbe; misma sesión escritora d4c09a58-b40f-41c6-9022-bfbdb13083ec y rama SoftAgentes/tracking-f13-razones-0688 sobre 60d2a7a14. Este commit se separa de F13 con staging selectivo; no toca otras ramas ni candidato verify.

## OBJETIVO ORIGINAL

Destino y GPS destino no deben incorporar al nombre accesible del input el botón Cambiar destino o el enlace Abrir en Google Maps. Conservar etiquetas visibles, htmlFor/id, controles como hermanos, handlers/href/permisos, lectura y pending. Probar antes/después editable con/sin acción, terrestre con/sin GPS, nombres ocultos, clic en label y activación interna sin abrir servicios externos.

## ALCANCE

Allowlist exacta en SDD: dos wrappers de ShipmentDataPanel, test dedicado, este handoff y SDD. Reutilizar banco F13 para QA, sin segundo navegador ni carga antes del relevo F12. No promocionar Ficha ni cambiar inputs/valores.

## COMPLETADO

Destino y GPS destino son labels asociados a sus inputs; Cambiar destino y Abrir en Google Maps son sus hermanos en un contenedor flex que puede envolver. Se conservan texto visible, htmlFor/id, condiciones, onClick, href calculado, target/rel y campos originales. No cambia el patrón pending, Ficha, ayudas, validaciones ni payload. La lectura temprana canEdit=false no se modifica.

## VALIDACIÓN

- PASÓ archivo dedicado `tracking-labels.test.tsx`: **9 pruebas**, dentro de tanda conjunta 4 archivos/28 pruebas. Incluye destino con y sin acción por estado terminal, activación del handler sin servicios, foco al pulsar label, GPS terrestre con coordenadas/enlace/vacío, GPS no terrestre, nombres ocultos y lectura sin controles.
- PASÓ banco combinado: **14 escenarios de etiquetas antes y 14 después** (7 variantes × claro320/oscuro390), usando componente y CSS/preflight reales. Baseline 60d2a7a14 reproduce exactDestino=0 al mostrarse Cambiar destino y exactGps=0 con enlace; sin enlace GPS ya daba 1 y en terminal Destino ya daba 1. Después: **exactDestino=1 en los 12 escenarios editables; exactGps=1 en los 10 con campo GPS**. Ocultos no monta GPS; lectura no agrega inputs/botones.
- Clic/touch en el label enfoca el input por asociación nativa. Cambiar destino activa su handler real y monta un adaptador de diálogo interno de prueba; se cierra sin negocio. El href de coordenadas sigue `https://maps.google.com/?q=10.4806%2C%20-66.9036`; el de enlace ficticio se conserva literal. Enter sobre Maps dispara el enlace, con preventDefault exclusivo del banco para impedir abrir servicios; no se hace navegación externa.
- PASÓ tipos Windows focales, ESLint focal y gates docs/gobernanza/componentes, diff --check. La tanda valida el árbol de trabajo con F13 también presente; el test de etiquetas no depende de sus ayudas ni de la nueva prop ActionButton. No se declara una corrida aislada del commit de etiquetas tras retirar F13.
- Sin navegador adicional: variantes añadidas al mismo banco dentro del turno F12→Tracking; cierre físico y relevo a Reportar pago ya comunicados. No se hicieron writes, envíos ni servicios reales.

## EVIDENCIA Y LÍMITES

`%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-f13-tracking/task_9699034a1fbe/antes` y `despues`: resultados.json con sección kind=labels, huellas, y PNG `*-labels-*`; logs compartidos de Vitest/tipos/lint. Temporales antes `carga-razones-JLp9de`, final `carga-razones-kwtRnx`. Revisión visual directa de etiquetas en oscuro390 y claro320, mostrando controles hermanos completos. Este banco no es una ruta autenticada del ERP ni aceptación de Maps/servicios externos; cambios de destino reales no se ejecutan.

## COMMITS / HANDOFF

Commit de etiquetas separado por staging selectivo del archivo ShipmentDataPanel y bloque propio de SDD desde base 60d2a7a14, más este handoff y test dedicado. SHA comunicado al Director al cerrar. El resto de F13 se commitea después con su allowlist y recibo separado; no se mueve ni pierde trabajo pendiente. Sin push ni publicación.
