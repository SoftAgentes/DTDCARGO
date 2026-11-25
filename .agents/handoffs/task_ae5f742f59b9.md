# Tracking · correspondencia de reasignación

## OBJETIVO ORIGINAL

Corregir la carrera selección/vista previa de ReassignClientPanel desde 50cb322f76497291a8127ea0c0799c6e0e42be55, sin escrituras reales ni cambios de servidor, permisos, copy o validación. Revisar aparte los rojos de tracking-razones-resto y diagnosticar los tres de carga-razones antes de ampliar alcance.

Owner/sesión: d4c09a58-b40f-41c6-9022-bfbdb13083ec. Rama SoftAgentes/tracking-reasignacion-orden-0688, hijo Orca propio tracking-reasignacion-orden-0688. Guard y claim propios adquiridos. SDD-0688, corte independiente; otras ramas y candidato verify conservados.

## ALCANCE Y ALLOWLIST

- app/studio/(app)/tracking/[id]/_components/ReassignClientPanel.tsx: identidad e invalidación de vista previa y confirmación, coherencia del motivo para el destino elegido.
- app/studio/(app)/tracking/[id]/__tests__/reasignar-orden.test.tsx: consumidor React real, combobox y ActionButton reales, promesas controladas de servicios dobles sin I/O.
- docs/specs/0688-rebrand-simetria-pantallas/spec.md: registro del corte y allowlist.
- .agents/handoffs/task_ae5f742f59b9.md: evidencia y entrega.

Revisión de gobernanza: Studio/Tracking R2; no conformidad de correspondencia de acción (BTN-01) y estado de formulario (FRM-01/ERR-01). Reparación conserva componentes canónicos, ayudas de privacidad, validación y candados; no se modifican acciones server-side. Preparación estática durante exclusividad de verify; ejecución solo tras cesión directa de Inventarios msg_0010bd67e0ea. Sin navegador, DB ni verify adicional.

Memoria compartida: pull --ff-only no pudo avanzar por divergencia preexistente; no se altera su historia. Índice y página Next/React consultados, evidencia actual del código prevalece.

## COMPLETADO

Identidad monotónica local para cada selección y sesión del diálogo. Elegir, escribir manualmente o cerrar invalida las respuestas anteriores; cambiar destino también vacía el motivo para no confirmar otro cliente con la razón anterior. Tanto vista previa como respuesta de confirmación comprueban vigencia antes de cambiar la interfaz. Un error de confirmación lanzado se vuelve a lanzar si sigue vigente, pero se descarta si la sesión ya cambió. No se cancela ni repite una llamada de negocio iniciada; ninguna llamada real se ejecutó en el banco.

Se conservan todos los textos, argumentos y firmas server-side, permisos de montaje, noDisponible vigente, bloqueos, límite del motivo y ActionButton real. La respuesta exitosa de una confirmación ya obsoleta no cierra la sesión nueva ni anuncia éxito para ella; la acción originalmente iniciada conserva sus efectos server-side y esta guarda no los revierte. Pending sigue siendo el de React: mientras hay transiciones entrelazadas el botón permanece deshabilitado, incluso si ya apareció el campo de motivo.

Autorización posterior msg_57f778a5ca4c: ampliar allowlist solo con `tracking-razones-resto.test.tsx` y `carga-razones.test.tsx` en commit QA separado. Diagnóstico comunicado antes de editar mediante msg_25de7b9de1e2: aparición de textarea/aviso no acredita fin de useTransition. Primer intento completo: 1 rojo Tracking y 3 Carga; retry completo: 1 Tracking y 4 Carga, agregando noDisponible de corregir. Los dos casos de motivo reciben ayuda de espera; ambos noDisponible buscan el nombre de revisión estable cuando aún dice Revisando…. Se sustituyen esas dependencias del Scheduler por promesas controladas, aserción explícita de espera y observación de nombre/ayuda definitivos; se conservan negaciones, privacidad, cero válido y no-escritura. Una preview válida oculta el botón de revisión y un error lo conserva: la prueba respeta ambos estados existentes. No se modifica CargaDelEmbarque ni producto para acomodar QA.

## VALIDACIÓN

Recibos externos: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-reasignar-orden/task_ae5f742f59b9/`. Las trazas ajenas se leen sin alterarlas: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_17f2f2b5a96b/test-intento1.log`, `vitest1-causas.json` y `test-intento2.log`.

