# Handoff 0720 — Seguimiento manual por contenedor

- **Owner / sesión:** Worker `traking` · `ses_d9ae8a7f5ffek6f1G0lBqkn9dh`
- **Worktree / rama:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\traking` · `SoftAgentes/traking`
- **SDD:** `docs/specs/0720-seguimiento-manual-contenedor/spec.md`
- **Base:** `884b55288`
- **Estado:** implementación local en curso; sin publicar ni fusionar.

## Objetivo

Implementar el registro manual de seguimiento por contenedor/consolidado: fechas de salida y llegada, días de tránsito, aduana, almacén y distribución; edición por cualquier empleado activo del Studio; historial de cambios; y visualización segura del cliente en su Portal sin número de contenedor, sello, buque, viaje, BL, booking, naviera ni datos de otros clientes.

## Hecho en esta tarea

- Migración `0576_consolidation_tracking_plans.sql`: tablas `consolidation_tracking_plans` y `consolidation_tracking_plan_history`, RLS por tenant, bitácora append-only y sin semillas de contenedores ni publicación automática.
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

## Pendientes de esta tarea

- Revisión independiente / carril de integración.
- Aplicar la migración `0576` solo con OK nominal de Sam y runbook de producción.
- Configurar y publicar el DTD #64 desde la pantalla con ETA 25/12/2026 cuando Operaciones confirme sus datos reales.
- Verificar en prueba que un cliente ve el plan y que no recibe identificadores internos en el payload.
- Autorización de publicación de rama/PR y posterior publicación web no se presumen.

## Fuera de alcance detectado

- Conexión automática con navieras o SeaRates.
- Confirmación automática de arribo, aduana, almacén o entrega.
- Avisos automáticos por correo/push/WhatsApp para el nuevo plan manual.
- Cambios en el calendario de próximas salidas más allá de ocultar el nombre del buque al cliente.
