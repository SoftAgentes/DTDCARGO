# PR #28 — combinación local y validación de SDD-0440

- Fecha: 2026-09-06.
- Task ID: `pr28-e2e-harness-validation-20260906`.
- Owner / sesión: Worker `01a073a6-f21d-7483-9b74-4d9f3464c295`.
- Director: `01a073cc-1278-7422-81da-9f85c2fff047`.
- Worktree: `C:/Users/AKX generator/Desktop/Developer/DTD-worktrees/pr28-e2e-harness-validation-20260906`.
- Rama: `codex/pr28-e2e-harness-validation-20260906`.
- Base revalidada: `74bb52ab9677f96908cc032a15f2364ab9d94716` (`origin/main`).
- Dependencia #29 corregida: `17d58fe44f641c7af7ee6e874b5b56a96fb8f427` (producto `1e31b9a3`), revisión independiente favorable.
- Fuente #28: https://github.com/hailuwaycom-sketch/DTDCARGO/pull/28, HEAD `80eea11e88120f0fb6a074a67c733e6bd19c6e59`, revalidado con GitHub y fetch.
- SDD existente: `docs/specs/0440-e2e-harness-general-determinista/spec.md`; sin reservar ni asignar número nuevo.
- Estado: validación local terminada; listo para revisión del Director. SDD en progreso por los 168 E2E hospedados pendientes.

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
este nuevo árbol tiene owner propio durante la escritura.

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
  con `VITEST_MAX_WORKERS=4`, sin omitir SQL/schema y con E2E general omitido
  explícitamente por falta de Supabase efímero. Ledger no se consulta sin llaves.
- Evidencia externa:
  `C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/`.
  Conserva sondas previas, focal rojo/verde, colección y luego verify por SHA.

## Resultado final de la validación local

SHA de código medido y revisado: `b08116f80bc0400653906fa880334ae8086ba292`.
El commit que contiene este cierre cambia únicamente este handoff y el estado
descriptivo de SDD-0440; no cambia código, tests, migraciones ni lockfile.

`pnpm verify` corrió una vez, sin reintentar pasos, desde
`2026-09-06T04:35:41.932Z` hasta `2026-09-06T04:59:03.574Z` (UTC), exit 0.
Resultado: **14/16 pasos ejecutados y sin fallos; dos pasos no medidos**.
No equivale a un cierre verde completo ni a aceptación de E2E hospedados.

| Comprobación | Resultado observado |
|---|---|
| harness | PASÓ: 12/12, sin skips |
| lint | PASÓ: 0 errores, 8 warnings en archivos ajenos al cambio |
| rsc-boundary | PASÓ: 1.586 módulos, sin cruces server→client de valores |
| typecheck | PASÓ |
| edge-functions | PASÓ: cuatro entradas con Deno local 2.9.6 |
| test | PASÓ: 6.216/6.216 en 501 archivos; 570,57 s; cuatro workers |
| docs:check | PASÓ |
| numbering | PASÓ: 311 specs y 399 migraciones; excepciones históricas reconocidas |
| feature-constants | PASÓ: cinco banderas |
| components:check | PASÓ: cinco fuentes y agregado reproducible |
| governance:check | PASÓ: 28 políticas aprobadas |
| migrations-applied | NO EJECUTADO: sin URL/llave de servicio; ledger remoto no consultado |
| sql-tests | PASÓ: 140/140 contratos en PostgreSQL desechable, incluido 0448 |
| schema-rebuild | PASÓ: 381 aplicadas + 18 solo-ledger; aislamiento en 219 tablas y dos tenants |
| e2e | NO EJECUTADO: omisión explícitamente autorizada por falta de Supabase efímero |
| build | PASÓ: Next.js 16.2.11, prerender y postbuild Norte |

La colección E2E de 168 casos es inventario, no 168 ejecuciones exitosas. No se
traslada a esta combinación la cobertura E2E previa de #24. No se usaron
credenciales de producto ni se creó un cliente Supabase real en las regresiones
del guard. El build restauró `tsconfig.json` y eliminó su salida exclusiva;
al terminar, Git estaba limpio, `.next-verify` ausente y ambos contenedores
`dtd_sqltest_0d64201e` / `dtd_rebuild_0d64201e` ausentes. Slot pesado liberado.

## Revisión independiente de #28

Informe favorable sobre blobs de `b08116f8`, recibido y leído:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/director-goal-20260905/pr28-independent-review.md`.
El auditor verificó por separado 48 combinaciones de workers, 25 casos de guard,
23 entradas inválidas del seed que no crearon cliente, tres aliases negativos,
las diez columnas y 12 abortos de postcondición. También reprodujo causalmente
los dos hallazgos sobre `80eea11e` y su corrección sobre `b08116f8`, y confirmó
la colección 168 y concurrencia 8/1/4, con WebKit Windows limitado a uno.
Estas sondas independientes no se suman al total Vitest ni sustituyen E2E.

Observación opcional del auditor: coerciones `Number(null/""/false)` pueden
representar cero, pero no encontró una ruta real bajo columnas numeric NOT NULL
y el contrato vigente. No la clasificó P1/P2; Director indicó no modificarla
en esta unidad. No se amplió scope ni se reinició verify por esa observación.

## Evidencia y trazabilidad

Directorio externo exclusivo:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/`.

