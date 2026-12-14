# Finanzas · destino del gasto de embarque

## OBJETIVO ORIGINAL

- Owner del worktree: `worker-finanzas-gastos`. Base `6e79fdcfee36b803540efa0d3d21a8fa36ababf5`. Rama `finanzas-gastos-selector`.
- SDD-0039. Corregir el selector web que presentaba códigos de embarque como contenedores. Conservar el guardado, las alertas y el tratamiento contable de los gastos existentes.
- Permisos del encargo: edición local, pruebas y commit selectivo. La integración de los cambios con la rama `finanzas` corresponde al Director.

## COMPLETADO

El primer campo lista contenedores reales, por número DTD, ISO o referencia. El segundo enumera solo los códigos de embarque del contenedor elegido. Cambiar el contenedor limpia el embarque anterior. Una acción separada permite elegir embarques sin contenedor. El selector obtiene las páginas completas con el cliente de sesión y distingue una consulta incompleta de una asignación inexistente. El alta y la edición de un destino se contrastan con el tenant del gasto y la asignación vigente. Una edición que conserva el vínculo histórico puede guardar los demás campos aunque ese embarque haya salido del selector.

El alta sigue con `scope=shipment` y `shipment_id`. El embarque precargado desde la alerta o Almacén CN abre el contenedor correspondiente, cuando tiene uno. La opción **Cobrable al cliente** conserva su comportamiento actual. Este cambio no introduce clientes como alternativas al contenedor. El CSV conserva su contrato histórico y el área web deja de mostrar el código del embarque bajo el título «Contenedor».

## VALIDACIÓN

- 221 pruebas en 10 archivos de Gastos, agrupación y móvil. ESLint focal, documentación, gobernanza y registro de componentes aprobados. El gate canónico completo se ejecuta sobre el delta integrado por el Director.

- Cumplimiento probado con fixtures: paginación más allá de 200 embarques, resultado recortado en la consulta de asignaciones, contenedores reales, filtrado, cambio de destino, embarque sin contenedor, preselección por alerta y edición de datos anteriores.
- Las acciones de alta y edición cubren pertenencia al tenant, permiso efectivo, cruce de contenedores, error de lectura y preservación de una vinculación histórica.
- UI-check inline sobre el drawer: etiquetas nativas asociadas a controles, opción de embarque suelto separada y con foco visible, botones y espaciado del Studio, estados incompletos con mensajes distintos. La prueba interactiva usa jsdom. Captura en navegador y contraste visual medido pendientes.
- No aplica producción ni migración. No se leyeron datos de negocio reales.

## COMMITS

Commit local del corte sobre la base indicada.

## PR / BRANCH

Rama local `finanzas-gastos-selector`, worktree `DTD-worktrees/finanzas-gastos-selector`.

## PENDIENTES DE ESTA TAREA

Validación canónica del delta completo en la rama `finanzas` y revisión autenticada con un tenant ficticio.

## FUERA DE ALCANCE DETECTADO

El gasto general de contenedor requiere un ámbito propio con `consolidation_id` real y del mismo tenant, sin inventar un `shipment_id`. Si se añade un cliente, se ofrece después de seleccionar el contenedor y se limita a quienes pertenecen a ese contenedor. Imputar el gasto a un cliente no crea automáticamente una cuenta por cobrar. La decisión de cobrar es una acción distinta con su trazabilidad y aprobación.

El corte siguiente debe preservar las alertas de China para gastos de embarque, los asientos ya contabilizados, las exportaciones, la compatibilidad móvil y las filas históricas. Tesorería ya tiene un vínculo de costos de contenedor para cuentas por pagar: es una referencia de UX y validación de pertenencia, no un gasto pagado equivalente. No se debe registrar un gasto general como operativo ni repartirlo a un embarque ficticio.

## HANDOFF AL DIRECTOR

Integra este commit en la rama `finanzas` después del cambio de menú. Comprueba por separado las rutas de nueva carga, edición y acceso desde una alerta. La adenda registra la allowlist y el contrato propuesto para el destino general.
