# SDD-0719 · Ensayo local de la #872 con el sello de 0574 y la corrección del puente

## OBJETIVO ORIGINAL

Comprobar la integración de D con el registro de la 0574 en una rama de ensayo
y conservar la espera del puente. La comparación usa solo los objetos de Git y
los archivos del árbol propio.

## COMPLETADO

El único conflicto estaba en la lista de rutas de la SDD. Se conservaron las
rutas de la migración 0576 y sus pruebas, la posibilidad de retirar la espera
del registro base y la referencia al candado de la 0574. Se mantuvieron tanto
el apartado de cierre de la PR B como el orden de bloqueo de la purga en §4.3.

El candado coincide byte por byte con el de `3bf52c4e0`. El registro de esperas y
el de símbolos coinciden con los de esa cabeza más las entradas de 0576 de D.
La 0574 queda sellada, sin espera ni declaración pendiente. La 0576 conserva
su espera y su declaración de degradación, sin sello.

La corrección de la respuesta incierta del puente entró en un segundo merge
sin conflictos. El manejador, sus pruebas de archivos y el handoff de ese cambio
coinciden byte por byte con el candidato del puente.

## VALIDACIÓN

Comparación binaria de cada archivo contra el blob de `7553c3a2c`, incluida la
cabecera. La 0574 coincide también con el blob del sello.

| Migración | Bytes | SHA-256 |
| --- | ---: | --- |
| 0574 | 62.072 | `8bac396a39abd366e5e436816db015a80285201d9b5f74d033716febe877e04c` |
| 0576 | 75.459 | `de5c796b987e2f39df173064985bac8979f534c03f3b0c0990b0182a5c337d9d` |

- El candado pasó frente a ambos padres con 566 selladas y una espera, 0576.
  El control de símbolos registró cero errores y una espera declarada para 0576.
- Pasaron las comprobaciones de numeración, índice de 699 especificaciones,
  gobernanza, componentes y diferencias. Pasaron tipos y ESLint focales. Para
  TypeScript se incluyeron explícitamente las declaraciones de Next que el
  proyecto excluye al usar un patrón de inclusión sobre node_modules.
- PGlite en Vitest con un worker. Pasaron las 18 pruebas seleccionadas de los
  contratos 0574 y 0576, sus controles negativos, la reaplicación, los desarmes
  y las comprobaciones de sello y espera. El filtro dejó fuera otros 184 casos.
- En la combinación con el puente pasaron también las 127 pruebas de archivos,
  manejadores, conciliación, adjuntos y purga de Soporte con un worker.
- PostgreSQL 17.12 efímero ejecutó el contrato secuencial de la 0576 y las seis
  carreras con las migraciones reales. Los controles detectaron las pérdidas de
  adjuntos y de no leídos y el orden inverso de bloqueos. Se retiró el clúster.
- Se contrastaron las rutas del delta con la lista de la SDD-0719 §9, incluidas
  las pruebas vecinas y los handoffs de la serie. No se modificó ningún SQL.
- En este ensayo quedaron fuera la verificación completa de producto, el CI,
  el ledger real, los servicios compartidos y las operaciones de producción.

## COMMITS

`7b7feeff2` es la fusión local de `7553c3a2c` y `3bf52c4e0` en ese orden.
`e302a3bdf` integra `8fb177f2f` sobre ese ensayo.

## PR / BRANCH

Rama de ensayo `codex/0719-d-ensayo-sello-20261216`. La rama de revisión
de D y la PR permanecen intactas.

## PENDIENTES DE ESTA TAREA

El Director coordina la revalidación sobre la base definitiva y la revisión
independiente antes de publicar una cabeza de revisión.

## FUERA DE ALCANCE DETECTADO

La purga física de los objetos de Storage queda pendiente por separado. La
prueba de servicios reales y la eventual activación siguen su proceso propio.

## HANDOFF AL DIRECTOR

Revisar el delta contra la base elegida en su momento. Si cambia la numeración
de las llamadas del puente, repetir el control de símbolos antes de integrar.
