# Handoff 0721 — Seguimiento manual por contenedor

- **Owner / sesión actual:** Worker de integración PR #912 · `ses_d683c3f3effeAw12Y10aULvHTM`.
- **Owner / sesión de implementación:** Worker `traking` · `ses_d9ae8a7f5ffek6f1G0lBqkn9dh`.
- **Worktree / rama actual:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\pr-912-traking` · `codex/pr-912-integracion`, publicación autorizada a `SoftAgentes/traking`.
- **Worktree / rama de implementación:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\traking` · `SoftAgentes/traking` (no usado por esta integración).
- **SDD:** `docs/specs/0721-seguimiento-manual-contenedor/spec.md`.
- **Base:** `origin/main` `fd52c040d4c3b74c961ddc5efe895b3d903eb98e` incorporado por merge; cabeza remota inicial `cab12c64b09ac349258468b8dd8b506097745749`.
- **Estado:** cambios de integración implementados y validados localmente; publicación/CI y revisión se siguen en PR #912. Producción y aplicación de 0599 quedan pendientes.

## Encargo de integración del Director (2026-12-21)

- **Objetivo:** dejar la PR #912 lista para revisión e integración por el Director, sin fusionarla ni desplegarla.
- **Aceptación:** conservar el trabajo de SDD-0721 y las migraciones selladas de `main`; renumerar el seguimiento manual a `0599_consolidation_tracking_plans`; corregir la causa del run `50749843880`; ejecutar las pruebas focales y los gates indicados; comentar la PR y registrar evidencia.
- **Alcance:** migración y referencias de SDD-0721, contrato RBAC anti-drift y pruebas directamente asociadas, esperas/sellos de migraciones afectados por la incorporación de `main`, este handoff y la spec.
- **Dependencias:** `0598_catalogo_productos_servicios` ya existe en `main` y está aplicada en producción según la verificación del Director; `0576_soporte_casos_puente` quedó cerrada por PR #913. Ninguna se reabre ni se renumera.
- **Permisos:** commits selectivos y push fast-forward de `HEAD` a `SoftAgentes/traking` autorizados; comentario en PR #912 autorizado. No merge, no auto-merge, no producción, no aplicación de migraciones y no despliegue.

## Objetivo

Implementar el registro manual de seguimiento por contenedor/consolidado: fechas de salida y llegada, días de tránsito, aduana, almacén y distribución; edición por cualquier empleado activo del Studio; historial de cambios; y visualización segura del cliente en su Portal sin número de contenedor, sello, buque, viaje, BL, booking, naviera ni datos de otros clientes.

## Hecho en esta tarea

- Migración `0599_consolidation_tracking_plans.sql`: tablas `consolidation_tracking_plans` y `consolidation_tracking_plan_history`, RLS por tenant, bitácora append-only y sin semillas de contenedores ni publicación automática. En la integración se renumeró desde 0598 porque `main` ya incorporó y aplicó `0598_catalogo_productos_servicios`; la migración aplicada no se renumeró.
- Lógica pura `lib/studio/tracking-manual.ts`: validación, valores predeterminados, suma de fechas calendario y cálculo de hitos.
- Consultas `lib/studio/tracking-manual-queries.ts`: lectura por consolidado, lectura del plan publicado para un envío propio y guardado con bitácora.
- Acción `app/studio/(app)/naviera/tracking-plan-actions.ts`: cualquier empleado activo del tenant puede guardar; no hay permiso de cliente.
- Pantalla `TrackingPlanCard` en Naviera y en Tracking: configura salida, llegada estimada o tránsito, aduana, almacén y distribución, vista previa, aviso de fechas vencidas y publicación selectiva para clientes.
- Portal: usa la planificación manual cuando está publicada; deja de pasar `naviera` y `live` al componente cliente; elimina la tarjeta de buque/contenedor/BL; oculta buque/contenedor en portada, card de próxima salida y agrupado de envíos; conserva solo fechas, ruta operativa y referencias propias del cliente.

