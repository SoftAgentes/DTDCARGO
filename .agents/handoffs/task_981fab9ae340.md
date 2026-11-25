# Tracking · retorno de foco en FooterActions

Owner/sesión d4c09a58-b40f-41c6-9022-bfbdb13083ec. Hijo footer-retorno-foco-0688, rama SoftAgentes/footer-retorno-foco-0688 desde af4a650c21401825263d0371da9678acafce4b13. Guard/claim propios; cabeza F13 y otras ramas intactas.

## OBJETIVO ORIGINAL

Reproducir retorno de foco de cancelar/eliminar con disparadores y DOM reales. Distinguir cierre local de espera, éxito que conserva el disparador y navegación/desmontaje. Corregir solo foco con mecanismo canónico, sin alterar permisos, payloads, notificaciones, ayudas, botones o acciones repetidas. No decidir patrón visual de Datos/Plan.

## HIPÓTESIS Y ALCANCE

autoFocus de React mueve el foco al textarea en el commit antes de que useDialogA11y capture el disparador en su efecto. Si se reproduce, usar initialFocusRef canónico para que el hook primero recuerde el disparador y después enfoque el motivo, eliminando autoFocus local. No modificar el hook compartido ni pending/backdrop/callbacks.

Cesión efectiva de Compras recibida msg_34020fe4e210 tras integrador; maxWorkers=1, cargas seriales y relevo posterior a Nómina ctx_def69cf98a21. Validación terminada según el recibo inferior; ninguna acción real.

## COMPLETADO

Reproducidas seis rutas locales con DOM y disparadores reales: Cancelar envío y Eliminar envío por Volver, Escape y fondo. En la base, los seis diálogos desaparecen pero no devuelven el foco. React aplica autoFocus antes de que useDialogA11y capture el disparador; se reemplazan ambos autoFocus por un ref compartido de motivo y la opción canónica initialFocusRef, sin modificar el hook. Se conserva el foco inicial en motivo vacío, selección 0/0, escritura y ciclo Tab/ShiftTab.

Allowlist ejecutada: FooterActions.tsx (solo foco), footer-retorno-foco.test.tsx, esta entrega y la subsección de task_981fab9ae340 en SDD-0688. La comparación normalizada contra af4a650c2 verifica identidad del resto del componente al excluir únicamente las seis líneas de foco: callbacks, guardas, payloads, textos y botones permanecen iguales.

## VALIDACIÓN

Banco local con React/DOM reales; solo acciones, navegación, traducción y toast sustituidos por fixtures. Sin servicios, datos privados, mutaciones ni acciones de negocio reales. jsdom requiere offsetParent simulado para la detección de controles visibles del hook; este banco acredita foco y eventos, no geometría visual.

- Baseline anterior a la edición: FALLÓ como se esperaba, exit 1; seis regresiones de retorno, once casos no seleccionados. Recibo baseline.log.
- Corregido: PASÓ, exit 0; 17 casos nuevos y seis regresiones de Tracking F13, 23/23 en dos archivos, pool threads y maxWorkers=1. Recibo corregido.log.
- Tipos nativos focales: PASÓ, exit 0; TypeScript con tsconfig extendido y cache aislada en TEMP, sin debilitar opciones. Recibo tipos.log.
- ESLint del consumidor y prueba: PASÓ, exit 0. Recibo lint.log.
- docs:check, cápsula de gobernanza, registro CMP-01 y git diff --check: PASÓ, exit 0.
- Verify/build/tipos globales y navegador físico: NO EJECUTADOS en esta tanda dirigida; no se consume el turno condicional posterior a CBM ni se repiten pantallas de F13.

Cobertura adicional: error sintético permite Escape y retorno sin repetir acción; cancelación exitosa simulada retorna cuando sigue montado el disparador; navegación/desmontaje sintético de eliminación conserva foco del destino nuevo. El asistente real y su ConfirmDialog anidado mantienen el cierre de cada capa y retorno correcto, sin ejecutar pasos. En pending se mantienen Volver deshabilitado, Escape bloqueado, Tab dentro y una sola llamada. Se verifica ocultación por permiso/estado terminal. Payload sintético exacto: id-fixture y Motivo ficticio; código ENV-001234 literal.

Evidencia externa conservada: %LOCALAPPDATA%/DTD-rebrand-evidencia/0688-footer-foco/task_981fab9ae340/, con baseline.log, corregido.log, tipos.log, lint.log y recibo.json de huellas. No se reemplazan recibos previos.

## COMMITS

Un commit local de esta entrega, identificable por este handoff y la rama; SHA informado al Director después de crearlo. Sin push.

## PR / BRANCH

Sin PR ni publicación autorizada. Rama SoftAgentes/footer-retorno-foco-0688 desde af4a650c21401825263d0371da9678acafce4b13; otras ramas, cabeza F13 medida y candidato de verify intactos.

## PENDIENTES DE ESTA TAREA

Revisión e integración del Director. No quedan cambios de implementación pendientes dentro del alcance; la prueba es sintética y no pretende acreditar interacción física de navegador o reflujo.

## FUERA DE ALCANCE DETECTADO

El fondo ya permitía cerrar durante pending en la base, aunque Volver/Escape se bloquean; se conserva y prueba explícitamente, sin convertir esta reparación de foco en un cambio de espera. No se decide el patrón visual Datos/Plan ni se cambia navegación de éxito. No se evalúan acciones reales.

## HANDOFF AL DIRECTOR

Compras cedió efectivamente mediante msg_34020fe4e210. Tanda serial terminada y cesión enviada a Nómina ctx_def69cf98a21 y Dirección; no quedaron runner, servidor ni navegador propios. Costing fue informado de que no se consume navegador, sin alterar la cola CBM/Back/móvil. Impacto documental: subsección y allowlist SDD-0688 más este handoff; este corte no cierra F13 global. El mecanismo canónico ya estaba documentado y no se introduce una regla nueva de conocimiento compartido.
