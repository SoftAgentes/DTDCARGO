# SDD-0071 §15 · Control de pago previo

## OBJETIVO ORIGINAL

Integrar la aprobación independiente del pago de una compra antes del asiento
de su obligación y el seguimiento de excepciones en Studio. Verificar los
flujos de SDD-0071 y SDD-0489 con datos ficticios, incluida la trazabilidad
con saldo cero y la conservación de pagos ordinarios.

Sesión y responsable técnico `worker-integrar-previos-20261216`, árbol
`DTD-worktrees/compras-pago-previo-20261216`, rama
`codex/compras-pago-previo-20261216`. Diseño base `f6f67e173` sobre
`6a3d7cb67`. Alcance local de esta sesión limitado a integración, documentación,
declaraciones, controles y ensayo sintético del trabajo de SQL y Studio.
Publicación de la PR a cargo del Director. Sin operaciones reales.

## COMPLETADO

- La [adenda de Compras](../../docs/specs/0071-orden-compra-purchase-order/spec.md#15-pago-de-compras-antes-de-causar-la-obligación)
  y la de [Tesorería](../../docs/specs/0489-carrera-pago-proveedor/spec.md)
  describen el control, sus 33 rutas, los criterios y el orden de instalación.
- La aprobación independiente cubre el abono y la liquidación de compras
  vinculadas por la 0577 y pendientes de causación. Las solicitudes conservan
  su clave, las decisiones y el comprobante. La 0584 preserva la CxP manual y
  el pago ordinario de la deuda ya causada. No activa la recepción de 0577.
- **Compras → Ver pagos previos en Tesorería** abre las solicitudes de la
  CxP. **Tesorería → Pagos previos** muestra antigüedad, historial y ambos
  asientos. El filtro de pendientes incluye los pagos que saldaron la deuda
  mientras falta contabilizar. El superadministrador consulta los de su empresa
  con membresía activa y permiso de lectura.
- Los hallazgos de revisión se atendieron en la misma adenda. Se impide
  archivar la deuda con una OP activa y se conserva en revisión una
  inconsistencia histórica. El rechazo independiente sigue permitido al
  inhabilitarse la cuenta o cerrarse el período. Cada abono distingue el
  comprobante original del saldo vigente y conserva los motivos de las
  decisiones anteriores.
- Gobernanza. La autorización y la empresa se comprueban en servidor y en
  las RPC. La auditoría de cada transición participa en su transacción. Se
  preservan la confirmación del pago, los campos obligatorios y los avisos
  de incertidumbre. La vista excluye notas, identificadores personales y
  el recibo interno completo. El detalle muestra solo la cronología del
  intento y los nombres visibles en su empresa.

## VALIDACIÓN

- PASÓ en PostgreSQL 17.12 el contrato aislado con rollback y la
  reconstrucción nativa de 549 archivos con 18 excepciones canónicas. Se
  probaron dos empresas, reenvíos, recuperación por la misma clave de
  intento, auditoría, fallo de línea contable, permiso efectivo, período
  cerrado, CxP manual y pago ordinario tras la causación. Diez esperas se
  observaron con dos sesiones escritoras y un observador. El clúster fue
  retirado. Los programas y límites de los ensayos están en la adenda.
- PASÓ el rechazo del archivo de la deuda antes y después de asentar la
  OP, tanto en el abono como en la liquidación. Se admitió anular la deuda
  tras revertir el pago. Una fila histórica incoherente con OP asentada se
  mantuvo en **Solo pendientes**. El primer recibo y su cronología siguieron
  intactos tras liquidar el resto. El rechazo documentado siguió disponible
  al cerrar el período o retirar la cuenta sin permitir autoaprobación.
- La sesión de interfaz reportó 266 pruebas en 19 archivos para la segunda
  entrega, tipos y lint focales. Las pruebas de la primera entrega se registran
  en [su handoff](pago-previo-studio.md) y se solapan con las últimas.
- El recorrido inicial de navegador en `148fe29a5` comprobó seis sesiones
  ficticias y tres identidades, incluyendo dos administradores distintos y
  supervisión. No habilitó el servicio de autenticación real. PostgreSQL,
  PostgREST y Studio respondieron localmente. La evidencia del ensayo final
  se detalla debajo.
- PASÓ el producto integrado de `aa6e5c0e6` en PostgreSQL 17.12,
  PostgREST 14.17, Next dev y Chromium con datos ficticios y Auth simulado.
  La primera variante usó un superadministrador con rol contable. La variante
  final de ocho sesiones usó dos administradores y un superadministrador con
  rol de soporte y acceso de **solo lectura** a Tesorería, comprobado en SQL.
  En **Por aprobar**, **Aprobada**, **Falta asiento de la deuda** y
  **Regularizada** ese perfil pudo consultar el seguimiento sin poder
  decidir, registrar un pago ni recuperar asientos en la interfaz.
- PASÓ el acceso desde la OC a la CxP exacta tras liquidarla. Se observaron
  cinco eventos en orden, una solicitud, un aprobador distinto, una sola OP
  y dos asientos. La excepción siguió en pendientes tras liquidar y se retiró
  del filtro al completar ambos asientos. Las dos capturas de supervisión
  se revisaron y quedaron fuera de Git. Se retiraron el clúster y los procesos
  de laboratorio.
- PASARON los controles de numeración, documentación, gobernanza, componentes,
  sintaxis y lint del navegador, las 33 rutas exactas y el candado sobre
  `origin/main` con 565 migraciones selladas. El control de símbolos informó
  cero rojos y dos avisos declarados, 0574 y 0584. Esta entrega documenta la
  degradación de las seis RPC sin modificar migraciones aplicadas.
- FALLÓ el primer `pnpm verify` de `c1afbf37e` en Vitest. Pasaron harness,
  lint, frontera RSC, tipos y funciones de borde. La primera pasada completa
  de Vitest registró 24.525 aprobadas, 47 omitidas y cinco fallos. Cuatro
  corresponden al inventario y las dos consultas de Tesorería. Uno corresponde
  al botón de preparación del reporte de pago del Portal. Se interrumpió
  el reintento automático tras obtener el resumen. Las once etapas siguientes
  quedaron NO EJECUTADAS en esa pasada.
- PASARON 588 pruebas focales del inventario y Tesorería en tres archivos y,
  por separado, las 27 del Portal con un único trabajador de Vitest en
  `e7b033144`. El fallo del Portal no se reprodujo en esa corrida aislada.
  Los ajustes se limitan a los contratos de pruebas y documentación.
  El resultado del cierre de la nueva cabeza y el CI se verifican aparte.
  No se accedió a producción ni se hizo ninguna instalación compartida.

## COMMITS

- `c631259f7`, `04fa3bc33` y `7bbabbe0d` prepararon el ensayo y la adenda.
- `dd482146a` consolidó el [trabajo SQL](pago-previo-sql.md).
  `6ef9ec64d` consolidó la primera interfaz. `75036fc1b` declaró la espera.
- `fc9e1ab7a` corrigió los tres hallazgos de SQL y reforzó sus pruebas.
  `4650ee3b4` incorporó la segunda interfaz. `49ed2955d` amplió la
  aceptación. `aa6e5c0e6` reunió las cabezas de producto.
- `eb58954b1` y su integración en `e7b033144` actualizan el inventario de
  SDD-0500 a 92 archivos y 526 acciones. Las dos lecturas por RPC conservan
  la comprobación de vista y su justificación individual. El analizador,
  las reglas de edición, la migración y el código de producto siguen intactos.

## PR / BRANCH

Rama local `codex/compras-pago-previo-20261216`. Carril con revisión previa
por pagos, escrituras y migración. La revisión corresponde a la PR #902.
La actualización del borrador y la observación del CI corresponden al Director.

## PENDIENTES DE ESTA TAREA

- Ejecutar `pnpm verify` sobre la cabeza final sin cambiarla. Registrar el
  resultado por etapa fuera del árbol. Revisar el CI oficial y la aprobación
  independiente del SHA final antes de considerar la integración.
- Programar la revisión de la 0584, los bloqueos y las precondiciones del
  corte conforme al runbook. La instalación de la migración, la publicación
  y la activación operativa son decisiones separadas.

## FUERA DE ALCANCE DETECTADO

- No se enviaron transferencias ni se movieron datos reales. No se cubren
  anticipos sin CxP, conciliación histórica ni altas de permisos.
- Next puede añadir el bloque `nextjs-agent-upgrade` a `AGENTS.md` al
  arrancar. El ensayo conserva el original si detecta únicamente ese bloque
  y señala cualquier otro cambio. No se cambia la configuración global.

## HANDOFF AL DIRECTOR

La aprobación independiente autoriza un solo registro de una OP en Studio.
La transferencia bancaria ocurre aparte. Validar la lista de responsables,
los soportes admitidos y el seguimiento interno de excepciones sin fijar por
código plazos ni límites no acordados. Mantener los valores de 0577.