## Validación ejecutada en la implementación original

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
- `origin/main` fusionado en la rama durante implementación e integración. La SDD es `0721`; la migración de seguimiento quedó en `0599_consolidation_tracking_plans` después de que `main` ocupara 0598 con el catálogo de productos y servicios.
- Imagen final de prueba del head `ce8776706`: workflow `build-image-prueba` PASÓ (`prueba-sha-ce877670600cf5554c2874efcdd68781b8954bc9`) y se desplegó en `dtd-cargo-staging`; web sana. El smoke del script deja 404/403 por la puerta de red; verificado directo contra el origen del VPS (IP 217.216.54.70): `/` 200 con clave, `/studio/login` 200 con clave, `/portal` 307 y `auth/v1/health` 401 sin apikey.
- La migración de seguimiento, entonces numerada 0598, fue aplicada en staging: lectura previa PASS, apply COMMIT y verificación PASS; md5 del blob de esa versión `98c92aa9c3ee684fd2791b633c0c0bd1`, 4736 bytes, md5 de `aplicar.sql` staging `e2fb1fd256d8a91c0d54268f19f4265d`; evidencia `/srv/ops/evidencias/apply-0598-dtd-cargo-staging-20261221T064313Z`. La renumeración posterior a 0599 y el ajuste de sus dos comentarios cambian el md5 del archivo actual; no se afirma una nueva aplicación en staging ni en producción.
- Lectura previa de producción (solo lectura) con el paquete anterior a la renumeración: PASÓ; md5 de `aplicar.sql` producción `bbdf953e5fd79ee357d5edf5fc72fcb8`; evidencia `/srv/ops/evidencias/previa-0598-dtd-cargo-20261221T070848Z`. El paquete está en `C:\Users\hailu\AppData\Local\Temp\opencode\prod-0598`. No sirve como paquete final de 0599: el Director debe preparar uno nuevo desde la cabeza integrada antes de pedir el OK y aplicar.
- CI anterior de la PR: `Contratos SQL en Postgres desechable` PASÓ; `Carril (informativo)` PASÓ; `Calidad local sin secretos` terminó FALLÓ en el run `50749843880` por el contrato RBAC corregido en esta integración.
- La prueba de privacidad del Portal y de la lógica del plan está cubierta por los tests focalizados y el HTTP de staging; no se creó un usuario cliente real para un smoke manual adicional.

## Integración PR #912

- Se incorporó `origin/main` `fd52c040d4c3b74c961ddc5efe895b3d903eb98e` por merge `c00aa3b96ae5c4ef6b53cc7770890271e067b25f`, sin conflictos y sin rebase ni force push.
- El run `50749843880` falló por tres aserciones de `lib/studio/rbac-actions-guard.test.ts`: la nueva acción no tenía un guard reconocido y los inventarios de archivos/acciones no la registraban. La acción ya usa `getStudioAccess` antes de tocar datos de negocio; se documentó la excepción porque Sam autorizó a cualquier empleado activo y se agregó una prueba que mide el rechazo sin membresía y el acceso de los siete roles dentro del tenant. No se añadió deuda ni se relajó el contrato.
- Se renumeró el archivo a `0599_consolidation_tracking_plans.sql` y se actualizaron baseline, declaración de degradación, prueba, spec, comentarios SQL y este handoff. El SQL ejecutable no cambió; solo cambiaron los dos comentarios de cabecera con el número. Archivo actual: md5 `0b8b7aff22023558c953be602d45a5bb`, SHA-256 `468b0ff3be903914cca468b652c85e7d1ffd43d220c427d54d7c3b2f514b0f74`, 4736 bytes.
- `0576_soporte_casos_puente` conserva el sello traído por PR #913. `0598_catalogo_productos_servicios` conserva nombre, SQL y espera de `main`; su cierre ya tiene commit y PR separada #914, todavía no fusionada al hacer esta validación.

## OBJETIVO ORIGINAL

Dejar PR #912 actualizada con `main`, sin choque de migraciones y con la causa del CI rojo corregida, validada y publicada para que el Director complete la revisión e integración. No fusionar ni desplegar desde este Worker.

## COMPLETADO

- Merge de `main` conservando el producto de SDD-0721 y las 0576/0598 de `main`.
- Migración de seguimiento renumerada a 0599 con todas sus referencias vigentes actualizadas.
- Contrato RBAC corregido con excepción defendida y nueve pruebas nuevas de comportamiento de acceso.
- Spec y handoff actualizados con identidad del archivo, evidencia de CI y pendientes de producción.