- Baseline original React: FALLÓ esperado, exit 1, 12 fallos/1 aprobado; tres fallos iniciales de confirmación incluían una espera incorrecta del propio banco (transiciones entrelazadas), corregida y repetida de forma dirigida. Se conservan `baseline-react.log` y `baseline-confirmacion.log`, sin presentarlos como doce defectos independientes.
- Reproducción exacta A/B, fuente original restaurada temporalmente desde Git y recuperada en finally: FALLÓ esperado, exit 1, un fallo/12 no seleccionados (`baseline-ab-payload.log`). La aserción de llamada exacta al doble con id B y motivo ficticio pasa antes de comparar nombre: recibido «Pasar a MARCA-A», esperado MARCA-B. Acredita el cruce real en React, sin negocio real.
- Candidata final: PASÓ, exit 0, 28/28 en tres archivos (`final-28.log`): 13 casos de orden/invalidación y 15 QA. Panel, ClientCombobox, Aviso y ActionButton reales; solo búsquedas, acciones, router y toast sustituidos. Selección A por Enter y B por mousedown real del selector, respuestas en ambos órdenes, errores/noDisponible/bloqueos antiguos y vigentes, edición manual, cerrar/reabrir incluso mismo id, limpieza de motivo y tres resultados de confirmación antigua (error/bloqueo/éxito). Se comprueban nombre, aviso, descripción accesible, habilitación, candados y argumentos exactos en memoria.
- QA separada sobre producto original, sin fix A/B: PASÓ, exit 0, 15/15 (`qa-sin-fix-producto.log`). Confirma que la reparación de esas aserciones no depende del cambio de producto. La fuente candidata quedó restaurada exactamente en finally.
- Tipos nativos focales: PASÓ, exit 0 (`tipos.log`), tsconfig heredado sin debilitar opciones, incluye consumidor por sus pruebas y ambas suites; cache aislada en TEMP.
- ESLint consumidor y tres pruebas: PASÓ, exit 0 (`lint.log`).
- docs:check, cápsula de gobernanza, registro CMP-01 y git diff --check: PASÓ, exit 0.
- Verify, tipos globales, build, navegador y DB: NO EJECUTADOS en este encargo. Sin nuevas escrituras ni efectos externos; todas las llamadas de confirmación llegan únicamente a dobles de memoria.

La primera pasada corregida tuvo cinco fallos del helper QA que esperaba el botón de revisión tras una preview que lo oculta (`corregido.log`); se corrigió la observación del banco, sin tocar producto, y se repitió el conjunto final. No se ocultan esas corridas. El bank final no emite warnings de act. La base exacta más los controles finalizados son la evidencia; no se afirma cobertura del verify completo.

## COMMITS

Producto y regresión React: `ce0372e7c`, reparación de correspondencia de selección. Segunda unidad: este commit QA separado autorizado, limitado a las dos suites previas y esta actualización de entrega; 15/15 sobre el consumidor original y 28/28 en la candidata conjunta. Ambos SHAs informados al Director tras crearlos.

## PR / BRANCH

Sin push ni PR; rama local propia.

## PENDIENTES DE ESTA TAREA

Revisión e integración del Director; los dos commits permanecen locales. No se solicita cerrar F13 global. No queda trabajo de implementación pendiente en este corte.

## FUERA DE ALCANCE DETECTADO

Los demás rojos del verify (Embarques/inventarios y otros módulos) pertenecen a sus encargos; no se atribuyen a A/B ni se modifican aquí. Este corte cubre los errores de vista previa devueltos por el contrato de la acción; no redefine la gestión global de excepciones de transporte ni las acciones de servidor. No se decide el patrón visual Datos/Plan.

## HANDOFF AL DIRECTOR

Cesión directa a F15–F17 ctx_c6fd8c053bf2 mediante msg_99589d3f6a6a y copia a Dirección msg_0a29d26c51d4: todos los runners propios cerrados, sin servidor/navegador ni más cargas; su inicio conserva la dependencia Embarques revisada por Dirección. Solo documentación y Git después de ceder. Evidencia y huellas en recibo.json; lock idéntico al cache autorizado 0686, junction propia sin instalar ni escribir en el destino. Impacto documental limitado a esta subsección de SDD-0688 y handoff; sin cambio de política, promoción CMP ni conocimiento nuevo convertido en regla.
