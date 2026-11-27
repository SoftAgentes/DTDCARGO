# SDD-0688 · código de Tracking e input manual

## OBJETIVO ORIGINAL
Evaluar por separado `fabef99cdd2b7d27181de407` (ShipmentHeader) y `5369e23dbeebd06f8559edad` (input manual CopiarCodigo), partiendo exclusivamente de `65d31ed8941bcc2bb8787556d550a992028387c1`. Owner/sesión `11690914-9105-4957-9dd0-9855e67e7bde`, task `task_bf0d575da187`, dispatch `ctx_a81a72094138`, rama `SoftAgentes/f9-codigo-tracking-copia-0688`, worktree propio homónimo. Claim y guard comprobados antes de editar. Sin autorización de push, PR, servicios reales, DB, instalación o verify global.

## COMPLETADO
Expediente externo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_bf0d575da187/`: scripts reproducibles, cuatro builds físicos Tracking (control, omisión cabecera, omisión input y ambas), dos builds compartidos y dos de Factura. Se reutilizan los montajes task_2a48b45a5c09, task_67a6dd8f4880 y task_3229702085b9, compilados nuevamente con las fuentes de esta base. Mantienen Page/Layout y hermanos de Tracking; Cliente monta ClientDetailContent, chip y editor reales; Embarques monta EmbarquesClient con montos y expansor reales; Factura monta Page con los dobles explícitos heredados para InvoiceDetailClient y StudioInvoicePaymentReports. No se acredita SSR/hidratación Next ni servicios. Inputs/dobles en cada inputs.json; Factura conserva sus recibos propios de build. CSS actual y fuentes locales Nunito Sans, Sora y JetBrains Mono. Dependencias existentes del proveedor rebrand-qa-gate-reparado con lock idéntico; junction local node_modules para gates, sin instalación ni copia de env.

## DICTÁMENES INDIVIDUALES
**Cabecera: CONSERVAR por evidencia insuficiente para retirar.** El span es ítem de un flex con wrap/gap14 y padding8px14px más borde; su padre compite con CopiarCodigo y nombre, y el abuelo con servicio/estado mediante wrap/gap24. `overflow-wrap:anywhere` reduce el mínimo intrínseco del texto; esto explica que `min-width:auto` pueda coincidir geométricamente con cero, pero no demuestra por sí solo equivalencia del contrato. El shell real añade los paddings de studio-content y los hermanos laterales. La cadena efectiva de cajas, mínimos y padding se registra por muestra en results.json. Falta un cotejo por Range de lectura íntegra y recortes del nombre/código, y la calibración sensible específica del span, antes de conceder una retirada. No se convierte ausencia de cambio de caja en crédito.

**Input manual: CONSERVAR.** El control nativo readOnly tiene width100%, padding var(--s-2), borde y mínimo intrínseco; su padre inline-flex wrap tiene minWidth0/maxWidth100% y compite con botón mínimo44 y ayuda. Es distinto del span con anywhere: el mínimo automático del input no se deduce del quiebre de su valor. results.json/shared-results.json separan selección, Home/End, scroll interno, foco/Tab, valor exacto, reintento y calibración reversible2000px. El banco de Embarques observó intercepción de puntero por el monto; se conserva el fallo original y el recorrido posterior por teclado, sin force-click ni ocultar el monto. Falta validar el formato ordinario de contenedor frente a su fuente de dominio (el fixture compartido usa DTD), medir rangos/clips y completar la causalidad de la declaración en todos los consumidores; no se aprueba su eliminación ni se declara resuelto el control.

## FUENTES Y RECHAZOS
Dominio: `lib/studio/shipment-types.ts:35` declara code string; `supabase/migrations/0002_shipments.sql:34` usa text not null, sin longitud máxima allí; `supabase/migrations/0059_public_track_rpc.sql:15` y `lib/studio/agents/tools/shipment-tools.ts:70` documentan S-YYYY-NNNN. Se corrigió el ordinario a S-2026-9999; ENV-FICTICIO más 12 tramos es presión sintética separada, no longitud máxima admitida. Factura usa F-2026-0001 y presión etiquetada por query. No se leyeron filas reales. `lib/studio/privacidad-cn.ts` exige CN y rol distinto de admin para ocultar nombres: primera corrida con admin no ejercitaba esa rama. Se conservan results-primer-formato-rechazado.json y scripts iniciales; la repetición final usa operations/CN y comprueba Shipping Mark. No se acredita la primera corrida como ocultamiento ni formato ordinario.

## VALIDACIÓN
Tracking: 64 muestras, CSS320/640/641/1280, ordinario/presión, visible/oculto, cuatro builds; cero pageerrors y cierre de navegador en finally. La matriz compartida separa tres consumidores, dos builds, cuatro anchos y dos longitudes; consultar resumen.json para cantidad efectivamente terminada, diferencias y fallos de puntero. Son observaciones focales, no aceptación integral. Primera intercepción y estado parcial se preservan en shared-results-pointer-failure.json. La repetición usa Enter para acceder al modo manual cuando falla el clic y registra pointerFailure; no representa un clic exitoso.

PASÓ: prueba focal CopiarCodigo, 1 archivo/14 tests, focal.log y focal.exit0. PASÓ: docs:check, governance:check, components:check y sdd:check, logs externos; numeración conserva excepciones históricas. Primer components:check sin resolución ESM de ajv quedó NO DISPONIBLE; se repitió correctamente con la dependencia ya existente. Verify global NO EJECUTADO por instrucción expresa. Builds físicos son esbuild offline, no build Next de producción. No hay cambios de JS, wrapper, botón ni producto.

## CONTABILIDAD
Scanner del SHA base sin modificaciones; antes.json conserva digest de ensayo `da55e4259a1a2925326363e16a07713962aff62a3452bd155f7eb8eebc2390d1`, 92 ocurrencias oficiales, 90 firmas, cero créditos y dos obligaciones pendientes. No se cambia autoridad, baseline, escáner ni catálogo. Delta esperado y verificado al cierre: cero bajas/altas, ambas firmas presentes; ensayo70 y saldo22/nueve archivos siguen pendientes. Provenance.json coteja fuentes con Git y tres locks; hashes.json sella artefactos externos.

## COMMITS / PR / BRANCH
Entrega documental en commit local de esta rama; sin PR, push, merge ni publicación. El SHA final se obtiene con git rev-parse HEAD y queda en el recibo de cierre externo.

## PENDIENTES DE ESTA TAREA
Las observaciones que faltan están enumeradas en cada dictamen. Ambas reglas y todos los recibos previos se preservan. La matriz no demuestra por completo el contrato solicitado y no cierra F9 ni SDD-0688.

## FUERA DE ALCANCE DETECTADO
Intercepción del puntero en el banco de Embarques con monto real; requiere cotejar la ruta real antes de atribuirlo a producto o corregir otro archivo. No se absorbió en esta tarea.

## HANDOFF AL DIRECTOR
Integrar solamente el informe conservador si se desea; no interpretar estas mediciones como permiso de retirada. Impacto documental: adenda de la SDD y este handoff; ningún documento canónico de reglas, catálogo o saldo se modifica. No se publica conocimiento privado en el repo público.