## VALIDACIÓN

- **PASÓ** `pnpm exec vitest run` focal de acción RBAC, contrato anti-drift, migración/lógica de seguimiento, tarjeta y Portal: 6 archivos, 563 pruebas.
- **PASÓ** `pnpm exec tsc --noEmit`: código 0, sin diagnósticos.
- **PASÓ** `pnpm exec eslint` focal de la prueba de acción, prueba de migración y contrato RBAC.
- **PASÓ** `node scripts/migrations-lock.mjs`: 571 selladas, mayor 0597, 0 nuevas sin sellar; esperas 0598 del catálogo y 0599 de seguimiento. Historia comparada contra `fd52c040d4c3`.
- **PASÓ** `node scripts/check-pending-migration-symbols.mjs`: 0 ROJO y 2 AMARILLO declarados. El AMARILLO adicional es 0598 del catálogo, cuyo cierre está en PR #914; después de incorporar esa PR a `main` debe quedar solo el AMARILLO de 0599.
- **PASÓ** `node scripts/build-docs-index.mjs --check`: 702 specs sincronizadas.
- **PASÓ** `node scripts/check-numbering.mjs`: sin números repetidos; conserva avisos históricos ya aplicados.
- **PASÓ** `git diff --check`.
- **NO EJECUTADO** `pnpm verify` completo: el encargo pidió cierre focal y el CI alojado ejecuta la suite completa sobre la cabeza publicada; no se cuenta como verde local.
- **NO EJECUTADO** SQL ni operaciones en producción o staging durante esta integración. La aplicación previa en staging corresponde a la versión histórica 0598 documentada arriba.
- **NO EJECUTADO** CI alojado de la nueva cabeza al momento de escribir este documento; debe verificarse después del push.

## COMMITS

- `c00aa3b96ae5c4ef6b53cc7770890271e067b25f`: merge de `origin/main` en la rama de integración.
- Commit que contiene este documento: renumeración 0599, reparación del contrato RBAC, pruebas y cierre documental. El SHA final se publica en PR #912 y en el reporte al Director.

## PR / BRANCH

- PR #912: `https://github.com/SoftAgentes/DTDCARGO/pull/912`.
- Rama local `codex/pr-912-integracion`; destino remoto autorizado `SoftAgentes/traking`; base `main`.
- Worktree conservado: `C:\Users\hailu\Desktop\Developer\DTD-worktrees\pr-912-traking`.

## PENDIENTES DE ESTA TAREA

- Incorporar el cierre de PR #914 cuando entre a `main` y repetir el gate de símbolos para dejar únicamente el AMARILLO de 0599; no se duplicó ese trabajo dentro de #912.
- Publicar la cabeza, comentar la PR y comprobar el CI alojado de la cabeza exacta. Revisión independiente APPROVED y merge corresponden al Director; no se activó auto-merge.
- Preparar un paquete nuevo de `0599_consolidation_tracking_plans` desde la cabeza integrada y hacer la lectura previa de producción. Aplicarla sigue requiriendo OK nominal de Sam nombrando 0599 y el servidor; el Director pedirá ese OK por separado.
- Después de aplicar la migración y publicar la app, configurar y publicar el DTD #64 desde la pantalla con ETA 25/12/2026. La publicación web es otra operación del Director.

## FUERA DE ALCANCE DETECTADO

- Conexión automática con navieras o SeaRates.
- Confirmación automática de arribo, aduana, almacén o entrega.
- Avisos automáticos por correo/push/WhatsApp para el nuevo plan manual.
- Cambios en el calendario de próximas salidas más allá de ocultar el nombre del buque al cliente.
- El título actual de PR #912 menciona SDD-0720 aunque la spec y el contenido son SDD-0721; se deja constancia para corrección del Director sin ampliar este cambio.

## HANDOFF AL DIRECTOR

Integrar primero el cierre independiente de 0598 (#914) y actualizar #912 si `main` avanza. Exigir CI verde y revisión independiente sobre la cabeza exacta antes de fusionar. Preparar y revisar el paquete de 0599; no aplicarla sin el OK nominal de Sam. No se fusionó ni desplegó nada desde este Worker. El ownership se libera al terminar la escritura; el worktree y la rama se conservan.
