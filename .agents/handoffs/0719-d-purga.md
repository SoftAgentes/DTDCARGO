# SDD-0719 · PR 872 · Purga concurrente de mensajes vacíos

## OBJETIVO ORIGINAL

Worker `worker-0719-d-purga-20261216`, árbol `DTD-worktrees/0719-d-purga-20261216`,
rama `codex/0719-d-purga-20261216`. Incorporar la capa C corregida al puente desde
`a7752bec1` y conservar el adjunto que un reintento confirma cuando se está purgando su
mensaje. Probar los dos órdenes con dos sesiones, sin editar SQL aplicado, publicar ni activar servicios.

## COMPLETADO

- La capa C conserva sus acciones, `base.ts`, `subida.ts` y la suite de subida. En D se
  mantiene el modelo del cierre de sistema en el doble del listado. La cobertura que
  dependía de deshacer un mensaje pasa al contrato de la purga diferida. Comprueba la
  fecha del hilo y los no leídos cuando el cierre es el último mensaje.
- La 0576 bloquea hasta el límite de candidatos por fecha e ID y verifica en una
  sentencia posterior si siguen vacíos. El bloqueo `FOR UPDATE` también espera por
  la clave foránea de un alta del portal. Se conservan el plazo, el lote, el cálculo
  del contador, las firmas, los permisos y la migración 0574.
- La SDD-0719 §4.3 recoge la regla. El contrato secuencial incorpora mutantes para
  el cierre y para ambas protecciones del lote y el borrado. El nuevo contrato
  `supabase/tests/0576_soporte_casos_puente_carrera.test.sql` corre con el patrón
  `*.test.sql` del runner en un clúster desechable. Usa el fixture del secuencial,
  dos sesiones de `service_role` y una barrera observable con `pg_blocking_pids`.

## VALIDACIÓN

- PostgreSQL 17.12 nativo, datos sintéticos, migraciones completas del contrato.
  Se ejecutaron el secuencial y el de carrera con el montaje `/sb` sustituido por la
  carpeta local de Supabase. El registro confirmado durante la espera dejó un mensaje,
  un adjunto y cero borrados. Con la purga primero hubo un borrado y el reintento
  respondió `sin_mensaje`. El alta por tabla del portal también conservó mensaje y archivo.
  Dos controles negativos perdieron los dos registros como se esperaba. La versión
  anterior falló en la primera carrera y la variante `FOR NO KEY UPDATE` en el alta
  del portal.
  El ensayo comprobó la retirada de la base, roles y extensión al pasar y al fallar.
- Ensayo complementario en esquema mínimo con las funciones y clave foránea reales.
  Se observaron 24 esperas al comparar la versión original y la corregida en ambos
  órdenes con confirmación y reversión. En `READ COMMITTED` la original borraba el
  adjunto confirmado. En `REPEATABLE READ` y `SERIALIZABLE` se observó `40001`
  cuando la primera sesión confirmó. El actor que lo recibe debe reintentar su
  transacción. Ninguna corrida de la corrección perdió un adjunto confirmado.
- Vitest con dos workers, 610 pruebas aprobadas en 25 archivos de portal, puente
  y cron, incluidas las 138 aserciones del contrato de 0576 en PGlite. Se omitieron
  25 pruebas en las tres suites de Chatwoot vivo. La suite individual de la 0574
  quedó fuera de la selección. El primer fixture contaba el mensaje protegido con adjunto entre los
  pendientes del lote. El control final cuenta solo los dos candidatos sembrados
  con la misma antigüedad.
- TypeScript completo con `tsc --noEmit --incremental false` y ESLint sobre las
  18 rutas de TypeScript del delta pasaron. Pasaron las comprobaciones
  de índice documental, numeración, gobernanza, registro de componentes y diferencias.
  Candado de migraciones frente a `7be2a5084` con 565 selladas y dos en espera.
  Símbolos pendientes con cero rojos y dos amarillos declarados, 0574 y 0576.
- Sin ejecución de `pnpm verify` completo, Docker, CI remoto, Chatwoot vivo, Storage
  real, lecturas del ledger ni despliegue en esta tanda. La validación local se limitó
  a los contratos y pruebas focales del encargo.

## COMMITS

- `1a679ddad`, `bed5ef39c` y `3e1fcbc51` incorporan la serie de C. El último conserva
  la declaración de 0574 de C y la de 0576 de D.
- `76077475b` corrige la 0576 e incorpora la especificación y las regresiones.

## PR / BRANCH

Trabajo local en `codex/0719-d-purga-20261216` para la #872. Base de comparación de C
`7be2a5084`. La rama publicada de la PR y los entornos compartidos quedan intactos.

## PENDIENTES DE ESTA TAREA

El Director debe revalidar D sobre la base definitiva de la #871 e incluir la cabeza
publicada en la revisión independiente y el CI oficial. Se mantiene el interruptor
apagado. La aplicación de 0576 y la activación son decisiones separadas.

## FUERA DE ALCANCE DETECTADO

La transacción de la purga protege los metadatos. Las comprobaciones de los objetos
de Storage, de mensajería real y del corte de la capa E siguen en su recorrido propio.

## HANDOFF AL DIRECTOR

Repetir `node scripts/check-pending-migration-symbols.mjs` al cambiar C o el puente,
incluidos cambios de línea. Verificar el contrato de carrera en el runner SQL y
mantener el límite de 24 h antes de activar la limpieza.
