# SDD-0686 fase 4 · foco de Próximo arribo

- Owner/sesión: f517d47e-f709-4011-9ccb-ee420b81677e.
- Task: task_aea69e4a922a; Dispatch: ctx_a888ea7173e7.
- Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0686-foco-arribo.
- Rama: SoftAgentes/rebrand-0686-foco-arribo; base origin/main fc36b40c58c2094f47f3d22f6b11c84ee67c6c23.
- Objetivo: anillo exterior legible en claro y oscuro sin modificar acento interior, navegación ni paleta.
- Permisos: cambio mínimo local, prueba focal, spec y handoff; commit selectivo sin push/PR/merge/producción.
- Aceptación: contraste ≥3:1 del foco sobre papel, interior ≥4,5:1 sobre navy; Tab con muestras ficticias y capturas; conservar contratos de #780.
- Dependencias: turno pesado reservado después del verify de SDD-0713; no detener procesos ajenos.
- Estado: corrección focal verificada; gate general rojo con diagnóstico, sin publicación.

## Gobernanza previa

VIS-01 §3 y A11Y-01 §2–4: aplica acción para foco y contraste ≥3:1 sobre fondo exterior; acento interior conserva decisión B de SDD-0686 y contrato #780. Sin cambio de comportamiento Studio, datos, permisos, navegación o componentes nuevos; allowlist de este corte en spec. Norte leído CLAUDE → HANDOFF → CHANGELOG; prevalece enmienda SDD-0686 sobre ejemplos históricos.

## OBJETIVO ORIGINAL

Corregir exclusivamente el foco exterior de Próximo arribo, desde origin/main, con muestras ficticias y commit local.

## COMPLETADO

Una sustitución en PortalDashboardNorte.tsx: `focus-visible:ring-[var(--hero-accent)]` → `focus-visible:ring-[var(--color-accion)]`. Offset papel, anillo 2 px y separación 2 px conservados; ningún cambio de navegación, paleta o interior.

## VALIDACIÓN

- PASÓ: guard, base igual a origin/main y claim propio antes de editar.
- PASÓ: 17/17 pruebas focales (`PortalDashboardNorte.test.tsx` y `color-accion-fase3b-portal-contract.test.ts`, maxWorkers=1, 12,97 s). Incluye cobertura previa #780, AA del acento interior y nueva regresión de Tab/nombre/destino/tokens separados. Esta prueba DOM no mide píxeles: se complementa con Chromium.
- PASÓ: SSR del componente real con datos ficticios, CSS real de globals.css compilado por Tailwind/PostCSS, Chromium headless 1100×800. Tab real, no `.focus()`, en cuatro combinaciones (claro/oscuro × antes/después); `focused=true`, `:focus-visible=true`, box-shadow efectivo de 2+2 px y href idéntico. Antes se reconstruye sustituyendo solo la clase del anillo en el markup, equivalente a la base; no se cambia el archivo de producto.
- Evidencia: `docs/specs/0686-rebrand-color-accion-azul/assets/foco-arribo/` contiene cuatro capturas de página y estilos efectivos JSON. El campo `interior` del JSON corresponde al contenedor interno, no al rótulo; `accent` es el token interior efectivo y el rótulo se conserva en la prueba y las capturas.
- Contraste WCAG calculado con luminancia sRGB: foco claro antes #7faaf0 / #fbfaf7 = **2,258:1 (FALLA)**; después #1f4fa8 / #fbfaf7 = **7,337:1 (PASA)**. Oscuro antes #9bbdf4 / #0b1428 = **9,589:1**; después #7faaf0 / #0b1428 = **7,783:1**, ambos PASAN. Interior sin cambio, peor extremo del gradiente: claro **5,527:1**, oscuro **5,412:1** (AA).
- UI-CHECK inline, conforme a `.claude/commands/ui-check.md`: **0 hallazgos nuevos; OK para commit**. Solo token aprobado, estados hover y focus existentes, sin cambios de spacing, jerarquía, copy o geometría; anillo visible en las capturas. Fuentes de Next y shell completo no se cargan en este fixture: la evidencia no equivale a prueba de portal autenticado ni aceptación humana.
- PASÓ: lint focal de ambos TSX, sin hallazgos; RSC boundary (2117 módulos) y typecheck global.
- `pnpm verify`: FALLÓ (exit 1), una sola corrida oficial con sus reintentos automáticos, turno reservado después de SDD-0713. Build PASÓ; harness, RSC, tipos, Edge, docs, numeración, componentes, gobernanza y 320 contratos SQL con rollback PASARON. Ledger de producción NO MEDIDO por falta de credenciales: no se solicitaron ni copiaron.
- Vitest general: primer intento 1369 archivos / 22063 pruebas aprobadas, 6 pruebas fallidas, 45 omitidas, 11 errores de arranque del pool; reintento 1373 archivos / 22408 pruebas aprobadas, 17 fallidas, 45 omitidas, 4 errores del pool. No es cobertura total ni verde.
- PASÓ diagnóstico posterior serial: 10 suites, **215 pruebas aprobadas / 1 omitida**, 240,90 s. Omisión preexistente `crm-carga-kommo.migration.test.ts:266`: PGOPTIONS se omite en Windows porque `stat` de Git Bash no reconoce 0600 en NTFS. Mismos tests originales; proceso con `VITEST_MAX_WORKERS=2`, `--no-file-parallelism` y Git Bash al inicio de PATH. Incluyó TransportistasPanel, correo-comprobacion, solo-superadmin-crea-admin, crm-carga-kommo, oficina-paso3b, kpi-cifra-en-tinta, color-accion-fase2-g8, seo-auditoria-json-ld, entorno-prueba-scripts y migraciones. Sin modificar tests, timeouts ni configuración del repo.
- Primer lint global falló por plugin react-hooks al incluir scripts temporales CJS de QA bajo `.tmp`; se movieron fuera del worktree sin modificar configuración. **Lint general posterior PASÓ (exit 0)**; lint focal ya pasó. Causa del primer fallo introducida por el scratch de esta sesión, corregida al retirarlo; no es un fallo ajeno del producto.
- Schema-rebuild FALLÓ tras 519 migraciones: `0552_registro_portal_por_link.sql:628`, columna `au.last_sign_in_at` inexistente. El stub `supabase/tests/_supabase-platform-stubs.sql:36–43` no declara la columna que consulta la migración en línea 615. Stub, migración y corredor sin diff contra base; no se repara dentro de este corte.
- E2E general: intento 1: 234 aprobados, 20 omitidos, 7 flaky, 3 fallidos; reintento: 238 aprobados, 20 omitidos, 3 flaky, 3 fallidos. Los tres fallidos finales son `ficha-chat.spec.ts:36` en los tres perfiles: regex espera `frame-ancestors https?...`, pero recibe `frame-ancestors 'self' https://chat.dtdcargo.com`. `next.config.ts:429` incluye explícitamente `'self'`; test y configuración sin diff contra base. No se cambia CSP ni este test ajeno. Todo E2E corrió con Supabase sintético deny-only.
- Control histórico reportado por coordinador: CI Linux SUCCESS 45458864413 sobre base fc36b40c5; contexto, no sustituto del diagnóstico Windows ni de CI futuro de esta rama.

