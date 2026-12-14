# Cierre del cajón del primer extracto

Rama `codex/conciliacion-cierre-cajon`, padre `6e79fdcfee36b803540efa0d3d21a8fa36ababf5`. Worker `codex-conciliacion-cierre-cajon`. SDD-0105.

En el ensayo de venta de Cobros 0581 se confirmó el extracto y sus dos movimientos. El cajón reapareció vacío después de la revalidación. La revisión de 0105 comprobó el mismo código de ConciliacionTab y StatementDrawer antes de la 0583, por lo que este corte parte de la base común.

La pestaña mantiene un solo cajón de carga en el mismo lugar cuando cambia el contenido del listado. El caso focal reproduce el alta pendiente mientras llega la primera fila, verifica la identidad del diálogo y comprueba que la respuesta de éxito conserva el envío único, la confirmación, la actualización del listado y el cierre.

El control sobre la base produjo un rojo de cinco por desmontaje y ausencia del cierre esperado. El candidato aprobó los dos archivos focales. El recorrido de navegador de la cabeza nueva queda pendiente de turno. La evidencia de navegador previa pertenece a la reproducción y la venta antes del arreglo.

## Fecha inicial de Caracas

Un segundo commit cambia los valores de inicio del cajón. El movimiento propone el día de Caracas y el período se toma del mismo día al montar el formulario. Las fechas digitadas quedan en el estado del formulario. El día de un movimiento nuevo se calcula cuando se agrega.

El control UTC dio dos rojos. Antes de la medianoche local adelantaba el movimiento un día y, en fin de mes, adelantaba también el período. Los dos controles del cambio incluyen introducir valores manuales y volver a renderizar después de pasar la medianoche.

El candidato final pasó 12 de 12 pruebas en dos suites, ESLint focal, el índice de documentación, la cápsula de gobernanza, el registro de componentes y la comprobación del diff. Las comprobaciones de este corte no iniciaron navegador ni servicios.
