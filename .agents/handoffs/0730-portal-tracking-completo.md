# Handoff SDD-0730 — Tracking completo del contenedor en el Portal

- **Task ID:** `task_69b493608c19`
- **Owner / sesión:** Worker `orca_session_id:d703606d-aaea-4c82-9a06-312c1515ded8`
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\portal-tracking-completo-0730`
- **Rama:** `codex/portal-tracking-completo-0730` (creada desde `origin/main` `91560a853`)
- **SDD:** `docs/specs/0730-portal-tracking-completo/spec.md` (número asignado por el Director)
- **Estado:** implementación, revisión independiente corregida y validación local completas; PR [#925](https://github.com/SoftAgentes/DTDCARGO/pull/925) abierta contra `main`, sin fusionar. Cabeza previa a esta corrección: `50ec82dfe`; la corrección de las cuatro observaciones y este handoff van en commits posteriores de la misma rama.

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

## Corrección de observaciones de revisión (2026-12-21)

- **ETA de grupos con estados mixtos:** `applyPlanEtaToGroups` ahora usa una regla determinista documentada: manda el envío menos avanzado (menor `progress`, mismo criterio que el progreso del grupo) y a igual avance desempata el código; si el prioritario no tiene entrada, sigue con el siguiente. Pruebas nuevas de `in_customs` sin ETA + `in_transit` con ETA, todos vencidos y empate por código.
- **Mismos argumentos entre vistas:** el agrupado usa el `status` crudo de `rawShipments` y pasa `stepDates` de `shipment_events`, igual que el detalle; la portada también pasa `stepDates` al resolver el próximo arribo. Pruebas de página con hito oculto (`in_customs` oculto) y con evento real `in_customs` verifican que agrupado y detalle coincidan en la ETA de puerto.
- **Copias públicas:** `lib/faqs.ts` (respuesta de seguimiento) y `app/enlaces/page.tsx` (tarjeta de seguimiento) describen estado, hitos y fechas estimadas, sin prometer eventos en vivo, BL, DTDU ni tiempo real. Se actualizaron sus pruebas; `llms-full.test.ts` se ajustó porque con el flag apagado `llms-full.txt` toma la variante activa del glosario (la prueba anterior asumía la variante de construcción). No se modificaron otros textos de marketing.
- **Plan vencido unificado:** la portada muestra «Pendiente de confirmar» en vez de una raya cuando no hay fecha estimada vigente, igual que el detalle; prueba de página para plan vencido en ambos.

## Corrección de prueba flaky ajena al cambio (CI 50894404331, 2026-12-21)

- **Fallo reportado:** `app/studio/(app)/tracking/[id]/_components/__tests__/ReassignClientPanel.test.tsx` > `AsignarClienteDialog: frenos del guardado` > `dos clics seguidos guardan una sola vez...`, línea 290: `mocks.reassign` llamado 0 veces.
- **Evidencia de que es ajeno:** la prueba, `AsignarClienteDialog.tsx` y `ActionButton.tsx` son idénticos a `origin/main` (`62b1c29a8` y `91560a853`; `git diff origin/main --` vacío en esos archivos). La prueba nació en `8c0ca337b` y se amplió en `9df92fe17` (SDD-0662, ya fusionada en main vía #920); nuestro cambio solo toca Portal/flag.
- **Causa reproducida:** en 2 de 8 ejecuciones paralelas locales falló igual. Al instante del fallo, `guardar.disabled` y `siguiente.disabled` eran `true` y el diálogo mostraba `Revisando qué se mueve…`: React 19 pinta la vista previa un tick antes de apagar la transición `cargando`; mientras `cargando` sigue activo, `listo` es `false` y un `.click()` crudo sobre el botón deshabilitado se ignora. El freno real del componente (ref síncrono + disabled) funciona; el fallo es de temporización de la prueba.
- **Arreglo mínimo (solo prueba):** espera determinista `await waitFor(() => expect(guardar).toBeEnabled())` antes de los clicks crudos en la prueba de doble clic, y la misma espera en la prueba vecina que comprobaba `toBeEnabled()` inmediatamente tras `findByText`. Sin cambios de componente.
- **Validación del arreglo:** 10/10 ejecuciones seriales de la prueba de doble clic, 8/8 ejecuciones paralelas de la prueba de doble clic, 8/8 paralelas del bloque `frenos del guardado` y archivo completo 18/18 (antes fallaba 2/8 en paralelo).

## Validación ejecutada

- **PASÓ** `pnpm exec vitest run` focal directo de la revisión (13 archivos, **121/121** pruebas): los 6 archivos focales de SDD-0730 más FAQ, sin-promesa de rastreo/restantes, llms-full, componentes sin promesa de bodega y registro.
- **PASÓ** `pnpm exec vitest run` de regresión focal del Portal y relacionados (22 archivos, **167/167** pruebas): páginas, queries, dashboard, finanzas, vista simple, seguimiento estimado y detalle.
- **PASÓ** corrida focal previa de SDD-0730 (6 archivos, 54/54) y primera corrida con el fallo del helper `montar()` corregido (8/8) antes de sumar las pruebas de la revisión.
- **PASÓ** `pnpm exec eslint` de todos los archivos tocados: 0 errores, 0 advertencias.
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
- **Prueba preexistente de `llms-full.txt`**: al quedar `TRACKING_EN_CONSTRUCCION=false`, `lib/public/__tests__/llms-full.test.ts` fallaba porque exigía literalmente la variante de construcción. Se actualizó para comprobar que `llms-full.txt` usa la misma variante del glosario que elige el interruptor; no se cambiaron los textos del glosario (`lib/design-tokens.ts`) por la instrucción de no tocar otros textos de marketing.
- **PRs ajenas**: no se tocaron #921, #923 ni SDD-0729.

## Permisos y cierre

Implementación, pruebas, commits selectivos, push de la rama propia y apertura de PR a `main` autorizados por el encargo. Sin merge, sin deploy, sin aplicar migraciones.
