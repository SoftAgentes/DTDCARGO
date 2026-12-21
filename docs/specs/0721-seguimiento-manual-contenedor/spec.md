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
- Triggers `consolidation_tracking_same_tenant` en ambas tablas: la consolidación debe existir, estar viva y pertenecer al mismo `tenant_id`; una FK independiente por columna no basta.
- `save_consolidation_tracking_plan`: RPC `security definer` y `search_path` vacío que bloquea el consolidado, deriva tenant y autor de `auth.uid()` + membresía activa, y escribe plan e historial en una sola transacción. Si la bitácora falla, el plan se revierte.
- `authenticated` solo tiene `SELECT` sobre plan e historial; no hay `INSERT`, `UPDATE` ni `DELETE` directos por PostgREST. La única escritura para empleados es la RPC, sin tenant, autor ni snapshots confiados del navegador.
- Valores predeterminados: tránsito 67 días (cuando se usa el cálculo), aduana 10, almacén 2, distribución 2.
- Fechas: llegada = `arrival_date` explícita o `departure_date + transit_days`; luego aduana, almacén y distribución suman días calendario. Si el plan está `published=false`, el Portal conserva la estimación anterior.

## Privacidad del cliente

- La página del Portal deja de pasar `naviera` y el snapshot vivo de SeaRates al componente cliente; la consulta interna del servidor se usa solo para calcular fechas y no se serializa.
- En las pantallas de seguimiento cubiertas por esta fase —detalle de envío, portada, próxima salida y agrupado— el Portal no muestra número de contenedor, sello, buque, viaje, BL, booking ni naviera.
- El seguimiento agrupado no usa el número de contenedor ni la referencia de consolidación como rótulo.
- La consulta del plan en el Portal se hace solo para un `shipment.id` ya verificado como propio, vuelve a leer el tenant desde `consolidations` y acota el plan por ese tenant y consolidado. Devuelve únicamente fechas y días; no devuelve identificadores del contenedor.

### Alcance y hallazgo preexistente fuera de esta fase

Esta fase no declara privacidad portal-wide para Soporte/Reclamos. La revisión independiente comprobó que `listMyClaims` (`lib/portal/portal-claims.ts`) selecciona `container_code`, Soporte lo pasa a `PortalClaims` y ese identificador se serializa al navegador aunque no se pinte. Es preexistente a SDD-0721 y queda **fuera de alcance detectado** para decisión del Director; no se reescribe el módulo de reclamos en esta PR.

## Allowlist

- `supabase/migrations/0599_consolidation_tracking_plans.sql`
- `lib/studio/tracking-manual.ts` y `lib/studio/tracking-manual-queries.ts`
- `lib/studio/__tests__/tracking-manual.test.ts`, `tracking-manual.migration.test.ts` y `tracking-manual-queries.test.ts`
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

1. El plan por contenedor se guarda, se edita y queda auditado con el autor de la sesión en la misma transacción; si la historia falla, no queda una escritura parcial presentada como éxito.
2. Cambiar días o fechas recalcula las etapas estimadas del contenedor y sus embarques, sin tocar otros contenedores ni fechas reales.
3. Las fechas vencidas sin confirmación se muestran como pendientes de confirmar y no cambian el estado del embarque.
4. Las pantallas de seguimiento del Portal cubiertas por esta fase no contienen número de contenedor, sello, buque, viaje, BL, booking ni naviera en HTML ni en datos enviados al navegador.
5. El agrupado del Portal no usa identificadores del contenedor.
6. El piloto no se publica automáticamente por migración: `published` se activa desde la pantalla del contenedor.
7. `pnpm verify` y las pruebas SQL aplicables pasan; los gates de producción no se ejecutan aquí.
8. PostgreSQL rechaza plan e historial vinculados a una consolidación de otro tenant; `authenticated` no puede escribir directamente ni suplantar autores. La lectura publicada queda acotada por el tenant del consolidado.

## Cierre de la dependencia · 2026-12-21 (Director)

- La cabeza `58585e40f3db9972e71afafe5ed247b670f6a324` recibió revisión independiente APPROVED y CI en verde.
- `0599_consolidation_tracking_plans` quedó aplicada en producción el 2026-12-21T12:21:18Z, en COMMIT y con su fila del ledger (MD5 `af56b2b94a3500a137a580adae262e02`, 10875 bytes, cuerpos vivos iguales). Evidencia: `/srv/ops/evidencias/apply-0599-dtd-cargo-20261221T122117Z`. PostgREST recargó su schema cache.
- La espera y la declaración de degradación de 0599 quedaron retiradas y el sello quedó registrado con `ledger.forma: exacta` (SHA-256 `78d8e65b5b8bc412186f123b5c2d706f5efc5a2e3c5a6f0026685bf17b1abf2b`). El inventario quedó en 573 selladas, sin esperas y con el gate de símbolos en 0 ROJO · 0 AMARILLO. El SQL no se modificó.
- La PR #912 se fusionó en `main` como `7313d0d15a94b058e3f5df1d9db2586132b4759b` el 2026-12-21T13:03:44Z y la web quedó publicada con ese SHA el 2026-12-21T13:08:51Z, con prueba rápida 14 PASÓ · 0 FALLÓ. Evidencia: `/srv/ops/evidencias/publicar-web-20261221T130813Z-publicar-7313d0d1`.
