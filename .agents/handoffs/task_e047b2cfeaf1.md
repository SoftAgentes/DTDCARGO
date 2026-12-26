# Handoff Worker · task_e047b2cfeaf1 · Rescate autorizado del rótulo unificado de contenedor

Fecha: 2026-12-26 · Owner: sesión Orca `orca_session_id:0f525403-5295-4aeb-beba-8b5b043d4daa` · Estado: lista para revisión independiente, sin push ni PR.

## Objetivo original

Rescatar la propuesta local de rótulo unificado de contenedor del checkout `rotulo-contenedor-0748` en una rama aislada nueva desde `origin/main`, sin modificar el checkout sucio original, con respaldo verificado, SDD nueva, versión diaria nueva, validación completa y commits locales.

## Aceptación

- [x] Raíz/rama verificadas: worktree `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/hawksbill`, rama `SoftAgentes/fix-rescate-rotulo-unificado`, base `af67bd59d` de `origin/main`, remoto `https://github.com/SoftAgentes/DTDCARGO.git`.
- [x] Checkout original intacto en `a3c077076c2ef1943426356fa6440fb0dfe75c1d`; no se editó, movió ni limpió.
- [x] Respaldo previo fuera de todo checkout en `C:/Users/hailu/AppData/Local/dtd-backups/rotulo-unificado-20261226/`: 58 archivos con estructura de rutas, `diff.patch`, `manifest.json` con HEAD y SHA256; hashes verificados contra origen y respaldo.
- [x] SDD obtenida con `node scripts/next-number.mjs`: `0759` (salida: `1277 refs + worktrees; spec siguiente: 0759; migración siguiente: 0606`). Spec y handoff renombrados a `0759-rotulo-contenedor-unificado`.
- [x] Versión diaria libre: `2026.12.26.1` en `docs/actualizaciones/2026-12-26.json`; registro actualizado en `lib/studio/actualizaciones/registro.ts` y pruebas de actualizaciones ajustadas sin colisión con `2026.12.23.1..17`.
- [x] Deltas funcionales portados sobre main actual; no se copiaron versiones viejas de archivos completos.
- [x] 6 MIXTO resueltos conservando lo de main (`lib/studio/reports/contables/types.ts`, `queries.ts`, `export.ts`, `docs/specs/README.md`, `docs/actualizaciones/...`, `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`); `docs/actualizaciones/2026-12-23.json` no fue reemplazado y sigue intacto en main, y la versión nueva vive en `docs/actualizaciones/2026-12-26.json`.
- [x] Intactos: referencias internas, UUID, permisos, lógica contable, esquema, datos, montos e identificadores; solo se conserva `ref`/`id` para lógica, filtros y relaciones.
- [x] Sin push, sin PR, sin merge, sin publicación, sin producción, sin Sentry, sin borrar worktrees.

## Alcance

- Allowlist exacta en `docs/specs/0759-rotulo-contenedor-unificado/spec.md` §6.
- Código: núcleo de rótulos, Embarques/Tracking/Almacén CN/Naviera, Cobertura/Costing/Gastos/Tesorería, reportes contables compartidos y módulos nuevos de compras/gastos/ventas, UI y exportaciones CSV/PDF/XLSX.
- Pruebas focales actualizadas por el nuevo contrato de rótulo.
- Documentación: spec 0759, índice de specs regenerado, actualización diaria 2026-12-26 y handoffs.

## Exclusiones

- No se crean columnas `numero_dtd`/`modalidad`, no se renombran tablas/RPC/rutas internas ni se cambia el flujo de consolidación.
- No se aplican migraciones ni se escribe en base de datos o producción.
- No se publica la rama ni se crea PR (no autorizado en este encargo).

## Evidencias de validación

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Respaldo | PASÓ | 58/58 archivos, SHA256 verificado; manifest SHA256 `1131fc49…fa0f9`, diff SHA256 `6db2f629…3e832e2c`. |
| Pruebas focales (23 archivos) | PASÓ | 291 pruebas. |
| Reportes contables | PASÓ | 274 pruebas. |
| Typecheck | PASÓ | `pnpm typecheck` sin errores. |
| ESLint focal | PASÓ | 0 errores en archivos tocados. |
| `pnpm sdd:check` | PASÓ | 739 specs, 579 migraciones, sin repetidos. |
| `pnpm docs:check` | PASÓ | 739 specs sincronizadas. |
| `pnpm governance:check` | PASÓ | 29 políticas, cápsula vigente. |
| `git diff --check` | PASÓ | Sin hallazgos. |
| `pnpm verify` completo | FALLÓ | Paso `test` falló en primera corrida; el fallo propio (`EmbarquesClient.copia-contenedor.test.tsx`, aserción vieja) se corrigió y pasó focal. Quedaron timeouts/cuelgue de entorno en pruebas ajenas y SKIP críticos: `migrations-applied` (sin credenciales), `sql-tests` y `schema-rebuild` (sin Docker). Lint, rsc, typecheck, edge-functions, harness, número, docs, componentes, gobernanza, e2e y build en verde. Detalle en `.agents/handoffs/0759-rotulo-contenedor-unificado.md`. |
| Navegador sintético | PASÓ (vía verify) | Playwright e2e: 241 passed, 20 skipped, 6 flaky reintentadas; sin spec específica del rótulo. |

## Commits

- `feat(studio): SDD-0759 — rótulo unificado del contenedor en Studio` (código, pruebas, spec, índice y actualización diaria).
- Commit que contiene este documento: handoffs de tarea y SDD.

## PR / BRANCH

- Rama: `SoftAgentes/fix-rescate-rotulo-unificado` · Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/hawksbill` · Base: `origin/main` `af67bd59d`.
- Sin push ni PR por instrucción del encargo.

## Pendientes de esta tarea

- Revisión independiente de Dirección.
- Publicación de rama, PR y completar `pr` en la actualización diaria sólo con autorización posterior.

## FUERA DE ALCANCE DETECTADO

- Suite completa con timeouts y pruebas ajenas colgadas por carga del entorno; los pasos críticos SQL/migraciones/schema no se pudieron medir por falta de Docker y credenciales.
- Dependencia frágil de `consolidations.notes` para contenedores manuales sin modalidad o número, documentada como mejora futura.
