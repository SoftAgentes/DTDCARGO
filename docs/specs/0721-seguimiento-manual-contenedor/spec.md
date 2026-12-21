---
sdd: "0721"
title: "Seguimiento manual por contenedor con privacidad del cliente"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0101", "0530", "0627", "0659"]
confidencialidad: interno
---

# SDD-0721 — Seguimiento manual por contenedor

## Objetivo

Permitir que el equipo configure, por cada contenedor o consolidado, la fecha de salida, los días de tránsito, la llegada estimada a puerto y los tiempos de espera en aduana, almacén y distribución. Con eso el Portal muestra fechas estimadas del propio embarque del cliente, sin exponer número de contenedor, sello, buque, viaje, BL, booking ni datos de otros clientes.

## Decisiones de Sam (2026-12-21)

- Cualquier empleado activo del Studio puede editar la planificación; los clientes no.
- Hay valores predeterminados, pero los retrasos y cambios se ajustan manualmente.
- Los tiempos son por contenedor/consolidado y aplican a sus embarques vinculados.
- El contenedor piloto es DTD #64 con llegada estimada el 25/12/2026 (dato operativo, no semilla).
- El cliente ve su embarque, su Shipping Mark y sus tiempos; no ve sello, contenedor ni buque.
- El sistema nunca confirma por sí solo arribo, liberación, recepción o entrega.

## Modelo

- `consolidation_tracking_plans`: una fila por tenant y consolidado con `departure_date`, `transit_days`, `arrival_date`, `customs_days`, `warehouse_days`, `delivery_days`, `published`, `updated_by`, `updated_at`.
- `consolidation_tracking_plan_history`: bitácora append-only de cada guardado con `previous` y `next` en JSONB y autor.
- Valores predeterminados: tránsito 67 días (cuando se usa el cálculo), aduana 10, almacén 2, distribución 2.
- Fechas: llegada = `arrival_date` explícita o `departure_date + transit_days`; luego aduana, almacén y distribución suman días calendario. Si el plan está `published=false`, el Portal conserva la estimación anterior.

## Privacidad del cliente

- La página del Portal deja de pasar `naviera` y el snapshot vivo de SeaRates al componente cliente; la consulta interna del servidor se usa solo para calcular fechas y no se serializa.
- El Portal no muestra número de contenedor, sello, buque, viaje, BL, booking ni naviera.
- El seguimiento agrupado no usa el número de contenedor ni la referencia de consolidación como rótulo.
- La consulta del plan en el Portal se hace solo para un `shipment.id` ya verificado como propio y devuelve únicamente fechas y días; no devuelve identificadores del contenedor.

## Allowlist

- `supabase/migrations/0599_consolidation_tracking_plans.sql`
- `lib/studio/tracking-manual.ts` y `lib/studio/tracking-manual-queries.ts`
- `lib/studio/__tests__/tracking-manual.test.ts` y `tracking-manual.migration.test.ts`
- `lib/portal/seguimiento-manual.ts` y `lib/portal/__tests__/seguimiento-manual.test.ts`
- `lib/portal/seguimiento-estimado.ts`, `lib/portal/seguimiento.ts` y sus tests
- `lib/portal/next-sailing-queries.ts` y `lib/portal/__tests__/next-sailing.test.ts`
- `app/studio/(app)/naviera/tracking-plan-actions.ts` y `app/studio/(app)/naviera/__tests__/tracking-plan-actions.test.ts`
- `lib/studio/rbac-actions-guard.test.ts`
- `app/studio/(app)/naviera/_components/TrackingPlanCard.tsx` y su test
- `app/studio/(app)/naviera/_components/NavieraClient.tsx` y `page.tsx`
- `app/studio/(app)/tracking/page.tsx`
- `app/portal/(app)/envios/[code]/page.tsx`, `PortalShipmentDetailNorte.tsx`, `eta-puerto-consistente.test.tsx` y `PortalShipmentDetailEstimado.test.tsx`
- `app/portal/(app)/page.tsx`, `_components/PortalDashboardNorte.tsx`, `PortalNextSailingCard.tsx`, `PortalDashboardNorte.test.tsx` y `principal-tenant-home.test.tsx`
- `app/portal/_components/__tests__/PortalTrackingEnConstruccion.test.tsx`
- `docs/specs/0721-seguimiento-manual-contenedor/` y `docs/specs/README.md`
- `.agents/handoffs/0721-seguimiento-manual-contenedor.md`

## Aceptación

1. El plan por contenedor se guarda, se edita y queda auditado con autor.
2. Cambiar días o fechas recalcula las etapas estimadas del contenedor y sus embarques, sin tocar otros contenedores ni fechas reales.
3. Las fechas vencidas sin confirmación se muestran como pendientes de confirmar y no cambian el estado del embarque.
4. El Portal del cliente no contiene número de contenedor, sello, buque, viaje, BL, booking ni naviera en HTML ni en datos enviados al navegador.
5. El agrupado del Portal no usa identificadores del contenedor.
6. El piloto no se publica automáticamente por migración: `published` se activa desde la pantalla del contenedor.
7. `pnpm verify` y las pruebas SQL aplicables pasan; los gates de producción no se ejecutan aquí.
