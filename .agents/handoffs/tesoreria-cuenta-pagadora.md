# Tesorería · Cuenta pagadora de DTD

## OBJETIVO ORIGINAL

- Worker `worker-tesoreria-cuenta-pagadora`, rama
  `codex/tesoreria-cuenta-pagadora`, worktree
  `DTD-worktrees/tesoreria-cuenta-pagadora`, base
  `6e79fdcfee36b803540efa0d3d21a8fa36ababf5`, SDD-0489.
- Impedir que una orden de pago cambie el saldo si la cuenta pagadora de
  DTD está fuera del tenant activo o no es de caja/banco postable.
  Conservar el registro y la anulación de pagos legítimos e históricos.
- Autorizado implementar, probar y commitear localmente. Reserva
  provisional 0582 comunicada por el Director. Verificación de la reserva
  sobre historial alcanzable, ocho PR abiertas y 253 worktrees accesibles.
  Quedaron 282 directorios sin catálogo y la revalidación del corte.

## COMPLETADO

- `registerPayment` consulta con sesión el tenant activo, busca la cuenta
  y aplica `isCashAccount`, el predicado existente del selector. Ante
  error se devuelve un mensaje de campo antes de llamar al escritor.
- La 0582 añade una guarda sobre `supplier_payments` antes de insertar
  o cambiar su cuenta/tenant. Cubre la RPC INVOKER de 0533 y las
  escrituras directas conservadas por 0470. El INSERT de un pago nuevo
  ocurre antes del UPDATE del saldo en la misma transacción. El rechazo
  `PAYMENT_CASH_ACCOUNT` deja la obligación intacta.
- El saldo, la firma de la RPC, el correlativo, el posteo y las ACL de
  pago conservan su contrato. La guarda no reevalúa el destino histórico
  al anular. Las migraciones de Compras, Cobros y 0581 quedan fuera del
  delta.
- Cumplimiento SDD-0489 y FRM/ERR. La validación aparece en la acción
  normal y en el mensaje existente del formulario. Conserva el diseño
  del formulario, sin captar cuenta receptora ni nuevos datos personales.

## VALIDACIÓN

- **PASÓ** la suite focal de la Server Action con 7 casos en Vitest.
  Comprueba el rechazo temprano, lectura fallida y permiso, y que
  una cuenta válida conserva el registro y las invalidaciones de caché.
- **PASÓ** el contrato PGlite con perfiles sintéticos. Reproduce el
  alta con cuenta de gasto antes de la 0582 y revierte ese control.
  Con la 0582 rechaza cuenta de otro tenant, agrupadora, de gasto e
  inexistente. La RPC y el DML directo quedan sin orden ni cambio de
  saldo. Accounting y Admin registran con los dos criterios de caja/banco.
  La anulación de la orden histórica devuelve el saldo aunque su cuenta
  ya no sea postable. El rol comercial sigue denegado.
- **PASARON** candado local contra la base, numeración, documentación,
  gobernanza, componentes, tipos, ESLint focal y diff. Las suites usaron
  dependencias locales de un lockfile idéntico.
- **NO EJECUTADOS** verify completo, PostgreSQL de servidor con dos
  sesiones, PostgREST y producción. PGlite mide el contrato transaccional
  en una sesión; no mide la espera del bloqueo compartido.

## COMMITS

- Commit selectivo en la rama indicada.

## PR / BRANCH

- Rama local. Sin push, publicación ni acceso a producción.

## PENDIENTES DE ESTA TAREA

- Revalidar la reserva 0582, revisar el SQL y verificar catálogo de
  producción y ledger con el permiso correspondiente. Acordar el corte
  y ejecutar el verify canónico fuera del turno pesado actual.

## FUERA DE ALCANCE DETECTADO

- Una orden registrada no envía una transferencia ni verifica la cuenta
  receptora del proveedor. La cuenta en el plan de DTD debe contrastarse
  por fuera del laboratorio contra su mapeo contable y cuenta conciliable.
- La 0533 serializa el saldo y el código. Una repetición que cabe en el
  saldo aún puede registrar otra orden. La idempotencia y el posteo
  recuperable requieren un encargo separado del guard de cuenta.