## COMMITS

Commit local selectivo de esta entrega; SHA consultable con `git log -1 SoftAgentes/rebrand-0686-foco-arribo` y comunicado al Director al cerrar.

## PR / BRANCH

SoftAgentes/rebrand-0686-foco-arribo. Sin push, PR, merge ni despliegue.

## PENDIENTES DE ESTA TAREA

Ningún cambio adicional de producto pendiente de este corte. Gate general requiere atención del Director sobre schema-rebuild y matcher CSP; no se declara verde ni terminada toda la SDD. CI de la futura cabeza, revisión independiente, push/PR/integración y aceptación humana quedan fuera del permiso de este encargo.

## FUERA DE ALCANCE DETECTADO

No se modifica el piloto Tracking ni se cierra el rebrand completo. No se accede a producción.

Los rojos de las 10 suites observadas desaparecen en ejecución serial con Git Bash. En el entorno original `bash` resuelve a WindowsApps y reporta Linux; incluso `--version` devolvió ETIMEDOUT en un control de 5 s. El lanzador de Kommo había devuelto 127 en lugar de 2 y las dos suites bash agotaron 600 s. Los inventarios agotaron 20 s y hubo fallos al iniciar forks: evidencia compatible con congestión del pool y diferencia de shell; no se eleva a regla ni se modifica configuración global. Las aserciones de Oficina (esperaba bloqueo, recibió enviado en dobles) y Transportistas (mensaje no encontrado) también pasaron en serial. Schema-rebuild y matcher CSP quedan como pendientes ajenos reproducibles en código de base, separados de este anillo.

## HANDOFF AL DIRECTOR

Impacto documental: spec 0686 actualizada con allowlist y aceptación exclusiva del corte; este handoff guarda mediciones y límites. No se cambian políticas canónicas, Norte ni reglas globales.

Logs completos locales archivados en `C:/Users/AKXGEN~1/AppData/Local/Temp/dtd-foco-0686/evidencia/`: `verify.log`, `diagnostico-serial.log`, `lint-general.log`, `lint-focal.log` y `foco-tests.log`. Las capturas y JSON están en Git bajo la spec; no dependen de ese archivo temporal. Scratch retirado del worktree; diff revisado y `git diff --check` PASÓ. Claim propio comprobado antes del commit, se libera tras cerrar la escritura; worktree se conserva para revisión y no se elimina.

Nota de aprendizaje en `dtd-cerebro/buzon/2026-11-24-codex-foco-exterior-arribo.md`, sin commit ni push, para publicación posterior por Director respetando el encargo sin push.
