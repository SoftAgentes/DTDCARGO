# Finanzas · gasto general de contenedor

## OBJETIVO ORIGINAL

- Sesión escritora `worker-finanzas-gasto-general`, rama `finanzas`, worktree `DTD-worktrees/finanzas`, base `8adcb4794985b9226ff7e125f78d2bbecb8b5a9d`.
- SDD-0039. Registrar el costo común de una consolidación con destino propio y atribución opcional. Mantener los consumidores de embarque, gastos operativos, contabilidad y móvil.
- Alcance autorizado: implementación y pruebas locales, migración 0580 propuesta, registro de resultados y commit selectivo.

## COMPLETADO

Studio ofrece **Gasto general de contenedor** y la pestaña **Por contenedor** cuando el esquema está disponible. El alta registra `scope=container` y `expense_consolidation_id`, sin embarque de referencia. La atribución se ofrece tras escoger un contenedor. Puede quedar vacía, se limpia al cambiar el destino y no genera un cargo. La comprobación considera la ficha vigente y el Shipping Mark inequívoco asociado a la última asignación real del embarque. Se confirma antes de correlativo y comprobante y se comprueba de nuevo en la base al escribir el destino.

Las políticas restrictivas exigen edición de Gastos para el ámbito nuevo. Se conserva el destino histórico al editar otros datos o anular una fila cuyo embarque después cambió de contenedor. Móvil puede mostrar el gasto general. Su acción de edición rechaza los formularios antiguos que intentarían reclasificarlo como operativo. El asiento sigue el circuito de gastos. El CSV conserva sus columnas y usa la referencia de la consolidación para el ámbito general, sin exponer el cliente atribuido. Por contabilizar reconoce los tres ámbitos.

El gasto de embarque conserva su selector, y el enlace de China sigue abriendo su embarque. El catálogo opcional de clientes o una lectura fallida de asignaciones no impide escoger un contenedor general. Si el alta general pierde su respuesta, se conserva el comprobante que puede estar asociado al registro confirmado.

## VALIDACIÓN

- PASÓ Vitest focal con 338 casos aprobados en nueve archivos, sobre acciones web y móvil, selector, consultas de Gastos y contabilidad. Casos sintéticos de gasto sin cliente, atribución antes del correlativo, rechazo de contenedor o cliente ajeno, cobro no permitido, esquema anterior y edición histórica. El caso de transporte incierto verifica que se conserva la foto.
- El caso mixto de Por contabilizar incluye gastos de embarque, operativos y generales, vivos y anulados, con hallazgos y enlaces al mes Caracas. La exportación mensual del módulo devuelve la referencia del contenedor y conserva códigos históricos.
- Gate de migración pendiente declara los tres símbolos exactos y la degradación. PASARON TypeScript, el inventario de documentos, ESLint focal y `git diff --check`.
- UI-check inline: controles nativos con etiquetas, un contenedor real como destino, atribución explícita por separado y ausencia del control de cobro en este ámbito. Se requiere el recorrido integrado con navegador sobre la cabeza exacta.

La revisión de la atribución eliminó el filtro por el valor crudo de la
marca del cliente. El selector coteja todas las fichas activas originales
que la sesión puede ver, leyendo solo ID y marca por páginas y solo cuando
hay marcas elegibles. Una ficha histórica en minúscula o con espacios se
ofrece si el vínculo es único. Dos fichas activas con la misma marca
normalizada quedan fuera aun si llegan en páginas distintas. Una lectura
incompleta omite el cliente pero mantiene el contenedor seleccionable.
PASARON 69 pruebas focales en ocho archivos, ESLint, docs y el gate de símbolos. Este ajuste mantiene el SQL 0580 con blob
`ccecc9e96c626b3cedd8b9cf10ff3cba6077e24d`.

El catálogo usa el tenant efectivo que devuelve `get_user_tenant_id()`
para limitar fichas, embarques, asignaciones y consolidaciones. La
comprobación cubre una sesión con visibilidad de Portal en otro tenant.
Su ficha no invalida una marca vigente de Studio y su embarque queda
fuera del selector. Si no se resuelve una membresía activa, el catálogo
no hace consultas y el historial conserva la edición de gastos con
destino previo, además del ámbito operativo. Pasaron 84 pruebas focales en nueve archivos, ESLint, docs y el gate de símbolos.

## COMMITS

Commit local del corte sobre la base indicada.

## PR / BRANCH

Rama local `finanzas`. El trabajo se entrega al Director para revisión.

## PENDIENTES DE ESTA TAREA

- Replay nativo de 0580 con PostgreSQL/PostgREST y recorrido autenticado con datos ficticios, seguidos del `verify` canónico sobre la cabeza final.
- Revalidar la reserva 0580 y ejecutar el corte conforme a la adenda y el runbook de release. Instalar 0580 y recargar PostgREST antes de usar la imagen que lee el nuevo ámbito. Una vez escrito un gasto general, cualquier imagen alternativa debe reconocerlo en sus lectores.
- El transporte incierto de alta conserva la evidencia. Si un rechazo verificable deja un archivo sin vínculo, su conciliación requiere una tarea de recuperación con confirmación de propiedad del archivo.

## FUERA DE ALCANCE DETECTADO

Compras y CxP de Tesorería son obligaciones y conservan su circuito separado. Una atribución de gastos a un cliente no registra CxC. La política de cargo, la distribución de gastos entre varios clientes, y los centros de costo adicionales quedan fuera de este cambio.

## HANDOFF AL DIRECTOR

La adenda de SDD-0039 registra la allowlist y la transición operativa. El gate de símbolos depende de las líneas declaradas. Si el tren altera esos archivos o se da de alta 0580 en el ledger, actualiza las declaraciones según su estado. Mantén separadas la revisión local, la evidencia del laboratorio, la integración y la liberación.
