# Conciliación bancaria · Confirmación y guarda propuesta

Base `6e79fdcfee36b803540efa0d3d21a8fa36ababf5`. SDD-0105, rama `codex/conciliacion-integridad`.
La acción y la adenda quedan para revisión local. El corte inicial dejó las guardas fuera de las
migraciones y los capítulos siguientes registran su replay y la promoción local a 0583.

## Qué comprobamos en la base

- `reconcile-actions.ts` comprueba tenant, estado y borrado del asiento en una lectura previa.
  El `UPDATE` anterior devolvía éxito también con cero filas afectadas. `ConciliacionTab.tsx` ofrece
  Ligar solo para `pending` y Revertir para los demás estados. El índice parcial de 0167 mantiene 1:1.
- 0167 verifica el tenant del asiento por trigger. 0409 mantiene DML con RLS para admin y accounting.
  0511 mantiene UPDATE y DELETE de Diario e INSERT en sus líneas para ambos roles. La excepción
  contable de 0493 usa `FOR UPDATE` sobre la cabecera. El guard de 0497 adquiere i3 al insertar
  cabeceras y al mutar líneas. La rama de UPDATE/DELETE de la cabecera comprueba inmutabilidad.
- La recuperación de cobros 0581 en `9d4b2463` toma i3 antes de `FOR SHARE` en recuperación y
  antes de `FOR UPDATE` en anulación. Su RPC ya rechaza un vínculo conciliado al releerlo con i3.
  La 0579 de #891 en `4b5888384` bloquea la CxP y la cabecera antes de anular. El borrador
  impediría la anulación de su asiento si existiera un vínculo histórico aún vigente.
- `bank-statement-queries.ts` calcula la sugerencia sumando `abs(debit - credit)` por línea.
  La consulta de sugerencias, el historial y la acción Revertir conservan su contrato. El signo neto
  queda para medir con fixtures, incluida una transferencia con débitos y créditos en la misma cuenta.

## Orden de bloqueo a demostrar

La escritura de un vínculo comprueba el tenant antes de esperar por i3. Luego adquiere i3, bloquea
la cabecera con `FOR SHARE` y valida estado y vigencia. El trigger inverso corre con el lock de fila
propio de `UPDATE` o `DELETE` y hace una lectura volátil del vínculo en READ COMMITTED. Ningún camino
del borrador adquiere i3 desde el trigger inverso ni toma un lock de fila sobre el movimiento allí.

En dos conexiones READ COMMITTED, usar un asiento asentado, con una línea en el banco del extracto,
y un movimiento pendiente. Usar `lock_timeout` acotado como protección de la corrida y consultar
`pg_blocking_pids` en una tercera conexión para registrar la espera antes de liberar la primera.

| Primera conexión | Segunda conexión | Resultado exigido después del COMMIT de la primera |
| --- | --- | --- |
| Liga y mantiene la transacción abierta | Anula el mismo asiento con `UPDATE` | Espera por la cabecera; la guarda inversa devuelve `23514`; queda `asentado` y ligado. |
| Anula y mantiene la transacción abierta | Liga el movimiento pendiente | Espera por la cabecera; la lectura descarta el asiento `anulado`; el movimiento sigue pendiente. |
| Liga y mantiene la transacción abierta | Anula vía 0581 en el laboratorio de cobros | Espera primero por i3; 0581 devuelve `asiento_conciliado_requiere_revision`; se conservan recibo, saldo, asiento y vínculo. |
| Anula vía 0581 y mantiene la transacción abierta | Liga el mismo asiento | Espera por i3 y luego rechaza el asiento `anulado`; el movimiento sigue pendiente. |
| Prepara un vínculo histórico con 0167 a la causación 0579, antes del borrador | Anula la CxP por 0579 tras instalar el borrador | La guarda rechaza el cambio de Diario; la CxP y el vínculo quedan intactos. Una causación vigente sin banco tampoco permite crear un vínculo nuevo. |
| Anula vía 0579 y mantiene la transacción abierta | Liga el asiento de causación | Espera por la cabecera y rechaza el asiento `anulado`; el movimiento sigue pendiente. |
| Liga y mantiene la transacción abierta | Anula vía 0493 con la autorización de cierre correcta | Espera por la cabecera; el rechazo de Diario revierte los cambios anteriores de la RPC, incluida la excepción. |
| Anula vía 0493 con la autorización correcta y mantiene la transacción abierta | Liga el asiento | Espera por la cabecera y rechaza el asiento `anulado`; la excepción usada por la anulación confirmada queda registrada. |
| Liga un movimiento | Liga un segundo movimiento al mismo asiento | Solo un vínculo. El segundo recibe `23505`; el primer movimiento conserva el vínculo. |
| Liga un asiento a un movimiento | Liga otro asiento al mismo movimiento | La segunda escritura devuelve cero filas por el predicado pendiente; no hay segundo éxito. |

