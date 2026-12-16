# SDD-0488 · Adenda propuesta para el reintento de cobro manual

La confirmación en Cobranzas y Facturación captura un UUID y el contenido del intento. Una retransmisión desde la misma pestaña conserva ambos, independientemente del módulo de origen. PostgreSQL resuelve actor y tenant, verifica la huella y registra juntos el recibo y el cambio de saldo. Una operación distinta elegida después de una constancia usa un UUID nuevo.

Tras recargar solo se recupera la clave. La consulta de constancia es de lectura, exige el permiso efectivo del módulo y verifica factura y recibo. El saldo se lee por el camino de factura vigente. Si la constancia no aparece, el pago queda incierto y el operador debe verificarlo en el historial o con Contabilidad antes de otro cobro. Se conserva el bloqueo aunque la consulta falle o el comprobante no sea visible.

La [SDD-0630](../0630-recibo-al-confirmar-reporte/spec.md) conserva su escritor y su contrato de confirmación del Portal. Para el primer resultado válido de un cobro manual se reutiliza el posteo existente. La constancia y el replay son de recuperación de recibo. Si el servidor se interrumpe entre el recibo y el posteo, sigue vigente el tratamiento de «Por contabilizar». La recuperación concurrente del asiento requiere otro corte.

## Aceptación local

- Ambos módulos usan el mismo contrato y mantienen sus permisos independientes de vista y edición. Una llamada directa a la RPC tampoco abre el módulo a quien carece de permiso efectivo.
- Un cobro total, el doble clic, la pérdida de respuesta, el cambio de módulo y la recarga dejan un solo recibo y una sola aplicación a factura. La recarga sin constancia conserva la incertidumbre y el bloqueo.
- Una respuesta alterada en ID o código de factura o recibo se trata como incierta. La reversión queda visible en la constancia y el saldo se lee aparte.
- Dos pagos legítimos iguales después de una constancia generan claves distintas. Los contratos de 0467, 0537, identificación, anulación, moneda y posteo se conservan fuera del corte.

## Allowlist del candidato

Las rutas se indican desde la raíz del repo. El orquestador Cobranzas se incluye porque la cola filtra facturas saldadas. Después de recargar, el drawer ya no puede abrir esa factura y la cuenta puede tener permiso para Cobranzas solamente. El punto de recuperación en esa pantalla se limita a constancias de intentos de la pestaña.

La corrección de lectura del historial de recibos y gestiones conserva la aceptación y la allowlist de [SDD-0041](../0041-cobranzas/spec.md).

El inventario transversal de RBAC se actualiza por las seis acciones nuevas de vista. El candado de cada acción queda explícito en su módulo y se conservan las listas de excepciones y deuda. El inventario de lectura de facturas registra el traslado de la consulta puntual de código y saldo al adaptador acotado por la sesión, con el mismo número de llamadas literales.

Los contratos transversales mantienen sus comprobaciones de fecha Caracas, denegación, navegación y moneda con los dobles de identidad, constancia y saldo. El inventario de avisos conserva los tres avisos directos de Facturación y verifica los cuatro del componente compartido. Una prueba del detalle comprueba el aviso de incertidumbre con el código de factura y la consulta de recibo dentro del diálogo de cobro.

El CI de calidad instala Chromium con la versión de Playwright del lockfile. El perfil sintético de ambos módulos se ejecuta dentro del paso de Unitarios.

