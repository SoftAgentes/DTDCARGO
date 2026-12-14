# Conciliación bancaria · Confirmación y guarda propuesta

Base `6e79fdcfee36b803540efa0d3d21a8fa36ababf5`. SDD-0105, rama `codex/conciliacion-integridad`.
La acción y la adenda quedan para revisión local. El SQL está fuera de las migraciones, pendiente
de validación nativa y de la decisión operativa sobre anular asientos ya conciliados.

## Qué comprobamos en la base

- `reconcile-actions.ts` comprueba tenant, estado y borrado del asiento en una lectura previa.
  El `UPDATE` anterior devolvía éxito también con cero filas afectadas. `ConciliacionTab.tsx` ofrece
  Ligar solo para `pending` y Revertir para los demás estados. El índice parcial de 0167 mantiene 1:1.
- 0167 verifica el tenant del asiento por trigger. 0409 mantiene DML con RLS para admin y accounting.
  0511 mantiene UPDATE y DELETE de Diario e INSERT en sus líneas para ambos roles. La excepción
  contable de 0493 usa `FOR UPDATE` sobre la cabecera. El guard de 0497 adquiere i3 al insertar
  cabeceras y al mutar líneas. La rama de UPDATE/DELETE de la cabecera comprueba inmutabilidad.
- La recuperación de cobros 0581 en `3d30206dc` toma i3 antes de `FOR SHARE` en recuperación y
  antes de `FOR UPDATE` en anulación. La 0579 de #891 en `4b5888384` bloquea la CxP y la cabecera
  antes de anular. El guard inverso propuesto rechazaría la transición dentro de ambas transacciones.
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
| Liga y mantiene la transacción abierta | Anula vía 0581 en el laboratorio de cobros | Espera primero por i3; tras el `23514` se conserva recibo, saldo y asiento; el vínculo permanece. |
| Anula vía 0581 y mantiene la transacción abierta | Liga el mismo asiento | Espera por i3 y luego rechaza el asiento `anulado`; el movimiento sigue pendiente. |
| Liga y mantiene la transacción abierta | Anula vía 0579 una CxP de orden ya causada | Espera con la fila de CxP bajo lock y rechaza el cambio de Diario; la CxP y el vínculo quedan intactos. |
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
  mensaje genérico de cambio sin confirmar. Cobros 0581 y el corte de #891 necesitan demostrar que el
  rechazo revierte también los cambios del recibo o CxP, y que el rol a cargo puede resolver el vínculo.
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
