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
