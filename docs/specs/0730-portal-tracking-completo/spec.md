---
sdd: "0730"
title: "Tracking completo del contenedor en el Portal"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0514", "0521", "0528", "0579", "0627", "0654", "0721"]
confidencialidad: interno
---

# SDD-0730 — Tracking completo del contenedor en el Portal

## Objetivo

Completar el seguimiento del Portal del cliente para que el plan manual publicado por Operaciones para un contenedor (`consolidation_tracking_plans.published`) sea la misma fuente de verdad en la portada, el seguimiento agrupado y el detalle del envío, y se aplique desde el primer momento del embarque, no solo desde el zarpe.

## Hallazgos verificados en `main` (2026-12-21)

1. El Portal muestra seguimiento por estado, hitos reales (`shipment_events`) y fechas estimadas. La única compuerta es `consolidation_tracking_plans.published` por contenedor; no hay filtro por facturación, pago ni cliente.
2. El plan manual publicado solo se aplicaba en `/portal/envios/[code]` y solo desde `shipped`. La portada usaba la ETA heurística (`estimatePortalEta`) y el seguimiento agrupado usaba `sailings.eta`.
3. El aviso global `TRACKING_EN_CONSTRUCCION` seguía en `true`, por lo que el Portal y la web pública mantenían los textos de «seguimiento en construcción».
4. El filtrado por tenant y principal ya estaba en `listMyShipments`, `getNextArrival`, `getConsolidationsForShipments` y en la lectura del plan por envío verificado.

## Decisiones

- **Se mantiene la única compuerta por contenedor.** `consolidation_tracking_plans.published` decide si el cliente ve el plan; no se agrega interruptor por cliente ni filtro por facturación o pago. El tracking se ve aunque el embarque no esté facturado y el balance económico sigue oculto hasta que exista factura (Finanzas sin filas no muestra totales).
- **Misma fuente en todas las vistas.** Se reutilizan `estimarSeguimientoManual`, `computeTrackingPlanMilestones`, `arrivalDateOf` y `getPublishedTrackingPlanForShipment` (más una lectura en lote equivalente para portada/agrupado).
- **Antes del zarpe también.** Si Operaciones publicó un plan para el contenedor, el cliente lo ve desde recepción en China (`in_warehouse`) y consolidación (`consolidating`): las etapas que el plan define llevan fecha estimada; las que no define (p. ej. `consolidating`) siguen sin fecha inventada. Los hitos reales ya registrados mandan sobre la estimación.
- **Sin plan publicado, comportamiento anterior.** La portada conserva su ETA heurística, el agrupado conserva `sailings.eta` y el detalle antes del zarpe no muestra fechas estimadas.
- **Sin migración.** Se usan las tablas y RPC de SDD-0721 (`0599_consolidation_tracking_plans`, ya aplicada y sellada). No se tocó SQL ni RLS.
- **Flag global apagado.** `TRACKING_EN_CONSTRUCCION` pasa a `false` y su declaración en `scripts/feature-constants.json` se actualiza en el mismo commit. El aviso «Seguimiento en construcción» y los textos suavizados de SDD-0514/0516/0517/0519/0521/0524/0528/0579 desaparecen; el seguimiento queda como funcionalidad vigente. No se tocó `AVISOS_POR_HITO_LIVE` ni ningún otro flag. El paso Contacto del registro conserva el canal real de SDD-0524 (correo y push, no WhatsApp).
- **Privacidad.** Las nuevas vistas no reciben ni pintan número de contenedor, sello, buque, viaje, BL, booking ni referencias internas de consolidación. El plan en lote re-lee el tenant real de la consolidación y descarta filas de otro tenant; los datos de otros clientes del mismo tenant no entran porque las lecturas parten de `listMyShipments`/`getNextArrival` filtrados por tenant y Shipping Mark del principal.
- **Vista simple fuera de alcance.** El inicio simple (SDD-0654) no suma usos nuevos del cliente admin (AC-10) y ya usa la ETA heurística anterior; no se modificó.

## Cambios por archivo

