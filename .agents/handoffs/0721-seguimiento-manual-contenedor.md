# Handoff 0721 — Seguimiento manual por contenedor

- **Owner / sesión actual:** Worker de integración PR #912 · `ses_d67b631b9ffeov7g9mLw5nBZkY` (retoma por encargo del Director a `ses_d683c3f3effeAw12Y10aULvHTM`).
- **Owner / sesión de implementación:** Worker `traking` · `ses_d9ae8a7f5ffek6f1G0lBqkn9dh`.
- **Worktree / rama actual:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\pr-912-traking` · `codex/pr-912-integracion`, publicación autorizada a `SoftAgentes/traking`.
- **Worktree / rama de implementación:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\traking` · `SoftAgentes/traking` (no usado por esta integración).
- **SDD:** `docs/specs/0721-seguimiento-manual-contenedor/spec.md`.
- **Base:** `origin/main` `65c9d5a27ce5235d28a1326e9cd3c7628cf4c6b5` incorporado por merge `9a00b663d1f87527b2d930ef40087066aaad778f`; cabeza que originó los CHANGES REQUESTED: `02f44e92c0552baa1ab1407871b51eca6d308a90`.
- **Estado:** revisión independiente APPROVED y CI verde sobre `58585e40f`; 0599 aplicada y verificada en producción; espera retirada y sellada. Fusión y publicación web quedan a cargo del Director.

## Encargo de integración del Director (2026-12-21)

- **Objetivo:** dejar la PR #912 lista para revisión e integración por el Director, sin fusionarla ni desplegarla.
- **Aceptación:** conservar el trabajo de SDD-0721 y las migraciones selladas de `main`; renumerar el seguimiento manual a `0599_consolidation_tracking_plans`; corregir la causa del run `50749843880`; ejecutar las pruebas focales y los gates indicados; comentar la PR y registrar evidencia.
- **Alcance:** migración y referencias de SDD-0721, contrato RBAC anti-drift y pruebas directamente asociadas, esperas/sellos de migraciones afectados por la incorporación de `main`, este handoff y la spec.
- **Dependencias:** `0598_catalogo_productos_servicios` ya existe en `main` y está aplicada en producción según la verificación del Director; `0576_soporte_casos_puente` quedó cerrada por PR #913. Ninguna se reabre ni se renumera.
- **Permisos:** commits selectivos y push fast-forward de `HEAD` a `SoftAgentes/traking` autorizados; comentario en PR #912 autorizado. No merge, no auto-merge, no producción, no aplicación de migraciones y no despliegue.

## Corrección de revisión independiente (2026-12-21)

- **Cabeza revisada:** `02f44e92c0552baa1ab1407871b51eca6d308a90` · CHANGES REQUESTED.
- **Base nueva:** `origin/main` `a94318820812904fa1ad001c851b71099bb31c37`, incorporada por merge `415e86911d6f2043db75cb1dd68876a87f2f1d1b`.
- **Objetivo:** cerrar la escritura cruzada entre tenants, garantizar autor y bitácora en una sola transacción y acotar la lectura del plan publicado por el tenant del consolidado.
- **Alcance:** 0599, consultas/guardado de seguimiento, pruebas PostgreSQL y TypeScript asociadas, spec y handoff. El hallazgo preexistente de `container_code` en Soporte/Reclamos queda documentado como fuera de alcance; no se reescribe ese módulo.
- **Permisos:** corrección, pruebas, commits selectivos, comentario y push fast-forward a `SoftAgentes/traking`; no merge ni aplicación de 0599 en producción.

## Objetivo

Implementar el registro manual de seguimiento por contenedor/consolidado: fechas de salida y llegada, días de tránsito, aduana, almacén y distribución; edición por cualquier empleado activo del Studio; historial de cambios; y visualización segura del cliente en su Portal sin número de contenedor, sello, buque, viaje, BL, booking, naviera ni datos de otros clientes.

## Hecho en esta tarea

