# PR #28 — combinación local y validación de SDD-0440

- Fecha: 2026-09-06.
- Task ID: `pr28-e2e-harness-validation-20260906`.
- Owner / sesión: Worker `01a073a6-f21d-7483-9b74-4d9f3464c295`.
- Director: `01a073cc-1278-7422-81da-9f85c2fff047`.
- Worktree: `C:/Users/AKX generator/Desktop/Developer/DTD-worktrees/pr28-e2e-harness-validation-20260906`.
- Rama: `codex/pr28-e2e-harness-validation-20260906`.
- Base revalidada: `74bb52ab9677f96908cc032a15f2364ab9d94716` (`origin/main`).
- Dependencia #29 corregida: `17d58fe44f641c7af7ee6e874b5b56a96fb8f427` (producto `1e31b9a3`), pendiente de auditor independiente.
- Fuente #28: https://github.com/hailuwaycom-sketch/DTDCARGO/pull/28, HEAD `80eea11e88120f0fb6a074a67c733e6bd19c6e59`, revalidado con GitHub y fetch.
- SDD existente: `docs/specs/0440-e2e-harness-general-determinista/spec.md`; sin reservar ni asignar número nuevo.
- Estado: en-progreso; guard y claim adquiridos antes de cambios.

## Objetivo y aceptación

Combinar main → #29 corregida → #28 en un árbol nuevo y validar la unidad
localmente. Revisar concurrencia real de Playwright, rechazo de producción,
ref mismatch y aliases en guards, mapper/seed de diez parámetros y dependencia
de 0448. Ejecutar suites focales actuales, docs/numeración/TypeScript y
`pnpm verify` cuando el entorno local lo permita. Coleccionar E2E sin iniciar
la suite general sin Supabase; no convertir un requisito ausente en verde.
Entregar SHA, allowlist, evidencia y plan de entorno efímero pendiente de permiso.

## Alcance exacto

- `docs/specs/0440-e2e-harness-general-determinista/spec.md`
- `docs/specs/README.md` (regenerado semánticamente)
- `e2e/README.md`
- `playwright.config.ts`
- `scripts/__tests__/playwright-config.test.ts`
- `scripts/__tests__/sdd-0168-fixture.test.ts`
- `scripts/e2e/sdd-0168-fixture.ts`
- `scripts/seed-e2e.ts`
- `.agents/handoffs/pr28-e2e-harness-validation-20260906.md`

Archivos #29 importados por merge, sin editarlos. No tocar los árboles #29/#24
ni ramas publicadas. Resolver el índice generado conservando las specs de ambas
ramas; no elegir una copia completa que borre registros.

## Autorización y dependencias

Autorizados: nuevo worktree, merges/commits locales selectivos, dependencias con
lockfile congelado y comprobaciones locales. No push, integración en main,
producción, creación de recursos Cloud, costos ni seed remoto. No inventar
credenciales, debilitar guards ni introducir otro modo local. Si el auditor #29
pide cambios, coordinar la incorporación y revalidar; no publicar ni declarar
aceptación completa antes de su resultado. Claim de los árboles previos liberado;
este nuevo árbol tiene owner propio. Siguiente paso: merges, revisión e instalación.

## Ampliación acotada autorizada durante la revisión

Director autorizó corregir dos hallazgos dentro de los paths ya asignados:
normalizar `E2E_ENVIRONMENT_KIND` de forma consistente con el guard (espacios
no deben activar ocho workers) y restringir el guard preexistente al origen
HTTPS canónico exacto `https://<ref>.supabase.co`, con slash raíz opcional.
Sin userinfo, puertos explícitos, paths, query/hash ni dominios alternativos.
Regresiones puras rojo/verde y espía del entrypoint real del seed deben demostrar
que un entorno inválido no llega a crear cliente ni enviar credenciales.
Datos sintéticos exclusivamente en pruebas offline; ningún cliente/red real.

El auditor independiente #29 informó revisión favorable sobre `17d58fe4` /
producto `1e31b9a3`, con diez escenarios propios PostgreSQL 17.11 y cinco abortos
atómicos. Evidencia del Director:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/director-goal-20260905/pr29-independent-review.md`.
Condiciones pendientes de release: ejecutor transaccional único y preflight de
metadatos autorizados. Autocommit con nulos puede dejar la RPC ausente;
DROP/CREATE reemplaza owner/ACL personalizados y el CHECK homónimo más estricto.
Otros constraints se conservan. No asumir ausencia de personalizaciones de prod.
Archivos #29 permanecen sin editar en esta unidad.

## Combinación y comprobaciones previas a verify

- Merge #29: `3f9ea13d14a782460e7970fd27c66a482b8a73cd`.
- Merge #28: `fe90f9a06116e9d7d0ce6dce0b06f5fb9128de9a`; único conflicto en
  índice generado, resuelto con `node scripts/build-docs-index.mjs` (311 specs).
- Instalación `pnpm install --frozen-lockfile` completada: 813 paquetes desde
  caché, sin descargar ni cambiar lockfile; node_modules propio, no junction.
- Focal original: 23/23. Regresiones nuevas sobre original: 14 fallos de 44,
  incluyendo el seed intentando crear cliente hacia el host ajeno (espía;
  ninguna solicitud real). Mismo test tras corregir: 44/44.
- CLI `playwright test --list --reporter=json`: 168 casos/14 archivos,
  56 por proyecto. Config efectivo local=8 workers, CI=1, override=4.
  Es colección, no ejecución E2E. Windows/WebKit se limita a uno en el config.
- Sin `.env` local, variables Supabase/E2E en el entorno ni dev server del árbol;
  Docker 29.7.2 disponible; Deno 2.9.6 local. Director asignó el slot de verify
  con `VITEST_MAX_WORKERS=2`, sin omitir SQL/schema y con E2E general omitido
  explícitamente por falta de Supabase efímero. Ledger no se consulta sin llaves.
- Evidencia externa:
  `C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/`.
  Conserva sondas previas, focal rojo/verde, colección y luego verify por SHA.