- `verify-runner.cjs`: comando, SHA, aislamiento, cuatro workers y variables
  sensibles retiradas del entorno hijo. `verify.log` y `verify-result.json`:
  salida íntegra, tiempos y exit code.
- `pre-verify-evidence.json`: hashes SHA-256 del código, tests, seed, 0448 y
  lockfile del SHA evaluado, más resultados focales original/rojo/verde.
- `focal-original.json`, `focal-red.json`, `focal-green.json`: 23/23 original,
  14 regresiones fallidas de 44 antes del fix y 44/44 después.
- `collection-{local,ci,override}.json`, sus logs y `collection-summary.json`:
  168 casos/14 archivos, 56 por proyecto; config workers 8/1/4.
- `offline-probes.json` y su script conservan la revisión anterior al arreglo;
  sus resultados no se presentan como evidencia del código corregido.
- `ephemeral-execution-plan.md`: plan concreto preparado, pendiente de autorización.
- `closure-manifest.json`: recibo externo final con SHA de cierre, hashes de
  evidencias, igualdad del código medido y estado Git/ownership comprobado.

| Artefacto | SHA-256 |
|---|---|
| verify.log | `7eaabc65dbc68431be264348613b0e5ea4f444324be83fe9632b1dc9c3dc83ef` |
| verify-result.json | `6bb761be36d236e89b7a0778465a5bee95b0b573f09a4b801cae9407ef0300df` |
| ephemeral-execution-plan.md | `380f0add0a327bac6b032f25181625c5da459abc12c0707f90120f75daa32bc5` |
| revisión independiente #28 | `0bcb28bba407711b3118e7aa9c3f29f00ae741448d89ebfb378c02310d7a6fd1` |
| revisión independiente #29 | `a557dd75bd4a981fb0b35c74e33357f5af55fa971ffce96ed29706cb89aa8ce0` |

## Cierre Worker

- **OBJETIVO ORIGINAL:** combinar #29 corregida y #28 sobre main revalidado,
  revisar sus contratos y ejecutar la validación local autorizada.
- **COMPLETADO:** combinación y conflicto semántico del índice resueltos; dos
  correcciones autorizadas con regresiones causales; revisión independiente de
  ambas unidades favorable; validación local sin fallos y plan efímero preparado.
- **VALIDACIÓN:** SHA `b08116f80bc0400653906fa880334ae8086ba292`; 14/16 pasos
  de verify ejecutados, sin fallos. Ledger remoto y E2E general NO EJECUTADOS.
  Resultado detallado arriba; cierre documental sin cambios del código medido.
- **COMMITS:** `3f9ea13d` incorpora #29 corregida; `fe90f9a0` incorpora #28 y
  regenera el índice; `b08116f8` corrige concurrencia/guard con pruebas;
  commit que contiene este documento registra el cierre local, sin código nuevo.
- **PR / BRANCH:** #28 sigue OPEN con HEAD publicado `80eea11e`; esta rama local
  es `codex/pr28-e2e-harness-validation-20260906`, sobre base `74bb52ab`.
  Worktree al inicio del documento. GitHub/ls-remote revalidados: main `74bb52ab`,
  #28 `80eea11e`, #29 publicada `4af6aac1`. No push, main ni ramas ajenas modificados.
- **PENDIENTES DE ESTA TAREA:** revisión del cierre por Director y ejecución de
  los 168 E2E con DB/Auth/PostgREST efímeros autorizados; SDD sigue en progreso.
  El plan propone un solo branch `e2e-sdd0440-pr28-b08116f8`, sin datos/Storage
  de producción, ventana de hasta dos horas y owner explícito. Requiere permiso
  para recurso/costo, seed y destrucción exacta; no es un recurso creado ni TTL
  configurado. App y seed deben usar el mismo branch. Teardown verifier solo
  comprueba: no borra. Aplicación 0448 y ledger son condiciones de release aparte.
- **FUERA DE ALCANCE DETECTADO:** ocho warnings de lint preexistentes y aviso
  pnpm sobre `onlyBuiltDependencies`; no impiden esta validación. La observación
  opcional de coerción numérica fue evaluada y no se amplió scope. Ninguna
  corrección de #24/#30/#31, publicación, limpieza ni operación Cloud realizada.
- **HANDOFF AL DIRECTOR:** revisar este cierre y el recibo externo final;
  conservar #29 corregida como dependencia indivisible. Los nueve paths del
  alcance son la diferencia propia frente a `17d58fe4`; los cuatro archivos
  importados de #29 permanecen intactos. #30/#31 no se integraron. Compartir
  SHA final antes de que otra sesión consuma; revalidar base antes de integrar.
  Slot de verify liberado; claim se libera tras el commit documental y su
  ausencia se verifica en `closure-manifest.json`. Rama/worktree y evidencias
  quedan preservados; no hay respaldo remoto nuevo de estos commits.
