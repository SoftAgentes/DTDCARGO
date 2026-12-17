# Pago previo en Compras · SQL de SDD-0071 §15 y SDD-0489

## OBJETIVO ORIGINAL

Worker sql-pago-previo-20261216, rama codex/pago-previo-sql-20261216 en DTD-worktrees/pago-previo-sql-20261216 desde f6f67e173.
Implementar aprobación por intento, trazabilidad y recuperación del pago por excepción en PostgreSQL. Alcance de 0584, contratos SQL, ensayo nativo y este documento. Requiere 0577, 0579 y 0582. Verificar separación de funciones, reintentos, concurrencia, permisos y saldos. Sin cambios a las migraciones instaladas ni uso de producción.

## COMPLETADO

- En la migración 0584, el contexto y la lista de intentos requieren identidad y membresía activa en la empresa. El superadministrador de plataforma con lectura de Tesorería puede ver el seguimiento. Para aprobar se requiere específicamente el rol de administrador de la empresa con edición y una persona distinta de la solicitante. Solicitar, ejecutar y contabilizar requieren administración o contabilidad con edición.
- La clave primaria privada de empresa e intento vincula la solicitud a OC, CxP, saldo, proveedor, cuenta, importe, fecha, motivo y soporte. La solicitud está protegida frente a escritura directa. Solo sus transiciones internas cambian estado, decisión, ejecución y constancia. El escritor de 0533 se invoca bajo el control de la misma transacción. Al confirmar registra la OP, el saldo, el consumo de la aprobación y el evento. Un reintento devuelve la misma OP con el saldo actual.
- AUD-01. Cada evento de `pago_previo.events` conserva la empresa, la clave del intento, el actor, la transición, la marca temporal y el motivo cuando aplica. La clave externa fija la correlación con el intento y su recibo original en `pago_previo.requests`. El ensayo provoca un error en el evento de pago. Se comprueba que permanecen el saldo y la aprobación, que no se creó una OP y que el reintento produce un solo evento de pago vinculado a su recibo. Las respuestas públicas seleccionan los campos de la vista y omiten las notas, el recibo interno y los identificadores de los actores.
- La consulta de pendientes filtra antes de paginar. Los vínculos y el cierre se vuelven a consultar en cada lectura, independientemente del saldo. La recuperación de la obligación usa 0579. La de la OP excepcional bloquea esa OP y confirma juntas la cabecera, las líneas de 2.1.1 y banco y el vínculo. La anulación de 0468 también anula el asiento excepcional cuando existe.

## VALIDACIÓN

- PASÓ el contrato de `supabase/tests/0584_pago_previo_compra.test.sql` con su esquema acotado, migraciones 0582 y 0584, conexión local por libpq y rollback.
- PASÓ PostgreSQL 17.12, 549 migraciones y 18 excepciones de ledger canónicas. En el desarrollo se detectaron dos problemas de preparación de los datos ficticios, una sesión anterior aún identificada y perfiles faltantes. También hubo que crear la fila de configuración del cierre antes de intentar actualizarla. Las semillas corregidas pasaron al repetir desde una copia desechable del esquema efímero reconstruido.
- PASÓ el recorrido de dos empresas. Incluye rechazo de autoaprobación, lectura de plataforma, cambio de saldo, reenvío, rechazo de payload cambiado, abono y liquidación, causación posterior, recuperación de OP, anulación, compatibilidad de la CxP manual y del pago ordinario tras causar, cierre y reapertura simulados, rollback de evento y de línea de asiento. Se observaron diez esperas con `pg_blocking_pids` y dos sesiones de escritura más un observador. Se cruzaron repeticiones de pago y asiento, dos abonos, revocación, causación y anulación en ambos órdenes aplicables. Se comprobó el retiro del clúster y del directorio temporal.
- Para reproducir desde la raíz en Windows se usa `python -B -X utf8 scripts/qa/pago-previo-compra/replay_native.py --pg-root <directorio-de-PostgreSQL-portátil-17>`. Reutiliza el arranque en loopback de 0582, los stubs de plataforma y las semillas aisladas de Compras. Durante el desarrollo, una envoltura temporal del arnés reusó el esquema desde una plantilla local entre iteraciones.
- NO EJECUTADO en este árbol el cierre global, el navegador, PostgREST y el CI. Corresponden al ensayo de integración y a la cabeza publicada. No se consultó el ledger real.

## COMMITS

- `c140d326a` contiene la migración y el contrato acotado.
- El commit que contiene este documento incorpora la semilla y la verificación nativa.

## PENDIENTES DE ESTA TAREA

Revisar la composición de los consumidores, las declaraciones de símbolos y el control de migraciones. La verificación de la versión publicada, la aplicación del SQL y la activación operativa son etapas separadas.

## FUERA DE ALCANCE DETECTADO

Anticipos sin deuda, saneamiento de los datos históricos, cambios de roles y transferencias bancarias. El pago ordinario posterior a la causación mantiene su circuito habitual de posteo.

## HANDOFF AL DIRECTOR

Mantener el valor predeterminado de la recepción sin cambios. Antes de la puesta en servicio validar el alcance en la empresa, el responsable de regularizar las excepciones y el procedimiento de revisión de períodos cerrados.