- `lib/portal/seguimiento-manual.ts`: permite estimar desde estados previos al zarpe y proyecta `shipped` con la salida del plan; conserva el resto de hitos y el manejo de fechas vencidas.
- `lib/studio/tracking-manual-queries.ts`: nueva `listPublishedTrackingPlansForShipments` en lote, con la misma cadena envío → consolidación viva → plan publicado del tenant real y salida indexada solo por `shipment.id`.
- `lib/portal/seguimiento-plan.ts`: fuente común para portada (`resolveNextArrivalWithPlan`) y agrupado (`planPortEtaByShipment`); si no hay plan aplicable devuelve el dato anterior.
- `lib/portal/seguimiento.ts`: `applyPlanEtaToGroups` reemplaza la ETA del grupo con la del plan (o la deja en `null` si el plan venció o el puerto ya ocurrió).
- `app/portal/(app)/page.tsx`: la entrega estimada del próximo arribo usa el plan publicado cuando existe.
- `app/portal/(app)/envios/page.tsx`: el seguimiento agrupado usa la llegada a puerto del plan publicado cuando existe.
- `lib/portal/tracking-en-construccion.ts` y `scripts/feature-constants.json`: flag global apagado y declarado.
- Pruebas: puras de estimación previa al zarpe, ETA de grupos y consulta en lote; de página para portada, agrupado, detalle sin factura, balance oculto hasta facturar y no fuga entre clientes/tenants/tenedores; actualización de la aserción del flag real en el test de FAQ.

## Corrección de revisión independiente (2026-12-21)

1. **ETA de grupos con estados mixtos.** `applyPlanEtaToGroups` usa una regla determinista: manda el envío menos avanzado del grupo (menor `progress`, igual que el progreso del grupo = mínimo) y a igual avance desempata el código del envío; si el prioritario no tiene entrada se sigue con el siguiente en ese orden. Un `null` del prioritario deja el grupo sin ETA. Se agregan pruebas de estados mixtos (`in_customs` sin ETA + `in_transit` con ETA) y de empate por código.
2. **Mismos argumentos que el detalle.** El agrupado usa el `status` crudo de `rawShipments` (antes de `effectiveVisibleStatus`) y pasa los hitos reales `stepDates` de `shipment_events`, igual que el detalle; la portada también pasa `stepDates` al resolver el próximo arribo. Un tenant con hito oculto o un evento real de aduana ya no ve una ETA de puerto distinta entre agrupado y detalle. Prueba de página con `in_customs` oculto y con evento real `in_customs`.
3. **Copias públicas coherentes al apagar el flag.** La respuesta de seguimiento de `lib/faqs.ts` y la tarjeta de seguimiento de `app/enlaces/page.tsx` describen lo que el producto muestra (estado, hitos y fechas estimadas) sin prometer eventos en vivo, BL, código DTDU ni tiempo real. No se cambiaron otros textos de marketing; `public/llms-full.txt` mantiene la variante del glosario que elige el interruptor y su prueba se actualizó para verificar esa correspondencia.
4. **Plan vencido unificado.** La portada usa «Pendiente de confirmar» cuando no hay fecha estimada vigente (incluido un plan vencido), igual que el detalle; ya no muestra una raya ni una fecha vieja. Prueba de página para plan vencido en portada y detalle.

## Allowlist exacta

- `lib/portal/seguimiento-manual.ts`
- `lib/portal/seguimiento.ts`
- `lib/portal/seguimiento-plan.ts` (nuevo)
- `lib/portal/tracking-en-construccion.ts`
- `lib/studio/tracking-manual-queries.ts`
- `lib/portal/__tests__/seguimiento-manual.test.ts`
- `lib/portal/__tests__/seguimiento-plan.test.ts` (nuevo)
- `lib/portal/seguimiento.test.ts`
- `lib/studio/__tests__/tracking-manual-queries.test.ts`
- `app/portal/(app)/page.tsx`
- `app/portal/(app)/envios/page.tsx`
- `app/portal/(app)/_components/PortalDashboardNorte.tsx`
- `app/portal/(app)/envios/[code]/__tests__/eta-puerto-consistente.test.tsx`
- `app/portal/(app)/__tests__/portal-tracking-0730.test.tsx` (nuevo)
- `app/__tests__/faq-seguimiento-coherente.test.tsx`
- `app/__tests__/sin-promesa-rastreo.test.tsx`
- `lib/faqs.ts`
- `app/enlaces/page.tsx`
- `lib/public/__tests__/llms-full.test.ts`
- `app/studio/(app)/tracking/[id]/_components/__tests__/ReassignClientPanel.test.tsx` (solo espera determinista en prueba existente; flake ajeno detectado en el CI)
- `scripts/feature-constants.json`
- `docs/marketing/README.md`
- `docs/specs/0730-portal-tracking-completo/spec.md`
- `docs/specs/README.md`
- `.agents/handoffs/0730-portal-tracking-completo.md`