Repetir las dos primeras carreras con ROLLBACK de la primera para comprobar que la segunda puede
confirmar. Incluir las rutas de anulación sin conciliación, con conciliación y después de Revertir,
tanto de Diario abierto como con excepción de cierre. Repetir el caso conciliado con la CxP de #891
y asegurar que el rechazo conserva el estado de la CxP y el motivo en la transacción que lo usa.

## Matriz sintética de aceptación

Partir de un asiento válido de la cuenta A y un movimiento pendiente en A del tenant 1. Para cada
negativo cambiar una propiedad, comprobar el error y verificar que el movimiento y el Diario siguen
en su estado inicial.

| Propiedad | Caso independiente |
| --- | --- |
| Banco del extracto | Asiento vivo de tenant 1 que solo usa la cuenta B; además, extracto cuya cuenta pertenece al tenant 2. |
| Existencia | UUID de asiento ausente. Probar el mismo diagnóstico con asiento del otro tenant. |
| Tenant | Asiento del tenant 2 y línea del tenant 1; también una cabecera de extracto de tenant 2 referenciada por una línea de tenant 1. |
| Estado y vigencia | Asiento `anulado`, `borrador` o con `deleted_at`, cada uno en un caso con el resto válido. |
| Anulación posterior | Con enlace confirmado, intentar transición, `deleted_at`, borrado e identidad de cabecera. Cada operación debe rechazar; después de Revertir, la anulación legítima conserva su comportamiento previo. |
| Sin escritura y permisos | Repetir el mismo ID, usar un movimiento inexistente, ya resuelto o invisible para el tenant. Cero filas devueltas. Admin y accounting válidos permiten el caso positivo; un rol de Operaciones y una identidad suspendida conservan la denegación. |
| Histórico y notas | Sembrar vínculo histórico incoherente antes del borrador. Una nota y Revertir deben seguir editables si la RLS lo permite. Deshacer restaura `pending`, limpia el vínculo y libera el 1:1. |
| Diferencia de monto | Igual banco y estado permitido con monto distinto y confianza `low`. Confirmar el vínculo. |
| Signo neto exploratorio | Para `credit` y `debit`, medir asiento a favor, al revés, compensado a cero y con ambos lados. Comparar sugerencia vigente y el neto real, sin usar la diferencia de importe como rechazo. |

## Puntos de revisión antes de numerar

- El guard inverso propone una política contable pendiente de aprobación. Una anulación legítima de
  un asiento conciliado requeriría Revertir primero, incluso con autorización de cierre. Diario puede mostrar su
  mensaje genérico de cambio sin confirmar. Hay que demostrar que 0581 conserva recibo y saldo cuando
  detecta el vínculo y que el rechazo del Diario revierte la anulación de la CxP por #891. En ambos
  casos el rol encargado debe poder resolver el vínculo.
  Una ruta de origen que no tenga acceso a Conciliación puede requerir coordinación con Contabilidad.
- El borrador revisa la cuenta del extracto al escribir el vínculo. La actualización directa de
  `bank_statements.account_id` y las mutaciones privilegiadas de líneas del Diario siguen siendo
  riesgos posteriores. Antes de prometer permanencia del banco, medir ambos y acordar la restricción
  aparte. La app de Conciliación crea extractos y agrega líneas y no tiene edición de cuenta de extracto.
- Verificar en un laboratorio los vínculos históricos sin identificar personas ni negocio real.
  Revisar aparte extractos con un vínculo a cabecera anulado, borrado o con cuenta distinta. La
  propuesta evita refactor de consumidores, backfill y modificación de asientos ya contabilizados.
