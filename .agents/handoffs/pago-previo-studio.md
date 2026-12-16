# SDD-0071 §15 y SDD-0489 · Control de pagos previos en Studio

## Objetivo original

Sesión y responsable técnico `worker-pago-previo-studio-20261216`, rama `codex/pago-previo-studio-20261216` en `DTD-worktrees/pago-previo-studio-20261216`. Base de diseño `f6f67e173`. El alcance comprende la pantalla, las acciones de Tesorería, las bibliotecas de consulta y validación y las pruebas del recorrido y los avisos.

Permitir abonos y liquidaciones contra una CxP de compra todavía pendiente de asiento, con motivo, soporte, aprobación independiente y seguimiento hasta regularizar los dos asientos.

## Implementación

- `f2cbd13b9` usa el vínculo de la compra para consultar su estado al abrir el formulario. Una respuesta incierta, un vínculo inconsistente o un período cerrado impiden seguir por este camino. Las CxP manuales y las compras ya causadas mantienen el pago ordinario.
- La solicitud usa una clave aleatoria por intento. En la recuperación se consulta esa clave. La ejecución recibe solo el identificador ya aprobado. La acción conserva el recibo de la orden de pago si falla el asiento posterior y permite reintentar el asiento sin pagar de nuevo. La causación de la deuda pasa por el control vigente de Compras.
- En **Tesorería → Pagos previos** la lista se pagina en el servidor y permite ver solo pendientes. Incluye deudas saldadas, el saldo al solicitar y el vigente, responsables, antigüedad en Caracas, estado de cada asiento y acciones disponibles. Una lectura fallida se distingue de una página vacía. El filtro vuelve a la primera página.
- La decisión exige edición de Tesorería y rol de administrador. Una persona distinta de quien solicitó debe aprobar. Solicitar y registrar requieren edición y rol de administración o contabilidad. La autorización definitiva y la concurrencia se verifican en la base. El acceso del superadministrador a la consulta está sujeto a empresa activa y lectura de Tesorería.
- Minimización de datos. Se piden referencias internas, sin adjuntos nuevos. Los valores del formulario viven en memoria. El contrato de vista excluye recibos completos, notas e identificadores de personas. Los errores enviados al cliente usan textos definidos para este recorrido.
- `518763faa` explicita el estado de causación al confirmar e incorpora la prueba del límite del día en Caracas. El contrato de avisos de finanzas conserva los controles exactos y ahora incluye la pantalla de seguimiento.

## Verificación local

- En el contenido de `518763faa`, Vitest pasó **275 de 275 pruebas** en 21 archivos con un proceso. Se incluyeron Tesorería en Studio y `lib/studio/treasury`, el contrato de avisos de Finanzas, los formularios con fecha de Caracas, los contratos de color de acción y fechas del Studio y el recorrido de residuos de cifras. El conjunto incluye 41 pruebas nuevas de acciones y de interfaz. Los datos y los servicios en estas pruebas son ficticios.
- TypeScript focal y ESLint de las rutas de producto y pruebas pasaron. Se comprobó el diff frente al padre de diseño. La instalación con lockfile congelado no cambió dependencias.

- Cumplimiento de la interfaz revisado contra FRM-01, ERR-01, LOD-01 y BTN-01. Se reutilizan los componentes de Studio para cajón, confirmación, avisos y envío de acciones. AUD-01, AUD-02 y MP-01 requieren además la evidencia de persistencia, permisos, historial e intentos de la migración 0584.
- La primera configuración de tipos focales omitió `vitest.setup.ts` y no resolvió los matchers de la suite de proveedores. Se repitió incluyendo esa configuración. El contrato SDD-0603 detectó cinco avisos donde antes había tres. Se incorporaron los dos avisos de contexto de compra y los tres de la pantalla nueva. La prueba contabiliza 72 avisos en 49 archivos y conserva sus controles negativos.

## Revisión de la consulta de pagos previos

En `4650ee3b4` se incorporaron el rechazo independiente de la aprobación, la constancia original, la cronología de decisiones y el enlace desde la OC elegible. Pasaron 266 pruebas de 19 archivos, tipos y lint focales.

El contrato RBAC reprodujo cuatro fallas sobre esa cabeza. El archivo nuevo `tesoreria/pagos-previos-actions.ts` lleva el inventario de 91 a 92 archivos, con 61 de nombre exacto y 31 con prefijo. Sus siete acciones llevan el total de 519 a 526. Cinco exigen edición de Tesorería, incluidas la consulta del contexto para preparar el pago y las cuatro operaciones de solicitud, decisión, ejecución y regularización.

El analizador clasifica toda RPC como escritura. Se conservaron sus reglas y se justificaron dos entradas nominales en EXCEPCIONES, de 27 a 29, con DEUDA en cero.

- `listarPagosPrevios` requiere la vista de Tesorería antes de consultar una página. Su única RPC es `list_purchase_payment_requests`.
- `consultarPagoPrevio` exige la misma vista y llama una vez a esa RPC con el intento y límite uno. Consultar una constancia deja intactos el pago y sus asientos.

En el SQL de integración revisado, la 0584 usa `pago_previo.actor(false)` para comprobar la membresía activa, el permiso de lectura de Tesorería y el rol admisible. La consulta filtra la empresa activa. Las pruebas focales verifican el orden del permiso con el analizador y con una promesa pendiente, la denegación sin consultas y la única RPC con la misma sesión, incluso sin edición. Pasaron 615 de 615 pruebas en tres archivos con un worker, TypeScript y ESLint focales. Esa verificación usa dobles y el SQL se inspeccionó en el código.

## Pendientes de esta tarea

Comprobar las rutas y las declaraciones de símbolos en la integración con 0584. El recorrido con navegador y el cierre global corresponden al árbol integrado. Sin lectura ni escritura productiva, activación o publicación desde este árbol.

## Fuera de alcance detectado

Los anticipos sin CxP, una transferencia bancaria y la conciliación real no pertenecen a este recorrido.

## Handoff al Director

Impacto documental en la SDD-0071 §15 y la SDD-0489. La integración consolida el alcance, el contrato SQL y las evidencias de revisión. Verificar ambos asientos y una recuperación con saldo cero en la versión candidata.