## HANDOFF AL DIRECTOR

- El código no modifica `lib/studio/treasury/treasury-actions.ts` de la
  PR 891. En una integración posterior, cotejar la unión de entradas del
  registro de migraciones y conservar 0582 en espera hasta su aplicación
  autorizada.

## Replay nativo con Compras

`scripts/qa/tesoreria-cuenta-pagadora/replay.sql` es el contrato compartido. La distribución portátil
de PostgreSQL 17.12 trae `libpq` e `initdb`. Su preflight pasó sin arrancar procesos de base. El
runner `replay_native.py` administra un clúster propio en `127.0.0.1`, reconstruye el esquema desde
`6e79fdcfee36b803540efa0d3d21a8fa36ababf5` usando el replay de Compras, abre dos conexiones nativas
y una observadora, y cierra sus conexiones y el clúster. El SQL valida base, loopback, directorio
exacto y ausencia de fixtures antes de instalar el DDL. PostgreSQL exige permiso de UPDATE y su
política RLS para `SELECT FOR SHARE`.
Los casos de Admin y Contabilidad usan el rol `authenticated` con sus identidades ficticias para
medir ambos requisitos. [SELECT en PostgreSQL 17](https://www.postgresql.org/docs/17/sql-select.html)
· [Políticas RLS en PostgreSQL 17](https://www.postgresql.org/docs/17/sql-createpolicy.html)

Las entradas se leen del Git inmutable de `03268238cba8c7bb06050f639c6a95ba18a767c0`, worktree de
laboratorio de Compras. Se verificaron estos objetos en ese SHA:

| Entrada | Blob |
| --- | --- |
| `recepcion-real-preinstalacion.sql` | `a7b4be98ff3d7ea2090d359c2e402d9c33c729c7` |
| `0577_recepcion_compra_cxp_atomica.sql` | `07fac58078019c1fc1d168c241e1f8095286cbb5` |
| `recepcion-real-compatibilidad.sql` | `3000c71f09ab55a2d4d6fbe08439381778820e03` |
| `0579_causacion_anulacion_compra_cxp.sql` | `43e9a2637f86310f0be901fb23105b3aefaa204a` |
| `0582_cuenta_pagadora_orden_proveedor.sql` | `4b5465839794bfe05c3b98b9027b9a5a38cbf514` |

Ejecución nativa desde el worktree de Tesorería, en la ventana asignada:

```powershell
python -u scripts/qa/tesoreria-cuenta-pagadora/replay_native.py `
  --compras '<worktree compras-pago-laboratorio>' `
  --pg-root '<distribución portátil de PostgreSQL 17>'
```

Agregar `--preflight` para comprobar binarios y entradas sin arrancar el clúster. Con una
distribución que tenga `psql` y `dblink` también se puede ejecutar el contrato SQL desde un clúster
efímero ya reconstruido, con `$dtdPgRoot`, `$dtdPgPort` y `$dtdPgData` del laboratorio:

```powershell
$dtdCompras = '<worktree compras-pago-laboratorio>'
$dtdSha = '03268238cba8c7bb06050f639c6a95ba18a767c0'
$dtdInput = Join-Path ([IO.Path]::GetTempPath()) ('dtd-0582-input-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $dtdInput | Out-Null
$dtdArchive = Join-Path $dtdInput 'inputs.zip'
$dtdFixtureRel = 'lib/studio/purchase-orders/__tests__/fixtures'
$dtdNeeded = @(
  "$dtdFixtureRel/recepcion-real-preinstalacion.sql",
  "$dtdFixtureRel/recepcion-real-compatibilidad.sql",
  'supabase/migrations/0577_recepcion_compra_cxp_atomica.sql',
  'supabase/migrations/0579_causacion_anulacion_compra_cxp.sql',
  'supabase/migrations/0582_cuenta_pagadora_orden_proveedor.sql'
)
git -C $dtdCompras archive --format=zip --output=$dtdArchive $dtdSha -- @dtdNeeded
if ($LASTEXITCODE -ne 0) { throw 'No se pudo extraer el SHA del laboratorio' }
Expand-Archive -LiteralPath $dtdArchive -DestinationPath $dtdInput
$dtdPsqlVars = @(
  '-v', "data_dir=$dtdPgData",
  '-v', "compras_preinstalacion=$dtdInput/$($dtdNeeded[0])",
  '-v', "compras_compatibilidad=$dtdInput/$($dtdNeeded[1])",
  '-v', "compras_0577=$dtdInput/$($dtdNeeded[2])",
  '-v', "compras_0579=$dtdInput/$($dtdNeeded[3])",
  '-v', "pago_0582=$dtdInput/$($dtdNeeded[4])"
)
& "$dtdPgRoot/bin/psql.exe" -X -w -h 127.0.0.1 -p $dtdPgPort -U postgres `
  -d dtd_pago_0582_lab @dtdPsqlVars -f scripts/qa/tesoreria-cuenta-pagadora/replay.sql
if ($LASTEXITCODE -ne 0) { throw 'No cerró el contrato nativo de 0582' }
```

El contrato instala los tres DDL exactos en orden, crea y causa una CxP de Compra, y contrasta
el puntero de causación y los pagos activos hasta después de anular el de la cuenta reclasificada.
Prueba ACL de la guarda y conservación de la RPC y ACL de tablas, permisos de Admin y Contabilidad,
denegación de Comercial y suspendido, DML directo, banco ajeno y cuenta de gasto. Las dos carreras
comprueban el PID bloqueador. Si la reclasificación confirma primero, el pago rechaza y conserva
saldo cero. Si el pago confirma primero, la reclasificación prosigue y el pago conserva su cuenta
histórica, su saldo y la capacidad de anularse. Es un contrato SQL para la orden de pago y la
causación. El asiento de pago del helper de Tesorería queda fuera de esta medición.

### Resultado observado

Pasó el runner libpq contra PostgreSQL 17.12 sobre la composición exacta
`03268238cba8c7bb06050f639c6a95ba18a767c0`. Reconstruyó 541 archivos de la base con 18 excepciones
canónicas y aplicó 0577, 0579 y 0582. Se conserva el candidato de producto
`4e1dac0dcb9596f2debd44a127669d34649371e2` y el blob original de 0582.

| Escenario | Evidencia |
| --- | --- |
| Reclasificación confirma primero | `pg_blocking_pids` mostró pago `14172` esperando a admin `42692`. Tras confirmar la reclasificación, el pago devolvió `22023 / PAYMENT_CASH_ACCOUNT`, con saldo cero y sin orden. |
| Pago confirma primero | `pg_blocking_pids` mostró admin `42692` esperando a pago `14172`. Tras confirmar el pago, el cambio de clasificación continuó. |
| Permisos y rechazos | Se conservaron el cuerpo y ACL de la RPC y las ACL de tablas. Accounting y Admin registraron con caja y banco. Comercial, suspendido, banco ajeno, gasto y DML directo quedaron rechazados. |
| CxP de Compras y cuenta histórica | La obligación recibió su causación por 0579. Los dos pagos posteriores dejaron saldo parcial y conservaron el puntero del asiento. La anulación del pago de la cuenta reclasificada conservó el otro pago y su saldo. |
| Retiro | El listener estuvo en `127.0.0.1:63045` con PID `12032`. El runner terminó con `REPLAY_0582_OK`, `CLUSTER_0582_RETIRADO` y código 0. El inventario posterior encontró cero procesos, listeners o directorios temporales propios de los intentos. |

El primer arranque se detuvo en el replay de base por falta de `pgcrypto.control` en la
distribución reducida. Tras verificar el retiro de ese clúster, se usó la distribución completa
y se agregó un preflight que exige `pgcrypto` y `uuid-ossp`. El runner registra los PID que
participan en cada espera y la dirección del clúster. La ruta alternativa `psql` queda sin ejecutar.
El recibo de esta corrida está fuera del árbol. El ledger de producción y el verify completo
siguen pendientes en el carril correspondiente.