- SDD-0105 documenta la allowlist del corte. RLS y 1:1 se conservan. MP-01, AUD-01 y manejo de
  mensajes de anulación quedan pendientes de aceptación con los consumidores que escriben en Diario.

## Evidencia focal

Pasaron 21 pruebas en cuatro suites de Vitest, incluidas siete nuevas, con un worker. Pasaron ESLint
focal, `docs:check`, `governance:check`, `components:check`, guard y `git diff --check`. El orden de
bloqueo es una hipótesis revisada en código. Queda ejecutar la matriz con conexiones PostgreSQL
independientes y verificar los efectos de cada anulación sobre sus registros y auditoría.

## Replay nativo preparado sobre los consumidores reales

El runner `scripts/qa/conciliacion-integridad/replay_native.py` extrae las entradas desde Git y
reusa el arranque y reconstrucción PostgreSQL nativos ya verificados por Tesorería. No depende de
`psql`, `pg_isready` ni `dblink`. El comando de preflight validó PostgreSQL 17.12, `pgcrypto`,
`uuid-ossp` y el contenido extraído de cada SHA, sin iniciar un clúster.

| Entrada de laboratorio | SHA |
| --- | --- |
| Esquema base, cierre 0493 y lock i3 de 0497 | `6e79fdcfee36b803540efa0d3d21a8fa36ababf5` |
| Compras 0577/0579 y semilla de recepción | `4b58883849867a973f62f01a5dcd6b894636cf71` |
| Cobros 0581, incluido rechazo de un asiento conciliado | `9d4b2463a1e6109e68f9bf5af6000f9c027dbd43` |
| Borrador de las guardas, fuera de las migraciones | `122c15038029d2ab344ea3ab3de14665abb74971` |
| Soporte del clúster portátil por libpq | `bed03ef0c66224bfe929191706d83c5f7b9f63de` |

```powershell
python -B -u scripts/qa/conciliacion-integridad/replay_native.py `
  --pg-root '<distribución portátil completa PostgreSQL 17>' --preflight