**No se tocan:** migraciones, SQL/RLS, `supabase/migrations.lock.json`, otros flags, PR #921 (catálogo), PR #923 (nota de entrega) ni SDD-0729 (precio estimado).

## Gobernanza

| Política | Resultado |
|---|---|
| SGE-00.01 | cumplimiento: las vistas conservan su función y solo suman fechas del plan |
| AUD-01 | no aplica: solo lecturas; el guardado del plan ya está auditado en SDD-0721 |
| AUD-02 | cumplimiento: el plan en lote se acota por el tenant real de la consolidación |
| VIS-01 | cumplimiento: no hay componentes ni estilos nuevos; se reutilizan las vistas |
| CMP-01 | no aplica: sin componentes nuevos |
| SGE-00.11 | cumplimiento: las fechas siguen rotuladas «Est.» y la nota dice que son estimadas y su origen |
| A11Y-01 | cumplimiento: se conserva el texto accesible de fechas estimadas |
| MP-01 | no aplica: nada se borra ni se mueve |

## Datos personales

No se capturan, mueven ni borran datos personales nuevos. Las consultas nuevas leen fechas del plan y estados de envíos propios; no se agregaron columnas, buckets ni integraciones. Resultado: **no aplica** revisión de minimización; la frontera tenant/principal se prueba con el doble de sesión.

## Aceptación

1. Un plan manual publicado por contenedor se ve en portada, seguimiento agrupado y detalle antes del zarpe (`in_warehouse`, `consolidating`) y después del zarpe (`shipped`, `in_transit`), con la misma fecha de entrega/llegada que el plan.
2. Un contenedor sin plan publicado conserva el comportamiento anterior en las tres vistas: portada con ETA heurística, agrupado con ETA del zarpe y detalle sin fechas estimadas antes del zarpe; no se inventan fechas.
3. Un plan con fecha vencida no muestra la fecha vieja: el detalle y la portada lo reflejan (entrega pendiente) y el agrupado deja el grupo sin ETA.
4. Un envío sin factura muestra su tracking; Finanzas no muestra totales mientras no haya factura y el detalle/agrupado no exponen montos.
5. Las vistas nuevas no exponen número de contenedor, referencia de consolidación, fechas de otro tenant ni envíos de otro cliente; la consulta en lote descarta filas de plan de tenant ajeno.
6. `TRACKING_EN_CONSTRUCCION` es `false`, coincide con `scripts/feature-constants.json` y el aviso de construcción ya no aparece en el Portal.
7. Pruebas focales, ESLint de los archivos tocados, `tsc`, `docs:check` y `sdd:check` en verde; `pnpm verify` completo no se ejecuta en esta tarea (lo corre la CI).

## Riesgos y límites

- El plan en lote usa el cliente admin igual que el detalle; la propiedad del envío se garantiza en el caller (`listMyShipments`/`getNextArrival`) y las filas se acotan por tenant real de la consolidación.
- El inicio simple mantiene su ETA heurística porque SDD-0654 le prohíbe nuevos usos del cliente admin.
- Al apagar `TRACKING_EN_CONSTRUCCION` vuelven los textos públicos anteriores a SDD-0521/0528/0579; algunos mencionan rastreo en el Portal. Quedan alineados con la funcionalidad vigente, no se editaron las fuentes estáticas de Kommo ni la infografía.
- El plan manual debe estar publicado y tener llegada calculable (`arrival_date` o salida + días de tránsito); si está incompleto, se conserva la estimación anterior.

## Fuera de alcance

- Cambios en la pantalla de Operaciones que publica el plan (SDD-0721).
- Avisos automáticos por hito (`AVISOS_POR_HITO_LIVE` sigue apagado).
- Vista simple del inicio y su ETA.
- Cualquier migración o cambio de RLS.
