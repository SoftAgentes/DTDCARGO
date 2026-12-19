# Constructor: CSV con centavos

- Owner/sesión: codex-centavos-20261217.
- Fecha: 2026-12-17.
- Rama: `codex/reportes-centavos-20261217`; worktree aislado del mismo slug en el contenedor `DTD-worktrees`.
- Base: `origin/main` observado en `6ba68dcf276efd4786714b4344bb95594b623642`.
- Objetivo: conservar centavos en la columna monetaria del CSV del Constructor.
- SDD: `docs/specs/0052-reportes-analytics/spec.md`, corrección acotada del contrato de exportación.
- Estado: lista para revisión local; validación canónica pendiente en rama combinada.
- Permisos: implementación y commits locales; sin publicación de rama/PR, merge, DB ni producción.
- Dependencias: ninguna; Director cubre memoria compartida y validación conjunta posterior.
- Alcance: helper `builder-types.ts`, sus pruebas, SDD e informe presente. No editar ReportesClient ni páginas.
- Aceptación: exportación de 10,49/40,51 conserva valores; suma/promedio monetario a dos decimales, cero conocido numérico, nulos vacíos, completitud y conteos preservados; auditoría de CSV fijos.
- Gobernanza: cumplimiento del SDD y allowlist; no aplica componente/visual/permisos ni captura de datos (fixtures sintéticos).

## Validación

- PASÓ: ejecución directa del helper real con Node sobre fixtures sintéticos. Reproducción previa: 10,49 salía `10`, 40,51 salía `41`; después salen `10.49`/`40.51`.
- PASÓ: 12 aserciones nativas adicionales (montos, suma `51.00`, promedio `25.50`, parciales, nulos, conteos y promedio físico).
- PASÓ: CSV ficticio generado fuera del repo, UTF-8 BOM, releído y comprobado con asserts; reproduce fixtures de `builder.test.ts` (sin datos de negocio).
- PASÓ: `node scripts/build-docs-index.mjs --check`, `node scripts/build-governance-capsule.mjs --check`, `node scripts/check-numbering.mjs` y `git diff --check`.
- PASÓ: instalación con lockfile congelado (817 paquetes; sin cambios al lockfile).
- FALLÓ primer arranque Vitest: timeout de forks, cero tests ejecutados. Reintento adaptado PASÓ con `node node_modules/vitest/vitest.mjs run lib/studio/reports/__tests__/builder.test.ts lib/studio/reports/__tests__/export-csv.test.ts --pool=threads --maxWorkers=1`: 81 pruebas, 2 archivos.
- PASÓ: `node node_modules/eslint/bin/eslint.js lib/studio/reports/builder-types.ts lib/studio/reports/__tests__/builder.test.ts` y `node scripts/validate-component-registry.mjs` (13 fuentes; cero rutas rotas). El intento inicial de componentes durante instalación no tenía `ajv`; se repitió después con resultado correcto.
- NO EJECUTADO hasta conclusión: `tsc --noEmit` se inició y permaneció activo sin emitir errores; Director indicó detener solo ese proceso propio verificado y reservar el typecheck definitivo a la rama combinada. No cuenta como PASÓ.
- NO EJECUTADO: `pnpm verify` completo, reservado expresamente por Director a rama combinada; este handoff no equivale a cierre canónico del producto. No se ejecutaron build ni navegador en esta tarea.
- Revisión independiente de la rama integrada (2026-12-19): detectó que `lib/studio/export/__tests__/csv-numero-de-maquina.test.ts:369` todavía esperaba `[1234568]`. Se actualizó la expectativa a `[GRANDE]` (`1234567.89`), se amplió la allowlist de SDD-0052 y se ejecutó la suite: PASÓ 9/9 (el caso conserva la comprobación de número de máquina y ancho de filas).

## Auditoría CSV fijos

`lib/studio/reports/export-csv.ts` no contiene `Math.round`, `toFixed` ni redondeos en su serialización. `rowsToCsv` pasa valores numéricos crudos a `csvCell`; sus vistas operacionales/comerciales/contables/mixtas conservan cifras recibidas. No se detectó el mismo síntoma en ese exportador. Su suite existente pasó para verificar regresiones por compartir `csvCell`; no se cambia su contrato ni los agregadores.

## Impacto documental

Actualizar contrato CSV en SDD-0052 y evidencia en este handoff. La preservación histórica de enteros de SDD-0572 queda como decisión fechada de aquella entrega; esta corrección la sustituye solo para la columna monetaria del Constructor.

## Pendientes de esta tarea

Typecheck y verify de la combinación, revisión independiente e integración por Director. La entrega de esta rama comprende commits locales; sin PR ni publicación.

## FUERA DE ALCANCE DETECTADO

Primer arranque de Vitest con forks agotó timeout sin iniciar tests; resuelto para la evidencia focal usando threads y un worker. No se modifica tooling global.

## Handoff al Director

Código, pruebas y contrato listos para incorporación local. Commit de esta entrega: el que contiene este archivo. Solo cuatro rutas de allowlist; sin datos reales, secretos ni rutas privadas en el contenido. Mantener revisión de montos antes de integrar/publicar; no se autoriza producción con este handoff.