```

Para la ventana asignada, el mismo comando sin `--preflight` inicia su clúster propio en
loopback y dos conexiones con el usuario ficticio de Contabilidad. Una tercera conexión
observa `pg_blocking_pids` y exige el tipo de espera de cada camino. El soporte compartido
puede emitir su etiqueta 0582 al registrar el proceso del clúster. El runner de Conciliación
registra el puerto separado y su propio resultado.

- Diario abierto cruza el enlace y anulación en ambos órdenes, con COMMIT y ROLLBACK del
  primero. Si el vínculo gana, la guarda requiere Revertir y el próximo intento puede anular.
- La cabeza 0581 de Cobros consulta el vínculo con i3. Si el enlace gana, esa RPC devuelve
  `asiento_conciliado_requiere_revision` y conserva recibo, asiento y saldo. Si la anulación gana,
  el enlace espera i3 y luego rechaza el asiento anulado. La secuencia con Revertir prueba la vía
  de anulación autorizada con saldo restaurado.
- Compras 0579 crea el asiento de causación con gasto o costo contra CxP. La cuenta bancaria
  queda para el asiento del pago, así que el caso válido de Compras no admite un enlace nuevo a
  la causación. Se prueba el rechazo en estado vigente, la espera por fila si la anulación gana y
  la guarda inversa sobre un vínculo histórico sembrado con 0167 antes de instalar el borrador. Se
  comprueba que CxP y asiento conservan estado y puntero tras el rechazo hasta Revertir.
- Diario cerrado usa la superclave ficticia por la ruta vigente. En ambos órdenes se observa la
  espera por fila. Si gana el vínculo, el rechazo debe revertir la excepción de cierre que la RPC
  había iniciado. Si gana la excepción, se conserva su evidencia y el vínculo queda pendiente.

### Resultado observado

Pasó la ejecución nativa sobre `cc7f0307804c045e22a9465f6228e978b3a5444b` en PostgreSQL 17.12. El replay
reconstruyó 541 migraciones con 18 excepciones canónicas, instaló la composición indicada en la base
ficticia y aplicó el borrador sin cambiar su blob `202aacf1c14e06773e8d1d11df1e44c79149a389`.

| Entrada | Espera registrada y consecuencia |
| --- | --- |
| Diario abierto | Cuatro esperas `transactionid`. Ambos órdenes con COMMIT conservaron solo la operación que podía confirmarse. Ambos órdenes con ROLLBACK dejaron continuar al segundo escritor. |
| Cobros 0581 | Dos esperas `advisory` de i3. Si ganó el vínculo, 0581 devolvió `asiento_conciliado_requiere_revision` y conservó recibo, asiento y saldo. Si ganó la anulación, el movimiento quedó pendiente y el saldo fue restaurado. Tras Revertir, el primer cobro también admitió anulación. |
| Compras 0579 | Una espera `transactionid` al anular primero. La causación vigente sin cuenta bancaria rechazó el alta del vínculo. En el caso legado de 0167 la guarda inversa conservó CxP y asiento hasta que se revirtió el vínculo y se repitió la anulación. |
| Cierre privilegiado | Dos esperas `transactionid`. Cuando ganó el vínculo, la anulación revirtió su excepción y se pudo completar tras Revertir. Cuando ganó la anulación con superclave, quedó su excepción registrada y el movimiento quedó pendiente. |

El recibo `replay-01.log`, externo al árbol, contiene nueve esperas con PID de ambos backends,
`CONCILIACION_REPLAY_OK`, `CONCILIACION_CLUSTER_RETIRADO` y código 0. Su SHA-256 es
`c9eae43c1b8f7cdba20f1f9cd205c4d36533f01a5a56b9b5498b1973d7fdfff4`. Se observó el listener en
`127.0.0.1:29823` asociado al PID `44408`. Después del cierre quedaron cero procesos y listeners
del laboratorio, y su directorio temporal quedó retirado.

La matriz pasó con datos ficticios. Sigue pendiente aprobar la política que exige Revertir antes
de anular un asiento conciliado. La guarda se conserva fuera de las migraciones y este ensayo
mantiene sin cambios los escritores de Cobros, Compras y Diario. Las mutaciones posteriores de
la cuenta del extracto o de las líneas del Diario conservan el alcance pendiente indicado arriba.

## Candidato local 0583

Rama `codex/conciliacion-integridad-0583`, worktree propio y padre directo
`7ed3cd2c84b9a4c35e45f8849a09fd634db7769b`. La reserva provisional se cotejó con historial alcanzable,
ocho PR abiertas, nombres del ledger de referencia y 257 directorios accesibles. Quedan 282 rutas
inaccesibles y un recotejo antes de publicar. La entrada en `migrations-baseline.json` conserva
la migración pendiente. La revisión independiente puede hacerse sobre esta rama local.

La 0583 promueve el cuerpo SQL exacto que pasó el replay. El cambio de empaque sustituye el
comentario de borrador y retira `BEGIN` y `COMMIT` del archivo, porque el ejecutor canónico envuelve
la migración completa. La 0167 permanece intacta y conserva el trigger que llama a la función
actualizada por 0583. El nuevo trigger inverso protege el estado del asiento. El replay extrae el borrador
de su SHA original y, con `--migration-ref <commit-local>`, compara el cuerpo byte por byte antes de
envolver la 0583 en una transacción. El chequeo también corre con `--preflight`, sin arrancar servicios.

Un asiento ligado requiere **Revertir** en el extracto antes de anular, aun con excepción de cierre.
El movimiento vuelve a pendiente y el asiento queda libre para la operación de origen y su motivo.
La acción de ligar conserva la confianza baja y acepta diferencia de importe. Las pruebas
contemplan el signo neto como tema separado de la validación aplicada. El candidato sigue sujeto
a aceptación de esta política, revisión, recotejo de reserva, CI y autorización nominal para
cualquier instalación real.

Comparación de los 4186 bytes del cuerpo del SQL con el borrador ensayado, SHA-256
`c3ffe5c4398e05a200f9960d31df11ee0a035c2abd57be8498fe17251713c1bf`. Pasaron numeración, candado
frente a la base, documentación, gobernanza y diff. El gate de símbolos pendientes dio cero rojos
y conservó el amarillo declarado de 0578. La evidencia nativa del capítulo anterior
corresponde a ese mismo cuerpo dentro de una transacción.