- Migración `0599_consolidation_tracking_plans.sql`: tablas `consolidation_tracking_plans` y `consolidation_tracking_plan_history`, RLS por tenant, bitácora append-only y sin semillas de contenedores ni publicación automática. En la integración se renumeró desde 0598 porque `main` ya incorporó y aplicó `0598_catalogo_productos_servicios`; la migración aplicada no se renumeró.
- Lógica pura `lib/studio/tracking-manual.ts`: validación, valores predeterminados, suma de fechas calendario y cálculo de hitos.
- Consultas `lib/studio/tracking-manual-queries.ts`: lectura por consolidado, lectura del plan publicado para un envío propio acotada por el tenant real del consolidado y guardado mediante RPC transaccional con bitácora.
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

Corregir los CHANGES REQUESTED sobre `02f44e92c`: cerrar la escritura cruzada entre tenants, garantizar autores y bitácora, acotar la lectura publicada por tenant e incorporar `main` actualizado. Documentar, sin reescribir Soporte/Reclamos, el hallazgo preexistente de privacidad fuera de las pantallas de seguimiento.

## COMPLETADO

- Merge de `origin/main` `a94318820812904fa1ad001c851b71099bb31c37` (`415e86911d6f2043db75cb1dd68876a87f2f1d1b`), sin conflictos ni rebase.
- Retoma del diff sin commit del Worker anterior, preservado íntegro durante la actualización. Merge posterior de `origin/main` `65c9d5a27ce5235d28a1326e9cd3c7628cf4c6b5` (`9a00b663d1f87527b2d930ef40087066aaad778f`), que ya incluye #914 y el cierre de 0598; `pendingBelowCutoff` conserva únicamente la espera de 0599 y el lock registra 572 migraciones selladas.
- 0599 incorpora `consolidation_tracking_same_tenant` en plan e historial usando `public.consolidation_in_tenant`: una consolidación inexistente, borrada o de otro tenant se rechaza con `42501`.
- Nueva RPC `save_consolidation_tracking_plan`: deriva autor con `auth.uid()` y tenant de una membresía activa, bloquea el consolidado y escribe plan + `previous`/`next` en una transacción. No acepta tenant, autor ni snapshots del navegador.
- `authenticated` conserva solo `SELECT` en ambas tablas. Se revocaron `INSERT`, `UPDATE` y `DELETE` directos, incluido el `DELETE` innecesario señalado por la revisión. La RPC es la única escritura para empleados; las policies de historia de escritura se retiraron.
- `saveTrackingPlanRow` dejó de hacer `upsert` + insert de historia por separado. Un fallo devuelve error explícito y PostgreSQL revierte la edición si la historia falla; la UI ya no puede presentar ese caso como guardado auditado.
- `getPublishedTrackingPlanForShipment` lee el tenant desde `consolidations` y lo agrega al filtro del plan publicado.
- Pruebas PGlite de escritura cruzada en ambas tablas, bloqueo de escritura directa/suplantación, RPC cross-tenant, autor de sesión, membresía desactivada y rollback al fallar la bitácora. Pruebas TypeScript del filtro de tenant y del error explícito de la RPC.
- Spec actualizada con la frontera SQL/RPC y el alcance de privacidad limitado a detalle de envío, portada, próxima salida y agrupado.
- SQL corregido: md5 `af56b2b94a3500a137a580adae262e02`, SHA-256 `78d8e65b5b8bc412186f123b5c2d706f5efc5a2e3c5a6f0026685bf17b1abf2b`, **10875 bytes**. Sustituye la huella anterior `0b8b7aff…` / 4736 bytes.
- La espera `0599_consolidation_tracking_plans` permanece declarada con migrate-first y OK nominal; la declaración de degradación ahora incluye la tabla y la RPC, sin una degradación falsa de «plan guardado sin bitácora».

## VALIDACIÓN