- `.github/workflows/quality.yml`
- `app/studio/(app)/__tests__/avisos-finanzas-contract.test.ts`
- `app/studio/(app)/__tests__/fechas-caracas-formularios.test.tsx`
- `app/studio/(app)/__tests__/pantallas-muestran-la-denegacion.test.tsx`
- `app/studio/(app)/cobranzas/actions.ts`
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.abrir.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.bs.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.dolares.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.sin-tasa.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.cobro-en-dolares.test.tsx`
- `app/studio/(app)/facturacion/actions.ts`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.cobro-en-dolares.test.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.anular.test.tsx`
- `lib/studio/collections/cobro-manual-sesion.ts`
- `lib/studio/collections/cobro-manual-servidor.ts`
- `lib/studio/collections/CobroManualRecovery.tsx`
- `lib/studio/collections/__tests__/cobro-manual-acciones.test.ts`
- `lib/studio/__tests__/fechas-caracas-actions.test.ts`
- `lib/studio/rbac-actions-guard.test.ts`
- `scripts/__tests__/ci-workflow-contract.test.mjs`
- `scripts/__tests__/invoice-read-boundary.test.mjs`
- `lib/studio/collections/__tests__/cobro-manual-perfil.test.ts`
- `lib/studio/collections/__tests__/fixtures/cobro-manual-perfil.tsx`
- `lib/studio/collections/__tests__/fixtures/cobro-manual-acciones-ui.ts`
- `lib/studio/collections/__tests__/fixtures/cobro-manual-servidor.ts`
- `lib/studio/collections/__tests__/fixtures/cobro-manual-fixture.ts`
- `lib/studio/collections/__tests__/fixtures/carrera-cobro-manual.py`
- `lib/studio/collections/__tests__/fixtures/cobro-manual-postgrest.py`
- `lib/studio/collections/__tests__/cobro-manual-idempotente.test.ts`
- `supabase/migrations/0578_cobro_manual_idempotente.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `docs/specs/0488-carrera-cobro-factura/spec.md`
- `docs/specs/0488-carrera-cobro-factura/adenda-cobro-manual.md`
- `docs/specs/0041-cobranzas/spec.md`
- `.agents/handoffs/contabilidad-cobros-revision.md`

## Dependencias para una release

La única fuente SQL es [0578](../../../supabase/migrations/0578_cobro_manual_idempotente.sql), con reserva local provisional. Las pruebas consumen ese mismo archivo. La instalación crea el registro privado de intentos y dos RPC y conserva el catálogo nominal, el Portal y sus consumidores. El carril requiere revisión previa y revalidar el número en refs y worktrees, incluidas las rutas inaccesibles que registre el Director. La instalación, el cambio de imagen y la autorización de la release se deciden por separado.

### Intento sin constancia después de recargar

1. El operador conserva la pestaña y el estado «Operación incierta». Usa **Consultar recibo** con la sesión original y comunica a Contabilidad el código de factura, el módulo y la hora aproximada por el canal interno aprobado. El UUID identifica el intento dentro de la pestaña. Si soporte necesita correlacionarlo, registra solo ese UUID de la entrada de sesión correspondiente con el operador presente. El contenido de la confirmación nunca sale del historial operativo y del comprobante autorizado.
2. Contabilidad usa su acceso habitual al historial de la factura y al registro bancario correspondiente. Contrasta recibo, estado, referencia disponible y hora con el comprobante del pago. Verifica aparte el saldo que muestra la factura. Una coincidencia por monto o un cambio de saldo por sí solos pueden corresponder a otra operación.
3. Si identifica un recibo inequívoco, deja el código y su estado en el caso interno. Si la constancia sigue ausente, hay más de una coincidencia o aparece una reversión sin explicación, escala con factura e intento al responsable de Contabilidad. El mismo actor puede volver a consultar desde la pestaña original. La RPC deniega la lectura de otro actor aunque sea contable. El caso permanece incierto y bloqueado hasta una resolución autorizada. Limpiar el navegador, abrir otra pestaña o usar el escritor nominal para el mismo pago quedan fuera de este procedimiento.

### Guion del cambio de imagen para el Director

| Tramo | Prueba con una factura ficticia | Aceptación que debe quedar registrada |
|---|---|---|
| Imagen anterior, antes y después de instalar el SQL aprobado | Conservar una pestaña anterior de cada módulo. Registrar la imagen y la versión del catálogo. Comprobar el escritor 0467 y la confirmación 0537 con sus consumidores anteriores en el entorno aislado. | La instalación por sí sola deja filas y contratos existentes intactos. El catálogo expone las dos RPC nuevas tras su recarga. La imagen anterior sigue operando por su contrato. |
| Cambio simultáneo de ambas entradas | Pausar nuevas confirmaciones, dejar que salgan las solicitudes de la imagen anterior y verificar que ya no recibe tráfico. Mantener las pestañas abiertas. Cambiar ambas entradas juntas con catálogo confirmado. | Queda registrado el corte de tráfico de la imagen anterior y de cualquier solicitud en curso. |
| Pestañas preexistentes después del cambio | En cada pestaña anterior probar la acción antes de recargar, con datos ficticios. Capturar HTTP y el resultado visible. Si Next invalida el identificador de Server Action, registrar ese rechazo. Si el formato antiguo alcanza la nueva acción, exigir el campo `error` con la instrucción de recargar. | La pestaña previa no confirma ni escribe otra vez. Se revisa el historial antes de repetir cualquier operación cuyo resultado anterior haya quedado incierto. |
| Imagen nueva con catálogo desactualizado y tras recargarlo | Simular `PGRST202`, pérdida de respuesta y recarga en ambos módulos. Comparar UUID, código de recibo, saldo y escrituras. Probar permisos de vista y edición por módulo y la llamada directa. | El catálogo ausente bloquea el intento y solo ofrece recuperación. El replay usa 0578 con la misma clave y jamás llama a 0467 por una vía alterna de la app. Tras la constancia, dos pagos legítimos iguales con claves distintas producen dos efectos. |

Conservar el SHA de cada imagen, las trazas sintéticas de solicitudes, el estado de catálogo y el conteo de recibos y aplicaciones antes y después de cada tramo. El laboratorio verifica el contrato y la degradación. Este guion queda pendiente en un reemplazo de imágenes autorizado. El posteo diferido y su recuperación quedan en el encargo de asientos.

## Corte 0581 · Posteo recuperable del recibo manual

Este corte continúa la recuperación de comprobantes de 0578. La creación del recibo, la huella del intento y su aplicación a la factura siguen en 0578. El posteo registra el asiento después de la confirmación sin volver a aplicar el pago. Facturación y Cobranzas usan la misma operación y conservan sus permisos efectivos de edición por separado. La consulta de constancia conserva su contrato de lectura.

El productor toma el bloqueo del recibo y vuelve a leer sus datos persistidos, su factura y el intento manual del operador en el tenant vigente. Valida el período, el banco, 1.1.2, el importe contable y el asiento previo. Confirma cabecera, líneas de partida doble y vínculo en la misma transacción. Un asiento sano conserva su ID y el vínculo se puede recuperar con el período abierto. Una cabecera incompleta o incoherente queda para revisión. La cabeza inicial de este corte dejaba el asiento pendiente si faltaba la configuración. El ajuste de compatibilidad descrito abajo conserva el significado de período abierto. El período conserva la fecha original del cobro.

Si coincide la restricción única del correlativo de `public.journal_entries`, la 0581 devuelve su diagnóstico exacto. El adaptador lo reconoce por código, mensaje y pista, y hace un máximo de tres transacciones totales por invocación. Otro único, un error de transporte o un estado no confirmado no causan otro intento automático. La recuperación desde la constancia acepta únicamente un recibo activo. Se conserva la identidad del actor y la separación entre confirmar el pago, consultar constancia y recuperar asiento.

La anulación en Cobranzas clasifica el recibo bajo bloqueo. Para un recibo manual 0578, conserva la autorización de 0467 y registra en la misma transacción la marca de anulación, el cambio de saldo, la auditoría y la anulación del asiento sano. Rechaza antes de mover saldo cuando el período cerró, ya hay conciliación o hay antecedentes incoherentes. Solo una clasificación positiva como legado para el mismo recibo usa el carril vigente. La instalación es aditiva y la creación por Portal, las identificaciones retroactivas y la reclasificación mantienen su flujo.

### Criterios de aceptación del corte

1. La misma constancia en Cobranzas o Facturación puede recuperar el recibo activo por ID, sin otra escritura de factura o recibo. Reintento y recuperación devuelven un solo asiento. La edición se valida por módulo y la base vuelve a resolver actor y tenant.
2. Recibo, saldo y auditoría se conservan si falla el asiento o el vínculo en mitad de la anulación. Cuando gana el cierre o existe un vínculo bancario previo, la anulación deja intactas todas las filas. Si gana la anulación en período abierto, sus efectos se confirman juntos.
3. Pasan el caso de configuración ausente, el de anotación previa incoherente y el de legado visible con clasificación sin escrituras. Reconciliar o corregir antecedentes queda bajo el procedimiento que acuerde Contabilidad. El caso del recibo ya conciliado no se modifica en este corte.
4. Pasan dos sesiones contra anulación y cierre, con bloqueo atribuible. Una colisión entre dos recibos distintos se diagnostica por restricción exacta y el segundo se puede recuperar en una transacción distinta. El otro único del mismo nombre, los rechazos de dominio y los errores de red se propagan sin reintento automático.
5. Si falta 0581 o su catálogo, un cobro confirmado sigue mostrando recibo y saldo. El asiento queda por verificar y la anulación sin clasificación queda sin confirmación. El escritor legado no se llama para ocultar la falta de catálogo.

### Cutover y revisión

La 0581 requiere revisión previa y autorización nominal para aplicación. Reserva provisional de 0581 sin colisión en el historial de refs, ocho PR abiertas, el snapshot reciente del ledger y 250 de 533 catálogos locales accesibles. Revalidar al publicar, incluyendo los 283 catálogos inaccesibles, y cotejar el catálogo instalado con la cabeza exacta.

El cambio de imagen es simultáneo para Cobranzas y Facturación. Antes de retirar la imagen anterior, drenar las solicitudes de posteo y anulación que aún usen el camino anterior. Verificar la ruta pública 0467 y el cuerpo privado del ajuste de transición antes de activar este flujo en un entorno compartido. Quedan la autorización contable para reversos en período cerrado, el saneamiento de recibos históricos con asiento vigente o incompleto y el contrato concurrente de conciliación contra anulación. La aceptación del navegador debe demostrar el flujo de recuperación en ambas pantallas y el vínculo correcto en Diario y Mayor.

### Rutas del corte 0581

- `.agents/handoffs/cobros-posteo-recuperable.md`
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.cobro-en-dolares.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.tsx`
- `app/studio/(app)/cobranzas/actions.ts`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.anular.test.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.cobro-en-dolares.test.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.tsx`
- `app/studio/(app)/facturacion/actions.ts`
- `docs/specs/0488-carrera-cobro-factura/adenda-cobro-manual.md`
- `lib/studio/collections/CobroManualRecovery.tsx`
- `lib/studio/collections/__tests__/cobro-manual-acciones.test.ts`
- `lib/studio/collections/__tests__/cobro-manual-posteo-0581.test.ts`
- `lib/studio/collections/__tests__/fixtures/cobro-manual-acciones-ui.ts`
- `lib/studio/collections/__tests__/fixtures/cobro-manual-fixture.ts`
- `lib/studio/collections/cobro-manual-servidor.ts`
- `lib/studio/collections/cobro-manual-sesion.ts`
- `lib/studio/collections/posteo-manual.ts`
- `lib/studio/rbac-actions-guard.test.ts`
- `supabase/migrations-baseline.json`
- `supabase/migrations/0581_cobro_manual_posteo_recuperable.sql`
- `supabase/pending-migration-symbol-declarations.json`

### Ajuste de compatibilidad de la 0581

Este ajuste conserva período abierto cuando no existe la fila de configuración. Posteo y anulación toman primero recibo y factura. Con la fila presente se comparte su candado. Si falta, se bloquea la fila del tenant y se relee la configuración en READ COMMITTED. El cambio no provisiona una fila de cierre al registrar el asiento o anular el recibo. La primera alta del cierre toma el candado de referencia al tenant, que permite coordinar los dos órdenes de la carrera. Quedan por verificar los dos órdenes de alta de cierre contra posteo y anulación en PostgreSQL, y la competencia de 0578 y anulación sobre la misma factura.

La 0467 pública conserva nombre, firma, campos de respuesta y errores de recibo inexistente o ya anulado. El cuerpo vigente pasa a `cobros_privado.void_collection_receipt_base` con el mismo OID y sin EXECUTE para roles de API. Las dos rutas públicas de anulación comparten el núcleo privado. La anterior conserva el JSON de 0467 y enruta el recibo manual al reverso atómico, el legado al cuerpo conservado. La ruta 0581 mantiene su respuesta de negocio y exige edición en Cobranzas. En la ruta 0467 se conserva la autorización por rol para los recibos de Portal y legados. Para un recibo manual, también exige edición en Cobranzas. La clasificación usa el intento de 0578.

La migración sigue en espera. Antes de habilitar el corte, drenar el escritor TypeScript anterior de asiento y rechazar su coexistencia. La barrera del escritor de conciliación contra la carrera de ligadura se revisa en su ajuste propio. No se modifican los archivos históricos de 0467 ni 0578. Falta el replay del catálogo exacto de este delta, con verificación de ACL, pérdida de respuesta y tránsito coordinado de imágenes.

Rutas de este ajuste:

- `.agents/handoffs/cobros-transicion-0581.md`
- `docs/specs/0488-carrera-cobro-factura/adenda-cobro-manual.md`
- `lib/studio/collections/__tests__/cobro-manual-posteo-0581.test.ts`
- `supabase/migrations/0581_cobro_manual_posteo_recuperable.sql`

### Guarda del ciclo del recibo manual

El reverso de un recibo de 0578 pasa por el productor de 0581, también cuando se usa la firma pública 0467. La envoltura auditada de 0294 y 0470 conserva su cuerpo con los permisos de quien la llama. Una guarda del recibo compara su identidad y la marca de anulación en el UPDATE. También protege la identidad reservada del intento en INSERT y el borrado físico del recibo manual. Así, una solicitud por los roles de API carece de acceso al cambio protegido, incluso si especifica un motivo de auditoría. La guarda aplica a recibos con intento de 0578. Los legados y de Portal mantienen su operación histórica, y una escritura que solo actualiza metadatos sigue su política vigente.

La condición del disparador evalúa el rol efectivo antes de entrar a la función privada. Solo los productores internos autorizados de propiedad de postgres conservan el camino auditado. La lectura del intento se hace mediante el índice único privado y los roles de API carecen de EXECUTE sobre la guarda. Se conserva el motivo y la identidad del actor en la auditoría de un reverso autorizado. Durante la instalación se debe verificar la espera del candado de tabla de los nuevos disparadores.

Rutas de este ajuste

- `.agents/handoffs/cobros-baja-directa-0581.md`
- `docs/specs/0488-carrera-cobro-factura/adenda-cobro-manual.md`
- `lib/studio/collections/__tests__/cobro-manual-posteo-0581.test.ts`
- `supabase/migrations/0581_cobro_manual_posteo_recuperable.sql`

## Cierre del registro de producción

La 0578 de cobro manual quedó aplicada el 13 de diciembre de 2026 a las 19:34:06 UTC. La 0581 de posteo recuperable quedó aplicada el 15 de diciembre de 2026 a las 22:16:56 UTC. El cierre verifica ambos registros del servidor y sella sus archivos SQL.

[Registro de verificación de las migraciones contables](../../../.agents/handoffs/cierre-ledger-contable-0577-0583.md).
