# Handoff — Rótulo del contenedor en Tracking (SDD-0659, enmienda 2026-12-21)

- **Owner / sesión:** Worker `ses_d669121acffe0xVZbQFrpAv2Xu` (OpenCode, encargo de Sam).
- **Worktree:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\tracking-rotulo-contenedor-1221`.
- **Rama:** `codex/tracking-rotulo-contenedor-1221` (sin publicar; no se hizo push).
- **Base:** `origin/main` `6b5731f97199fbaf5ef096eb95559c4e8ff52d14`.
- **SDD:** `docs/specs/0659-tracking-por-contenedor/spec.md` (enmienda 2026-12-21).
- **Estado:** lista para revisión.

## OBJETIVO ORIGINAL

En `/studio/tracking`, el contenedor debe mostrar el mismo rótulo que en Embarques (`FCL 65`, `DDP 64`) en vez de la referencia vieja `DTD-CONSOL-0003`; además, verificar si el Portal del cliente muestra tracking aunque el embarque no esté facturado.

## COMPLETADO

- `lib/studio/tracking-contenedores.ts`: el nombre visible lee el número DTD de `consolidations.notes` («… contenedor DTD #64 …») y reutiliza `tipoDeContenedor`, `prefijoDeContenedor` y `nombreDeContenedor` de Embarques (SDD-0643). Sin número DTD conserva la referencia o el número ISO como antes. `ContenedorCrudo` incorpora `notes` y `EnvioDelItem` incorpora `service`.
- `lib/studio/tracking-contenedores-queries.ts`: las lecturas traen `notes` de `consolidations` y `shipment_service` de `shipments`; el buscador también busca por `notes` (para encontrar por el número DTD del rótulo).
- `app/studio/(app)/tracking/page.tsx`: el nombre visible se usa en la tarjeta, el panel, el mapa, el buscador y `TrackingPlanCard`; la etiqueta corta del mapa toma el número DTD del nombre o de la referencia.
- `lib/studio/embarques-contenedores.ts`: `nombreDeContenedor` acepta `ref` nulo y devuelve «Contenedor sin referencia» si no hay número, ISO ni referencia (misma regla que ya usaba Tracking).
- Pruebas nuevas/actualizadas para `DDP 64`, `FCL 65`, respaldo sin DTD y búsqueda por número DTD.
- Spec 0659 actualizada con la enmienda y su allowlist exacta.

### Verificación del Portal del cliente (lectura de código, sin cambios)

No se consultó producción ni se leyeron filas de negocio/PII:

- `listMyShipments` (`lib/portal/portal-queries.ts:182`) filtra solo por `tenant_id`, `client_markbox` y `deleted_at`; no consulta facturas.
- `getMyShipment` (`lib/portal/portal-queries.ts:217`) hace lo mismo para el detalle.
- `getPortalActivation` (`lib/portal/portal-queries.ts:651`) activa la cuenta si existe `portal_approved_at` o si hay al menos 1 envío no borrado; no depende de facturación.
- La RLS `shipments portal self read` (migración 0416) se basa en `deleted_at`, `client_markbox` y `client_users`/`clients`; no menciona facturas.
- El seguimiento manual (`getPublishedTrackingPlanForShipment`, `lib/studio/tracking-manual-queries.ts`) se activa por envío propio + plan publicado; no depende de facturas.
- Condiciones para que el cliente vea las fechas: cuenta del Portal activada, envío no borrado con su Shipping Mark, plan del contenedor `published = true` y envío al menos en `shipped` (`estimarSeguimientoManual` devuelve null antes del zarpe).
- `TRACKING_EN_CONSTRUCCION` sigue en `true` (`lib/portal/tracking-en-construccion.ts`): muestra el aviso «seguimiento en construcción», pero no bloquea envíos ni fechas.
- Conclusión de código: la facturación no es un candado para que el cliente vea su envío ni el tracking. Falta confirmarlo con datos reales, lo que requiere autorización de lectura de producción.

## VALIDACIÓN

- **PASÓ** `pnpm exec vitest run` focal: 5 archivos, **79 pruebas** (`tracking-contenedores.test.ts`, `almacen-cn-contenedores.test.ts`, `embarques-contenedores.test.ts`, `tracking-por-contenedor.test.tsx`, `ocultar-nombres-cn.test.tsx`), código final.
- **PASÓ** `pnpm exec vitest run` del Portal: 3 archivos, **25 pruebas** (`portal-queries-principal-scope.test.ts`, `seguimiento.test.ts`, `seguimiento-manual.test.ts`).
- **PASÓ** `pnpm exec eslint` focal sobre todos los archivos modificados.
- **PASÓ** `node node_modules/eslint/bin/eslint.js .`: 0 errores, 57 warnings preexistentes.
- **PASÓ** `tsc --noEmit`: exit 0.
- **PASÓ** `node scripts/check-rsc-boundary.mjs` (2230 módulos), `check-feature-constants.mjs`, `validate-component-registry.mjs`.
- **PASÓ** `node scripts/check-numbering.mjs` (sin números repetidos), `build-docs-index.mjs --check` (703 specs sincronizadas), `build-governance-capsule.mjs --check` (29 políticas, cápsula vigente).
- **NO EJECUTADO (completo)** `pnpm verify`: el paso `harness` PASÓ (432 pass, 5 skip, 0 fail); el gate se detuvo por saturación del equipo (otros procesos de verify del entorno al 100% de CPU), no por una falla del código. No llegó a los pasos restantes. Los pasos posteriores se corrieron por separado (arriba); quedan **NO EJECUTADOS**: Vitest completo, SQL, schema-rebuild, e2e y build de producción.
- **NO EJECUTADO** `pnpm sdd:next`: falla en este entorno por una ruta de worktree registrada que ya no existe (`C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3`). No se creó spec nueva; se usó la SDD-0659 existente.
- **NO EJECUTADO** operaciones de push, PR, merge, despliegue o lectura de producción.

## REVISIÓN INDEPENDIENTE (PR #936)

- El buscador de Tracking ahora calcula el rótulo DDP/FCL/Contenedor también para los contenedores que no están cargados en la pantalla (p. ej. entregados viejos): lee sus ítems y servicios con `filasDeTipoDeContenedor`, sin quitar la búsqueda por `notes`, `ref` ni `container_no`.
- `etiquetaCortaDelMapa` se movió a `lib/studio/tracking-contenedores.ts` para cubrirla con pruebas deterministas, junto con `nombreDeContenedor` sin número, ISO ni ref.
- Pruebas nuevas: fallback del buscador por Shipping Mark y por número DTD en notas para un contenedor entregado fuera de pantalla, etiqueta corta del mapa, `filasDeTipoDeContenedor` y `nombreDeContenedor` sin ref.

## ACTUALIZACIONES (SDD-0738)

- Versión `2026.12.22.2` en `docs/actualizaciones/2026-12-22.json`, con enlace a `/studio/tracking` y a la PR #936. La versión `2026.12.22.1` quedó intacta.

## COMMITS

- `789529c32` — `fix(studio): SDD-0659 — Tracking muestra el rótulo del contenedor como Embarques` (código, pruebas y enmienda de spec).
- Commit que contiene este documento — handoff final.

## PR / BRANCH

- Rama local `codex/tracking-rotulo-contenedor-1221` en `C:\Users\hailu\Desktop\Developer\DTD-worktrees\tracking-rotulo-contenedor-1221`; sin publicar. Base `origin/main` `6b5731f97`.

## PENDIENTES DE ESTA TAREA

- Revisión independiente y publicación de la rama/PR cuando Sam o el Director lo autoricen.
- Confirmar en producción, con autorización de lectura, que los dos contenedores en camino muestran `FCL 65` y `DDP 64` y que el plan del contenedor está publicado para los clientes.
- Completar `pnpm verify` (Vitest completo, SQL, schema, e2e y build) en un entorno sin la saturación actual, si se exige el cierre canónico completo.

## FUERA DE ALCANCE DETECTADO

- La privacidad preexistente de `container_code` en Soporte/Reclamos (documentada en SDD-0721) no se tocó.
- Naviera conserva su propia referencia `DTD-CONSOL-NNNN` en sus textos; el pedido es para `/studio/tracking`.
- **Residual no bloqueante:** la búsqueda por `notes` usa `ilike` y puede dar falsos positivos si el texto buscar aparece en notas de otros contenedores.
- **Residual no bloqueante:** en usuarios CN sin Shipping Mark, la llave de cliente puede colapsar varios clientes bajo el mismo nombre vacío; no se amplió el alcance para corregirlo.

## HANDOFF AL DIRECTOR

Revisar el diff de la rama local, autorizar publicación si corresponde y coordinar la verificación en producción del Portal. Ownership liberado al cerrar la escritura; worktree y rama se conservan.
