# SDD-0071 · Diseño del pago previo a la causación de una compra

## OBJETIVO ORIGINAL

Sesión y responsable técnico `worker-compras-pago-previo-diseno-20261216`,
rama `codex/compras-pago-previo-diseno-20261216`, árbol
`DTD-worktrees/compras-pago-previo-diseno-20261216`. Base `6a3d7cb67`.
Documentar la regla ya decidida y proponer la aprobación por intento y el
seguimiento hasta la regularización, contrastando Compras con la SDD-0489.

El alcance se limita a esta entrega y a
[SDD-0071](../../docs/specs/0071-orden-compra-purchase-order/spec.md).
La aceptación exige distinguir la regla, el comportamiento vigente y el diseño
propuesto, verificar los enlaces y los controles documentales y dejar un commit local.

## COMPLETADO

El §14 sustituye la decisión pendiente por una referencia al §15. La regla
admite pagar una deuda de compra ya creada antes de su causación, con aprobación
y seguimiento. La aprobación por intento y su implementación en la base siguen
como propuesta. El apartado distingue el origen de la OC, el saldo de la CxP,
el asiento de la obligación y el de la orden de pago.

La revisión de [SDD-0489](../../docs/specs/0489-carrera-pago-proveedor/spec.md)
y de los contratos de escritura confirmó que 0533 conserva la atomicidad de
0468 y fija la fecha predeterminada de Caracas. La 0582 exige cuenta pagadora.
La 0579 admite recuperar la obligación después de liquidar la deuda y puede
dejarla pendiente por cierre. La matriz de aceptación cubre reintentos, carreras,
vías directas, anulaciones, cierre y conservación de la excepción.

## VALIDACIÓN

- Pasaron la verificación del índice documental, la numeración de SDD, la
  cápsula de gobernanza y la revisión de diferencias.
- La validación de componentes pasó con las 13 fuentes. Este árbol no tiene
  dependencias instaladas. Se resolvieron `ajv` y `ajv-formats` en modo de
  lectura desde un árbol propio con los mismos archivos de dependencias y
  validadores, tras comprobar las versiones exactas.
- Se resolvieron los enlaces del apartado y de esta entrega, incluida la
  referencia interna de §14. Se contrastaron las referencias a las migraciones
  0468, 0533, 0577, 0579 y 0582 y la secuencia del registro y el asiento en
  `treasury-actions.ts`. Los apartados 1 a 13 y el registro de cierre se conservaron.
- Cumplimiento documental del alcance. Sin cambio de comportamiento, código,
  SQL ni interfaz. No aplican pruebas de producto a este delta. La matriz es
  prospectiva y no se ejecutó contra servicios ni datos de negocio.

## COMMITS

`8e0e22f73e423e7305733d22d0ef59386f170214` contiene el diseño en SDD-0071.
El siguiente commit documenta esta entrega.

## PR / BRANCH

Trabajo local en `codex/compras-pago-previo-diseno-20261216`. Sin publicación.

## PENDIENTES DE ESTA TAREA

Revisar con Compras, Tesorería y Contabilidad la separación de funciones,
los soportes, responsables y criterios de escalamiento, la eventual vigencia
y topes y la actuación ante nuevas solicitudes en períodos ya cerrados.
Antes de implementar se deben acordar los contratos de escritura, recuperación
y auditoría con SDD-0489 y delimitar sus archivos.

## FUERA DE ALCANCE DETECTADO

Anticipos sin CxP, revisión del legado, transferencia al banco del proveedor y
reparación general de asientos de pago pertenecen a trabajos separados.

## HANDOFF AL DIRECTOR

Revisar el caso de pago completo antes del cierre como criterio de aceptación.
La excepción debe seguir consultable a saldo cero hasta documentar la causación
y el resultado contable de cada pago. La decisión de negocio por sí sola no
habilita el flujo en Studio.
