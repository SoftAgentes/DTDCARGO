# Handoff SDD-0730 — Tracking completo del contenedor en el Portal

- **Task ID:** `task_69b493608c19`
- **Owner / sesión:** Worker `orca_session_id:d703606d-aaea-4c82-9a06-312c1515ded8`
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\portal-tracking-completo-0730`
- **Rama:** `codex/portal-tracking-completo-0730` (creada desde `origin/main` `91560a853`)
- **SDD:** `docs/specs/0730-portal-tracking-completo/spec.md` (número asignado por el Director)
- **Estado:** implementación y validación local completas; PR [#925](https://github.com/SoftAgentes/DTDCARGO/pull/925) abierta contra `main`, sin fusionar. Cabeza publicada: `50ec82dfe` (más el commit de este handoff).

## Objetivo

Completar el tracking del Portal: misma fuente de verdad (`consolidation_tracking_plans.published` por contenedor) en portada, seguimiento agrupado y detalle; aplicar el plan también antes del zarpe; apagar `TRACKING_EN_CONSTRUCCION`; mantener privacidad y el tracking visible sin factura.

## Hecho

- `lib/portal/seguimiento-manual.ts`: `estimarSeguimientoManual` ya no exige estar en `shipped` o después; estima desde `in_warehouse` y `consolidating`, proyecta `shipped` e `in_transit` con la salida del plan y conserva hitos reales, fechas vencidas y ausencia de fechas inventadas en etapas sin dato.
- `lib/studio/tracking-manual-queries.ts`: `listPublishedTrackingPlansForShipments` en lote, misma cadena envío → consolidación viva → plan publicado del tenant real; salida indexada por `shipment.id` sin ids de contenedor.
- `lib/portal/seguimiento-plan.ts` (nuevo): `resolveNextArrivalWithPlan` (portada) y `planPortEtaByShipment` (agrupado); sin plan aplicable devuelven el dato anterior.
- `lib/portal/seguimiento.ts`: `applyPlanEtaToGroups` reemplaza la ETA del grupo por la del plan (nulable si venció o el puerto ya ocurrió).
- `app/portal/(app)/page.tsx`: la entrega estimada del próximo arribo usa el plan publicado.
- `app/portal/(app)/envios/page.tsx`: el seguimiento agrupado usa la llegada a puerto del plan publicado.
- `lib/portal/tracking-en-construccion.ts`: `TRACKING_EN_CONSTRUCCION` pasa a `false`; `scripts/feature-constants.json` lo declara en el mismo commit; `app/__tests__/faq-seguimiento-coherente.test.tsx` actualiza la aserción del valor real.
- Pruebas nuevas/actualizadas: puras de estimación previa al zarpe y ETA de grupos; consulta en lote con tenant/publicación/pertenencia; página real de portada, agrupado, detalle sin factura, balance oculto hasta facturar y no fuga entre clientes/tenants; detalle antes del zarpe con y sin plan.
- Documentación: spec SDD-0730, índice `docs/specs/README.md` regenerado con `pnpm docs:index` (708 specs), nota en `docs/marketing/README.md` sobre el flag apagado.

## Validación ejecutada

- **PASÓ** `pnpm exec vitest run` focal directo (6 archivos: `seguimiento-manual.test.ts`, `seguimiento-plan.test.ts`, `seguimiento.test.ts`, `tracking-manual-queries.test.ts`, `portal-tracking-0730.test.tsx`, `eta-puerto-consistente.test.tsx`): corrida final **54/54 PASÓ**. La primera corrida había dado 53 PASÓ / 1 FALLÓ por el helper `montar()` de `eta-puerto-consistente.test.tsx`, que exigía la nota incluso en el caso nuevo sin plan; se cambió a `queryByTestId` (sin debilitar la aserción) y se repitió el focal completo.
- **PASÓ** `pnpm exec vitest run "app/portal/(app)/__tests__/portal-tracking-0730.test.tsx"` tras quitar un import sin uso: 10/10.
- **PASÓ** `pnpm exec vitest run` de regresión focal (17 archivos, 142 pruebas): páginas y queries del Portal, dashboard, FAQ con el flag real, componentes sin promesa de bodega, finanzas, vista simple y seguimiento estimado.
- **PASÓ** `pnpm exec vitest run` de los tests restantes que leen textos de la bandera o el detalle estimado (6 archivos, 51 pruebas): sin-promesa de rastreo, registro, compras del Portal y detalle estimado.
- **PASÓ** `pnpm exec eslint` de todos los archivos tocados: 0 errores, 0 advertencias tras corregir el identificador sin uso.
- **PASÓ** `pnpm exec tsc --noEmit`: exit 0, sin diagnósticos.
- **PASÓ** `node scripts/check-feature-constants.mjs`: 7 banderas coinciden con lo declarado.
- **PASÓ** `pnpm docs:check` (708 specs sincronizadas) y `pnpm sdd:check` (sin números repetidos; solo avisos históricos congelados).
- **NO EJECUTADO** `pnpm verify` completo (pedido explícito de la tarea; lo corre la CI).
- **NO EJECUTADO** build/E2E completos (fuera del encargo).
- **NO EJECUTADO** migraciones/SQL: no hubo cambios de base de datos ni se tocó producción.

## Pendientes

- CI alojado de la PR y revisión independiente del Director.
- Publicación manual de la web por el Director tras la aprobación (no es parte de este Worker).
- En producción: verificar que el flag quede apagado al publicar la imagen correspondiente.

## FUERA DE ALCANCE DETECTADO

- **Vista simple del inicio (SDD-0654)**: sigue usando la ETA heurística de `getNextArrival`; no se tocó porque esa SDD prohíbe usos nuevos del cliente admin (AC-10). Si se quiere el plan también ahí, requiere decisión aparte.
- **Textos públicos al apagar el flag**: al volver a `false`, la web pública recupera los textos anteriores a SDD-0521/0528/0579 (algunos mencionan rastreo en el Portal). Quedan alineados con el seguimiento vigente; no se editaron las fuentes estáticas de Kommo ni la infografía.
- **Otros flags**: `AVISOS_POR_HITO_LIVE` sigue en `false`; no se tocó ningún otro.
- **PRs ajenas**: no se tocaron #921, #923 ni SDD-0729.

## Permisos y cierre

Implementación, pruebas, commits selectivos, push de la rama propia y apertura de PR a `main` autorizados por el encargo. Sin merge, sin deploy, sin aplicar migraciones.