- **PASÓ** `pnpm exec vitest run` focal: 7 archivos, **568 pruebas**, incluidas las pruebas PGlite de same-tenant y rollback, consultas, acción, lógica, tarjeta, Portal y contrato RBAC.
- **PASÓ** `pnpm exec tsc --noEmit`: código 0, sin diagnósticos.
- **PASÓ** `pnpm exec eslint` focal de acción, consultas y pruebas modificadas.
- **PASÓ** `node scripts/migrations-lock.mjs`: 572 selladas (mayor 0598), una sola espera sin sellar (`0599_consolidation_tracking_plans`), 0 nuevas sin sellar; historia comparada contra `65c9d5a27`.
- **PASÓ** `node scripts/check-pending-migration-symbols.mjs`: 0 ROJO y 1 AMARILLO declarado; la espera de 0599 cubre tabla y RPC con evidencia vigente.
- **PASÓ** `node scripts/build-docs-index.mjs --check`: 702 specs sincronizadas.
- **PASÓ** `node scripts/check-numbering.mjs`: sin números repetidos; conserva avisos históricos ya aplicados.
- **PASÓ** `pnpm exec vitest run scripts/__tests__/spec-migration-refs.test.ts`: 5 pruebas.
- **PASÓ** `git diff --check`.
- **FALLÓ** `pnpm verify` por timeout del wrapper a los 600 s (exit 143) durante el Vitest completo, no por una aserción roja. Antes del corte pasaron harness (432 pruebas, 5 SKIP declarados), lint completo (0 errores, 57 warnings preexistentes), RSC, typecheck y cuatro Edge Functions; los pasos posteriores no corrieron dentro de ese wrapper.
- **FALLÓ** `pnpm test` completo separado: después de más de 20 minutos mostraba seis archivos con fallos ajenos a SDD-0721 (`oficina-paso3b`, `correo-comprobacion`, `solo-superadmin-crea-admin`, `causacion-compra`, `infra/ops/tests/migraciones` y `crm-carga-kommo`). Se detuvo únicamente ese árbol de prueba para no prolongar una corrida ya roja; no se cuenta como cobertura completa ni como fallo de las pruebas focales.
- **PASÓ** `pnpm build`: compilación, TypeScript y 166 páginas estáticas completados. Conserva avisos por variables públicas Supabase ausentes durante la generación y cuatro advertencias Turbopack de `chatwoot/analisis-superficie.ts`, sin fallo de build.
- **NO EJECUTADO** operaciones SQL en producción o staging durante esta corrección. PGlite sí ejecutó la 0599 real de forma local y desechable.
- **NO EJECUTADO** CI alojado de la nueva cabeza al momento de escribir este documento; debe verificarse después del push.

## COMMITS

- `c00aa3b96ae5c4ef6b53cc7770890271e067b25f` y `02f44e92c0552baa1ab1407871b51eca6d308a90`: primera integración y renumeración.
- `415e86911d6f2043db75cb1dd68876a87f2f1d1b`: merge de `origin/main` `a94318820`.
- `9a00b663d1f87527b2d930ef40087066aaad778f`: merge de `origin/main` `65c9d5a27`, incluido el cierre de 0598 por #914.
- Commit que contiene este documento: corrección de revisión de same-tenant, RPC transaccional, consulta Portal, pruebas y documentación. El SHA final se publica en PR #912 y en el reporte al Director.

## PR / BRANCH

- PR #912: `https://github.com/SoftAgentes/DTDCARGO/pull/912`.
- Rama local `codex/pr-912-integracion`; destino remoto autorizado `SoftAgentes/traking`; base `main`.
- Worktree conservado: `C:\Users\hailu\Desktop\Developer\DTD-worktrees\pr-912-traking`.

## PENDIENTES DE ESTA TAREA

- Obtener CI verde + revisión independiente APPROVED sobre la cabeza exacta publicada antes de que el Director fusione. No se activa auto-merge.
- Preparar un paquete nuevo de `0599_consolidation_tracking_plans` con la huella corregida y repetir la lectura previa de producción. La autorización nominal de Sam para aplicar 0599 ya está registrada, pero la aplicación espera PR aprobada, paquete revisado y ejecución del runbook por el Director.
- Después de aplicar la migración y publicar la app, configurar y publicar el DTD #64 desde la pantalla con ETA 25/12/2026. La publicación web es otra operación del Director.

## FUERA DE ALCANCE DETECTADO

