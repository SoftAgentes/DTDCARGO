# Handoff 0721 — Seguimiento manual por contenedor

- **Owner / sesión:** Worker `traking` · `ses_d9ae8a7f5ffek6f1G0lBqkn9dh`
- **Worktree / rama:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\traking` · `SoftAgentes/traking`
- **SDD:** `docs/specs/0721-seguimiento-manual-contenedor/spec.md`
- **Base:** `origin/main` fusionado en `a0c764085`; head actual `ce8776706`.
- **Estado:** PR abierta y validada en staging; pendiente de OK literal para migración en producción, merge y publicación.

## Objetivo

Implementar el registro manual de seguimiento por contenedor/consolidado: fechas de salida y llegada, días de tránsito, aduana, almacén y distribución; edición por cualquier empleado activo del Studio; historial de cambios; y visualización segura del cliente en su Portal sin número de contenedor, sello, buque, viaje, BL, booking, naviera ni datos de otros clientes.

## Hecho en esta tarea

- Migración `0598_consolidation_tracking_plans.sql`: tablas `consolidation_tracking_plans` y `consolidation_tracking_plan_history`, RLS por tenant, bitácora append-only y sin semillas de contenedores ni publicación automática.
- Lógica pura `lib/studio/tracking-manual.ts`: validación, valores predeterminados, suma de fechas calendario y cálculo de hitos.
- Consultas `lib/studio/tracking-manual-queries.ts`: lectura por consolidado, lectura del plan publicado para un envío propio y guardado con bitácora.
- Acción `app/studio/(app)/naviera/tracking-plan-actions.ts`: cualquier empleado activo del tenant puede guardar; no hay permiso de cliente.
- Pantalla `TrackingPlanCard` en Naviera y en Tracking: configura salida, llegada estimada o tránsito, aduana, almacén y distribución, vista previa, aviso de fechas vencidas y publicación selectiva para clientes.
- Portal: usa la planificación manual cuando está publicada; deja de pasar `naviera` y `live` al componente cliente; elimina la tarjeta de buque/contenedor/BL; oculta buque/contenedor en portada, card de próxima salida y agrupado de envíos; conserva solo fechas, ruta operativa y referencias propias del cliente.

## Validación ejecutada

- `pnpm test` focalizado (21 pruebas en 5 archivos) y corridas focalizadas previas de portal/naviera/tracking (62 pruebas en 10 archivos): PASÓ. La corrida amplia por carpetas de portal/studio fue detenida por timeout y no se cuenta como evidencia.
- `pnpm exec eslint` sobre los archivos modificados: PASÓ, sin errores ni advertencias.
- `pnpm typecheck`: PASÓ, sin errores.
- `pnpm docs:check`, `pnpm governance:check`, `pnpm components:check`, `pnpm sdd:check`: PASÓ.
- `pnpm build`: PASÓ (compilación y generación de páginas completas; avisos de variables `NEXT_PUBLIC_SUPABASE_*` ausentes durante la generación estática, sin fallo de build).
- `pnpm verify` completo: NO EJECUTADO antes del corte de tiempo de esta sesión.
- Pruebas SQL en Postgres efímero: NO EJECUTADO en esta sesión.
- Producción: NO consultada ni modificada.

## Publicación y ensayo en prueba

- PR abierta: `https://github.com/SoftAgentes/DTDCARGO/pull/912` (rama publicada `SoftAgentes/traking`, head `ce8776706`).
- `origin/main` fusionado en la rama; `main` ya ocupaba SDD-0720 y migraciones 0576-0597, por eso la SDD es `0721` y la migración `0598_consolidation_tracking_plans`.
- Imagen final de prueba del head `ce8776706`: workflow `build-image-prueba` PASÓ (`prueba-sha-ce877670600cf5554c2874efcdd68781b8954bc9`) y se desplegó en `dtd-cargo-staging`; web sana. El smoke del script deja 404/403 por la puerta de red; verificado directo contra el origen del VPS (IP 217.216.54.70): `/` 200 con clave, `/studio/login` 200 con clave, `/portal` 307 y `auth/v1/health` 401 sin apikey.
- Migración `0598_consolidation_tracking_plans` aplicada en staging: lectura previa PASS, apply COMMIT y verificación PASS; md5 del blob `98c92aa9c3ee684fd2791b633c0c0bd1`, 4736 bytes, md5 de `aplicar.sql` staging `e2fb1fd256d8a91c0d54268f19f4265d`; evidencia `/srv/ops/evidencias/apply-0598-dtd-cargo-staging-20261221T064313Z`.
- Lectura previa de producción (solo lectura) con el paquete del head actual: PASÓ; md5 de `aplicar.sql` producción `bbdf953e5fd79ee357d5edf5fc72fcb8`; evidencia `/srv/ops/evidencias/previa-0598-dtd-cargo-20261221T070848Z`. El paquete está en `C:\Users\hailu\AppData\Local\Temp\opencode\prod-0598`.
- CI de la PR: `Contratos SQL en Postgres desechable` PASÓ; `Carril (informativo)` PASÓ; `Calidad local sin secretos` seguía en ejecución al corte. Los tests focalizados posteriores al merge pasaron (29 pruebas / 5 archivos).
- La prueba de privacidad del Portal y de la lógica del plan está cubierta por los tests focalizados y el HTTP de staging; no se creó un usuario cliente real para un smoke manual adicional.

## Pendientes de esta tarea

- Revisión independiente / carril de integración y merge (no ejecutados por este Worker).
- Aplicar la migración `0598` en producción exige OK literal de Sam nombrando `0598_consolidation_tracking_plans` y el servidor; no se aplicó.
- Configurar y publicar el DTD #64 desde la pantalla con ETA 25/12/2026 después de que la migración y la app estén en producción.
- Publicación web no se presume.

## Fuera de alcance detectado

- Conexión automática con navieras o SeaRates.
- Confirmación automática de arribo, aduana, almacén o entrega.
- Avisos automáticos por correo/push/WhatsApp para el nuevo plan manual.
- Cambios en el calendario de próximas salidas más allá de ocultar el nombre del buque al cliente.
