# Handoff — gobernanza de cambios triviales y vía rápida del CI

- Fecha: 2026-12-21 · Owner: Worker Orca `task_611e2683dd2f` (sesión `orca_session_id:82bf3d4a-60d8-4967-a187-956a7280bc70`).
- Worktree: `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\permit` · Rama: `codex/via-rapida-gobernanza-ci`.
- Base: `origin/main` `fe5837bf0` (merge de la #917).
- SDD: no aplica. Es gobernanza, harness y CI, no comportamiento del Studio.
- Autorización: implementar cambios, commits, publicar la rama y abrir PR; sin merge, ruleset, timers, publicación ni despliegue.
- Estado de la tarea: lista-para-revisión (PR abierta, checks pendientes al redactar).

## OBJETIVO ORIGINAL

Aplicar las recomendaciones del diagnóstico autorizadas por Sam: AGENTS corto con excepción de cambios web
triviales; reglas duplicadas coherentes; hook local con validación focal; vía rápida real en
`.github/workflows/quality.yml` fail-closed; paralelizar unitarios; pruebas de contrato actualizadas.

## COMPLETADO

- `AGENTS.md`: reescrito como guía corta (seguridad/secretos/PII, frontera público↔ERP, protección de main,
  DB/migraciones, pruebas, publicación, SDD/handoff y excepción de triviales con exclusiones explícitas).
- `docs/engineering/project-rules.md`, `docs/runbooks/codex-engineering.md`,
  `.agents/skills/worker/SKILL.md`, `.agents/skills/director/SKILL.md` y
  `docs/governance/AGENT-BRIEF.md`: excepción de triviales y validación proporcional; controles conservados.
- `scripts/cambio-local.mjs` + `scripts/validacion-focal.mjs` + `scripts/harness-verify-hook.mjs`: el hook
  `Stop` clasifica el árbol con `carril.mjs`; trivial → validación focal (ESLint focal, typecheck si hay TS,
  `docs:check` si toca specs, Vitest relacionado); sensible/dudoso → `pnpm verify` completo.
- `scripts/ci-via-rapida.mjs`, `scripts/ci-pruebas-relacionadas.mjs`, `scripts/verificar-needs.mjs` y
  `.github/workflows/quality.yml`: job `clasificar` usando `scripts/carril.mjs` de `HEAD^1` (fail-closed),
  vía rápida con gates comunes + pruebas relacionadas, suite completa en 3 shards (`--shard=N/3`), job
  requerido «Calidad local sin secretos» como agregador que corre siempre fuera de borrador y valida los
  `needs` reales.
- Pruebas nuevas: `scripts/tests/ci-via-rapida.node.mjs`, `scripts/tests/ci-pruebas-relacionadas.node.mjs`,
  `scripts/tests/verificar-needs.node.mjs`, `scripts/tests/cambio-local-via-rapida.node.mjs`; actualizadas
  `scripts/tests/harness-verify-hook.node.mjs` y `scripts/__tests__/ci-workflow-contract.test.mjs`.

## VALIDACIÓN

- `pnpm harness:test`: PASÓ (452 tests, 447 pass, 5 skipped del entorno, 0 fail; 81,9 s).
- `pnpm test scripts/__tests__/ci-workflow-contract.test.mjs scripts/__tests__/governance-capsule.test.ts`:
  PASÓ (140 tests; 3,4 s de pared con arranque).
- `pnpm lint`: PASÓ (0 errores, 57 warnings preexistentes; 194,3 s).
- `pnpm typecheck`: PASÓ (`prune-next-types` + `tsc --noEmit`).
- `node scripts/check-build.mjs`: PASÓ (220,2 s; warnings preexistentes de Turbopack y avisos de entorno sin Supabase).
- `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check`, `pnpm components:check`, `pnpm skills:check`:
  PASÓ.
- `node scripts/check-rsc-boundary.mjs`, `node scripts/check-pending-migration-symbols.mjs`,
  `node scripts/check-feature-constants.mjs`, `pnpm edge:check`: PASÓ.
- `node scripts/validacion-focal.mjs docs/README.md`: PASÓ (`docs:check`).
- `git diff --check`: PASÓ.
- CI hosted de la PR #922 (cabeza `3624ef021`, modo `completo`): **PASÓ** en ~11 min de pared.
  `clasificar` 13 s; `calidad_base` 4 m 24 s; `unitarios` shards 1/3 6 m 13 s, 2/3 9 m 52 s,
  3/3 10 m 53 s; `harness` 6 m 23 s; `relacionadas` skipped como corresponde en completo;
  `Calidad local sin secretos` (agregador) 16 s y `success`.

## CORRECCIONES DE REVISIÓN INDEPENDIENTE (2026-12-21)

- Integridad de scripts de apoyo: `ci-via-rapida.mjs`, `ci-pruebas-relacionadas.mjs`
  y `verificar-needs.mjs` ahora se extraen de `HEAD^1` a `$RUNNER_TEMP` y se ejecutan
  desde ahí; solo si la base aún no los tiene se usa la copia de la PR como bootstrap
  (igual que `carril.mjs`). El agregador usa `fetch-depth: 2`. Contrato actualizado con
  casos de mutación que rechazan ejecutar esos scripts desde la PR o quitar la extracción.
- `scripts/carril.mjs` amplía `facturacion-pagos-montos` con descuento, impuesto,
  comisión (con o sin acento), recargo, total y presupuesto, con pruebas propias.
- `scripts/ci-via-rapida.mjs`: los textos (incluidos diccionarios i18n JSON) ahora
  también activan `construir=true`; el build ya no se omite en ese caso.
- Validación de esta ronda: `node --test scripts/tests/carril.node.mjs
  scripts/tests/ci-via-rapida.node.mjs scripts/tests/harness-verify-hook.node.mjs`
  PASÓ (211 tests); `pnpm test scripts/__tests__/ci-workflow-contract.test.mjs`
  PASÓ (145 tests); lint focal de archivos modificados y `pnpm harness:test` PASS.

## PENDIENTES DE ESTA TAREA

- Revisar checks hosted de la PR y la revisión independiente (carril con revisión previa: toca gobernanza/CI).
- La vía rápida hosted no se puede ejercitar en esta PR porque el clasificador de la base (`HEAD^1`) marca
  `.github/` como revisión previa; queda validada localmente por pruebas de contrato y scripts. Se verificará
  en una PR trivial posterior una vez integrada esta.

## FUERA DE ALCANCE DETECTADO

- No se tocó ruleset, branch protection, timers, vigilante, publicación automática, VPS ni despliegue.
- No se redujo la corrida de `push` a `main`: el árbol del merge no garantiza ser el mismo SHA validado en la
  PR, así que se dejó fail-closed en suite completa.
- `scripts/buscar-voseo.mjs` reporta 2 apariciones preexistentes en
  `lib/studio/chatwoot/bot/conocimiento/reglas-duras.ts` (fuera del alcance).