- **Privacidad preexistente en Soporte/Reclamos:** `lib/portal/portal-claims.ts` selecciona `container_code`; `app/portal/(app)/soporte/page.tsx` lo pasa a `app/portal/(app)/reclamos/_components/PortalClaims.tsx` y se serializa al navegador aunque no se pinte. No es una regresión de esta PR. La privacidad de SDD-0721 cubre las pantallas de seguimiento; el Director decidirá si este hallazgo va en otra tarea.
- **Suite global roja fuera de SDD-0721:** el `pnpm test` separado mostró fallos en Oficina, correo de Portal, invitación superadmin, Compras, infraestructura de migraciones y carga Kommo. No se tocaron esos módulos ni se debilitaron sus pruebas; el CI debe confirmar el estado de la cabeza publicada y el Director decide la reparación independiente.
- Conexión automática con navieras o SeaRates.
- Confirmación automática de arribo, aduana, almacén o entrega.
- Avisos automáticos por correo/push/WhatsApp para el nuevo plan manual.
- Cambios en el calendario de próximas salidas más allá de ocultar el nombre del buque al cliente.
- El título de PR #912 mencionaba SDD-0720 aunque la spec y el contenido son SDD-0721; queda constancia para el Director.

## HANDOFF AL DIRECTOR

Revisar la nueva 0599 y sus pruebas reales, exigir CI verde y APPROVED sobre la cabeza final antes de fusionar. Preparar un paquete nuevo y aplicar solo mediante el runbook cuando la PR esté aprobada; la autorización de Sam ya está registrada. No se fusionó, desplegó ni aplicó nada en producción desde este Worker. El ownership se libera al terminar la escritura; worktree y rama se conservan.

## Cierre de la dependencia · 2026-12-21 (Director)

- **Revisión y CI:** la cabeza `58585e40f3db9972e71afafe5ed247b670f6a324` recibió revisión independiente **APPROVED** y CI en verde («Calidad local sin secretos», «Contratos SQL en Postgres desechable» y «Carril (informativo)»). La rama se actualizó después con `origin/main` `84f157edc`.
- **Migración aplicada en producción:** `0599_consolidation_tracking_plans` quedó instalada el 2026-12-21T12:21:18Z con `aplicar-remoto.sh`/`aplicar.sh`, en COMMIT y con su fila del ledger. La verificación encontró una sola fila con MD5 `af56b2b94a3500a137a580adae262e02`, 10875 bytes y los cuerpos vivos de `public.consolidation_tracking_same_tenant` y `public.save_consolidation_tracking_plan` iguales al archivo. Evidencia: `/srv/ops/evidencias/apply-0599-dtd-cargo-20261221T122117Z`. Paquete preparado desde `58585e40f`: blob `31681a9d2f22`, MD5 de `aplicar.sql` `b1dfd1fcb801a8993f00b948ee40188a`.
- **Caché:** PostgREST recibió SIGUSR1 y recargó su schema cache (588 RPCs, incluida la nueva RPC).
- **Cierre del inventario:** la espera de 0599 quedó retirada del baseline y su declaración de degradación eliminada; el sello quedó registrado en `supabase/migrations.lock.json` con SHA-256 `78d8e65b5b8bc412186f123b5c2d706f5efc5a2e3c5a6f0026685bf17b1abf2b`, MD5 `af56b2b94a3500a137a580adae262e02` y 10875 bytes, con `ledger.forma: exacta`. `pendingBelowCutoff` y `degradations` quedaron vacíos; el lock marca **573 selladas** y el gate de símbolos quedó en 0 ROJO · 0 AMARILLO. El SQL no se modificó.
- **Fusión y publicación:** la PR #912 quedó fusionada en `main` como `7313d0d15a94b058e3f5df1d9db2586132b4759b` el 2026-12-21T13:03:44Z. La web quedó publicada con ese SHA el 2026-12-21T13:08:51Z mediante `publicar-web.sh publicar … --aunque-congelado`, con relevo sin corte, prueba rápida **14 PASÓ · 0 FALLÓ** y aviso de Discord entregado. Evidencia: `/srv/ops/evidencias/publicar-web-20261221T130813Z-publicar-7313d0d1`. El contenedor corre `sha-7313d0d15…` y `dtdcargo.com` y `/studio/login` responden 200. La rama `SoftAgentes/traking` quedó borrada tras la fusión.
