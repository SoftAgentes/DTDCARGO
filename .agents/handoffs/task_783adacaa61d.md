# Ruta · foco al seleccionar ciudad

Worker Orca `52fa7fd0-741a-4afb-aaa0-89220274abe7`, rama `SoftAgentes/f9-citypicker-foco-ruta-0688`, worktree `Orca/DTDCARGO/f9-citypicker-foco-ruta-0688`. Base `943f2b7af12d7053eb864896481fe2b05e7e07a2`. Guard y claim confirmados al inicio. SDD-0688, allowlist y aceptación en la adenda focal de Ruta. Encargo local con datos ficticios y dependencias existentes.

## OBJETIVO ORIGINAL

Restituir el foco después de elegir una ciudad existente en origen, destino y paradas intermedias del RouteDrawer. Poder seguir con Tab desde ese selector y conservar el borrador.

## COMPLETADO

La opción llama a `pick(c.city)` una vez y devuelve el foco mediante la referencia al botón habilitado de esa instancia. Se siguió la convención de foco síncrono al confirmar de `ClientCombobox.choose` y `DateField.closeCalendar`. El único cambio de comportamiento está en el clic nativo de la opción. El cierre exterior y el alta siguen sus manejadores originales. Adenda de aceptación en la spec SDD-0688.

## VALIDACIÓN

- PASÓ. Banco de `task_60d86cd6aebf`, recompilado en ambas cabezas. Los manifiestos cotejan con Git los 60 insumos locales, incluidas las fuentes tipográficas. Solo cambió CityPicker. Coinciden fixture, CSS y lock del proveedor instalado. SHA-256 del lock `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`. Documento local, Chrome 158.0.8127.37 offline por pipe, DPR 1, locale es-VE. Acciones y servicios simulados.
- PASÓ. 24 pares con origen/destino/intermedia × 320/541 × Enter/espacio/clic/tacto emulado. En la base, 24 focos en BODY y 24 Tab al botón Cerrar. En el producto, 24 identidades del nodo original y 24 Tab al control siguiente del formulario: destino, radio de la primera parada o SLA, respectivamente. Un clic de activación por opción, valor correcto en el campo oculto y una sola parada agregada con radio 5 en los casos intermedios.
- PASÓ. En las dos cabezas, el filtro incluyó búsqueda por estado, sin resultados y texto largo con un tramo sin espacios. Al abrir se comprobó la última letra por hit-test, las cajas y el nombre accesible. Al cerrar se conservó la altura del disparador. Borrador de notas y valor permanecieron tras salir por clic/toque al campo exterior. Escape produjo el mismo DOM en los 24 pares (menú aún visible, foco en input, un diálogo; `onClose` del anfitrión es un doble vacío). El piloto inicial se conserva por separado: esperaba erróneamente desmontaje por Escape y usaba un control tapado por el menú de intermedias. La matriz definitiva usa un control exterior alcanzable y compara Escape con la base.
- PASÓ. Tres pruebas adicionales de CityPicker con un padre de ensayo contaron la invocación real de `onChange`: una por selección en cada caso. Con botón habilitado recibió un retorno de foco. Con botón ya inhabilitado y con desmontaje síncrono durante la confirmación hubo cero retornos.
- PASÓ. ESLint con cero advertencias, tipos focales de RouteDrawer y sus importaciones, numeración SDD, componentes, índice documental y cápsula de gobernanza del repo. Cumplimiento focal A11Y-01 v1.1 y BUS-01 v1.1 (foco/teclado), BTN-01 v1.3 (activación nativa) y FRM-01 v1.1 (borrador), Studio/Admin/Ruta, R2. FALLÓ el validador instalado del plugin 0.1.2 con `policy-registry.json está desactualizado`, también registrado en el expediente anterior. Revisión de conformidad limitada al cambio. Verify integral, build Next, SSR/autenticación, DB, lector humano y dispositivo físico NO EJECUTADOS.
- PASÓ. Inventario operativo de base y producto idéntico, 89 unidades en 87 claves, 0 créditos y 2 obligaciones pendientes. Fila 17, firma `deeebbd9fc2fb33742201e5e`, exceso 1 y ancla idéntica. CityPicker conserva 29 sitios con las mismas firmas, 9 fragmentos cambiaron de huella. RouteDrawer TSX conserva 46 sitios y su CSS conserva 1. Catálogo de ensayo previo sin edición. El validador de ese catálogo y las 12 dependencias aceptan el producto con 63/26 y 2 PASO; la fuente CityPicker del checklist R1 sí cambió. Esos saldos son antecedente de ensayo. Crédito de este encargo: cero.
- Recibos externos en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_783adacaa61d/`. `comparacion.json` SHA-256 `547dd2b8f9381de4c3bab0595f4f98f11efbcafc1f4d3189566c4ae531aaecf9`. Manifiestos y HTML `base` y `banco`, trazas `base.json` y `candidato.json`, prueba de callback en `contrato/resultado.json`, logs y salidas por check, inventarios por SHA. Ambos documentos se ejecutaron sin solicitudes externas ni errores de página. Cierre del banco en `cierre-banco.json`: sin proceso propio, servidor ni puerto asignado; enlace temporal de dependencias retirado.

## COMMITS

Producto y adenda `df18bf542493316572a8f7f3114d9a4e618b4054`. Blob candidato CityPicker `5ce5548956c49b7971677010d4e7394a63223883`, base `c3ae3a56d5c7827d4ec437ffb2ec7c700dfb45b9`. HTML base SHA-256 `608ebbeecb53e9e05976b8f3d32f01b632292965171c651a03ff08963d8b98aa`; producto `dd3eaa34188054a69349262561af850ce376e91251cd64015af5e82313955372`.

## PR / BRANCH

Entrega local en la rama indicada. Sin PR ni publicación.

## PENDIENTES DE ESTA TAREA

Dirección recibe la reparación y el fallo del validador derivado para revisión.

## FUERA DE ALCANCE DETECTADO

La atribución del mínimo de ancho de la fila 17 y la sincronización del registro del plugin conservan su trámite independiente.

## HANDOFF AL DIRECTOR

El recibo final `entrega.json` del expediente registra cabeza de entrega, estado del claim, huellas y cierre del turno.
