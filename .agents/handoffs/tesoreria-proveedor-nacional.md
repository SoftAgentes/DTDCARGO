# Tesorería · alta de proveedor nacional

## OBJETIVO ORIGINAL

SDD-0044. La rama `codex/tesoreria-proveedor-nacional` parte de `6e79fdcfee36b803540efa0d3d21a8fa36ababf5`. Worktree `DTD-worktrees/tesoreria-proveedor-nacional` y sesión escritora `worker-tesoreria-proveedor-nacional`. Alcance de implementación y pruebas locales con datos ficticios.

## COMPLETADO

El drawer de Tesorería muestra el país antes del tipo. Al escoger Venezuela, la categoría general se muestra como **Proveedor nacional** y se guarda con `country=VE` y `type=otro`. Quien eligió una categoría válida como Servicio mantiene esa selección. Una ficha nacional histórica del tipo Proveedor CN sigue siendo editable con su tipo registrado. Los identificadores UUID y PRV, el permiso de edición de Tesorería y la decisión sobre moneda y cuenta de gasto conservan sus contratos. El canal de pago sigue siendo una referencia de ficha. La cuenta de salida de DTD se elige al registrar el pago.

La acción obtiene el tenant efectivo antes de consultar o escribir. Para una identidad RIF nueva o corregida, lee la proyección fiscal mínima del tenant por páginas y coteja las fichas venezolanas. La comparación ignora mayúsculas, espacios, puntos y guiones. Un PRV activo único aparece junto al campo RIF. Una ficha archivada se señala para revisión y una coincidencia ambigua impide crear otra ficha. Una lectura incompleta o fallida se detiene antes del correlativo. La edición excluye la ficha editada y preserva el valor original si el RIF no cambia de identidad. Omitir notas conserva lo registrado.

## VALIDACIÓN

El recorrido sintético cubre país y tipo, notas, archivo, recuperación de ficha por PRV, duplicados entre páginas, cuenta ajena, pertenencia al tenant y permiso efectivo. El formulario conserva nombre y RIF tras un conflicto y enfoca el campo involucrado. Pasaron 122 pruebas focales en siete archivos y las ocho pruebas de la acción repetidas sobre el cierre exacto. Pasaron ESLint focal, documentación, registro de componentes, gobernanza y diff. No se ejecutaron el verify canónico, un build ni el recorrido con servicios en este worktree.

## COMMITS

Commit local de implementación en el worktree asignado.

## PR / BRANCH

Rama `codex/tesoreria-proveedor-nacional`, candidata a revisión previa por cambiar acciones de Tesorería.

## PENDIENTES DE ESTA TAREA

Revisión independiente y validación canónica de la cabeza. Confirmar en un navegador autenticado con datos ficticios el alta nacional y la selección posterior del PRV al crear una CxP. El flujo de pago conserva su selección de cuenta de DTD.

## FUERA DE ALCANCE DETECTADO

La comprobación de RIF se hace en la aplicación. Dos altas concurrentes pueden atravesarla y la base aún solo garantiza unicidad del PRV por tenant. Un corte posterior debe acordar la conciliación de duplicados vigentes o archivados, la normalización persistida y el tratamiento de escrituras concurrentes antes de proponer una restricción. El catálogo general de proveedores conserva su límite de 1.000 filas y requiere paginación en un corte separado. La consulta de RIF ya usa páginas y no depende de esa lista. `suppliers_cn`, Portal, caja, pago, Compras #891 y datos reales quedan fuera del corte.

## HANDOFF AL DIRECTOR

La adenda de SDD-0044 conserva la allowlist y el contrato operativo. El candidato se puede revisar como delta separado de las PR de Compras y Gastos.
