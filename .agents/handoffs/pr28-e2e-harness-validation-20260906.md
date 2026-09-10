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

## Reanudación autorizada: entorno efímero, 2026-09-06 05:13 UTC

Director comunicó autorización de Sam para el branch de pruebas
`e2e-sdd0440-pr28-b08116f8`, ref `vjzlhvhkdxbyrrdwqakg`, ID
`598c717c-e206-49e0-8536-0a9411ab83d5`, creado sin datos/Storage de producción.
Padre `xpfuzqombmjmxvprjgmi` queda fuera de cualquier escritura o lectura de PII.
Claim de esta sesión readquirido. Código de ejecución: HEAD `02b5674f`, cuyo
producto coincide con `b08116f8`; esta actualización durable es documental.

Alcance adicional: preflight de ledger/metadatos exclusivamente en el branch,
0448 exacta si falta, seed sintético y 168 E2E con un worker, misma app/seed ref;
evidencia externa y verificación de teardown. Director elimina el branch solo
después de recibir evidencia. Ventana objetivo: dos horas desde 05:13 UTC.
La 0448 fue remitida una vez con BEGIN/cuerpo exacto/COMMIT mediante
apply_migration dirigido a la ref efímera. Postflight aprobado: ledger
`0448_restore_calculator_settings_0223_history` / `20260906051756`, nueva columna
numeric NOT NULL DEFAULT 9000, CHECK > 0 validado, vieja columna ausente, RPC
diez campos, owner postgres, PUBLIC revocado y service_role por default ACL.
Fixture SDD-0168 ausente; RPC pública devuelve una fila. No se ejecutó el seed.

No existe service_role efímera en el proceso ni herramienta que la entregue.
Director autorizó preparar fuera del repo `start-ephemeral-e2e-secure.ps1`:
ingreso Read-Host -AsSecureString, validación de ref/rol, contraseña sintética
aleatoria en memoria y secretos solo en el entorno del hijo. Sin PAT/cookies ni
credenciales del padre. El launcher requiere revisión del Director antes de
ejecutarse y debe verificar SHA/metadata/esquema antes de pedir el secreto.

Paquete de preparación entregado al Director: `secure-launcher-review.md` y
`secure-launcher-manifest-v1.json` en el directorio externo de evidencia.
Manifest SHA-256 `aeb106a83367b44e9f44d6088d2ede8683c362e357bccf71e052323317e1c06e`.
Nueve pruebas offline pasaron, parser PowerShell sin errores, sintaxis Node
aprobada y preflight sin secreto aprobado contra SHA/claim/0448/Auth/RPC/puerto.
La primera llamada health falló de conexión; el diagnóstico DNS/HTTP y la
segunda comprobación completa pasaron sin desactivar TLS ni permitir redirects.
Falta revisión y reasignación de slot por Director; #33 usa el slot pesado.

Director aprobó desactivar trazas y snapshots DOM para la corrida autenticada;
el preload externo redacta error-context.md antes de persistir, solo dentro del
realpath de artifacts, sin cambiar errores en memoria ni aserciones. El redactor
cubre literal/JSON escapado/una capa URL-encoded y formas conocidas de JWT,
Bearer y cookies; no es un DLP universal. JSON/log conservan fallos y locations.

Auditoría de consumo también entregada: seis árboles propios limpios y sin
claims antes de retomar 28; mis subagentes completed y ningún uso pendiente de
Aci/Ddestino/Bengineering. Ocho instalaciones en diez worktrees: 2.468 symlinks
cada una, cero enlaces externos/rotos/errores. Cero referencias runtime o de
derivados a esos tres árboles en 24/28/29/30/31. No se detectaron procesos con
sus rutas absolutas; esto no prueba cwd implícito de procesos ajenos. 24/28/29
se conservan como unidades pendientes. Director informó cleanup parcial de
Aci fuera de esta tarea; esta sesión no borra ni repara esa carpeta.

Revisión Director de v1 pidió localhost y flags explícitos. V2 entregada con
`BASE_URL=http://localhost:3738`, `NODE_ENV=development`, GA_ID vacío (corta
GA4 y Ads), piloto de adjuntos 0 y rrweb 0; funciones de entorno/restauración
probadas sin mutar padre ni borrar next-env de propiedad no demostrada.
12/12 pruebas offline y nuevo CheckOnly aprobados. Se conserva un timeout
previo UND_ERR_CONNECT_TIMEOUT; ambas IP de DNS respondieron por HTTPS y el
preflight posterior pasó, sin fijar IP ni reintentar seed. Manifest v2:
`dc161b3c97d0083fa290e7e6a3dd3dc8fe0bece9e3e51a5a362aba9786b4c307`.
Código/diff/hash v1 y v2 conservados en evidencia externa. El permiso activo
del launcher sigue ausente; no hubo ingreso de clave ni ejecución autenticada.

## Estado posterior a revisión V2: 2026-09-06 05:59 UTC

Director aprobó V2, repitió sus 12 pruebas offline y asignó el slot pesado tras
finalizar la validación de #33. `director-execution-approval.json` contiene la
autorización para HEAD `02b5674f`, ref `vjzlhvhkdxbyrrdwqakg`, los siete hashes
revisados y vencimiento 07:13 UTC. No se modificaron los archivos aprobados.

La primera ventana (PID 25620) no ejecutó el script por la política local
Restricted; se cerró exclusivamente ese PID con autorización del Director.
La segunda (PID 26888) pasó el preflight con RemoteSigned limitado al proceso,
pero se observó cerrada sin recibo de ejecución. No se conoce la causa y esta
sesión no la cerró. No se cambió la política global ni se usó Bypass.

Sam pidió reabrirla al Director, quien abrió la tercera ventana visible,
PID 9160, a las 05:55:36 UTC. Se verificó el log sanitizado
`interactive-console-reopened-20260906.log`: preflight aprobado y espera de
entrada oculta para la credencial efímera. A las 05:59 UTC no existe
`secure-execution-attempt.json`, no hay proceso hijo de ejecución y no se ha
ejecutado seed ni E2E. No se ha recibido ni inspeccionado ninguna clave.

Claim de esta tarea activo para que el launcher pueda validar su ownership;
HEAD permanece `02b5674f` y solo este handoff está modificado. El seguimiento
único `corte-e2e-sdd-0440` está programado para 06:53 UTC (02:53 Caracas): avisará
al Director si debe cerrar la ventana y gestionar la eliminación del branch
exacto. El límite operativo sigue en 07:13 UTC; el launcher rechaza el inicio
si quedan menos de veinte minutos. El Director conserva la responsabilidad
de eliminar el branch después de recibir evidencia. Este estado no acredita
los 168 E2E ni cierra SDD-0440.

Actualización 06:04 UTC: el Director informó que Sam pidió reabrir de nuevo,
verificó ausencia de intento/hijos ejecutores, cerró PID 9160 y lo sustituyó
por PID 4656. Esta sesión confirmó PID 4656 y conhost 30160 activos, pero tras
cuarenta segundos de observación todavía no existe el nuevo log
`interactive-console-reopened-2-20260906.log` ni recibo de ejecución. No se
afirma que esta ventana haya pasado el preflight o esté lista para la clave.
La discrepancia fue comunicada al Director; no se duplicaron ventanas ni se
inspeccionaron secretos. El Director advirtió al usuario que debe seleccionar
la rama de pruebas antes de tomar la credencial. Seed y E2E siguen sin ejecutar.

Actualización 06:06 UTC: el Director recibió evidencia del timeout
UND_ERR_CONNECT_TIMEOUT antes del prompt de PID 4656, confirmó que ese proceso
ya no existía y reprodujo el fallo en preflight read-only. Después de verificar
TLS health sin credencial, el preflight completo con aprobación pasó. Abrió V2
intacto en PID 32320 a las 06:05:25 UTC. Esta sesión confirmó en
`interactive-console-reopened-3-20260906.log` el preflight aprobado y la espera
de clave oculta para la ref efímera. PID 32320 y conhost 28388 activos; recibo
de ejecución todavía ausente. Se conserva como incidencia de red intermitente,
sin atribuirla al código del harness ni ocultar los intentos fallidos.

Actualización 06:07 UTC: PID 32320 se observó cerrado sin recibo de ejecución.
El Director confirmó por screenshot del usuario la causa: validación local
`Clave vacia o formato invalido`, antes del cliente; no es un rechazo de Auth
de Supabase. Sam pidió reabrir y Director lo reemplazó por PID 27400 a las
06:06:33 UTC. Esta sesión verificó PID 27400/conhost 33996 activos y el log
`interactive-console-reopened-4-20260906.log` con preflight OK y prompt oculto.
El seguimiento corresponde exclusivamente a esta última ventana. Recibo de
ejecución ausente; seed y E2E todavía no iniciados. No se pidió confirmación
adicional ni se abrió otra ventana desde esta tarea.

## Primer intento autenticado y recuperación separada

A las 06:07:03 UTC se creó el primer recibo de intento, PID 15100, en
`hosted-2026-09-06T060703329Z`. Terminó inmediatamente por HTTP 401 en
`/auth/v1/admin/users`, con `seedAttempted:false`, `testsExecuted:false` y sin
residuos generados. No es un fallo de los 168 tests, que no se ejecutaron. El
recibo no contiene tipo/origen de clave ni cuerpo HTTP; no permite atribuir
causa al usuario o confirmar incompatibilidad. No se inspeccionó la clave.

SHA-256 de `secure-execution-attempt.json`:
`6de570586bf09e9d2122adb55e6fb9a47d745601894c2de8c8dc6f4d67109164`.
SHA-256 del `execution-summary.json` de ese intento:
`d4ad365f400dd688c0a4b70305b61e8708a97ad26c6551df943e8b20b4bb4fa8`.
Se preservan ambos archivos y V2 sin cambios. Consulta independiente al test
ref exclusivamente confirmó cero usuarios Auth y ausencia del tenant0168.

Director encargó preparar `auth-diagnostic-v3-review/` en la evidencia externa.
El paquete compara headers con supabase-js instalado 2.106.1 (coinciden), hace
solo un GET al Auth Admin del branch y no ejecuta seed/tests. Conserva únicamente
tipo opaque/JWT, status y código/mensaje de allowlist exacta; descarta cuerpos
de éxito sin leer usuarios y nunca guarda clave/headers/cuerpo arbitrario.
Nuevo grant y marker separados; V2/recibos intactos, source/claim y deadline
vigentes obligatorios antes del prompt y del GET. Tests offline: 13/13; parser
PowerShell: cero errores; sin llamadas autenticadas durante preparación.

Manifest del paquete:
`be5436d9e0c200576bae540b4d498a8630bc9b231b8577c3b55b83ae5ee915ef`.
Director revisó CJS/PS1, repitió los 13 tests y creó el grant exclusivo del
diagnóstico. La comprobación posterior con aprobación pasó. Una aserción de
preparación que esperaba todavía ausencia del grant salió1 por esta aprobación
concurrente; no fue fallo del diagnóstico ni invalida los 13 tests previos.
No se repitió la suite que exige ausencia de grant después de su creación.

Director abrió PID 33912 a las 06:13:25 UTC. Esta sesión verificó
`auth-diagnostic-v3-review/interactive-diagnostic-console.log` con chequeo OK y
prompt oculto. En esa observación no había marker ni resultado del diagnóstico.
La propuesta de reentrada E2E está en `auth-diagnostic-v3-review/REVIEW.md` y
requiere revisión posterior a un diagnóstico satisfactorio; no hay nueva
carpeta E2E, nuevo seed ni reaplicación de0448. Límite 07:13 UTC sin extensión.

Se volvió a confirmar al Director que esta tarea y sus subagentes completed
no consumen destino-focus-fix-20260905 ni engineering-director-worker. El
sondeo de procesos, excluyendo su propio PID de consulta, dio cero referencias
explícitas a ambos árboles; no acredita cwd implícito de sesiones ajenas.

## Ampliación PR24 autorizada mientras espera diagnóstico

Director encargó los 21 casos `configuracion-supabase` de PR24 sobre HEAD
`7943e12e`, usando únicamente URL/anon del branch de pruebas. Se revisaron los
siete cuerpos lógicos: render/negativos/redirects; POST reserve retorna404 con
piloto0 antes de cliente/escritura. Se adquirió claim24 adicional y se ejecutó
la selección exacta21, sin repetir129 ni iniciarV2 en paralelo. Evidencia externa:
`DTD-backups/pr24-e2e-21-20260906/`.

Resultado: 21/21 al primer intento, cero skipped/unexpected/flaky, un worker y
retry1 original en los tres proyectos; duración88.55s, fin06:23:52UTC. Sin seed,
service_role, contraseña ni.env. Tsconfig/next-env restaurados por hash; carpeta
exclusiva `.next-e2e-pr24-21` retirada, puerto3741 libre, HEAD7943 intacto y árbol
limpio. Claim24 liberado y ausencia verificada. No commit documental en PR24
ni push, para preservar el SHA cuya publicación coordina el Director.

La combinación validada son150 casos distintos de PR24 en dos corridas (129+21),
no una corrida integral; los18 autenticados siguen pendientes. Se comprobó que
el producto no cambia entre el SHA de129 y7943. Network solo acredita formaJSON,
no reserva/Storage exitosos. El resumen final usa título completo para distinguir
tests parametrizados que comparten línea; la agregación previa incompleta se
conserva como recibo sustituido, sin repetir pruebas.

SHA-256 de `pr24-e2e-21-20260906/playwright.json`:
`9f42b4305527e90d2b5afbfedcd97a5deab6f79b71940b4adb93e0f1104734d3`.
SHA-256 del resumen validado:
`d539b5dfbc93d1500e3678aa855b38be9cf7e3a229f108893d0787d7f02aaf6b`.
SHA-256 del manifest de cierre:
`25d01bb119bc39cdd93f11ad5f8600ba3ebf8ed7852c990f297f6f0f8d86e919`.
Slot E2E liberado al Director. El claim28 continúa por el diagnóstico autorizado
pendiente de entrada; no se traslada esta cobertura al código distinto de PR28.

## Preparación de normalización pública sin seed Auth, 06:39 UTC

La integración de perfil150, en otra tarea coordinada por Director, observó
expected9600/received9550 con URL/anon reales del test ref y sin seed Auth.
Director pidió preparar exclusivamente configuración de calculadora, sin write.
Se verificó la fila pública dtd de tenant
`91c9a918-1767-433c-a151-88fdba2a0191`: peso incluido500, recargo excedente1,
descuento50 y batería1.5 difieren de DEFAULT_PARAMS (1000,2,0,1.3). Los otros
seis campos ya coinciden. Mapper y asignaciones se validaron contra el código
actual, sin modificar aserciones ni ejecutar seed.

Paquete externo `calculator-normalization-review/`: SQL transaccional exacto,
pre/postflight de lectura, observación previa pública sin PII, revisión y
manifest. Scope: diez campos de esa única fila, guards de schema/PK/slug/valores
previos/RPC/conteo1/postcondición; aborta ante drift. Triggers habilitados:
updated_at y evento calculator_settings_changed en `public.entity_audit_log`.
Este efecto automático se comunicó para la aprobación concreta del Director.
La ref cloud se exige en el parámetro del ejecutor; current_database no la prueba.

Lectura de catálogos: DDP RPC sin filas vigentes cae a800; consolidado580;
178 ciudades y169 tarifas. Valencia km0/casco=true conserva entrega sin costo.
No se afirma equivalencia global ni se amplían updates. /tarifas declara ISR300s;
la futura validación necesita leer estado nuevo con servidor fresco o invalidación
controlada. No se normaliza mientras la corrida de integración esté activa.

SQL SHA-256:
`86629f532b519d88a2d19fcbd9dd40e52d9e5510ee015d63e069dc2cef3cb171`.
Manifest SHA-256:
`4e3ab371542c991ea503fdeb9c3095ab994ad170540d56d1cb60a24e0c3e0747`.
Entregado al Director y a la tarea de integración como referencia. Estado:
preparado y validado estáticamente, **NO ejecutado en PostgreSQL**, cero nuevas
escrituras remotas durante esta preparación. La0448 anterior no se reaplica.

Director leyó SQL/revisión y asignó validación sintética independiente. Se
preservó el SQL principal byte por byte; solo se agregaron pre/postflight de
lectura en un resultset para evitar pérdida de resultados intermedios del MCP.
`preflight-aggregate.sql` devuelve identidad/conteos, diez valores públicos,
schema/constraints y triggers con estado/huella; no PII.
SHA `8389a9b8e3f092e47d0ce28f13b1b9ae851330d50d6983bc9f48806ed8d89c41`.
`postflight-aggregate.sql` exige fila1/RPC1/defaults exactos.
SHA `688a776517f1faf31b5fd7f28b6d05914a10eba87e3e82ee4633488f085f03d0`.
`ready-manifest.json` SHA
`cdd2fefafa02c3ee6012ece3b5a98a42c2413c5b308c7173338cdd1b6912cd26`.
No se ejecutaron esos archivos ni se ampliaron catálogos o mutaciones.

## Estado posterior y corte del diagnóstico, 2026-09-06 06:54 UTC

Este bloque actualiza el estado de los apartados históricos anteriores. El
Director ejecutó una vez el SQL exacto SHA 86629f532b519d88a2d19fcbd9dd40e52d9e5510ee015d63e069dc2cef3cb171
en TEST `vjzlhvhkdxbyrrdwqakg`, después de terminar la corrida previa y revisar
un preflight fresco. Se leyó el recibo externo
`calculator-normalization-review/director-execution-receipt.json`: postflight
06:47:07 UTC, una fila, un resultado RPC y `matches_reviewed_defaults=true`.
No repetir normalización ni 0448. Esta sesión no ejecutó esa normalización.

Al corte de las 06:53 UTC, el diagnóstico Auth seguía sin marker ni resultado.
El Director autorizó cerrar exclusivamente su helper inactivo. Se verificó
PID 33912, powershell.exe, inicio 06:13:25.129819 UTC y ruta exacta del script;
su único hijo era conhost.exe y no había runner Auth. Se cerró solo ese PID y
se confirmó su ausencia a las 06:54:02 UTC. Recibo externo:
`auth-diagnostic-v3-review/diagnostic-cutoff-20260906T0653Z.json`, SHA-256
`074a9365f61a30866362c4b1683433f18002c39dbccab5ace1c44a505b45671b`.
No se inspeccionó entrada, portapapeles ni memoria; se preservaron los recibos.

VALIDACIÓN: el intento E2E autenticado anterior FALLÓ en preflight HTTP 401,
antes de seed y tests. Diagnóstico autenticado NO EJECUTADO. No hay evidencia
para atribuir el 401 a una causa concreta ni para afirmar pase de los 168 casos.
Los 150 casos de PR24 en dos corridas mantienen únicamente su alcance documentado;
no validan la combinación de perfil ni el código distinto de PR28.

El retest público de integración lo coordina el Director en otra tarea. Puede
usar el entorno TEST hasta el límite 07:13 UTC; no eliminar mientras exista
un consumidor de tests activo. Cierre y teardown del branch exacto
`598c717c-e206-49e0-8536-0a9411ab83d5` corresponden al Director. Esta tarea
no abre otra ventana, no intenta otra clave y no inicia seed ni nuevas corridas.

Subrevisión B terminada, solo lectura: PR32 MERGED, HEAD 2c01fbdf incluido en
main remoto 74bb52ab; árbol limpio y claim ausente. Cuatro generados coinciden
con su backup. Nueve instalaciones de worktrees no tienen enlaces hacia B.
Sigue un junction desde
`DTD-backups/director-goal-20260905/pr28-independent-evidence/collection/node_modules`
a B/node_modules: el Director debe resolver ese consumidor de evidencias y
confirmar los owners restantes antes de limpiar. Esta sesión y sus tres
subagentes terminados ya no dependen de B; no se borró ni movió nada.

HANDOFF AL DIRECTOR: rama y HEAD 02b5674fd11df9086732e8b001c1c6470a5a0439
conservados; solo este handoff queda modificado, sin commit nuevo ni push.
Terminó la escritura y no quedan runners propios del diagnóstico/E2E. El claim
se libera al concluir este cierre; consultar metadatos Git para el estado real.
Pendiente de validación integral: casos autenticados y resultado del retest de
integración, ambos separados de los pases locales ya documentados.

## Entrega offline V6-P5 — caché de destino del relay, 2026-09-06

Director asignó y autorizó exclusivamente esta corrección offline sobre el
paquete externo `C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime`.
No se modificó el producto ni se inició un runtime. Se preservan sin cambios el
manifiesto/evidencia V6-P4 y `start-v5-6b`.

Completado: `phase-tcp-relay.cjs` ahora usa un caché en memoria ligado a
`phaseId` y ruta, TTL exacto 15.000 ms, refresco en segundo plano a 1.000 ms,
single-flight y fail-closed. El primer resolver valida helper y destino e
incluye en la huella IDs de contenedor, Created/StartedAt, identidad de imagen,
red e IPv4 hasheado. `running`/health son estado validado; `starting`→`healthy`
se actualiza sin cambiar identidad. Expiración, mismatch, reemplazo,
inspect/validación fallida, fallo de proceso/stream/salida y cierre de fase
invalidan; `worker-connect-error/timeout` se conserva como transitorio con
identidad ya validada. Nunca hay fallback obsoleto ni otra red/destino. El host
IPv4 sólo vive en memoria. Callbacks de `createRelay` cubren invalidación por
fallo y cierre; el diagnóstico registra origen/edad y el cierre los contadores.

Evidencia externa P5:

- manifiesto `6f65c5de98da94bd50870fb1f103927138973aabadfd5dc9785bc3b9df480a77`;
- delta `receipts/runtime-preparation.diff`, SHA
  `af7b09e4c697dfebd17d5c2593180812bcf7eeb27c712e7615c428606a3f0581`;
- log focal `receipts/relay-connection-diagnostic-v6-p5/v6-p5-focal.log`, SHA
  `b4038c8436a40c50edf3309c1d5f2bbe7d0b36675890d53d0529aad79bf7f5b5`;
- informe `V6-P5-CORRECTION.md`, SHA
  `391efe2ead9ba03a6673d7a594b2f7c24852be78f93811cd94f4cbc09eeabe02`;
- índice `v6-p5-index.json`, SHA
  `c914375e52e54fe0aa29d0496fcbb0bd8d7762087f8788eca3f345fcefa08d45`.

VALIDACIÓN: sintaxis y `checkPackage()` PASARON; batería focal combinada
`relay-cache.test.cjs`, `relay-contract.test.cjs` y `relay-transport.test.cjs`
27/27 PASÓ. `dockerInvoked=false`; Docker, Supabase, SQL, Auth, seed, replay,
HTTP y E2E NO EJECUTADOS. No se aumentaron timeouts ni reintentos.

COMMITS / PR / BRANCH: el paquete externo no es un árbol Git y no tiene commit
ni PR nuevo. La rama del repositorio sigue
`codex/pr28-e2e-harness-validation-20260906`, HEAD
`02b5674fd11df9086732e8b001c1c6470a5a0439`; este handoff conserva su estado
previo y sólo añade este bloque.

PENDIENTES DE ESTA TAREA: revisión formal del bloque P5 por Director/auditor y
cualquier aprobación separada para un nuevo runtime. FUERA DE ALCANCE:
producción, migraciones, Auth, seed, replay, E2E, HTTP, publicación y merge.
HANDOFF AL DIRECTOR: consumir un único bloque estable usando manifiesto, delta,
log, informe e índice P5; conservar P4/start-v5-6b como evidencia histórica.

## Entrega offline V6-P6 — readiness específica de PostgREST y continuidad, 2026-09-06

Director autorizó después de `start-v5-6c` una corrección offline focal. La
causa del fallo quedó reconciliada: el SHA de mensaje original
`a5da2aa518de2b7ed06299b39d8d97ef95ad32de32ee64718a19d929cbfa6f25`
corresponde a `Servicio no saludable.`; el inventario previo tenía seis
servicios `healthy` y PostgREST `running=true`, `health=unavailable`. La CLI
había terminado con exit 0 y dejó `platform-cli-completed.json`.

La corrección aplica la semántica exacta de CLI 2.116.0: `HEAD
/rest-admin/v1/ready` por Kong, autenticado con la clave local, estado HTTP
exactamente 200, sin leer ni persistir el cuerpo. `local-environment.cjs`
centraliza la política: PostgREST permite health ausente/nulo/unavailable o
healthy únicamente con una prueba positiva que correlaciona servicio,
contenedor, red, método, ruta, estado, timestamp y perfil relay; `starting` y
`unhealthy` fallan cerrado. DB, Kong, Auth, Realtime, Storage e Inbucket
mantienen `running=true` y `health=healthy`. `run-local-auth.cjs` ejecuta y
transporta la prueba en start, replay y seed/E2E; la serialización de
`platform-started` usa optional chaining y representa health ausente como
`unavailable`.

Paquete P6 externo:

- manifiesto `471eb56c415c250bd67048c09ab4a35e5094a8589b03206b041a59f0f9e4ed0e`;
- delta `receipts/runtime-preparation.diff`, SHA
  `773edf8c0cd3431c9aa336fe360ba70cdd405d674ad8dbe0c5ecba04a1a772b5`;
- corrección `receipts/relay-connection-diagnostic-v6-p6/V6-P6-CORRECTION.md`,
  SHA `d1f7c27676a373ea341460f71d6f591da7161175af5f5f775c5b70457db0f6c5`;
- continuidad `RESOURCE-CONTINUITY.md`, SHA
  `46619467259c5ae1d9102db31930c9b3bcad26821790e14c130d401787084217`;
- log focal 6/6, SHA
  `23fa39a372c3270005aa02f43ea30c1db9658481c752b1f33a51f13d2decd787`;
- índice `v6-p6-index.json`, SHA
  `4ad4b446b9522249b2a4b9012e8da9d932be04b217ccbf9b1e9ae13f5a418226`;
- diseño offline de reutilización exacta `REUSE-DESIGN.md`, SHA
  `c2244dd7a5508159fd6ebc2c21c1b92943428c192b94758fc754dd6d18cd889d`.

VALIDACIÓN P6: sintaxis de los dos módulos PASÓ; focal PostgREST/health/relay
6/6 PASÓ; suite offline completa 159/159 PASÓ. Esta corrección no invocó
Docker, SQL, Auth, seed, replay ni E2E (`dockerInvoked=false`). No se reabrió
P5 ni se cambiaron sus archivos.

## Reconciliación runtime `start-v5-6c`, 2026-09-06

El Director autorizó exactamente un intento `start-platform` con el manifiesto
P5 y expiración 14:49:09Z. Preflight y guard/claim PASARON; se ejecutó una sola
vez, sin retry. La red histórica fue reutilizada vacía, se levantaron siete
servicios y el probe TCP healthy DB terminó `CONNECTED`, un intento, cero SQL y
cero bytes. Relay: 5 conexiones aceptadas, 4 conectadas, 1 fallo transitorio,
diagnósticos completos; caché cerró con TTL 15 s, refresh 1 s, hits 2, misses 3,
34 refreshes y cero invalidaciones/mismatches. CLI wrapper y relay salieron con
exit 0 y cleanup limpio.

La fase quedó `failed` después de `platform-cli-completed`: el snapshot aplicó
la política uniforme y rechazó PostgREST `health=unavailable`, antes de
`platform-started.json`. El `operation=docker:inspect:<helperId>` es la
operación envuelta de la inspección; `docker:volume:ls` es el último comando de
la recuperación. `FAILURE-RECONCILIATION.md` y `v6-p6-index.json` contienen los
hashes de recibos. No se ejecutaron replay, migraciones, SQL, bootstrap Auth,
seed ni E2E.

La recuperación detuvo los siete IDs propios sin errores ni incertidumbre,
confirmó `survivingIds=[]`, `cleanStopVerified=true`,
`requiresAttention=false` y `resourcesDeleted=false`. Quedaron preservados los
siete contenedores detenidos y los dos volúmenes exactos. `RESOURCE-CONTINUITY.md`
los inventaría con IDs, nombres, imágenes, red y procedencia de ciclo de vida.
La procedencia demuestra que el intento comenzó sin recursos del proyecto y no
escribió datos de negocio (no hubo replay/SQL/Auth/seed/E2E), pero no se leyó el
contenido de los volúmenes.

PENDIENTE DE ESTA TAREA: decisión del Director sobre continuidad. Recomiendo
conservar recursos y diseñar offline una reutilización exacta con `serviceIds`,
identidades y una aprobación nueva; la alternativa es retiro selectivo de esos
IDs/nombres con autorización separada. No relajar guards, cambiar projectId,
usar `prune`, borrar volúmenes/red ni reintentar. No hay commit/PR nuevo porque
el paquete externo no es Git y este handoff ya tenía cambios preexistentes.
HANDOFF AL DIRECTOR: consumir P6 como paquete único; mantener `start-v5-6c`
como intento fallido, sin retry, y decidir continuidad antes de cualquier nueva
ventana.

## Entrega offline V6-P7 — precondición fail-closed antes de leer la credencial PostgREST, 2026-09-06

La revisión independiente rechazó P6 como ejecutable porque la sonda podía leer
`SERVICE_ROLE_KEY` después de un snapshot incompleto del relay. Director y
Auditor autorizaron esta corrección offline focal. P6 queda preservado: su índice
`v6-p6-index.json` conserva SHA `4ad4b446b9522249b2a4b9012e8da9d932be04b217ccbf9b1e9ae13f5a418226`.

El sucesor externo está en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p7-preprobe`.
Manifiesto `preparation-manifest.json`, SHA
`ce62daf49ec30aad14adbb4f73dcc9fc26d88b2390a3d29f62346175d2d41342`;
delta `v6-p7-preprobe.delta.diff`, SHA
`2b8674106560fc781a033485532a70ab9c25a13542ac19fae8c200aaab3d5263`;
corrección `V6-P7-PREPROBE-CORRECTION.md`, SHA
`8e05093a57e098ee5f02ca230a8521077758b10907e54534d7554500051a3029`;
log focal `v6-p7-preprobe-focal.log`, SHA
`4561839bcfc33692a30e2cadee072e2e61ca1a2769e51d9ae069be7729c9b3c8`;
índice `v6-p7-index.json`, SHA
`697ad0e5fb67f03d4365ac6022a5b9a77aa8b332a081dc860e0665a16c7c2f2d`.

La implementación valida la estructura completa antes de `statusReader`, repite
la validación antes de `fetchImpl`, comprueba `status.API_URL`, correlaciona
fase/manifest/helper/contenedor/red, rechaza timestamps futuros u obsoletos y
cancela el HEAD si termina el proceso vivo del relay. La prueba negativa deja
cero llamadas a `statusReader` y `fetchImpl` ante estructura inválida; otro caso
confirma cero fetch con API_URL ajena; el caso de carrera confirma abort durante
la petición. El transporte guarda `processHandle` solo en memoria y no enumerable.

VALIDACIÓN P7: sintaxis PASÓ; batería focal 15/15 PASÓ, 0 fallos, 0 omitidas,
`dockerInvoked=false`. La suite histórica de 159 casos queda `NO VERIFICADA` en
este sucesor: P6 no conservó un log completo y no se abrió una nueva suite por
rutina. No se reconstruyó esa evidencia. No hubo runtime, Docker start/stop,
SQL, Auth, seed, replay, E2E ni publicación.

## Inspección readonly de continuidad, 2026-09-06

Con autorización separada se corrigió el primer script de inspección (v1), que
se conserva como rastro inválido y no es evidencia. El recibo autoritativo v2 es
`receipts/continuity-inspection-start-v5-6c-20260906-v2.json`, SHA
`78f89eb4ab1cfc3f30ccca8403a80aeae0ca6226f15cc24ec3805f2b844da767`.
Verifica contexto Docker `desktop-linux` por named pipe, siete IDs exactos del
proyecto, 18 contenedores totales observados, dos volúmenes exactos, red
`d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`, todos los
siete detenidos, red sin consumidores, cero errores, sin `Config.Env` ni rutas de
host crudas. No se ejecutó start/exec/stop/rm y no se leyó contenido de volumen.

PENDIENTES / FUERA DE ALCANCE: revisión formal del paquete P7 y una nueva
aprobación explícita antes de cualquier `resume-platform` o runtime; replay,
seed, E2E, SQL, migraciones, producción, merge y limpieza siguen fuera de esta
tarea. No hay commit/PR nuevo: el paquete externo no es Git; la rama y HEAD del
repositorio se conservan y este handoff mantiene sus cambios preexistentes.
HANDOFF AL DIRECTOR: consumir P7 como sucesor offline de P6, manteniendo ambos
índices para auditoría; no reutilizar el intento `start-v5-6c` sin nueva decisión.

## Entrega offline V6-P8 — corrección acumulativa P6→P7→P8, 2026-09-06

Director y Auditor autorizaron un sucesor offline acumulativo para corregir el
P2 de integridad de P7. El paquete externo está en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p8-cumulative`.
P6 y P7 quedan preservados como bloques históricos: P6 manifest/index
`471eb56c415c250bd67048c09ab4a35e5094a8589b03206b041a59f0f9e4ed0e` /
`4ad4b446b9522249b2a4b9012e8da9d932be04b217ccbf9b1e9ae13f5a418226`; P7
manifest/index `ce62daf49ec30aad14adbb4f73dcc9fc26d88b2390a3d29f62346175d2d41342` /
`697ad0e5fb67f03d4365ac6022a5b9a77aa8b332a081dc860e0665a16c7c2f2d`.

Artefactos finales P8 y SHA-256:

- `preparation-manifest.json`: `d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe`.
- `v6-p8-index.json`: `3b6d74cf4c91182fddaeccebbae1af2f9edbb609ee1c3c001415624eafb1a8e6`.
- `V6-P8-CUMULATIVE-MANIFEST.md`: `e6574e824f55d5d6ab03b4d1654eb21ae9eeff8deb863dd6592e7cd0b051c746`.
- `p8-coverage-inventory.json`: `afb4319050ec96cead5f46408e963745c869c8bbf6cd8930266139f32f1c9a90`.
- `v6-p8-cumulative-focal.log`: `64651efee72e0fbc0624a464dd664c9b1b9e8cd951b21ad6e43e7151c7da3b7d`.
- `v6-p8-cumulative.delta.diff`: `a83ca757a52c5916023da6a25e8293d51239378b7207fd3f90e1f5329acbeb8a`.

La allowlist P8 contiene 75 archivos y exige las 49 rutas P6 con unicidad y
presencia antes de verificar hashes. El inventario acumulativo confirma
`preserved=43`, `changed=6`, `added=17`, `retired=0`, `unionPathCount=66`,
`allP6Present=true` y `allAddedPresent=true`. Las tres salidas generadas que
se referencian entre sí (inventario, manifest e índice) están marcadas como
`DETACHED_SELF_REFERENTIAL_RECEIPT`; el log focal y el resto del payload tienen
hash directo en el manifest. `checkPackage()` selecciona P8 y pasó con
`version=8`, `files=75`, `requiredP6=49`.

VALIDACIÓN P8: sintaxis Node de runtime, pruebas y builders PASÓ. La batería
focal offline terminó `17/17`, `failed=0`, `skipped=0`, `dockerInvoked=false`;
incluye las mutaciones de relay-worker, supervisor/binarios CLI, config y pin
de imagen, además de la precondición P3 que exige `relay.processHandle.done`
thenable antes de `statusReader` y `fetch`. La suite histórica completa de 159
casos permanece `NO VERIFICADA`: no existe log completo retenido y no se abrió
un rerun amplio.

La inspección readonly v2 conserva SHA
`78f89eb4ab1cfc3f30ccca8403a80aeae0ca6226f15cc24ec3805f2b844da767`, siete
contenedores del proyecto detenidos, 18 contenedores observados, dos volúmenes,
red `d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28` sin
consumidores, sin `Config.Env` ni rutas de host crudas. La v1 inválida se
conserva como rastro y no se usa como evidencia.

No hubo runtime nuevo ni retry: no se ejecutaron Docker/Supabase, SQL, Auth,
seed, replay, E2E, migraciones, publicación, limpieza ni cambios de producción.
`start-v5-6c` sigue siendo el único intento fallido histórico, con recursos
detenidos preservados. El claim fue liberado y la guardia del worktree pasó; no
hay commit/PR nuevo porque la evidencia P8 vive fuera de Git.

PENDIENTES / FUERA DE ALCANCE: revisión formal del paquete P8 y decisión nueva
antes de cualquier `resume-platform`, replay, seed, E2E o limpieza. No ejecutar
builders ni editar los artefactos P8 congelados sin una autorización posterior;
los SHA anteriores son el cierre de esta entrega.
HANDOFF AL DIRECTOR Y AUDITOR: consumir P8 como sucesor acumulativo de P6/P7,
usar `v6-p8-index.json` junto con el manifest para revisión, mantener la
inspección readonly v2 y no reintentar `start-v5-6c` sin decisión separada.

## Anexo detached de reconciliación P8 y diseño reuse v3, 2026-09-06

El addendum de reconciliación queda fuera del bloque P8 congelado y fue aprobado
independientemente por Director: `V6-P8-CUMULATIVE-RECONCILIATION-ADDENDUM.md`,
SHA `a1813df1d1a6541f7a3d526c357add95cd8c566c45e281feebf9b95bfc47a1bf`, en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p8-reconciliation-addendum-20260906`.
Su índice detached `reconciliation-addendum-index.json` tiene SHA
`eb9fff5ffaa9aa6be351e7a693862fdddad1990def3a67cf0481fca5dffd19b6`.
Reconciliación: manifest P8 75 = 49 P6 (43 preservadas + 6 cambiadas) + 26
añadidas; 0 retiradas. El inventario anterior `added=17` dejó 11 baselines/
builders sin clasificar y contó como detached dos rutas que no entran en la
autocobertura P8: el propio `preparation-manifest.json` y `v6-p8-index.json`.
P8 ejecutable no se regeneró ni se repitieron las 17 pruebas por este documento.

El anexo de reutilización consolidado v3 también queda separado, con v1 y v2
preservados. Documento `V6-REUSE-DESIGN-ANNEX-v3.md`, SHA
`321df117f93e514aabedca19fbfbf6c53228b41332eb8b6b98c81d283c49c051`; índice
`reuse-annex-v3-index.json`, SHA
`8b4790f71e83d2b991d450b649aa57eda0a215daaed78e7cda13eef279bf0f68`, en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-reuse-design-annex-20260906`.
V1 y v2 conservados: `e68f70354bb309d30bfaf8d30f48b587765c97aa4db8f62f184d34a032eafa57`
y `027a94261fbe6479bb269bad6385673b0c4df503ee47215e12a596e9bcc5ef8e`.

V3 fija que `HostIp` se toma de un baseline readonly fresco (sólo `''` con
default de red loopback exacto o literal `127.0.0.1`, con igualdad posterior),
que `NetworkSettings.Ports` se valida semánticamente sin publicación (mapa
vacío o valores `null`/`[]`) sin igualarlo a `HostConfig.PortBindings`, y que
los listeners loopback pertenecen al relay host. Define invariantes estrictos
(ID, Created, Name, imagen, labels, mounts, NetworkMode, networkID, aliases,
HostConfig y privilegios), transiciones permitidas (Running, StartedAt, IP
interna y membresía incremental contra los siete IDs), DB primero con waits
acotados, seis servicios non-rest healthy y rest running más HEAD 200
correlacionado. Describe la inspección v2 con SHA
`78f89eb4ab1cfc3f30ccca8403a80aeae0ca6226f15cc24ec3805f2b844da767`, incluyendo
labels/mounts/volúmenes sanitizados y dejando claro que HostConfig de puertos
debe capturarse en el baseline fresco.

Director y Auditor recibieron ambos artefactos para cierre. No hubo código de
resume, runtime, Docker, SQL, Auth, seed, replay, E2E, migraciones, publicación
ni limpieza; P8 y sus SHA permanecen congelados.

## Anexo detached reuse v4 — universo de ownership, 2026-09-06

Por autorización del Director se preparó una v4 documental en ruta nueva,
preservando v1/v2/v3 y sin sustituir el archivo que ya revisaba Auditor:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-reuse-design-annex-20260906/V6-REUSE-DESIGN-ANNEX-v4.md`, SHA
`88373cca55bfee9b299a9bc2f88bc3648dcaaed372938c3b282ddf89f785c881`.
Su índice detached `reuse-annex-v4-index.json` tiene SHA
`c6651712b14a86d722273714988dbbb15e03d1c5bdc25dc5679cb8ef56cad334`.
Versiones preservadas: v1 `e68f70354bb309d30bfaf8d30f48b587765c97aa4db8f62f184d34a032eafa57`,
v2 `027a94261fbe6479bb269bad6385673b0c4df503ee47215e12a596e9bcc5ef8e` y v3
`321df117f93e514aabedca19fbfbf6c53228b41332eb8b6b98c81d283c49c051`.

La v4 exige que el filtro completo `com.supabase.cli.project=<PROJECT>` devuelva
exactamente los siete IDs aprobados, todos detenidos al baseline, sin duplicado,
sustituto ni octavo contenedor aunque esté fuera de la red; el filtro de volumen
debe devolver exactamente dos nombres, sin tercero. La red es única por nombre e
ID y empieza con `consumerIds=[]`; en cada recheck sólo puede crecer con los
siete IDs y el helper propio de la fase. Helpers/exec/sesiones residuales se
observan y registran, no se borran si son históricos ajenos. Labels y opciones
de red usan allowlist determinista ligada al baseline; cualquier adicional
aborta. Se añadieron negativos offline para octavo contenedor fuera de red,
tercer volumen, consumidor inicial, label/opción adicional y cambio de conjunto.

El anexo conserva además la semántica v3 de `HostIp`/`PortBindings`, puertos
efectivos del relay, invariantes y transiciones, orden DB-first con deadlines y
la referencia readonly v2 SHA
`78f89eb4ab1cfc3f30ccca8403a80aeae0ca6226f15cc24ec3805f2b844da767`.
Auditor recibió v4 para cierre. No hubo código de resume, runtime, Docker,
limpieza ni regeneración de P8.

## Implementación offline `resume-platform` y sucesor P9, 2026-09-06

Por autorización explícita del Director y conforme únicamente al anexo v4 se
implementó `resume-platform` como módulo adapter-based fuera de los archivos
P8 congelados:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/resume-platform.cjs`.
La acción exige aprobación exacta ligada a baseline SHA, manifest P8, siete IDs,
dos volúmenes, red única, `startAttemptId` nuevo, allowlists completas,
`HostIp` y expiración. Ejecuta preflight global antes y después de cada start,
orden DB→Kong→Auth→Realtime→Storage→Inbucket→Rest, waits acotados de health,
relay nuevo y HEAD PostgREST correlacionado sin cuerpo. No contiene ni invoca
`supabase start`.

Pruebas focales en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/resume-platform.test.cjs`:
16/16 PASÓ, 0 fallos, 0 omitidas, sin Docker. Cubren positivos y negativos de
ownership global, labels/options, IDs, volúmenes, `Created`, aliases,
`PortBindings`, `PublishAllPorts`, puertos efectivos, expiración/cancelación,
fallo parcial de cleanup, helper histórico, helper colisionante y HEAD con
payload. La suite amplia de 159 sigue NO VERIFICADA.

Sucesor congelado P9:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p9-resume-platform-20260906`.
El manifest P9 tiene SHA
`fefeb6c4d5d83b2fd476e636cc3a1b185c372ef601bb84be8458c5c00a1c3da1`, 83 archivos
(las 75 rutas P8 más 8 artefactos del focal), y su índice tiene SHA
`cbd3e077de3a6e1e33bf25fc317446739c4fc69da7cfb84d539f35001b12df5a`.
Incluye informe, delta, log focal, builder determinista y fixtures sanitizados
de baseline/aprobación; manifest e índice quedan fuera de su autocobertura. El
baseline fixture está marcado sintético (`08aed29af4486b657f3ea7ae61a3c5b032210aba51638cbf3b7ff56aeabe969c`),
no es una nueva inspección Docker.

P8, addendum de reconciliación y anexos v1–v4 no fueron modificados. No se
ejecutaron Docker mutante, Supabase, SQL, Auth, seed, replay, E2E, migraciones,
producción ni cleanup destructivo. El claim se mantiene sólo durante esta
edición; al terminar debe liberarse y `guard` debe pasar. No hay commit ni PR
autorizado.

Hashes complementarios P9: módulo `resume-platform.cjs` `1177afa0eb4d77d4759cd24e196cc2012334c41d68171aa8bd5c065685736279`, pruebas
`resume-platform.test.cjs` `b9ce1ab5e4f9977295d381fb40d437c9d8dc9fac1ddc1696cb3f5d983fb5e1b8`,
informe `9b0c3ea0bfbb73639edd2f02b9c5a592e84b6096ecb95b3aa83a5e7de8bd6aeb`,
delta `18c435e141abb8f26f231a27f4b295516ec8de8fafb3756c8d585dd8c607a78f`,
log `cc312c89f3a21f5832e6beb0265279ae0260deb340897193ae92dbc0e21abdc0`,
baseline fixture `6e7d338fb49f1002c8cd9e6a8f9356a99810b29b6ea8ca2db9bc11a97f137719`
y aprobación fixture `769b84a16df9a3f4ce933bec8a2b2885e8b7a0978c6e7bb5e4835a98d1779487`.

## Correctivo offline `resume-platform` y sucesor P10, 2026-09-06

Por la delegación explícita del Director se corrigió P10 en el backup externo,
sin editar P8/P9 ni ejecutar runtime mutante. El paquete acumulativo está en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p10-resume-platform-20260906`.
Acumula las 83 rutas P9 y agrega nueve rutas P10: módulo, pruebas, fixture
ejecutable, baseline/approval JSON exactos, informe, delta, log y builder.

P10 implementa las correcciones autorizadas: polling positivo con estados
`starting`→`healthy`, deadline mínimo entre expiración y timeout; intención e ID
antes de `start` y reconciliación mutate-then-throw; helper determinista con
intención previa y retención detenido; stop/abort del relay antes del cleanup
inverso; helper histórico detenido, sin exec/proceso/consumidores aunque comparta
red; identidad de imagen/descriptor completa y campos críticos sin defaults
implícitos; reutilización de guardas P8 de transporte/relay; HEAD exacto con
correlación temporal y relay vivo antes/después.

Evidencia focal: `node --check` de módulo, fixture y tests PASÓ; `node --test
resume-platform-p10.test.cjs` terminó `28/28`, `failed=0`, `skipped=0`, sin
Docker/Supabase/SQL/Auth/seed/replay/E2E. Las pruebas consumen los JSON exactos,
recomputan el baseline sin el campo derivado y confirman
`bf01a52566c6baf2326bd281bc5c7ad05e97506a0eb77b0fba842673c55f1a5f` igual a la
aprobación; `validateApproval` pasa con esos objetos. La suite amplia de 159
casos sigue **NO VERIFICADA**.

Hashes P10:

- `preparation-manifest.json`: `37e627f643278bf418eac657ec815250417d1d04247043e5bb63973272102e83`.
- `v6-p10-index.json`: `7b7ef60a30f152fa05f52700ca5c6aed5586117cf8ef5176a4cafe0aae71d856`.
- `V6-P10-RESUME-PLATFORM.md`: `e87a41fcedffca64f708cafdb2cc59fcb6d51ac761bcf5151102d4b8cf9e9d1d`.
- `v6-p10-resume-platform.delta.diff`: `7f9ca8b139b1ad666d26f5e1de6b6b43d97bd485f8f2d0e0eb5695b08cf08b5a`.
- `v6-p10-resume-platform-focal.log`: `3868f7b681fdfe8a726a10bf75e61695140c1216f34c7f841ba3d3e721619b58`.
- `build-p10-package.cjs`: `ab3e239ec9ef162aad2e6e6aa09ed8488936e2c422b5d4f10822c1410dc1dbd0`.
- `resume-platform-p10.cjs`: `42e487b0c243241eca8ce77836b24e4569932063c8efe91f2bae4dcbf3be8dde`.
- `resume-platform-p10.test.cjs`: `ead248ac289e87e5c3e7bc5e11a75bbad1adb68559f612edd57a470f2c00521d`.
- `resume-platform-p10-fixture.cjs`: `3d34a83b431abd4b59bd925d6b518276a89dc0fe208d0b0cce8b3bbfc4e396ad`.
- `resume-platform-p10-baseline.json`: `4a3f0300c74e977418634da64947f682c515ed0f984d0e464cd685a490bfc4a7`.
- `resume-platform-p10-approval.json`: `0bec33eefd53ba0f8522a6b259fb423fb06f6520bb5a54801196d91e01cc925a`.

El manifest P10 declara `version=10`, `fileCount=92`, `p9FileCount=83`,
`p10AddedFileCount=9`, `runtimeExecuted=false` y supersede exactamente el
manifest/index P9 (`fefeb6c4d5d83b2fd476e636cc3a1b185c372ef601bb84be8458c5c00a1c3da1` /
`cbd3e077de3a6e1e33bf25fc317446739c4fc69da7cfb84d539f35001b12df5a`). El builder
rechaza cualquier drift en las 83 rutas P9 antes de emitir el inventario.

No hubo commit, push, PR, merge, migración, publicación, cleanup destructivo ni
lectura/escritura de datos. Pendientes de esta tarea: revisión formal del
paquete P10 y decisión separada antes de cualquier ejecución runtime o
producción. **FUERA DE ALCANCE DETECTADO:** la batería completa de 159 sigue sin
log autorizado; runtime, China/WeChat, QR/impresión y migración no están
acreditados por esta entrega. Al terminar la escritura se libera el claim y la
guardia del worktree debe pasar.

Cierre Worker: `node scripts/harness-worktree.mjs release --owner
01a073a6-f21d-7483-9b74-4d9f3464c295` respondió `Claim liberado.` y la ejecución
inmediata de `node scripts/harness-worktree.mjs guard` respondió `Guard OK`.

## Correctivo offline P11 tras rechazo independiente de P10, 2026-09-06

El gate independiente rechazó P10 para runtime e integración, aunque pasó la
integridad 92/92. Informe receptor:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/independent-p10-resume-platform-final-review.md`, SHA
`53bdb31183d164903ec3431e38e509fc6b8191123d5c5da1b54b6e460a10ecf2`.
Director autorizó exclusivamente un P11 offline acumulativo, preservando P8,
P9 y P10 byte a byte y sin runtime mutante.

Paquete P11:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p11-resume-platform-20260906`.
Acumula las 92 rutas P10 y agrega nueve rutas, para `fileCount=101`. El builder
verifica primero las 92 entradas P10 contra sus hashes y rechaza cualquier
deriva antes de escribir el manifest/índice.

Correcciones entregadas: PostgREST `running + unavailable` queda pendiente sólo
del HEAD 200 exacto; imágenes usan pins P8, bytes OCI congelados y
`verifyImageIdentity`; el helper se valida desde Docker inspect, proceso/Job,
listeners, diagnóstico, red y execs observados sin completar campos; nombre y
labels son deterministas pero ID/Created se reconcilian por nombre/labels tras
create ambiguo; `processHandle.done` debe estar pendiente y aborta el HEAD si el
relay muere; helper/plan/HEAD/recibos comparten phase ID y frescura; inventario
global y helpers quedan correlacionados bidireccionalmente. Se preservan además
las mejoras P10 de intents, cleanup relay-first, retención del helper,
campos críticos y fixtures persistidos.

Focal P11: `node --check` de core/fixture/tests/builder y
`node --test resume-platform-p11.test.cjs` PASÓ `12/12`, `failed=0`,
`skipped=0`, sin Docker/Supabase/SQL/Auth/seed/replay/E2E. Casos: rest
unavailable + HEAD 200, HEAD no positivo, pins/bytes alterados, helper
incompleto, ID/Created real tras create ambiguo, handle resuelto, muerte
durante HEAD con aborto, phase/artifact guards, correlación global y fixtures.
La suite completa de 159 sigue **NO VERIFICADA**.

Hashes P11:

- manifest `3f85045e576e57e3b3c221ce8b15ccec8ee776418116e89179b88e7b9fa62a62`;
- índice `3243eebb91bb78aa5e988a92e08b3da4e5d6e03552ba446a4b6aeaea37116fb7`;
- informe `9ab3ee89c0a61f7b17cfa5cebcb339518cac852fe0823d3159aaae7eaac939e9`;
- delta `24147d3b5bd6c803b7ab0f0f70b7f6854190ad426fa13c2a96858cab730659ac`;
- log `a0c14e645255ac26dbeac971b71ad83ace07e1b29c9e92c3d0c3bdba0a85a5fe`;
- builder `0faaa29b10a5971f14a5365680b93fcb2be4aad5a9ac6c3aabea8436f27392e6`;
- core `903654f2bdc86008917b5b9e019f5fe37cee9c9833cb8827b75ae74b245ec1d6`;
- tests `5506389c926993522a24412d5e1da9da04367ccc66ead0f1837162a6dcd90d1f`;
- fixture `e4a27d426de5685a0e02a394626d4b601022bbca9c0dbaa731b8ba0efc430215`;
- baseline `f7fbc5261c5d60a5598938e9f5957a005e8b7a380b1119192b316e4f8fda97f1`;
- approval `4ee76382abb873c782b8c06e948b7f4fad2c92faf33735d0504311ae2f3863cc`.

P11 es **core offline con adaptador operable pendiente**, no una integración
Docker lista para ejecución. No hubo commit, push, PR, merge, publicación,
migración, cleanup destructivo ni lectura/escritura de datos. **FUERA DE
ALCANCE DETECTADO:** adaptador Docker productivo, runtime, China/WeChat,
QR/impresión y suite de 159; todos requieren recepción y autorización
posteriores. Tras esta actualización el claim debe liberarse y `guard` pasar.

Cierre P11 confirmado: `node scripts/harness-worktree.mjs release --owner
01a073a6-f21d-7483-9b74-4d9f3464c295` respondió `Claim liberado.` y la guardia
inmediata respondió `Guard OK` para este worktree.

## Correctivo offline P12 tras rechazo independiente de P11, 2026-09-06

El gate independiente P11 rechazó P11 para runtime/integración por cuatro P2; el
informe receptor es
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/independent-p11-resume-platform-final-review.md`, SHA
`2af6e0c4b7131e784e424803e0bc592e7cc212fabf11c76e78d5ff73cfc050b7`. El Director
autorizó exclusivamente P12 offline acumulativo. P11 permanece congelado byte a
byte y rechazado; no se ejecutó runtime ni se tocó producción.

Paquete P12:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p12-resume-platform-20260906`.
Acumula las 101 rutas P11 y agrega nueve rutas P12, para `fileCount=110`. El
builder verifica primero todas las rutas P11 contra manifest/index congelados y
rechaza cualquier drift. El manifest declara `approvalRequiredBefore=
 runtime-or-integration-receipt` y `runtimeExecuted=false`.

P12 resuelve las ocho condiciones de recepción: deadline HEAD mínimo entre
`timeoutMs`/`expiresAt` con abort y rechazo de respuesta tardía; phase ID completo
único en todas las fronteras; colisión del phase actual bloquea aun detenido;
ownership exige ID ausente del baseline y `Created` dentro de la ventana del
intent; helpers globales derivados de labels igualan exactamente a residuals con
comparación de labels/running/red/proceso/execs; create registra el ID real antes
de validar; cleanup conserva intent y reintenta reconciliación acotada; cero y
múltiples candidatos generan recibos distintos sin stop por prefijo o ID no
acreditado. Pins/bytes P8 y mejoras P10/P11 siguen preservados.

Validación offline desde `runtime`:

- `node --check resume-platform-p12.cjs` PASÓ.
- `node --check resume-platform-p12-fixture.cjs` PASÓ.
- `node --check resume-platform-p12.test.cjs` PASÓ.
- `node --check receipts/relay-connection-diagnostic-v6-p12-resume-platform-20260906/build-p12-package.cjs` PASÓ.
- `node --test --test-reporter=tap resume-platform-p12.test.cjs` PASÓ: `53/53`, `0` fallos, `0` omitidos; TAP completo congelado en `v6-p12-resume-platform-focal.log`.
- Verificador independiente del paquete PASÓ: `110/110` rutas, tamaños y SHA; P11 base `101/101` preservado.

Hashes P12:

- manifest `0a1e7b9fd6817e4d3d2ebf6fbe4d1ee41838cbc107456cfa8ce2c340b6e52f78`;
- índice detached `9430f59973c74dbdd3fa2f85ebf6df69445be1a9be24db850836bc83d2d50d34`;
- core `1841da06a3881a6accd5d0e5a137ec9a083239ea069f20b4beca8dee10e67c28`;
- tests `ab0805ac595b399347340534c54184ffa45e1918d0389de909af4a48a774de20`;
- fixture `efc1ed5f411af742a1244a09d2845e0801fc478d73108fd17f791cdd31b9bc15`;
- baseline `f7fbc5261c5d60a5598938e9f5957a005e8b7a380b1119192b316e4f8fda97f1`;
- approval `cd51afd3930ce407ed8943019dad53f4c4a610daa5e182bffd81ec4e99c0a97e`;
- informe `2073d14125aee066ceed6c9886f9da1cf842e2d89d6215eacacf398829e9aa56`;
- delta `7c5fed906625c4be85d239b9f6253d61a158fc882de83cf667b3d3a3d8d31c8b`;
- log TAP `81a453c4198101890319bd405a0bfdb33c54d6a4bcc9fafeb23f60573550c2a9`;
- builder `763bfc379da89b4361d9d08fbef1c0cfc4a5186198bdcc2b64460d2c3a825e72`.

P12 sigue siendo **core offline con adaptador operable pendiente**. No se
acreditan Docker/Supabase/relay/red reales, SQL/Auth/seed/replay/E2E,
migraciones, secretos, datos de negocio, China/WeChat, QR/impresión ni la suite
completa de 159. No hubo commit, push, PR, merge, publicación ni cleanup
destructivo. **FUERA DE ALCANCE DETECTADO:** binding de adaptador productivo,
baseline fresco y cualquier mutación requieren recepción y autorización separadas.

Cierre Worker: se libera el claim y se ejecuta `guard` inmediatamente; no se
elimina worktree ni rama.

## Correctivo offline P18 tras rechazo independiente de P17, 2026-09-06

La recepción independiente de P17 rechazó P17 para runtime/integración por un
P2 en la frontera de entrada de `Docker.Containers`: faltaba exigir un record
JSON plano antes de enumerar claves, con prototipo `Object.prototype` o `null`,
descriptores propios de datos enumerables y sin símbolos, accessors ni
propiedades no enumerables. El informe receptor P17 tiene SHA
`90930b9ed0c10b3f7b2c92da4c5a42b54c6a28d95f2c6a6a8c2aa8e4b4d796d9`.

El Director autorizó exclusivamente P18 offline acumulativo para cerrar este
contrato y cuatro pérdidas de forma reproducibles en correlaciones residuales y
globales. P8-P17 permanecen congelados byte a byte y rechazados; no se ejecutó
runtime ni se tocó producción.

Paquete P18:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p18-resume-platform-20260906`.
Acumula las 155 rutas P17 y agrega nueve rutas P18, para `fileCount=164`. El
builder verifica primero todas las rutas P17 contra manifest/index congelados y
rechaza cualquier drift. El manifest e índice declaran
`approvalRequiredBefore=runtime-or-integration-receipt` y `runtimeExecuted=false`.

P18 valida sin leer getters el record de red, `Docker.Containers` y cada una de
sus entradas. Rechaza Map/Set/Date/clases, símbolos, accessors, propiedades no
enumerables, ausencia de representación y mezcla ambigua con `consumerIds`.
Aclara la frontera: `JSON.parse` de la salida JSON de Docker produce records y
arrays ordinarios; un Map es un incumplimiento de un adaptador sintético
inyectado, no evidencia de una salida Docker real.

También se exige que `inspectResiduals` entregue helpers, fixtures, relays,
execs y sessions como arrays presentes antes de aplicar `map`; `execIds` y
`networkConsumerIds` validan el tipo crudo antes de copiar. Cada helper exige
`processActive === running` y `execIds === []` de forma independiente en global
y residual, incluida la fixture preservada.

Validación offline desde `runtime`:

- `node --check` de core, fixture, suite y builder P18: PASÓ.
- `node --test --test-concurrency=1 resume-platform-p18.test.cjs`: PASÓ:
  `122/122`, `0` fallos, `0` omitidos, `0` cancelados.
- El TAP final está congelado en
  `v6-p18-resume-platform-focal.log`.
- Verificador independiente del paquete PASÓ: `164/164` rutas, tamaños y SHA;
  P17 base `155/155` preservado; manifest e índice coherentes.
- `git diff --check` y `harness-worktree guard` pasan al cierre.

Hashes P18:

- core `f58384cff3e694e3637b15d8c7ae4995ff5522a92f78d0136ea209607a21d1d7`;
- tests `eebe2305b257e1b8626634c5962ff093b30b5a7df064020c98a8f8a172929544`;
- fixture `499800f05b0255cdec5eaf146e97a822ce7dc62c215e09bc140ba83ccff6582b`;
- baseline `0f1b1f7694e04a4cb288a852f931f86b00990f4b664a1221fc17d56dce1381ae`;
- approval `fa690856c0aa97930b3e656f6c62b79a2c8be4f6a9d6ef9e2d45c28bcd61a151`;
- informe `d01cd1a5cfb6be2625f7b94af5cfb0b9c9f759ce3af65ef465bb5c60145d0385`;
- delta `337eff942f4599f3113b7baa101ff8228962bccfe9b6e2f2a9f88e1867abce5d`;
- log TAP `d7b632778c13f34181310af666a38b55352829a3015fc281f32ed60cbbc3b874`;
- builder `5addde839200e35a0658741f73f52ced6158419fb74fadfc2b0c75b03c5f2f81`;
- manifest `4ab0a06fdc38fdf800cc997a489087e5f82b501297f03136efb28ec4876c33e3`;
- índice detached `af116dd7f414ded47520e3416c65a47c3d2265c49e9748de20b46002d43c0640`.

P18 queda como **core offline correctivo preparado para recepción independiente
formal**. No se acredita Docker/Supabase/relay/red reales, SQL/Auth/seed/replay/E2E,
migraciones, secretos, datos de negocio, China/WeChat, QR/impresión ni la suite
completa de 159. No hubo commit, push, PR, merge, publicación ni cleanup
destructivo. **FUERA DE ALCANCE DETECTADO:** binding del adaptador productivo,
baseline fresco y cualquier mutación requieren recepción y autorización
separadas.

Cierre Worker: se libera el claim y se ejecuta `guard` inmediatamente; no se
elimina worktree ni rama.

## Correctivo offline P17 tras rechazo independiente de P16, 2026-09-06

La recepción independiente de P16 rechazó P16 para runtime/integración por un
P2 de pérdida de tipo crudo: `sanitizeResidual` y `normalizeNetwork` copiaban u
ordenaban valores antes de comprobar que fueran arrays, y la rama global podía
derivar consumidores desde `Docker.Containers` sin validar su estructura. El
informe receptor P16 tiene SHA
`4b30abedb5e1c1c569e1c67e4fb73679e3f94b1a3c709d6bdc4e84e91065f22a`. El Director
autorizó exclusivamente P17 offline acumulativo y limitado a este P2. P8-P16
permanecen congelados byte a byte y rechazados; no se ejecutó runtime ni se
tocó producción.

Paquete P17:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p17-resume-platform-20260906`.
Acumula las 146 rutas P16 y agrega nueve rutas P17, para `fileCount=155`. El
builder verifica primero todas las rutas P16 contra manifest/index congelados y
rechaza cualquier drift. El manifest e índice declaran
`approvalRequiredBefore=runtime-or-integration-receipt` y `runtimeExecuted=false`.

P17 valida `Array.isArray` sobre el valor crudo antes de cualquier spread,
copia u ordenamiento. `consumerIds` explícito debe ser un array; la rama
`Docker.Containers` exige un objeto no-array con entradas objeto antes de
derivar sus IDs. Se rechaza la ausencia de ambas representaciones, la mezcla
ambigua y cualquier `undefined`, `null`, string, objeto o iterable no-array. El
`exactSet` P16, la detección de duplicados, IDs extranjeros y la semántica
NetworkID/endpoint de P15 se preservan.

Validación offline desde `runtime`:

- `node --check` de core, fixture, suite y builder P17: PASÓ.
- `node --test --test-concurrency=1 resume-platform-p17.test.cjs`: PASÓ:
  `103/103`, `0` fallos, `0` omitidos, `0` cancelados.
- El TAP final está congelado en
  `v6-p17-resume-platform-focal.log`; porta los 82 casos P16 y 21 regresiones
  P17 de tipo crudo/`Docker.Containers`.
- Verificador independiente del paquete PASÓ: `155/155` rutas, tamaños y SHA;
  P16 base `146/146` preservado; manifest e índice coherentes.
- `git diff --check` y `harness-worktree guard` pasan al cierre.

Hashes P17:

- core `0cca5e9f4ea993aa0c4663848ef83beaca5b424df40a6d7f156ca35feadfae34`;
- tests `f47e1ac4e4df8c2837387f01df57104d7b2641c05cee1ab8fc4f283f326f1975`;
- fixture `54451819f86d60a5d438a3bed69c714bbe508a9ed97ceab1b7e4bdcc4d6cae28`;
- baseline `0f1b1f7694e04a4cb288a852f931f86b00990f4b664a1221fc17d56dce1381ae`;
- approval `e569b5a739e786cc6aea1090fb80cd352cdff28cd77bb570b9f146d1bf69c0b9`;
- informe `e9d55275a2785f528682326a07b957db361505f8ee412d4de3ef1f311e23ada0`;
- delta `a279a57b31d303c2c8276f3b0154ea33d7762986164ad91bc638698038bf1417`;
- log TAP `5eae2624080f55c50ac4867ef469343d3187d50b9b0032014d09b972cffa4fdd`;
- builder `455f231b27c592c414574090a228bd1d83995ab515f7206b49f7967abca75ee7`;
- manifest `07a85e8be9454409e1f814745941fee000f6c096ee384ca3cfefb1e48513b5c6`;
- índice detached `e8938a12581ad51bb568fe95821693e0171ce7de9ddeea699b7c6a29fdaa1222`.

P17 queda como **core offline correctivo preparado para recepción independiente
formal**. No se acredita Docker/Supabase/relay/red reales, SQL/Auth/seed/replay/E2E,
migraciones, secretos, datos de negocio, China/WeChat, QR/impresión ni la suite
completa de 159. No hubo commit, push, PR, merge, publicación ni cleanup
destructivo. **FUERA DE ALCANCE DETECTADO:** binding del adaptador productivo,
baseline fresco y cualquier mutación requieren recepción y autorización
separadas.

Cierre Worker: se libera el claim y se ejecuta `guard` inmediatamente; no se
elimina worktree ni rama.

## Correctivo offline P16 tras rechazo independiente de P15, 2026-09-06

La recepción independiente de P15 rechazó P15 para runtime/integración por un
P2: `networkConsumerIds` era opcional/permisivo; una lista omitida o con un ID
extranjero podía pasar después de `stop`. El informe receptor es
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/independent-p15-resume-platform-final-review.md`, SHA
`711526d0505445b1494ecd53103aeffc972c54f4523caad8f3dbda5a4a120559`. El
Director autorizó exclusivamente P16 offline acumulativo y limitado a este P2.
P8-P15 permanecen congelados byte a byte y rechazados; no se ejecutó runtime ni
se tocó producción.

Paquete P16:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p16-resume-platform-20260906`.
Acumula las 137 rutas P15 y agrega nueve rutas P16, para `fileCount=146`. El
builder verifica primero todas las rutas P15 contra manifest/index congelados y
rechaza cualquier drift. El manifest e índice declaran
`approvalRequiredBefore=runtime-or-integration-receipt` y `runtimeExecuted=false`.

P16 hace obligatorio `networkConsumerIds` como array en helper actual, helper
histórico y fixtures preservados. La lista debe ser exactamente `[id]` cuando el
recurso está running y exactamente `[]` cuando está detenido, correlacionada con
el snapshot global de consumidores. Se rechazan ausencia, `null`, tipo
incorrecto, IDs extranjeros, extras y duplicados. Se conserva la semántica P15
de NetworkID retenido después de stop, con EndpointID/IPAddress vacíos y sin
consumer activo en detenido; running exige endpoint/IP interno válido y consumer
correlacionado. La evidencia primaria de esa semántica sigue siendo [Moby issue
#48851](https://github.com/moby/moby/issues/48851) y el recibo V5
`receipts/relay-real-v5/probe-real-relay.cjs:188-194`.

Validación offline desde `runtime`:

- `node --check` de core, fixture, suite y builder P16: PASÓ.
- `node --test --test-concurrency=1 resume-platform-p16.test.cjs`: PASÓ:
  `82/82`, `0` fallos, `0` omitidos, `0` cancelados.
- El TAP final está congelado en
  `v6-p16-resume-platform-focal.log`; incluye los 75 casos P15 y siete
  regresiones P16 de `networkConsumerIds`.
- Verificador independiente del paquete PASÓ: `146/146` rutas, tamaños y SHA;
  P15 base `137/137` preservado; manifest e índice coherentes.
- `git diff --check` y `harness-worktree guard` pasan al cierre.

Hashes P16:

- core `e2345ace9d6676fbb17ea9839dc231c12f33f645439f030d7349001cb6fa66db`;
- tests `3785519cb974c0a84ba969e117cd2e6e78778f3c20c93068db136ec171076a1f`;
- fixture `6c4d81f55ae1dcdb58e3923a1ac04b44b53ddf4dae1ea3f814985d625ade0db0`;
- baseline `0f1b1f7694e04a4cb288a852f931f86b00990f4b664a1221fc17d56dce1381ae`;
- approval `bfbc13fae053632f349a92e52fb292cdbf9e47c68e62d061de47c616562b13c6`;
- informe `957454193b8e54e93721fee5ea4c8e46ec723761b1127bf570a34d4bc19166f2`;
- delta `fc1b00beb1d4d6496c0ccd314baccb47e5a600e578a1836fb9c6553ec5791090`;
- log TAP `19ce01a38b8c623ab987717eda9e22a239add6c9e228792d50e2241cf29361c0`;
- builder `56586196192c34f1a199dd0085a068e0a681237de03e4126db67e2fe32695262`;
- manifest `1f1f46d07f9ae8a172ae7a44163a9b80139802426c74ae145a6a6878640c31b6`;
- índice detached `46fc064afcca68df9f01a680547b38f1b36383b19d2deaa6d3fb0b7e0d0325bc`.

P16 queda como **core offline correctivo preparado para recepción independiente
formal**. No se acredita Docker/Supabase/relay/red reales, SQL/Auth/seed/replay/E2E,
migraciones, secretos, datos de negocio, China/WeChat, QR/impresión ni la suite
completa de 159. No hubo commit, push, PR, merge, publicación ni cleanup
destructivo. **FUERA DE ALCANCE DETECTADO:** binding del adaptador productivo,
baseline fresco y cualquier mutación requieren recepción y autorización
separadas.

Cierre Worker: se libera el claim y se ejecuta `guard` inmediatamente; no se
elimina worktree ni rama.

## Correctivo offline P13 tras rechazo independiente de P12, 2026-09-06

El gate independiente P12 rechazó P12 para runtime/integración por tres P2; el
informe receptor es
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/independent-p12-resume-platform-final-review.md`, SHA
`5bd7f42faaf94c908cd20145b3dcba4718a76b2fe588e7d661e9bc9d268de02a`. El Director
autorizó exclusivamente P13 offline acumulativo. P12 permanece congelado byte a
byte y rechazado; no se ejecutó runtime ni se tocó producción.

Paquete P13:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p13-resume-platform-20260906`.
Acumula las 110 rutas P12 y agrega nueve rutas P13, para `fileCount=119`. El
builder verifica primero todas las rutas P12 contra manifest/index congelados y
rechaza cualquier drift. El manifest e índice declaran
`approvalRequiredBefore=runtime-or-integration-receipt` y `runtimeExecuted=false`.

P13 resuelve los tres P2: el camino exitoso valida un snapshot final único después
de `stopRelay` (correlación global↔helpers, residuals relays/execs/sessions,
filtro de proyecto, red, volúmenes, servicios y helper detenido); la expiración
durante stop impide `completed` pero deja cleanup permitido; y un candidato único
sólo adquiere ownership después de corroborar nombre, labels, phase, `Created`,
ausencia baseline, presencia global única e inspección del mismo ID. Candidatos
ajenos generan recibo `unaccredited`, no se detienen y la reconciliación acotada
puede continuar. El universo de candidatos incluye namespace de nombre y labels
de ownership/rol/fase; inconsistencias o colisiones bloquean antes del primer
start.

Validación offline desde `runtime`:

- `node --check resume-platform-p13.cjs` PASÓ.
- `node --check resume-platform-p13-fixture.cjs` PASÓ.
- `node --check resume-platform-p13.test.cjs` PASÓ.
- `node --check receipts/relay-connection-diagnostic-v6-p13-resume-platform-20260906/build-p13-package.cjs` PASÓ.
- `node --test --test-concurrency=1 --test-reporter=tap resume-platform-p13.test.cjs` PASÓ: `62/62`, `0` fallos, `0` omitidos, `0` cancelados; incluye los 53 casos aplicables de P12 y 9 regresiones P13.
- Corrida adicional `node --test resume-platform-p13.test.cjs`: `62/62` PASÓ.
- Verificador independiente del paquete PASÓ: `119/119` rutas, tamaños y SHA; P12 base `110/110` preservado.
- `git diff --check` y `harness-worktree guard` PASARON.

Hashes P13:

- manifest `109638976abaa11cbf5ce4449199cdc37617af77a65dea932df9db9b46193407`;
- índice detached `e58701a1efece86dbc7609a82e05c9dd5b6d79c5985bdd3e720903680b1e3da5`;
- core `44e1ee0d742e1e83a4809df5f5386485885e28aaa027870f55693b4eabc3f0e4`;
- tests `dd34e905bf3bdd4e4777d602d3e10a15fc937bb9049b9a2dd57c408ed4f87ace`;
- fixture `c5f773f4b8455442209b38a433f1d7ed25d3243a776ebe8ba9b1bbadaa816247`;
- baseline `f7fbc5261c5d60a5598938e9f5957a005e8b7a380b1119192b316e4f8fda97f1`;
- approval `4b30468f67aa0361f5b22f1d5d2febbfb978660d76906d428ad63ec8b908ee76`;
- informe `58ca447be14e98701770e4674a41455af5990c7e38d5782c7e7a3dd3b3e73278`;
- delta `69938e965a17d12fc229ff20ca24590a7255d1379c77d8dc07fc8302d7a719bd`;
- log TAP `f740f0e88fccb314c38a10aa6dd9aabad3ee74f4fac6c0abeb16e00e83effc18`;
- builder `2a231585e7ceb9c1a36c48cdd8979881f53a27fbb6bd649d81fba2a751e56392`.

P13 sigue siendo **core offline con adaptador operable pendiente**. No se
acreditan Docker/Supabase/relay/red reales, SQL/Auth/seed/replay/E2E,
migraciones, secretos, datos de negocio, China/WeChat, QR/impresión ni la suite
completa de 159. No hubo commit, push, PR, merge, publicación ni cleanup
destructivo. **FUERA DE ALCANCE DETECTADO:** binding del adaptador productivo,
baseline fresco y cualquier mutación requieren recepción y autorización separadas.

Cierre Worker: se libera el claim y se ejecuta `guard` inmediatamente; no se
elimina worktree ni rama.

## Correctivo offline P14 tras rechazo independiente de P13, 2026-09-06

El gate independiente P13 rechazó P13 para runtime/integración por dos P2; el informe receptor es
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/independent-p13-resume-platform-final-review.md`, SHA
`c51e20460c0af0f14d42d11e71a6159ae3da2f67ccd5669b836ad5d03bdd39fa`. El Director autorizó exclusivamente P14 offline acumulativo. P8-P13 permanecen congelados byte a byte; no se ejecutó runtime ni se tocó producción.

Paquete P14:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p14-resume-platform-20260906`.
Acumula las 119 rutas P13 y agrega nueve rutas P14, para `fileCount=128`. El builder verifica primero todas las rutas P13 contra manifest/index congelados y rechaza cualquier drift. El manifest e índice declaran
`approvalRequiredBefore=runtime-or-integration-receipt` y `runtimeExecuted=false`.

P14 resuelve los dos P2: repite frescura inmediatamente antes de cada `start` y `createRelay` después de cada preflight, y vuelve a comprobarla después de la última inspección del helper detenido antes de `completed/onReceipt`. Los tres negativos de TOCTOU cruzan `expiresAt` durante `before-start`, `before-relay` y la inspección final; no dejan mutaciones positivas vencidas ni `completed` vencido y cleanup sigue permitido.

El scope ya no usa cualquier `OWN_HELPER_KEYS` como señal global. Clasifica recursos propios de fase actual e históricos por namespace/role/owner/source apropiados, registra explícitamente fixtures V5 preservados y deja foreign los recursos de otros proyectos/owners con labels DTD genéricos. Se conservaron como positivos estructurales los recibos V5: helper `f3d711c2204f0e13975e90012fae4e6b6750713d4ebb5d79b0a7a329006025fd` (`dtd_relay_dtd-pr28-auth-02b5674f-20260906_real_probe_v5`, phase `probe-v5-20260906-01`) y fixture `970346684ff9823835326de8030eb5d25c622c7122c44caf854ecf5ef897e65e` (`relay-probe-fixture`, `removed:false`). Ninguno ajeno recibe stop.

Validación offline desde `runtime`:

- `node --check resume-platform-p14.cjs`, fixture, suite y builder: PASÓ.
- `node --test --test-concurrency=1 --test-reporter=tap resume-platform-p14.test.cjs`: PASÓ: `69/69`, `0` fallos, `0` omitidos, `0` cancelados.
- Corrida adicional `node --test resume-platform-p14.test.cjs`: `69/69` PASÓ.
- Verificador independiente del paquete PASÓ: `128/128` rutas, tamaños y SHA; P13 base `119/119` preservado.
- El log TAP finaliza con `1..69`, `# pass 69`, `# fail 0`.
- `git diff --check` y `harness-worktree guard` pasan al cierre.

Hashes P14:

- core `7f37efeff54b2ffa750c483156dc36a727e5bafe63f0be8dbfa55e5c75d36172`;
- tests `d1129065a2f49ece27a86a0cf49fa3c399ffb76f0b7dc3c7e4fecc0e9ff5e57b`;
- fixture `dbbfa5825ca22e8b3985089a411b9773e979909dcfea145a27de5b76068779aa`;
- baseline `8d7042b717a5c0928397e8cde465cc2d333286ec0076836258c96e5cd6c061f4`;
- approval `aecf5a26086d1f37b9e41ab5197b764a2872f0752d17c201af466e04e586b95e`;
- informe `ef0beb407bdd3e967420a0f10483111c044630ebd5ce3e73144494c6a23dc8c9`;
- delta `7969ab80f34fc168dca25bff6fcaaee631d74022ec002e3e7f1403011710a7d9`;
- log TAP `26e81f00c74ecea2f46cdcbaee68059ab4e274d3bc5ce6952ec0d579d932b9d3`;
- builder `b0d0bbf597dbae0f00a6ead814542b5654bbd88e286b3bb9cec0276b39d4e45d`;
- manifest `938cdf84dfc95cfd8bf1488f47283cf3dc836396ff328ec3c0767e660cd468f3`;
- índice detached `dec2e404767489bb032648d29444874ea042ef65c14556afcd8681964199833d`.

P14 sigue siendo **core offline con adaptador operable pendiente**. No se
acreditan Docker/Supabase/relay/red reales, SQL/Auth/seed/replay/E2E,
migraciones, secretos, datos de negocio, China/WeChat, QR/impresión ni la suite
completa de 159. No hubo commit, push, PR, merge, publicación ni cleanup
destructivo. **FUERA DE ALCANCE DETECTADO:** binding del adaptador productivo,
baseline fresco y cualquier mutación requieren recepción y autorización separadas.

Cierre Worker: se libera el claim y se ejecuta `guard` inmediatamente; no se
elimina worktree ni rama.

## Correctivo offline P15 tras rechazo independiente de P14, 2026-09-06

El gate independiente P14 rechazó P14 para runtime/integración por un P2 de semántica Docker de red; el informe receptor es
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/independent-p14-resume-platform-final-review.md`, SHA
`fbda5581fbf710556536e1bbe5835196673f6756e4c8680c06a3baafa485613c`. El Director autorizó exclusivamente P15 offline acumulativo. P8-P14 permanecen congelados byte a byte; no se ejecutó runtime ni se tocó producción.

Paquete P15:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p15-resume-platform-20260906`.
Acumula las 128 rutas P14 y agrega nueve rutas P15, para `fileCount=137`. El builder verifica primero todas las rutas P14 contra manifest/index congelados y rechaza cualquier drift. El manifest e índice declaran
`approvalRequiredBefore=runtime-or-integration-receipt` y `runtimeExecuted=false`.

La fuente primaria citada por la auditoría es Moby issue #48851 (`https://github.com/moby/moby/issues/48851`): después de `docker stop`, `network.Containers` queda vacío, mientras `NetworkSettings.Networks` conserva nombre/NetworkID y deja EndpointID/IPAddress vacíos. El recibo V5 `receipts/relay-real-v5/probe-real-relay.cjs:188-194` confirma que el flujo histórico solo ejecutó `docker stop`, sin disconnect.

P15 separa configuración de red retenida, endpoint/IP activo y consumidor de `network.Containers`. Detenido exige NetworkID exacto retenido, EndpointID/IPAddress vacíos, proceso false, execs vacíos y ausencia del consumer activo. Running exige NetworkID correcto, endpoint/IP interno válido y consumer correlacionado. El mock `stopRelay` conserva Networks y vacía únicamente endpoint/IP y consumer.

Se mantuvieron los positivos V5 del helper `f3d711c2204f0e13975e90012fae4e6b6750713d4ebb5d79b0a7a329006025fd` y fixture `970346684ff9823835326de8030eb5d25c622c7122c44caf854ecf5ef897e65e`. Se agregaron negativos para NetworkID incorrecto, endpoint/IP activo en detenido, detenido aún listado como consumer y running sin consumer.

Validación offline desde `runtime`:

- `node --check resume-platform-p15.cjs`, fixture, suite y builder: PASÓ.
- `node --test --test-concurrency=1 --test-reporter=tap resume-platform-p15.test.cjs`: PASÓ: `75/75`, `0` fallos, `0` omitidos, `0` cancelados.
- Corrida adicional `node --test resume-platform-p15.test.cjs`: `75/75` PASÓ.
- Verificador independiente del paquete PASÓ: `137/137` rutas, tamaños y SHA; P14 base `128/128` preservado.
- El log TAP finaliza con `1..75`, `# pass 75`, `# fail 0`.
- `git diff --check` y `harness-worktree guard` pasan al cierre.

Hashes P15:

- core `f0c4f82a865bd9b85c34f019e6ccde7a2509ea9ab02f6956b238fdf324cc1f37`;
- tests `6850e501cd82460c51591fc9be7fbf4d479b90c108e8aa2637f404b5e4a93b76`;
- fixture `f15d67da2409980985e4954e4dc2833c1af449a7fa06c32549073f7d16ca6b36`;
- baseline `0f1b1f7694e04a4cb288a852f931f86b00990f4b664a1221fc17d56dce1381ae`;
- approval `aac51a4ee5fb262e4ff5e96adb84c33e800a9237158376d14b8443949f1846f8`;
- informe `c11148d31a5fb1a5292cca6653dc512cfaacbf55de97f699b60ea5bf65131137`;
- delta `69da52afde5ff090a8c392e17fc0f0ed69809f124db5e9ec385d12be1068f266`;
- log TAP `86764e79f8025694e4363d70c93f59500ecec7b70981e3da9bad27e92fe1e053`;
- builder `e3b8a29c1a70324f4c2509b1eded0ebc0e9c62a63f62882bb3459b48bce941cb`;
- manifest `c77ab35265729083c394922aa65007f7185ffccadb6ddc2e9ef94b8592ddc10e`;
- índice detached `7ac76a4ed3456500b577ed6ea1e73cb342ecc1804ec26c64c21350a03cf04d25`.

P15 sigue siendo **core offline con adaptador operable pendiente**. No se
acreditan Docker/Supabase/relay/red reales, SQL/Auth/seed/replay/E2E,
migraciones, secretos, datos de negocio, China/WeChat, QR/impresión ni la suite
completa de 159. No hubo commit, push, PR, merge, publicación ni cleanup
destructivo. **FUERA DE ALCANCE DETECTADO:** binding del adaptador productivo,
baseline fresco y cualquier mutación requieren recepción y autorización separadas.

Cierre Worker: se libera el claim y se ejecuta `guard` inmediatamente; no se
elimina worktree ni rama.

## Sucesor P19 de integración operable, 2026-09-06

El Director autorizó preparar el sucesor offline P19 después de la revisión P18. P18 queda preservado byte a byte: `resume-platform-p18.cjs` conserva SHA256 `f58384cff3e694e3637b15d8c7ae4995ff5522a92f78d0136ea209607a21d1d7`. El sucesor corrige el ID real de `kong` a `ddc222aa5272701f9671692488465e54b85eaea46b3ae666f0198f4f20694e1a` y conserva la corrección separada en el contrato independiente.

Paquete externo preparado:
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/relay-connection-diagnostic-v6-p19-resume-platform-integration-20260906`

Índice: `v6-p19-integration-index.json`; estado `READY_FOR_DIRECTOR_APPROVAL`; SHA del índice `2ea1f5bd24b17426630602f171663c2467a670f0c66c29b5f84162c1ef28773d`.
Manifiesto: `integration-manifest-p19.json`; `manifestSha256=fddfbe2e9b73535772359e3a17f210c18d0727cf20ceb466b1d9ebee7156891f`.
Baseline readonly final: `d35c48399d7f113bac9b9bde5d76965266ffcca11124ebcda7a246c98d11e6ae`.

Artefactos ligados por el manifiesto:

- core P19 `8dfffb27436528db4bafef541afe677d950dd80eb2dab8a11715af49ea308c09`;
- adaptador `fe5fe36047887b47ba00b367b5ea4f53b51958c7818483c4049abce33c9c7e71`;
- entrypoint `7cad2464c1a5e30cb6c100c14a84397c955893481c2b960d5fc9251cd8410227`;
- child `phase-tcp-relay-p19.cjs` `4ebe9dcfa062194b1ed33a2f5234294f098ff87c17a72e784c0499f7c7d8a484`;
- dependencia P8 `p8ManifestSha256=d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe`.

Validación desde el runtime P19:

- `node --check` de core, adaptador, entrypoint, child, suite y builder: PASÓ.
- `node --test resume-platform-p19-integration.test.cjs`: PASÓ, `13/13`, 0 fallos, 0 omitidas; log `v6-p19-integration-focal.log`.
- La prueba de límite real inyectado ejecuta `createRelay -> ready -> HEAD -> stop`; usa `probePostgrestReadiness` real con `statusReader`/`fetchImpl` inyectados, verifica identidad helper, metadata `rootPid/jobAssigned` después de `ready`, y no emite `exec`.
- La prueba de fallo antes de ready fuerza rechazo del waiter, reordena labels como puede hacer Docker, recupera el ID por reconciliación de contenido y cierra proceso/helper.
- Cobertura parcial adicional en `v6-p19-failure-coverage.log`: fallo después de 3 starts (`cleanupComplete=true`) y fallo de relay después de 7 starts (`helperStopped=true`).
- `--inspect` final: PASÓ; 18 contenedores globales, 7 del proyecto, 2 volúmenes, contraste independiente 7/7; recibo `resume-prepared-p19-final.json`; `mutationAttempted=false`; `runtimeExecuted=false`.
- Contrato readonly: `docker-contract-readonly.json` SHA `4069902d1d7b7bf8e533e5cd24518e830a8fe6f5fae05ed7eb2fb51cf50d89ee`; todos detenidos, Kong corregido, sin rutas host crudas y sin mutación.

No se ejecutó `--resume`, `platform-started`, `start-platform-result`, child real, replay, SQL, Auth, seed ni E2E. El envelope de aprobación no fue escrito ni usado; el informe contiene un ejemplo completo para `start-v5-19a` y la ruta compatible `receipts/start-platform-attempts/start-v5-19a/`. No hubo commit, push, PR, merge, publicación ni cleanup destructivo.

FUERA DE ALCANCE DETECTADO: la prueba Docker/Supabase real queda pendiente de que el Director coloque un envelope válido, con `timeoutMs` y `expiresAt` adecuados al momento de ejecutar. El siguiente paso autorizado es esa prueba real; no se autoriza replay ni producción por arrastre.

## Ensayo P19 real y sucesor P20, 2026-09-06

El Director ejecutó exclusivamente el ensayo local autorizado `start-v5-19a`
con el envelope `060a13d09df89eb81a27244f72c95810029da39da1af6c776c97f1bcb5a2f87f`.
El child terminó `exit1` antes de `relay-ready`; los siete servicios fueron
detenidos, el helper `3769d385679a9af2c48b421bfcd9d3ecea2f147c44b49eb6d05d82dfaec85b4f`
quedó detenido, el Job no dejó sobrevivientes y no hubo cierre forzado. El
recibo P19 conserva `cleanup.complete=false` por una verificación demasiado
estricta que exigía listeners/`ready` después de un fallo pre-ready. El SHA del
mensaje de verificación es `33755594b7c7af9acdae87bb93c9501c9a5850d7032354b724465639cff2e258`.

El baseline readonly posterior, único válido para el siguiente intento, es
`runtime/receipts/director-post-19a-baseline.json`, SHA lógico
`dd34fd092d1adbf9b0965a575b7078e5cfa86b6a17315bc86fe9a1a0bff6597b`.
No se reutiliza el baseline ni el envelope de 19a.

Se preparó el sucesor externo P20 en:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-resume-repair-20260906`

Manifiesto `integration-manifest-p20-resume-repair.json`,
`manifestSha256=7ed32f88c16df7f5a40c68bf8b241a8dc7affb38cb030d1d3ac4b85bdbfa0851`.
El paquete liga los artefactos P20: core
`aebcdedb1434e781d4a44b6956a5509049ab696b40045ac2a44d381015f5c3b7`, adapter
`1e9678e6eff968892eaff9ec2acef764003fdb4dc24b32f64c495ae9f29eae52`, entrypoint
`b8a13ec91dbcb83ac8472837a77383a2bd98589e204667bde6f143ac7a1bc32f`, child
`077816118d19c0e479a7f4b20d3373cbf3212e16654c2555a1b751d0c48e336b`. El child
P20 valida el manifiesto P20, el paquete P8 y los siete pins antes de abrir
sockets; entrypoint/adapter usan `../runtime` para assets y recibos.

La reparación de cleanup P20 conserva la identidad y confinamiento del helper
y añade una rama detenida sin `ready`: exige Docker ID exacto, proceso/Job
cerrado y limpio (`cleanupComplete=true`, `survivingIds=[]`,
`receiptErrors=[]`), endpoints/IP vacíos, mounts/binds vacíos y execs vacíos.
`ready` sigue siendo obligatorio para éxito y HEAD.

Validación offline P20: `node --check` en core, adapter, entrypoint y child;
`node --test p20-resume-repair.test.cjs` terminó `4/4 PASS`, incluyendo un
preflight ejecutable del main child antes de sockets y un negativo con
survivor del Job. No ejecutamos Docker, `--inspect`, `--resume`, replay,
SQL/Auth/seed/E2E ni cambios en P19.

También quedó preparado el puente externo de replay P20 para consumir sólo
recibos completados del intento P20 en:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-replay-bridge-20260906`

Manifiesto `integration-manifest-p20.json`, SHA interno
`73d27e32038c691c8b53dd49b851f64e1ae0f35d00d3e71aa349ea6722119e26`; sus
pruebas terminaron `4/4 PASS`, aceptan recibos P20 con ambos hashes, rechazan
recibos P20 que sólo portan un hash P8 y ejecutan el preflight del child antes
de sockets. `checkPackage({validateRunner:true})` también pasó. El puente no
ejecutó replay ni reescribió recibos.

Siguiente paso operativo para el Director: crear un envelope nuevo para
`start-v5-20a` ligado al baseline `dd34fd...`, al manifiesto P20 y a los cuatro
artefactos; ejecutar desde el directorio P20:

`node resume-platform-p20-integration.cjs --resume --approval ..\\runtime\\resume-approval-envelope-p20-start-v5-20a.json`

El replay continúa bloqueado hasta que exista un `platform-started.json` y un
`start-platform-result.json` P20 completados, aprobación P8 separada y envelope
de bridge específico.

Reporte del bridge: `p20-replay-bridge-20260906/P20-REPLAY-BRIDGE.md`; documenta
los comandos `--plan` readonly y `--replay` condicionado a approvals separadas.

## Ensayo real P20 y plan readonly de replay, 2026-09-06

El Director ejecutó `start-v5-20a` con el envelope aprobado
`runtime/resume-approval-envelope-p20-start-v5-20a.json` (SHA
`9c70814eb8c0f4dad8eb80b18081f4d63d7ff6c230690da5e39863d1b5b189b1`). El
ensayo terminó completado: `platform-started.json` y
`start-platform-result.json` tienen `runtimeExecuted=true`, conservan
`manifestSha256=7ed32f88c16df7f5a40c68bf8b241a8dc7affb38cb030d1d3ac4b85bdbfa0851`
y `p8ManifestSha256=d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe`.
El helper observado fue
`9c40e8fcbbf84f94ed1a0a6d93d9297e5619bce3f96e325d13bf54c77aaf83b5` y el
`start-platform-result` registra `mutationCount=10`.

Se ejecutó solamente el plan readonly del bridge:

`node p20-replay-bridge.cjs --plan --start-attempt start-v5-20a`

Resultado `READY_FOR_REPLAY_APPROVAL`; recibo base
`receipts/start-platform-attempts/start-v5-20a`, ambos recibos validados con
los dos hashes. El plan quedó en
`p20-replay-bridge-20260906/p20-bridge-plan-start-v5-20a.json`.

Replay aún no se ejecuta. La aprobación actual del runner P8 es antigua,
corresponde a `start-v5-6c`, sólo autoriza `start-platform` y está expirada.
Para replay se necesita una aprobación P8 nueva y separada con `actions` que
incluya `replay`, `slotReleased=true`, intento `start-v5-20a`, hash P8 y
vigencia; además se necesita el envelope bridge `phase/action=replay` ligado
al manifest bridge `73d27e32038c691c8b53dd49b851f64e1ae0f35d00d3e71aa349ea6722119e26`
y al manifiesto P20. No se ejecutó SQL, Auth, seed ni E2E.

## Replay P20 ejecutado y plan seed-and-e2e, 2026-09-06

El Director activó la aprobación de replay separada para `start-v5-20a`:
runner SHA `ed2cf98f02a04e169d6668f3254ea2da96959fe92e4d10cef17a58e78fe2c243`
y envelope del bridge SHA
`dbf9f1ded72b01dc9fe2eae903f0ff5de6e07606ea0abb74c2821511fbaced14`.
El bridge permaneció congelado y el replay se ejecutó sólo contra el entorno
local TEST.

El replay terminó `failed` en la operación `local-sql`, exit code `3`;
`runtime/receipts/replay-result.json` SHA
`ea2d5133f0fc3745d9b53bde4300dfd428a8f0c97de42bc78701feb403353f37`.
El stderr está representado por SHA
`4868c8e13523de3dd81e88f4c623a565c2e06605cec51ce3c0496b56a0da96de`.
No existe `runtime/receipts/replay-completed.json`, por lo que seed-and-e2e
queda bloqueado. La limpieza del relay fue completa (`cleanupComplete=true`,
`survivingIds=[]`, `forcedCleanup=false`). El diagnóstico del Director es que
`postgres` no tiene privilegio para `ALTER SYSTEM SET
cron.launch_active_jobs='off'`; no se cambiaron roles ni configuración.
Cualquier corrección debe ser un intento de replay nuevo, acotado a la
configuración local con el rol administrativo existente, sin sobrescribir
recibos ni reutilizar identidad de intento.

Se preparó el plan externo de seed-and-e2e en:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-plan-20260906`

Incluye `P20-SEED-E2E-PLAN.md` (SHA
`ed3b424b82e2d17266cdd719fe9ad8ffccb1f8ad2329889299fd9f725f9ba5f2`, sin
espacio en el valor; la forma canónica es
`ed3b424b82e2d17266cdd719fe9ad8ffccb1f8ad2329889299fd9f725f9ba5f2`) y
`p20-seed-e2e-18-tuples.json` (SHA
`f0a5d8bef3ec27694a1ce83a939d4322ab46224d8c756ce1b27e18b70504b213`).
El JSON fue generado desde las exportaciones del runner P8 y valida seis
selectores, tres proyectos y exactamente 18 tuplas (producto cartesiano).

Comando retenido para cuando el replay correctivo haya producido
`replay-completed.json` con `status=completed`, hash P8 y `applied=381`:

`node run-local-auth-p20-replay.cjs --seed-and-e2e`

Debe ejecutarse desde `p20-replay-bridge-20260906` con una aprobación nueva
en `runtime/receipts/director-runtime-approval.json`: `phase=local-runtime`,
`approved=true`, `slotReleased=true`, `actions` incluyendo `seed-and-e2e`, hash
P8 `d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe`, hash
P20 `7ed32f88c16df7f5a40c68bf8b241a8dc7affb38cb030d1d3ac4b85bdbfa0851`,
`startAttemptId=start-v5-20a`, red local coherente y expiración futura. El
runner vuelve a comprobar la aprobación antes del seed canónico y antes de
Playwright.

La colección esperada es exactamente:
`comments-lifecycle.spec.ts:108`, `gastos-expense-void.spec.ts:76`,
`gastos-expense-void.spec.ts:99`, `global-search.spec.ts:52`,
`global-search.spec.ts:68` y `nomina-settlement-void.spec.ts:14`, cada una en
`chromium`, `mobile-chrome` y `mobile-safari` (18 filas). El plan exige
`auth-selection-observed.json` con `status=passed`, `collection=true`, y
`auth-selection.json` con `verifiedBeforeSeed=true`; sólo acepta E2E con
`total=18`, `passed=18`, `skipped=0`, `failed=0`, `globalErrors=0` y filas
idénticas. No se inició Auth, seed ni E2E en esta preparación.

FUERA DE ALCANCE DETECTADO: reparar el replay mediante configuración local,
volver a ejecutar replay con identidad/recibos nuevos y obtener
`replay-completed.json`. Hasta entonces el plan seed-and-e2e sigue
`BLOCKED_REPLAY_NOT_COMPLETED`.

## Sucesor de replay v21, 2026-09-06

Por instrucción del Director se preparó un sucesor externo aislado del bridge
P20 congelado en:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-replay-repair-v21-20260906`

Manifiesto `integration-manifest-p20-replay-repair-v21.json`, SHA
`9809a77c49daba46899d045d66ccffc9ec51d78dc6b840d9daf3dcf257d1ce0e`.
Liga P20 `7ed32f88c16df7f5a40c68bf8b241a8dc7affb38cb030d1d3ac4b85bdbfa0851`,
P8 `d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe`,
sourceHead `02b5674fd11df9086732e8b001c1c6470a5a0439`, proyecto
`dtd-pr28-auth-02b5674f-20260906`.

El runner `run-local-auth-p20-replay-repair-v21.cjs` tiene SHA
`98f13a9133872aef1c6ba2e89046ed4e878a3d6cb231b1e20f4ccc59e7ebe8f0` y exige
`sourceStartAttemptId=start-v5-20a`, `startAttemptId=start-v5-20a` y el nuevo
`replayAttemptId=replay-v21-20a`. Lee el arranque fuente sólo desde
`receipts/start-platform-attempts/start-v5-20a/`; crea lock y recibos propios
bajo `receipts/replay-attempts/replay-v21-20a/`. No copia ni sobrescribe
`platform-started`, `start-platform-result` ni el replay fallido.

La configuración local de cron queda separada de las migraciones:

- `supabase_admin`: comprueba identidad/`rolsuper`/`has_parameter_privilege`,
  ejecuta `ALTER SYSTEM SET cron.launch_active_jobs='off'`, `pg_reload_conf()`
  y verifica el valor efectivo;
- `postgres`: ejecuta el SQL de las migraciones y el probe de migración;
- no hay `GRANT`, cambios de roles ni elevación persistente.

Prueba inyectada `p20-replay-repair-v21.test.cjs`: `PASS`; las cuatro
operaciones de configuración usaron sólo `supabase_admin`, la operación de
migración inyectada usó `postgres`, y el recibo capturado conservó
`attemptId=replay-v21-20a` y `replay-result.json`. Log SHA
`b66d1c8b0281092d9d1bd204996077f3eb5eab35b38b145f39170ba4be10e686`.
`node --check` y `node run-local-auth-p20-replay-repair-v21.cjs --check`
terminaron correctamente; `--check` fue readonly.

Comando retenido para revisión/ejecución del Director, no ejecutado:

`node run-local-auth-p20-replay-repair-v21.cjs --replay`

La aprobación nueva debe vivir en `runtime/receipts/director-runtime-approval.json`
con `approved=true`, `phase=local-runtime`, `slotReleased=true`,
`actions` incluyendo `replay`, `manifestSha256` P8, `p20ManifestSha256` P20,
`sourceStartAttemptId/startAttemptId=start-v5-20a`,
`replayAttemptId=replay-v21-20a`, `reuseNetworkId=d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`,
`transportProfile=docker-exec-relay-v5` y `expiresAt` futuro. Esta aprobación
es distinta de la de `start-v5-20a`, de la aprobación del replay fallido y de
cualquier aprobación futura de seed-and-e2e.

No se ejecutó SQL, Docker mutable, Auth, seed ni E2E. El bridge P20 y todos
los recibos anteriores permanecen intactos.

## Revisión v21: identidad de fase y manifiesto propio, 2026-09-06

La revisión detectó que el relay heredaba `phaseId=start-v5-20a-replay` y
colisionaría con el directorio creado por el fallo anterior. El sucesor v21
queda corregido: el `phasePlan` interceptado sólo para `replay` usa una
identidad sintética validada para el contrato (`start-v5-replay-v21-20a`) y
sobrescribe la identidad observable a `phaseId=replay-v21-20a-replay`,
helper `dtd_relay_dtd-pr28-auth-02b5674f-20260906_replay-v21-20a-replay` y
`receiptBase=receipts/relay-attempts/replay-v21-20a-replay`. El plan conserva
`sourceStartAttemptId=start-v5-20a`; `phase-tcp-relay.cjs`, labels, readiness y
cleanup reciben el nuevo `phaseId` y no reutilizan el relay anterior.

`checkPackage()` del sucesor ahora valida además el manifiesto propio v21:
hash canónico, identidad P8/P20, allowlist y hashes de runner/test. Manifiesto
interno actualizado: `712fa988efb3aa121ec531dca0746ff38f6549af5aa06fbdce249329400c5d35`;
runner `82e0a0d4a24c5c2c46a63199d6f629458a76a76f5e74efbfd4c422a9fd5cd5df`;
test `c824938686834a86787a64ea89a6d91dd523b3968c1302919bda51f5f27497d9`.

La prueba inyectada quedó ampliada para cubrir runner -> `phasePlan`: valida
las 4 operaciones SQL con `supabase_admin`, la migración con `postgres`, el
`replayAttemptId` propio, el `phaseId`/helper/recibo `replay-v21-20a-replay` y
rechazo de reutilización del arranque. Resultado `PASS`; log conserva SHA
`b66d1c8b0281092d9d1bd204996077f3eb5eab35b38b145f39170ba4be10e686`.
`node --check` y `--check` del runner pasaron después de reconstruir el
manifiesto. No se ejecutó SQL ni Docker mutable.

Comando retenido, todavía sin ejecutar:

`node run-local-auth-p20-replay-repair-v21.cjs --replay`

La aprobación debe seguir usando `manifestSha256` P8 y ligar también
`p20ManifestSha256` P20, `sourceStartAttemptId/startAttemptId=start-v5-20a` y
`replayAttemptId=replay-v21-20a`; recibos fuente y recibos propios quedan
separados.

## Revisión v21: frontera child P8, 2026-09-06

La identidad de fase parcheada en memoria del runner no atravesaba el proceso
separado del child P8. El sucesor ahora incluye `phase-tcp-relay.cjs` local y
pasa `root=paquete` al `relay-lifecycle`; el child local importa el runner
v21, valida aprobación/plan con `phaseId=replay-v21-20a-replay`, usa los
recibos de relay propios y lee sólo manifests/worker/identity desde
`../runtime`. El child expone `preflightOnly` para probar su `main` real sin
abrir sockets.

La prueba inyectada ejecuta ese `main` real con plan/approval v21 y `inspect`
de pins inyectado; valida la frontera parent -> child y los siete pins antes
de cualquier socket. El `phaseId`, helper y `receiptBase` esperados son
`replay-v21-20a-replay`,
`dtd_relay_dtd-pr28-auth-02b5674f-20260906_replay-v21-20a-replay` y
`receipts/relay-attempts/replay-v21-20a-replay`.

Manifiesto v21 reconstruido: SHA interno
`159306324e7299b395c952d2e3b866a04e59152c13d069453841284f8d03bd62`;
runner `51a3c22ebf10fed71073de61f2c1274e9631cf0c84d468940a81b34507679c85`;
child `736fa57f57192583ce8490a0129c376d923e0d31f73f365ba19e99f74bba10be`;
test `9cde7d02347a7c3f1c820a27ea980947d17be78baf9576ed130005943c3a8e4c`.
Resultado de prueba `PASS`, log SHA
`b66d1c8b0281092d9d1bd204996077f3eb5eab35b38b145f39170ba4be10e686`;
`node --check` y runner `--check` exit 0, todo readonly.

No se ejecutó SQL ni Docker mutable. El comando retenido sigue siendo:

`node run-local-auth-p20-replay-repair-v21.cjs --replay`

La aprobación nueva debe ligar P8/P20, `sourceStartAttemptId/startAttemptId` a
`start-v5-20a` y `replayAttemptId=replay-v21-20a`, y el runner/child deben
mantener esa separación de recibos.

## Revisión v21: timeout explícito de replay, 2026-09-06

El relay P8 limitaba `replay` a 900000 ms. El sucesor v21 ahora exige en la
aprobación y en el manifiesto `replayTimeoutMs=2400000` (40 minutos) como
máximo explícito; `phasePlanForRepair` lo reduce sólo si `expiresAt` deja menos
tiempo. El child v21 reconstruye el mismo `phasePlan` y valida el mismo
`timeoutMs`, por lo que parent y child quedan ligados al límite aprobado.

Manifiesto interno actualizado:
`b8d8ddad6b78f580ff7e32f5fc98d3a2e9e3917a4bf18cd077a7d535ad7cdfc1`;
runner `0a98aeadf5630943d44e772f74e2a75e73b4be577d00ec4fad1ad3f3f3249efc`;
child `736fa57f57192583ce8490a0129c376d923e0d31f73f365ba19e99f74bba10be`;
test `2eedda3bf252fd507520a518f2e9346b3629532eaa4b49a0a1303d1d93ee22fe`.
Prueba y `--check` siguen en `PASS`/exit 0 readonly; log de prueba SHA
`b66d1c8b0281092d9d1bd204996077f3eb5eab35b38b145f39170ba4be10e686`.

La aprobación para el comando retenido debe incluir además:

`replayTimeoutMs=2400000`

junto con P8/P20, `sourceStartAttemptId/startAttemptId=start-v5-20a`,
`replayAttemptId=replay-v21-20a`, red, perfil y expiración futura. No se
extendió el timeout de forma ilimitada ni se ejecutó SQL/Docker mutable.

## Conector seed-and-e2e v22, 2026-09-06

Mientras el Director ejecuta replay v21 se preparó, sin iniciar Auth/seed/E2E,
un conector separado en:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v22-20260906`

Manifiesto `integration-manifest-p20-seed-e2e-v22.json`, hash interno
`1d64449b36ba70ca47b117bf6fe4ece52e2af6e7d2c59575017669b2f0f5bd41`.
Runner `1ccf5f784095c038dd3ce5967a1fc796458c68dae2f7636ae80725a5ed7b3bec`,
test `df7fcede2e6d5345c9ee30a3236ba4c338caeefa89e6ce809a82265c15820f7e`,
log `058971f5f7f028e1366f12e292ee5d466566b0bcdcfdbfb1c78091c69ef1d418`.
Liga P8 `d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe`,
P20 `7ed32f88c16df7f5a40c68bf8b241a8dc7affb38cb030d1d3ac4b85bdbfa0851` y
sourceHead/proyecto del trabajo.

El runner sólo consume como prerequisito:

`runtime/receipts/replay-attempts/replay-v21-20a/replay-completed.json`

No usa ni crea `runtime/receipts/replay-completed.json`. Valida en ese recibo
los hashes P8/P20, `sourceStartAttemptId=start-v5-20a`,
`replayAttemptId=replay-v21-20a` y `applied=381`; cualquier ausencia o
mismatch detiene el seed antes de cualquier mutación.

La aprobación futura de seed-and-e2e debe ser nueva y separada: `phase=local-runtime`,
`actions` incluye `seed-and-e2e`, `approved=true`, `slotReleased=true`, hashes
P8/P20, `startAttemptId/sourceStartAttemptId=start-v5-20a`,
`replayAttemptId=replay-v21-20a`, `seedE2EAttemptId=seed-v22-20a`,
`replayCompletedReceipt` con la ruta futura, red `d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`,
perfil `docker-exec-relay-v5` y expiración futura.

Comando retenido, no ejecutado:

`node run-local-auth-p20-seed-e2e-v22.cjs --seed-and-e2e`

La prueba del conector terminó `PASS` y `--check` exit 0 readonly. La selección
sigue ligada al plan de 18 tuplas: seis selectores por
`chromium`, `mobile-chrome` y `mobile-safari`.

## Replay v21: causa reproducida en 0038 y sucesor de recuperación v23, 2026-09-06

El replay real `replay-v21-20a` terminó `failed` en
`supabase/migrations/0038_service_role_grants_all_tables.sql`, salida 3.
La limpieza del relay fue verificable (`cleanupComplete=true`,
`survivingIds=[]`, `forcedCleanup=false`). Quedaron exactamente 38 recibos
`APPLIED`, desde 0001 hasta 0037; no existe `replay-039.json`. El resultado
`replay-result.json` conserva SHA
`4ebb37953887d2cac6ac4fa849397c1c2f2e19fa91bef8fcc2b711e0d2cc5a6b` y el
stderr del SQL conserva SHA
`10c38e6dc330225966626012c516ebc279f99b88dc6f841691f10072abcb79f5`.

El SQL histórico 0038 permanece sin cambios y tiene SHA
`8c944119ffe62be34357ed83040cc098bb6a921dfa3a86f17b6a664c95a2ee6f`. La
reproducción de solo lectura del predicado exacto falla con
`relation "public.instances" does not exist`: `has_table_privilege` recibe el
nombre textual `public.<relname>` y puede resolverse antes del filtro de
namespace, por lo que una relación `instances` de otro schema provoca una
resolución inválida. La enumeración de las 59 tablas públicas pasa; la causa
queda separada del problema anterior de `ALTER SYSTEM`.

Se preparó el sucesor externo:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-replay-recovery-v23-20260906`

El manifiesto v23 tiene SHA interno
`5bcb33d98e413cff52a55bca29ab38fc539a6e4bea856b8ff3a89daa682ae2c4` y liga el
padre v21 `b8d8ddad6b78f580ff7e32f5fc98d3a2e9e3917a4bf18cd077a7d535ad7cdfc1`,
P8 `d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe` y P20
`7ed32f88c16df7f5a40c68bf8b241a8dc7affb38cb030d1d3ac4b85bdbfa0851`.
Runner `35483e1912b912629f9760dc1abbe6e6b66ff2b9e38e97b7d0b94349a58c7330`,
child `21dc4a08f27acf21333dc333f77fa54425fd12e1d2086625d4cfaa127caedea2`,
test `dea3c7dd86201582a255c44355665410f39b436e8b66d0ae9a90f440874c21b7` y
SQL de compatibilidad `d7271d12674794fb7f78b50fc821ec879c4dff65abaef77184840d4cea795714`.

La recuperación v23 conserva ruta/SHA del histórico en el recibo, agrega
`executionSha256` y ejecuta el SQL OID-qualified solo para 0038. Antes de
mutar valida, en modo lectura, la cadena v21 completa (38 recibos, ruta/SHA
contra `replay-manifest.json`, último 0037, ausencia de `replay-039.json`) y
exige que la base tenga el schema parcial. Parte `applied` en 38, no repite
los recibos previos, escribe en `replay-v23-20a` y solo puede completar con
`applied=381`; no hace reset/drop ni reescribe v21.

Prueba readonly v23: `PASS`. `node --check` para runner, child y test: exit 0.
Runner `--check`: exit 0. El comando retenido, sin ejecutar, es:

`node run-local-auth-p20-replay-recovery-v23.cjs --replay`

La ejecución requiere aprobación fresca y separada que ligue P8/P20,
`sourceStartAttemptId/startAttemptId=start-v5-20a`,
`replayAttemptId=replay-v23-20a`, `replayTimeoutMs=2400000`, red aprobada,
perfil y expiración futura. Seed/E2E sigue fuera de alcance y v22 permanece
congelado.

## Conector seed-and-e2e v24 para replay v23, 2026-09-07

El Director pidió el sucesor del conector v22 mientras v23 se ejecuta. Se
preparó y dejó sin ejecutar:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v24-20260906`

El manifiesto interno v24 tiene SHA
`6b251f7fde19e678d3f59b5e0c5d09d0e1da6002bd3d0bb3908d12abe5f13932`.
Liga recuperación v23 `5bcb33d98e413cff52a55bca29ab38fc539a6e4bea856b8ff3a89daa682ae2c4`,
recibo futuro `receipts/replay-attempts/replay-v23-20a/replay-completed.json`,
`replayAttemptId=replay-v23-20a`, `seedE2EAttemptId=seed-v24-20a`, y los
recibos de compatibilidad 0038: histórico
`8c944119ffe62be34357ed83040cc098bb6a921dfa3a86f17b6a664c95a2ee6f` y
ejecución OID `d7271d12674794fb7f78b50fc821ec879c4dff65abaef77184840d4cea795714`.

El runner valida que el replay v23 tenga `applied=381`,
`resumedFrom.attemptId=replay-v21-20a`, 38 recibos hasta 0037 y exactamente
un `replayCompatibility` para 0038 con ambos hashes. Se agregó una base de
recibos propia `receipts/seed-and-e2e-attempts/seed-v24-20a`; el relay propio
usa `phaseId=seed-v24-20a-seed-and-e2e` y
`receipts/relay-attempts/seed-v24-20a-seed-and-e2e`, sin reutilizar la
identidad de arranque ni la de replay. El child `phase-tcp-relay.cjs` está
incluido en la allowlist, importa el runner v24, reconstruye el phasePlan y
valida la identidad antes de sockets.

Hashes finales: runner
`60377253040954781e62693874c07300f5be84ef3dff9331efc39e4d5a457bed`; child
`e68b5cbb45582d889d5baf73710dcec85b94ec21def9f40727c47ab6954eb920`; test
`9f260aacf7fc819d3a08a21451cdb930fb065881f5ac1d14e2c9d53220435934`; reporter
`9230361bb299f314a324a98449af5f1e6ff428c10c75a1bdfc8a1a1082fe9727`.
Prueba readonly `PASS`, con preflight del `main` real del child
`PREFLIGHT_PASSED`; `node --check` de runner/child/test exit 0; `--check`
exit 0. Log SHA `2f8d2e04859dc5d1a0486aec00ad7eca629b915c766a7d2677df3a6c7cd4ff72`;
check SHA `d62087e6377e0d747362c5194641d767596441e456d00833dcda4c720aa4461a`.

Comando retenido, no ejecutado:

`node run-local-auth-p20-seed-e2e-v24.cjs --seed-and-e2e`

Requiere aprobación nueva y separada con hashes P8/P20, identidad
`start-v5-20a` como fuente, `replay-v23-20a`, `seed-v24-20a`, red/perfil y
expiración futura. v22 permanece congelado y no se ejecutó ninguna fase
seed/E2E.

## Estado posterior de v23: corte en 0239, 2026-09-06

La ejecución real v23 alcanzó `replay-233.json` (`0238_referrals_accredited_at.sql`)
y falló en `replay:.../0239_applied_migrations_rpc.sql`, orden 234. El
resultado conservado está en
`runtime/receipts/replay-attempts/replay-v23-20a/replay-result.json`; el fallo
tiene exit code 3 y stderr SHA
`8a3cdeccac008a8d12e1cd4a3fb5d703b4ca46335673beea5f65a9f3ff59f9d0`.
La limpieza del proceso local reporta `cleanupComplete=true` y
`survivingIds=[]`, pero `relayCleanup.complete=false` por
`RELAY_EXIT_FAILED`; el resultado marca `requiresAttention=true`. No existe
`replay-completed.json`.

El source 0239 tiene SHA
`abd7dc8e7a077363e51a60d5a412251777710c54539cc5277ff41459b07d668f` y crea
la RPC `public.applied_migration_names()` sobre
`supabase_migrations.schema_migrations`, con `search_path=''`, `REVOKE` a
public/anon/authenticated y `GRANT EXECUTE` a `service_role`. El siguiente
paso es diagnóstico read-only de 0239 y sucesor con corte v23 real; no se
repite v23 ni se habilita v24 mientras falte un replay completed con cleanup
completo. El conector v24 queda preparado pero bloqueado por sus gates.
La validación del conector también exigirá `replay-result.json` del mismo
`replay-v23-20a` con `status=completed`, `requiresAttention=false` y cada
proceso con `cleanupComplete=true` y cero supervivientes, además del hash
canónico real del manifiesto v23 (no solo el literal del conector).

Para evitar globals stale, v24 incluye su propio `local-progress-reporter.cjs`;
collection y Playwright escriben y leen exclusivamente
`receipts/seed-and-e2e-attempts/seed-v24-20a`. El reporter rechaza otros
directorios. Estos cambios quedan reflejados en los hashes anteriores; no se
ejecutó seed/E2E.

## Sucesor v25: ledger canónico local y cierre half-close, 2026-09-07

A solicitud del Director se preparó el paquete externo:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-replay-recovery-v25-20260907`

El manifiesto canónico v25 tiene SHA interno
`0cba4c7c2125d41aad4d383ebe3665304e2e670ef3ad0ff0b0c9b11c879cee5f` y una
allowlist de seis artefactos: runner, child, worker, SQL de compatibilidad 0038,
bootstrap del ledger y prueba. Hashes ligados:

- runner `456c7dfb8312c5a0e4f74af5cf3a307f98f5d5e5c754ba67e027270e72fd608e`;
- child `55c13e1819fbf091b797cba5ece71223d90c1d4e2a44e9c84187748d2711ce16`;
- worker `43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5`;
- bootstrap `7b718b0e5402ab51050594461bc5db1a5b30d344db4408e51a5107be7dd9a6ae`;
- SQL 0038 `576eae8cbd1f35182c8063173d30f79192697a3e1d6e42fa6f877af020dabbef`.
- test `4e1294e06820fa0d9eb91a2b13642a705d937b58d634d83d840cfacdad99988c`.

El runner valida primero `to_regnamespace`/`to_regclass` sin referenciar una
tabla ausente. Si falta el ledger crea solo el schema y la tabla canónicos de
Supabase CLI (`version text primary key, statements text[], name text`), sin
filas, `GRANT`, cambio de roles ni `ALTER SYSTEM`; después verifica propietarios
`postgres`, columnas, PK, conteo cero y ausencia de `USAGE`/`SELECT` de
`service_role`. Escribe `ledger-bootstrap.json` con `rowsInserted: 0`. Si ya
existe una forma no canónica, filas o privilegios, falla antes de migrar.
La creación y ese gate de forma/privilegios se ejecutan en la misma transacción;
un gate fallido hace rollback y no se marca bootstrap completado. Director
confirmó por probe read-only que no hay `pg_default_acl` global aplicable a
`supabase_migrations`; se conserva además la verificación posterior.

El replay valida y conserva la cadena exacta de 38 recibos v21 más 195 recibos
v23 (233 APPLIED), con último `0238_referrals_accredited_at.sql`, sin
`replay-234.json`; reanuda el siguiente SQL en 0239. No importa historia ni
repite `ledgerOnly`, 0038 ni el bootstrap Auth 0058 ya aplicado en v23. La
compatibilidad OID de 0038 mantiene la ruta y SHA históricos y separa
`executionSha256` `d7271d12674794fb7f78b50fc821ec879c4dff65abaef77184840d4cea795714`;
el SQL v25 `576eae8cbd1f35182c8063173d30f79192697a3e1d6e42fa6f877af020dabbef`
no se ejecuta para esa migración ya completada.

El worker incluye el modo explícito `stream-close-remote` solo para API; DB y
mail siguen en modo `stream`. La prueba abre un servidor TCP real, entrega
`ok`, envía FIN remoto y exige terminal `completed` con worker exit 0 antes del timeout. Esto
corrige el half-close observado en v23 sin declarar limpia la ejecución v23:
su relay quedó `complete=false` aunque el Job local no dejó supervivientes.

Validación local v25: `node --check` de runner/child/worker/test **PASÓ**;
`node p20-replay-recovery-v25.test.cjs` **PASÓ**; `node
run-local-auth-p20-replay-recovery-v25.cjs --check` **PASÓ**. No se ejecutaron
SQL, Docker, Auth, seed, Playwright ni runtime real. README y auditoría del
paquete documentan la evidencia y los límites. No hay commit, push, PR, merge ni
despliegue; el siguiente paso es revisión explícita del Director.

## Conector seed/E2E v26 para replay v25, 2026-09-07

Con v25 congelado, se preparó el conector externo:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v26-20260907`

El manifiesto interno v26 tiene SHA
`4b247b28499fb078bc9dd27d34ef37ec2c38d2a8f015293e70dcba7eaeef5644` y liga el
manifiesto v25 `0cba4c7c2125d41aad4d383ebe3665304e2e670ef3ad0ff0b0c9b11c879cee5f`,
P8/P20, replay `replay-v25-20a` y seed `seed-v26-20a`. Sus cinco artefactos
ligados son runner `6f01cdad30a3324616e355a0b285bd7a2495d54bc7eb8ae55430ed966529e8c0`,
child `19a94e1b14bfca3c52c2773a510250f49901ce1a9cc9d06d487ba84f98f7169d`,
worker v25 `43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5`,
reporter `a44955bc8427e53d98e7d6ae673494bc45abcc9fcc2f5401fad28654851a2594` y
test `18dc010715d31b457347bc631903e02a2c6d21f42e461b1eb839171f10736748`.

El conector exige `replay-completed.json`, `replay-result.json` y
`ledger-bootstrap.json` del mismo replay v25. Valida `applied=381`, la cadena
233 (38 v21 + 195 v23, último 0238), `continuedFrom=replay-v23-20a`,
compatibilidad 0038 histórica `d727...`, ledger canónico vacío con
`rowsInserted=0` y cleanup completo sin supervivientes. El child usa el relay
corregido de v25: `stream-close-remote` solo para API; DB/mail mantienen
`stream`. El reporter escribe exclusivamente en
`receipts/seed-and-e2e-attempts/seed-v26-20a`.

Validación v26: `node --check` de runner/child/worker/test **PASÓ**; prueba del
conector **PASS** con `PREFLIGHT_PASSED` del `main` real del child; runner
`--check` **PASÓ**. No se ejecutaron SQL, Docker, Auth, seed, Playwright ni
runtime real. La aprobación seed debe ser nueva y separada, con
`seedE2EAttemptId=seed-v26-20a`; no autoriza merge, deploy ni producción.
## Sucesor v27: reparación transaccional del corte ACL en 0268, 2026-09-07

Con v25/v26 congelados, se preparó el paquete externo:

C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-replay-recovery-v27-20260907

El corte real v25 conserva 262 migraciones APPLIED (38 v21 + 195 v23 + 29 v25);
el último recibo es 0267_audit_contract_append_only.sql. v25 falló al iniciar
0268_tenant_lifecycle_guardrails.sql, con exit 3 y stderr SHA
3cc5a48ce96d897a4a170b8f728fa51e349aecdc2662fbc2ef9b84a0b362ae59. Su relay
terminó con rootExit=0, hostExit=0, cleanupComplete=true,
survivingIds=[], forcedCleanup=false y requiresAttention=false. No
existe replay-263.json.

El diagnóstico read-only confirmó antes de la migración canónica
has_table_privilege(anon, public.tenants, DELETE)=true,
authenticated=true y service_role=true; los privilegios CRUD restantes de
service_role (SELECT/INSERT/UPDATE) siguen efectivos. La causa se conserva
como evidencia del preflight de 0268: no se editó la migración histórica ni se
escribió una fila de negocio.

v27 agrega tenant-acl-compatibility-v27.sql, ligado por SHA
f76cbc548e41aada24e6bd55900e56082b17bdaf97a85b44b3695b812a57eeb4. El SQL
solo exige observar el mismatch, revoca DELETE de public, anon y
authenticated, y comprueba que esos roles queden sin DELETE mientras
service_role conserva SELECT/INSERT/UPDATE/DELETE antes de entrar a 0268.
El runner concatena ese SQL con la fuente canónica 0268
(SHA c7102c9728ac33ed0213fd648a76f204efca9bb0e862023d73a3b581a9b039ac) y
los ejecuta mediante una única operación --single-transaction; si el
preflight canónico falla, el REVOKE también revierte. Después exige el
postestado de 0268: DELETE falso para los tres roles y SELECT/INSERT/UPDATE
verdaderos para service_role. El recibo de la nueva migración conserva el
SHA de la fuente, el SHA del SQL de compatibilidad y las sondas before/after.

El manifiesto interno v27 tiene SHA
c083b897351a88aeff479335edae103379cb5cdc8bf3d55873385587b5ed508f y liga el
manifiesto v25 0cba4c7c2125d41aad4d383ebe3665304e2e670ef3ad0ff0b0c9b11c879cee5f.
Hashes de artefactos:

- runner aafa6c2b30c375db9a75ee3f19429eb93512435eca7c3c258ccc2ffb63afa2c8;
- child ad3968989474c6499e95b7b178cf1cc1dc01798f26dd7ae3e31903cab13e9096;
- worker 43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5;
- SQL histórico 0038 576eae8cbd1f35182c8063173d30f79192697a3e1d6e42fa6f877af020dabbef;
- bootstrap ledger 7b718b0e5402ab51050594461bc5db1a5b30d344db4408e51a5107be7dd9a6ae;
- compatibilidad ACL f76cbc548e41aada24e6bd55900e56082b17bdaf97a85b44b3695b812a57eeb4;
- test 3dd73989915be431e0af0cd3154fa09901d1f204ae2a99eaa42d48a7899a3055.

La validación local final quedó PASÓ: node --check de runner, child,
worker, test y builder; node p20-replay-recovery-v27.test.cjs devolvió
status=PASS con prueba TCP real half-close y preflight del main real; y
node run-local-auth-p20-replay-recovery-v27.cjs --check devolvió exit 0 con
las dependencias y el allowlist esperado. No se ejecutaron SQL, Docker, Auth,
seed, Playwright ni el runtime v27: ese paso queda NO EJECUTADO y requiere
una aprobación nueva y separada.

No hay commit, push, PR, merge ni despliegue. Pendiente: revisión explícita del
Director y, si procede, un recibo nuevo que autorice replay-v27-20a.

## Conector seed/E2E v28 desde replay v27, 2026-09-07

Por encargo del Director se preparó el paquete externo sucesor:

C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v28-20260907

El conector liga el replay completado futuro de replay-v27-20a y conserva la cadena
previa de 262 APPLIED: v21=38, v23=195 y v25=29, con último path
0267_audit_contract_append_only.sql. Exige resumedFrom=replay-v21-20a,
continuedFrom=replay-v23-20a y continuedFromV25=replay-v25-20a. El resultado final
del replay debe declarar applied=381, status=completed, requiresAttention=false,
rootExitCode/hostExitCode=0, cleanupComplete=true, forcedCleanup=false y cero
survivientes por proceso.

El gate ACL exige tenantAclCompatibility para
supabase/migrations/0268_tenant_lifecycle_guardrails.sql con efecto
revoke-delete-client-roles y SHA f76cbc548e41aada24e6bd55900e56082b17bdaf97a85b44b3695b812a57eeb4.
También exige el recibo detallado replay-263.json del mismo intento, fuente 0268
SHA c7102c9728ac33ed0213fd648a76f204efca9bb0e862023d73a3b581a9b039ac,
transacción APPLIED y sondas before/after que confirmen DELETE true/true/true
antes y false/false/false después. El ledger-bootstrap del replay-v27-20a debe
seguir canónico y vacío: rowsInserted=0, rowCount=0, propietarios postgres y
sin USAGE/SELECT adicional para service_role.

El manifiesto interno v28 tiene SHA
45c58e235609e88538299e47a57eefb941d6e5d80249dc0a972aa861bfdb18a3. Liga el
manifiesto de recuperación v27
c083b897351a88aeff479335edae103379cb5cdc8bf3d55873385587b5ed508f, P8
d053778685b8eae48f3a85d5914f88f2fbc32f9cc98d792c5b799f0e7263ddfe, P20
7ed32f88c16df7f5a40c68bf8b241a8dc7affb38cb030d1d3ac4b85bdbfa0851 y las
identidades replay-v27-20a / seed-v28-20a.

Hashes de artefactos:

- runner d7a4614a1f700406b47764d4e32c58cbb1220608d58ed3dab33f483b93171d19;
- child a1e08f2ef2eff589ef3d30e01fec7d6a38eef76c077e0ec40eb0044520ec8ac0;
- worker 43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5;
- reporter 48e0725ab5e67de22292a33ff4ff73c09dc2d1ef6725d3c46baaaa5547a52e7d;
- test b418750766ae6d94179825d20366c52b25bc5d3eca1961da3c66a956252789e1.

Validación local v28: node --check de builder, runner, child, worker y test
PASÓ; p20-seed-e2e-connector-v28.test.cjs PASÓ con fixture de cadena 262,
ACL declarada/validada, ledger vacío, cleanup completo y PREFLIGHT_PASSED del
main real del child; run-local-auth-p20-seed-e2e-v28.cjs --check PASÓ. No se
ejecutaron SQL, Docker, Auth, seed, Playwright ni runtime. Esta preparación no
crea autorización y requiere una aprobación nueva para seed-and-e2e.

No hay commit, push, PR, merge ni despliegue. v25, v26 y v27 permanecen
preservados; el siguiente paso es revisión explícita del Director.

## Revisión final v28 con replay v27 real, 2026-09-07

El Director confirmó que replay-v27-20a terminó realmente con 381 migraciones
APPLIED, replay-result en completed, root/host exit 0, cleanup completo,
forcedCleanup=false, survivingIds=[] y requiresAttention=false. Se ejecutó
únicamente una validación read-only desde el runner v28 contra los recibos reales;
devolvió PASS sin abrir sockets de seed ni modificar runtime.

La validación real conserva la identidad exacta sourceHead
02b5674fd11df9086732e8b001c1c6470a5a0439, projectId
dtd-pr28-auth-02b5674f-20260906, replayAttemptId replay-v27-20a y manifiesto
v28 congelado en SHA
45c58e235609e88538299e47a57eefb941d6e5d80249dc0a972aa861bfdb18a3. La cadena
previa quedó confirmada como v21=38, v23=195 y v25=29, total 262, con último
path 0267_audit_contract_append_only.sql.

El recibo real replay-263 declara 0268 APPLIED en transacción. Su
tenantAclCompatibility liga SHA
f76cbc548e41aada24e6bd55900e56082b17bdaf97a85b44b3695b812a57eeb4 y efecto
revoke-delete-client-roles; las sondas reales pasan de DELETE
true/true/true a false/false/false y conservan SELECT/INSERT/UPDATE de
service_role. El ledger real sigue canonicalEmptyLocal=true, rowsInserted=0,
rowCount=0, propietarios postgres y sin privilegios adicionales.

Alcance de la fase que inicia el Director: solo seed canónico y los 18 casos
E2E autenticados fijados por el conector v28, con un worker y los proyectos
chromium, mobile-chrome y mobile-safari. Quedan fuera del alcance el replay,
la reejecución de migraciones, la modificación de v28, cambios de producto,
merge, deploy, producción y cualquier lectura de datos de negocio no necesaria
para los casos aprobados.

Pendientes y gates antes de declarar la fase completa:

- aprobación runtime nueva y vigente ligada a sourceHead exacto, manifiesto P8/P20,
  replay-v27-20a y seed-v28-20a;
- preflight de dependencias y collection de las 18 tuplas antes del seed;
- recibos seed-completed.json y e2e-result.json con 18/18, cero skips/fallos y
  cleanup del proceso Next confirmado;
- conservar la separación entre evidencia real del replay y resultado de seed/E2E;
- si aparece un fallo de Auth, red, seed o teardown, registrar el recibo y su
  SHA, sin reinterpretarlo como fallo del replay v27.

No se ejecutó runtime seed/E2E desde esta sesión ni se hicieron cambios al código
v28. No hay commit, push, PR, merge ni despliegue. El Director conserva la
responsabilidad de iniciar y cerrar la fase con sus recibos.

## Sucesor v29: corrección Auth email y transición explícita, 2026-09-07

Mientras `seed-v28-20a` sigue preservado, se preparó el paquete externo sucesor:

C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v29-20260907

El intento v28 conserva collection `18/18` y `e2e-begin.status=incomplete`; no
produjo `e2e-result.json`, y el recibo final de fase declara `status=failed`,
`e2eResultPresent=false`, `e2eIncomplete=true`, `requiresAttention=false`. El
proceso `playwright-authenticated-18` terminó con `rootExitCode=124`,
`hostExitCode=124`, `forcedCleanup=true`, `cleanupComplete=true` y
`survivingIds=[]`; Next terminó 130 con cleanup completo y el relay terminó 0
normal. La inspección de procesos sólo registró nombre, PID, padre y fecha,
sin commandline ni entorno. Hubo 13 líneas de progreso y todas fueron fallos. El
contexto saneado de comentarios conserva `Email logins are disabled`, SHA-256
`8484fd34c1082455e80a99a7944ffee1e09014b6d10dd865866a88d3910f8924`; los
timeouts de gastos/global-search/nómina se conservan con sus recibos y no se
atribuyen a WebKit.

v29 tiene una identidad nueva `seed-v29-20a`, liga el mismo
`sourceHead=02b5674fd11df9086732e8b001c1c6470a5a0439`, `replay-v27-20a` y la
cadena real de replay 381/262, y registra `priorSeedAttemptId=seed-v28-20a`.
Su manifiesto interno es `0fbc085b43165851765698152a5d04814505cc3a67b69e68b35a316b5bb53095`;
el SHA de configuración Auth es
`1ecc7ec1a97035bea12a10c06706d55bca4e72caaa608a8232d5944be60140a9`.
Artefactos ligados: runner
`eaa25b5114a4818e1044e8dd18591956f192e565024b0acd4aa47a57510848f7`, child
`757e7a4cdf2d7e01ee6df421ef2523c6c24aebf27d380e1cd03990c81dc9869f`, worker
`43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5`, reporter
`ea276c852f85177071a847111126f7672bf55e1156b2d0fcfcfd31b34bc27854`, test
`092510ad88f3e6fb418cc4a72084dfd18b2146896a29a412a4d8a292d30f171f`,
transición Auth
`aaf3ebd74072d01c8b25fc48240d1ee9774927fd2f3411f5639a7d23d5a755e4`,
reconciliación
`c754dc5b0e1936471434e0b0039355e9cd4413f8f536a4d2913a78a16b3c138f` y fixture
tsconfig `476115c0b8821105daa27b513781a267bd16a9ff0cb9a8c31617583df2bf5219`.

La corrección es sólo local: `GOTRUE_EXTERNAL_EMAIL_ENABLED=true`, conservando
`GOTRUE_MAILER_AUTOCONFIRM=true` y `GOTRUE_DISABLE_SIGNUP=true`. El runner exige
antes de collection/seed la inspección Auth con allowlist exacta sin volcado de
entorno, `GET /auth/v1/settings` con `external.email=true` y un recibo
`receipts/auth-transition-attempts/auth-transition-v29-20a/auth-transition-receipt.json`
con `status=COMMITTED`. Los otros seis pins de
imagen siguen validados; la transición no relaja ese contrato.

La herramienta retenida `transition-local-auth-v29.cjs --apply` usa sólo la API
Docker por named pipe local: clona configuración en memoria, cambia exclusivamente
`GOTRUE_EXTERNAL_EMAIL_ENABLED`, detiene y desconecta el Auth anterior, crea el
nuevo directamente en la red aprobada con sus aliases, arranca el nuevo y
escribe el mapeo old/new después de `healthy`. El Auth anterior se conserva
detenido y nunca se elimina. Si health falla, detiene sólo el nuevo, devuelve
aliases y arranca el anterior con recibo `ROLLED_BACK`; DB, Storage, volúmenes y
datos permanecen intactos. Ningún entorno/secreto aparece en argumentos, logs o
recibos.

La herramienta retenida `reconcile-source-tsconfig-v29.cjs --restore` sólo puede
ejecutarse cuando v28 tenga recibo final y cleanup limpio. Registra before/after,
exige que la deriva sea únicamente los dos includes `.next-e2e-local-auth/...`
y restaura los 749 bytes exactos de `tsconfig-export-v29.json`.

Validación v29: `node --check` de builder, runner, child, worker, reporter, test,
transición y reconciliación **PASÓ**; el builder reconstruyó el manifiesto con
SHA interno `0fbc085b43165851765698152a5d04814505cc3a67b69e68b35a316b5bb53095`.
La prueba del conector **PASS** usa fixture inmutable
de pins, contrato de transición/rollback, probe Auth y `PREFLIGHT_PASSED` del
`main` real del child. `run-local-auth-p20-seed-e2e-v29.cjs --check` **PASÓ**
después de que el Director cerró v28 y restauró `runtime/source/tsconfig.json`
con recibos before/after: SHA final/exportado
`476115c0b8821105daa27b513781a267bd16a9ff0cb9a8c31617583df2bf5219`. La
transición `--check` devolvió `READY_FOR_DIRECTOR_APPROVAL` y la reconciliación
`--check` devolvió `DEFERRED_UNTIL_V28_CLOSED` porque el modo check no aplica
`--restore`; la reconciliación real ya fue cerrada por el Director con los
recibos before/after. La reconciliación de paquete queda retenida como contrato
reproducible y no se ejecutó dos veces.

Revisión final del Director aplicada: el gate de recursos y el gate de transporte
usan el mismo inventario normalizado `validationContainers`, que remapea el Auth
nuevo al nombre canónico old antes de validar los siete servicios; el caso sin
transición de `assertPlatformIdentity` retorna sin acceder al mapping old/new.
La creación Docker usa el cuerpo top-level real con `HostConfig.NetworkMode` y
`NetworkingConfig.EndpointsConfig` sobre la red interna aprobada, incluidos los
aliases old, después de `stop`/`disconnect` del Auth anterior. Ya no intenta
conectar el reemplazo a una bridge posterior. El rollback también cubre un fallo
de `create` antes de recibir `newId` y conserva el estado `ROLLED_BACK` o
`ROLLBACK_FAILED` según la recuperación comprobada. La prueba sintética cubre
ambos gates, creación directa, rollback por health y fallo pre-ID.

Runtime v29: **NO EJECUTADO**. No se ejecutaron Docker, SQL, Auth real, seed,
Next ni Playwright desde este paquete; no hay commit, push, PR, merge, deploy ni
producción. Pendiente del Director: emitir autorización separada para
`auth-transition-v29`, ejecutar la transición y conservar su recibo COMMITTED,
y luego aprobar `seed-v29-20a`.

## Sucesor v30 por fallo read-only de seed v29, 2026-09-07

El Director ejecutó la transición Auth v29 por separado y su recibo real quedó
`COMMITTED`: Auth nuevo `261155c8179e4ddcd8686d97556e1ee281c3863fb7980d82089d38ccfe714841`
running/healthy; Auth old
`2b5ee8d5dc6c5b1542e5af385c817b32a3abd2d0cdef96f91000ade988a8d133` detenido,
preservado y no removido; red
`d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`; cambio
exclusivo `GOTRUE_EXTERNAL_EMAIL_ENABLED`. La validación read-only con
`transition.validateReceipt()` pasó y no se recrea ni revierte Auth.

El seed real `seed-v29-20a` falló antes de collection/seed. Su recibo declara
`status=failed`, `e2eResultPresent=false`, `e2eIncomplete=true`,
`requiresAttention=false`; relay exit 0, cleanup completo y cero supervivientes.
El mensaje saneado tiene SHA
`17eca88e50dee02048ccf85beeb7fac77bcdc1e1b91bd2ffaa1d4686accb3608`, que
corresponde a `Servicio desconocido o duplicado.` en `runtime/local-environment.cjs`.

Se preparó sin modificar el paquete v29 el sucesor externo:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v30-20260907`

v30 usa la identidad nueva `seed-v30-20a`, relay y recibos propios, y conserva
explícitamente `seed-v29-20a` y `seed-v28-20a` como historial. Corrige dos causas
reproducibles: normaliza `ImageManifestDescriptor` ausente a `null` antes de la
comparación old/new y envía `E2E_SUPABASE_ANON_KEY` al probe de
`/auth/v1/settings`, que es la forma producida por `localKeys`.

El manifiesto interno v30 es
`062ecc98dc00199862bb1d178f9c04dba892e5d54b9aa4afbd4f2f7cf5caa6fb`. Artefactos:
runner `818e402519f8844eed5ffd464aa6f2e7c76169ec8b656986886841015486d31c`,
child `0564c1efc4bd66575c40bdba53c12e335e21f6f2658d72cf70f535b25288a5ab`,
worker `43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5`,
reporter `cc4911dd6a90eb5aebf84cc67e35692530925ea7a8effb9b40003e0f89440b9e`,
test `b031058339e32a206d6afe7beb0e1e606d15f757bcc3fc7791da6fc86bf79e3b`,
config Auth v29 `1ecc7ec1a97035bea12a10c06706d55bca4e72caaa608a8232d5944be60140a9`,
transición v29 `aaf3ebd74072d01c8b25fc48240d1ee9774927fd2f3411f5639a7d23d5a755e4`,
reconciliación v29 `c754dc5b0e1936471434e0b0039355e9cd4413f8f536a4d2913a78a16b3c138f` y
fixture tsconfig `476115c0b8821105daa27b513781a267bd16a9ff0cb9a8c31617583df2bf5219`.

Validación v30: `node --check` de los ocho scripts **PASÓ**; la prueba del
conector **PASS** cubre ambos gates de recursos, descriptor ausente, clave anon
canónica y la cadena old/new; `runner --check` terminó en exit 0 y reportó el
plan de preparación con dependenciesReady=true; transición v29 `--check` quedó en
`READY_FOR_DIRECTOR_APPROVAL`; reconciliación v29 `--check` en
`DEFERRED_UNTIL_V28_CLOSED` por diseño. El paquete v30 no contiene recibos
copiados de v29 y no se ejecutó runtime desde Worker.

El Director conserva la autorización del seed v30 y la responsabilidad de su
ejecución. Esta sesión no ejecuta Docker, SQL, seed, Next ni Playwright, y no
modifica el paquete v29 congelado.

## Corrección v30 del gate PostgREST tras revisión del Director, 2026-09-07

El Director trazó una tercera causa del fallo `Servicio desconocido o duplicado.`: `validatePostgrestTransportBeforeSecret` todavía llamaba `guard.validateTransportStructure({...state,relay})` con el snapshot RAW. Tras la transición Auth, ese snapshot conserva el nombre del contenedor nuevo y el gate compartido lo rechaza antes de que `statusReader` pueda preparar la sonda. El sucesor v30 ahora llama `guard.validateTransportStructure` con `validationState(state,{relay})`, igual que los otros gates.

La regresión v30 construye un snapshot transicionado y un relay vivo sintético con puertos efectivos vacíos, invoca directamente `validatePostgrestTransportBeforeSecret`, y luego ejecuta `probePostgrestReadiness` con `statusReader` y HEAD simulados; verifica que el status reader se alcanza y que el proof queda ligado a la fase, helper, PostgREST y red. No usa Docker, SQL, Auth, seed, Next ni Playwright.

El builder reconstruyó el manifiesto v30 con SHA interno `55faaa9947b4699d0beff11914f74b989e89f46ca8555a99aed652d95c711dae`. Hashes actualizados: runner `3d1f89e1b1a88dceab6d88d825402e71e194123b530419b8d93896246ed73ec5`, prueba `15fa52ed21989f9bc592de53ff6c59319cdf384bd85c8994b2f815102d40613f`; child `0564c1efc4bd66575c40bdba53c12e335e21f6f2658d72cf70f535b25288a5ab`, worker `43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5`, reporter `cc4911dd6a90eb5aebf84cc67e35692530925ea7a8effb9b40003e0f89440b9e`.

Validación posterior: `node --check` de los ocho scripts **PASÓ**; la prueba del conector **PASS**; `run-local-auth-p20-seed-e2e-v30.cjs --check` exit 0; `transition-local-auth-v29.cjs --check` **READY_FOR_DIRECTOR_APPROVAL**; `reconcile-source-tsconfig-v29.cjs --check` **DEFERRED_UNTIL_V28_CLOSED** por diseño. El paquete v30 no contiene `receipts`; v29 permanece preservado e inmutable. Solo este handoff del worktree está modificado; no hubo commit, push, PR, merge, deploy ni runtime.

## Sucesor v31: resolver Storage para credenciales locales, 2026-09-07

Corrección posterior a la ejecución real de v30: el Director ejecutó
`seed-v30-20a` y el intento volvió a fallar antes de collection/seed. El recibo
real declara `status=failed`, `e2eResultPresent=false`, `e2eIncomplete=true`,
`requiresAttention=false`; relay exit 0, cleanup completo y cero supervivientes.
La causa exacta fue `Clave local ausente para sonda PostgREST.` con SHA-256
`84bd42a64bc6d91f9657ea726d61284928bffe5cdc875c4e1b642b3b4a0d674e`.
Los recibos reales de v30 quedan preservados en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/seed-and-e2e-attempts/seed-v30-20a/` y en sus recibos relay bajo el paquete v30.
La afirmación anterior de que v30 no tenía recibos sólo correspondía a su estado
previo a la ejecución del Director; no se modifica ni se borra esa evidencia.

El Director confirmó que `supabase status --output json` termina con exit 0 pero
sólo entrega los nombres `API_URL`, `DB_URL`, `GRAPHQL_URL`, `INBUCKET_URL`,
`MAILPIT_URL` y `REST_URL`; no entrega `ANON_KEY` ni `SERVICE_ROLE_KEY`. La
inspección readonly del contenedor Kong mostró sólo variables `KONG_*` y
`KONG_DECLARATIVE_CONFIG`; no es fuente de credenciales. El contenedor Storage
activo `c1da09c879a22243006b6e80c456a8a33fed23ba5562bf2face13139620b2b06` sí
expone, entre su metadata, `ANON_KEY` y `SERVICE_KEY` (la última es la clave
service role del stack), con imagen fijada
`sha256:2ccfb495b7032e787b080962b9439ffc93501307bbef66b1dbbf540187a41d88`. Se
preparó el sucesor separado:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v31-20260907`

v31 usa `seed-v31-20a` y relay `seed-v31-20a-seed-and-e2e`. El resolver exige el
contenedor Storage canónico del inventario activo, su ID dentro de `expectedIds`
y la imagen igual al pin inmutable. Lee únicamente `ANON_KEY` y `SERVICE_KEY`
desde `Config.Env` en memoria y asigna `SERVICE_KEY` al rol service role;
rechaza duplicados/ausencias y expone metadatos sin valores. `readLocalStatus` y
`localKeys` validan el mismo `API_URL`; PostgREST y `localKeys` consumen los
valores del mismo snapshot Storage. No regenera claves, no vuelca el entorno y
no persiste secretos.

El manifiesto v31 liga `sourceHead=02b5674fd11df9086732e8b001c1c6470a5a0439`,
replay-v27-20a 381/262, Auth nuevo
`261155c8179e4ddcd8686d97556e1ee281c3863fb7980d82089d38ccfe714841`, Auth old
`2b5ee8d5dc6c5b1542e5af385c817b32a3abd2d0cdef96f91000ade988a8d133` preservado,
y red `d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`.
Conserva historial real v30 (`84bd42...`), v29 (`Servicio desconocido o
duplicado.`, SHA `17eca88e50dee02048ccf85beeb7fac77bcdc1e1b91bd2ffaa1d4686accb3608`)
y v28 (`Email logins are disabled`).

Hashes ligados v31:

- manifiesto `1b650f1ac0513274a2aa5617101ce09dea7b5e616cc3f4f55d0e0dcbe0994d54`;
- runner `f2b407f23653a8dfdfbf0f38a844cf446fbed3e9c3555656cbb1a2147310a73f`;
- child `89d4ef03676e720ae22ba6b770c262777f8e2baaf4c0ff9ef9f9b590dfb8911b`;
- worker `43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5`;
- reporter `cc4911dd6a90eb5aebf84cc67e35692530925ea7a8effb9b40003e0f89440b9e`;
- prueba `381e96b4ed3f00ae8820e5ad9d3cf13b9f70a7f844d2281d95426ff1da53bccf`.

Validación local v31: `node --check` de runner, prueba, builder, child y
reporter **PASÓ**; la prueba focal offline **PASS** y `childPreflight`=
`PREFLIGHT_PASSED`; runner `--check` **PASÓ**; transición Auth `--check` quedó en
`READY_FOR_DIRECTOR_APPROVAL`; reconciliación `--check` en
`DEFERRED_UNTIL_V28_CLOSED` por diseño. La prueba usa fixture sintético para
la secuencia Auth/PostgREST → collection y no certifica runtime real. La salida
Playwright autorizada queda aislada en
`receipts/seed-and-e2e-attempts/seed-v31-20a/playwright-artifacts`.

No se ejecutó runtime desde v31. No hay commit, push, PR, merge, deploy ni
producción. El Director conserva la autorización separada si decide ejecutar
`seed-v31-20a`.

## Diagnóstico y reparación acotada de alias Auth v32, 2026-09-07

El Director sí ejecutó después el intento real `seed-v31-20a`. El recibo
canónico queda preservado en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/runtime/receipts/seed-and-e2e-attempts/seed-v31-20a/seed-and-e2e-result.json`.
Declara `status=failed`, `e2eResultPresent=false`, `e2eIncomplete=true`,
`requiresAttention=false`, relay/root/host con salida 0, cleanup completo y
cero supervivientes. El error literal fue `Auth local /auth/v1/settings
devolvió HTTP 500.`; SHA-256 del mensaje:
`92d364ec9b0ba4526fa442fcc5e2ccfb42fd7d9f3d9282d79d74f83b5abb78c3`.
No se reutiliza este intento ni se altera v31.

La investigación posterior fue únicamente read-only y fijó la causa en el
nombre de red: Kong activo
`ddc222aa5272701f9671692488465e54b85eaea46b3ae666f0198f4f20694e1a` conserva
en `kong.yml` el target
`supabase_auth_dtd-pr28-auth-02b5674f-20260906:9999`; el Auth nuevo
`261155c8179e4ddcd8686d97556e1ee281c3863fb7980d82089d38ccfe714841` sólo tenía
el alias `auth`. Desde Kong, `auth:9999/settings` resolvía, el hostname
canónico antiguo no resolvía y `GET /auth/v1/settings` devolvía HTTP 500. La
red fijada es
`d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`.
No se repitieron ni se conservaron logs crudos.

Se preparó un artefacto independiente, fuera del paquete v31:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/auth-route-alias-repair-v32-20260907`

Su manifiesto `integration-manifest-auth-route-alias-v32.json` tiene SHA
`c9eaf7ea4990d853ab0e9662c2f42839082d349cef6efe388157a0e642cb18d7`. Liga
sourceHead `02b5674fd11df9086732e8b001c1c6470a5a0439`, Auth/Kong/red exactos,
el fallo real v31 y la acción separada `auth-route-alias-repair-v32`.
El cambio único planificado es desconectar y volver a conectar el mismo Auth
con aliases `['auth', 'supabase_auth_dtd-pr28-auth-02b5674f-20260906']`.
Conserva ID, imagen, configuración, DB, Kong, consumidores de red y el Auth
anterior detenido/preservado. No crea, reinicia ni elimina contenedores.

La herramienta sólo aplica con aprobación de runtime separada. Antes exige
Auth nuevo healthy, Auth antiguo detenido sin red, Kong healthy, red/imagenes
pinadas, target histórico presente, DNS sin resolver y HTTP 500. Después exige
el mismo inventario, DNS apuntando a la IP Auth y HTTP 200 por Kong. Si falla,
intenta restaurar `['auth']`, inspecciona la restauración y registra
`ROLLED_BACK` sólo si aliases, identidad y conexión quedaron comprobados;
si no, registra `ROLLBACK_FAILED`. El recibo previsto es
`runtime/receipts/auth-route-alias-repair-attempts/auth-route-v32-20a/auth-route-alias-repair-receipt.json`.

Validación offline del artefacto: `node --check` de reparación, prueba y
builder **PASÓ**; la prueba mock **PASS** cubre `COMMITTED`, dos POST de red,
DNS+GET 200, fallo de validación y rollback inspeccionado; `--check` reporta
`READY_FOR_DIRECTOR_APPROVAL`; `manifestHash()` valida el SHA congelado.
Hashes de archivos: reparación
`c051da5bea9fcfcd793afde0f418fcbbfcbd0019e2f4778d96ead875f8824f4e`, prueba
`a829467024f53b742253c022ad3682e78af1a2068cc016167386443c826ae77d`, builder
`93e5e612c746ccb94602c7443e2816be0af02a6ed08d8a0a0ce26230d8c5264e` y README
`9efe4fe43007243a1587f21a78610868973e6cc7c032e90b17c9cf5ca0be2dd3`.

El siguiente runner debe consumir un recibo v32 real `COMMITTED` y admitir el
alias adicional aprobado al normalizar el Auth nuevo al servicio canónico. No
debe exigir igualdad literal con los aliases históricos ni reinterpretar los
recibos fallidos v28–v31 como éxito; ante ausencia de recibo, rollback o
rollback fallido debe detenerse antes de collection/seed. Esta compatibilidad
queda documentada, sin modificar el runner v31.

No se ejecutó `--apply`, Docker, SQL, Auth, PostgREST, seed, Next ni Playwright
desde este cierre Worker. No hay commit, push, PR, merge, deploy ni producción.
El Director debe revisar el manifiesto y ejecutar, si corresponde, la acción
separada; los recibos reales v29–v31 y el paquete v31 permanecen preservados.

## Revisión v32-r2: endpoint Docker de red corregido, 2026-09-07

La primera entrega v32 quedó congelada después de la revisión del Director. Su
aprobación fue ligada al manifiesto anterior, pero `--apply` terminó antes de
cualquier mutación porque intentó inspeccionar la red con
`GET /networks/{id}/json`; no se creó recibo v32 y el mensaje saneado fue
`Docker API rechazó la inspección o alias.` con SHA-256
`e0a8de4b11266bd36cee4cb1c1cf3a20b0813684b77b86d14ce522e07a9409e5`. El
intento y su aprobación se conservan como evidencia y no se reutilizan para
esta revisión.

La comprobación read-only real de DockerNamedPipe confirmó el contrato: la
ruta con sufijo `/json` devolvió HTTP 404 y
`GET /networks/d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`
devolvió HTTP 200 con la red interna fijada. Auth seguía running/healthy con
el único alias `auth`; no hubo mutación. Evidencia independiente preservada en
`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/director-v32-review.md`.

Se preparó una nueva entrega congelada, separada de la anterior:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/auth-route-alias-repair-v32-r2-20260907`

La herramienta r2 usa exclusivamente `GET /networks/{id}` para inspección y
mantiene la allowlist de `GET /containers/{id}/json` y de los POST
`disconnect`/`connect`. Añade `revision=2` al manifiesto, plan y recibo, y usa
el recibo nuevo
`runtime/receipts/auth-route-alias-repair-attempts/auth-route-v32-r2-20a/auth-route-alias-repair-receipt.json`.
La mutación, pins, rollback inspeccionado y validaciones DNS/HTTP siguen siendo
los mismos; cualquier `--apply` requiere una aprobación Director nueva ligada
al manifiesto r2.

Manifiesto r2: SHA interno
`bc5520974ddf5bf7f5186e0734773869c4e4167454933eea8cffc5d73d708bad`;
`networkInspectPath=/networks/d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`.
Hashes de archivos r2: reparación
`2b111e488657c4211fe6adcb8a5732e9465efef44bbc944de436a7256a34a3b1`, prueba
`f8a797c3d2d3c957aa722c2d14c4053e120279705e4bebb4d87fa3db62f861a6`, builder
`690e5c15ee717aca030c8d12af3700f4b5a529a5973d1298721bcdf2d8238fb5`, README
`2eb754fb96ba548e38cb9ddbb4859e6e25bfa3d98c8d032bf9bfeb6a2ededc10` y
manifiesto externo `abf7bd8fea849873a058852106faaa1f6492c2bcb8bc3e1487a9d851b53d6c5e`.

Validación r2: `node --check` de los tres scripts **PASÓ**; la prueba mock
**PASS** cubre commit, dos POST, DNS+GET 200, fallo y rollback comprobado;
`--check` devuelve `READY_FOR_DIRECTOR_APPROVAL`; `manifestHash()` y los cuatro
hashes declarados en el manifiesto coinciden. No se ejecutó r2 con Docker,
Auth, SQL, seed, Next ni Playwright. No hay recibo de reparación r2 ni cambio
de aliases en runtime. v31, sus recibos y la entrega v32-r1 quedan preservados.

Esta entrega r2 se cierra para serialización del Director: revisar el único
manifiesto nuevo, emitir aprobación nueva si procede y ejecutar la acción
separada. El siguiente runner sólo debe consumir un recibo r2 `COMMITTED`,
admitir el alias adicional exacto y detenerse ante ausencia, rollback o fallo;
no debe reinterpretar recibos históricos v28–v31.

## Conector seed/E2E v33 desde v31, 2026-09-07

Se preparó un paquete nuevo y aislado para `seed-v33-20a` en:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/p20-seed-e2e-connector-v33-20260907`

El paquete consume el recibo real v32-r2 ejecutado por Director:

`runtime/receipts/auth-route-alias-repair-attempts/auth-route-v32-r2-20a/auth-route-alias-repair-receipt.json`

El recibo está `COMMITTED`, `revision=2`, con SHA-256
`e771b63f56308f4e258b8f7dec31d686ab0379fb9b53f935f73df16732917238`; el manifiesto v32-r2 que liga es `bc5520974ddf5bf7f5186e0734773869c4e4167454933eea8cffc5d73d708bad`. La ejecución real de Director confirmó `aliasesAfter=["auth","supabase_auth_dtd-pr28-auth-02b5674f-20260906"]`, DNS resuelto y coincidente con Auth, Kong HTTP 200 después del baseline HTTP 500, `targetCount=5` preservado y ninguna recreación de Auth.

El runner v33 fija el ID de red `d81730d2b73db970a525f8f807cd55ef1b37516d7ca95ee67f23978187254c28`, Auth nuevo `261155c8179e4ddcd8686d97556e1ee281c3863fb7980d82089d38ccfe714841`, Auth anterior detenido `2b5ee8d5dc6c5b1542e5af385c817b32a3abd2d0cdef96f91000ade988a8d133`, Kong y target histórico. La validación permite únicamente el delta documentado: conservar `auth` y añadir el nombre canónico histórico; exige `removedAliases=[]`. La comprobación corre en `snapshot`, identidad de plataforma, gates compartidos de transporte y recursos y `validateAuthBeforeSeed`, antes de collection y seed. Ausencia, SHA incorrecto, estado distinto de `COMMITTED` o cualquier delta adicional detiene el flujo.

Se preservan el mapeo old/new del recibo real Auth v29 (leído desde el artefacto congelado, sin reconstruirlo), replay `replay-v27-20a` aplicado 381 y la cadena 262 (`38 + 195 + 29`), compatibilidad 0038/ACL 0268, reconciliación tsconfig v29, resolver Storage (`ANON_KEY`/`SERVICE_KEY`) y exactamente 18 tuplas de seis selectores por `chromium`, `mobile-chrome` y `mobile-safari`. El intento nuevo queda aislado en `receipts/seed-and-e2e-attempts/seed-v33-20a` y su relay en `receipts/relay-attempts/seed-v33-20a-seed-and-e2e`.

Validación local Worker, sin runtime: `node --check` pasó para runner, prueba, builder, child relay, worker y reporter; `node p20-seed-e2e-connector-v33.test.cjs` pasó con `status=PASS` y `childPreflight=PREFLIGHT_PASSED`; `node build-p20-seed-e2e-connector-v33.cjs` regeneró el manifiesto; `node run-local-auth-p20-seed-e2e-v33.cjs --check` pasó con `dependenciesReady=true` y `automaticSeed=false`; `validateConnectorManifest()` pasó con versión 33, estado `READY_FOR_DIRECTOR_APPROVAL`, allowlist de 9 archivos y el recibo r2 exacto. La prueba de collection usa fixture sintético y no certifica Playwright/runtime real.

Hashes finales del paquete v33 (SHA-256):

- manifiesto interno `manifestSha256`: `e02234ef1a4cb3f9bcb3ce2f51201bcf12eb93de42e8581162562a723ece2d35`;
- archivo `integration-manifest-p20-seed-e2e-v33.json`: `a3c0e237076005dc3540f4eee03a277d8d9a4b446f532d833542992f94b9f6d6`;
- runner `run-local-auth-p20-seed-e2e-v33.cjs`: `e8d1022c1ec3ba8d0a1cba17448ed66d153f2ac8a86a144670d23c4b6b3a8130`;
- child relay `phase-tcp-relay.cjs`: `e86409af1c4346dee8b558341a56fd1e69b5bf937c478ae5fcfd2522174f4536`;
- worker relay `relay-worker.cjs`: `43e5ff55082b721c1f13dd37ead972938250273bff605cf3ddda1ef8291df2d5`;
- reporter `local-progress-reporter.cjs`: `c5f38a581aa29e8ada5c5b67d985511115a0eb0649c92337fc0601792544d550`;
- prueba `p20-seed-e2e-connector-v33.test.cjs`: `65ad4b7397bd18bcb2f2851358e03e59e0677dc84caf337da708a65d407cc60e`;
- builder `build-p20-seed-e2e-connector-v33.cjs`: `fe0f54b989ddc1f4c8e4c83f8c3b6b7222a53452a93a5558e1faf9f58e823a8e`;
- README `P20-SEED-E2E-CONNECTOR-V33.md`: `afcfe6a80b3c2fe807cd03e9ea28f2d17f1f5d72bd70c7691d20b2bdaadcc30c`;
- configuración Auth v29 `auth-email-config-v29.json`: `1ecc7ec1a97035bea12a10c06706d55bca4e72caaa608a8232d5944be60140a9`;
- transición Auth v29 `transition-local-auth-v29.cjs`: `aaf3ebd74072d01c8b25fc48240d1ee9774927fd2f3411f5639a7d23d5a755e4`;
- reconciliación tsconfig v29 `reconcile-source-tsconfig-v29.cjs`: `c754dc5b0e1936471434e0b0039355e9cd4413f8f536a4d2913a78a16b3c138f`;
- fixture tsconfig `tsconfig-export-v29.json`: `476115c0b8821105daa27b513781a267bd16a9ff0cb9a8c31617583df2bf5219`.

No se ejecutó runtime desde Worker y no se crearon recibos v33 de Docker, SQL, Auth, seed, Next o Playwright. No hay commit, push, PR, merge, deploy ni producción. El paquete queda congelado para revisión y eventual ejecución separada por Director con autorización nueva y específica para `seed-v33-20a`.

## Diagnóstico canonical-seed v33 / seed-v33-20a, 2026-09-07

Director ejecutó el paquete v33 congelado. El recibo real quedó en:

`C:\Users\AKX generator\Desktop\Developer\DTD-backups\pr28-e2e-harness-validation-20260906\local-supabase-auth-feasibility-20260906\runtime\receipts\seed-and-e2e-attempts\seed-v33-20a\seed-and-e2e-result.json`

Resultado: `status=failed`, `canonical-seed rootExitCode=1/hostExitCode=1`, razón `exit`, ejecución aproximada de 2.31 s; limpieza completa (`survivingIds=[]`, `forcedCleanup=false`); E2E no inició. Auth email preflight/HTTP 200 y colección exacta de 18 tuplas pasaron. `messageSha256=39c9dbdd9cbd13b70e624f653a3c1783a7987924300ebb0c4529a1c637eb1d63`. El `stderrSha256` es el SHA de bytes vacíos.

Causa demostrada de la pérdida de diagnóstico: la fuente congelada `runtime/tooling/owned-process-supervisor.cs` (SHA `0dfa5be580895d0b30e92af9f238f9b171bafb49d721250e71ea345f8be53d00`) abre `NUL` y asigna el mismo handle a `hStdOutput` y `hStdError` (líneas 96-99). `DurableResult` solo persiste PID/código/limpieza. Aunque `runtime/source/scripts/seed-e2e.ts` (SHA `648437291f0e039dedf546709df27d4cace7a628e85d805259ab454dc3543f82`) imprime `Seed E2E falló: ...` en stderr (líneas 451-454), el supervisor descarta esa salida. El mismo hash vacío aparece en recibos históricos v28: es un defecto sistémico de observabilidad.

La causa interna del `exit 1` permanece `NO_REPRODUCTION`: no hay evidencia suficiente para atribuirla a TSX, variables, credenciales, Auth, SQL, esquema o lógica concreta. TSX `4.22.3` y las resoluciones de módulos pasaron; la importación estática del fixture pasó; el recibo de dependencias está aprobado/inalterado; el sondeo de credenciales solo comprobó metadatos saneados (roles y expiración). Los errores de `tsc` se clasifican `NO_CAUSAL_PROBADA` porque el comando canónico usa `tsx` transpile-only.

Diagnóstico externo congelado (no modifica v33 ni recibos):

`C:\Users\AKX generator\Desktop\Developer\DTD-backups\pr28-e2e-harness-validation-20260906\local-supabase-auth-feasibility-20260906\seed-v33-canonical-seed-diagnostic-20260907`

- `SEED-V33-CANONICAL-SEED-DIAGNOSTIC-20260907.md` SHA-256 `1ed5fa0b5ae87277584ae56a1b2968665be839fd40e360ef7d18dad7adb321ca`.
- `diagnostic-evidence-summary.json` SHA-256 `f988ade01818169bfe6c8de359792f4cb257d1b1844e853716bb27c07098aa75`.

Comprobación precisa requerida antes de otro intento: un solo runtime attempt separado y aprobado por Director que ejecute el mismo `node <tsx/cli> scripts/seed-e2e.ts` con el mismo sourceHead/proyecto/variables, pero con stdout/stderr acotados y saneados por intento; registrar argv/cwd/ruta de módulos y primer HTTP status/SQLSTATE sin secretos/PII; si falla antes de una línea, un probe de esquema `limit=0` que conserve únicamente status/código. No repetir seed ni iniciar E2E hasta poder clasificar la fase. Se propone para una PR futura de harness reemplazar la ruta `NUL` por captura acotada; no se implementó.

**FUERA DE ALCANCE DETECTADO**

- Resolver la causa interna del `exit 1` sin una captura runtime: requiere el intento separado indicado arriba.
- Cambiar el supervisor, reintentar seed/E2E, aplicar SQL/Auth, tocar Docker/runtime o modificar producción.

No hubo cambios de producto, commit, push, PR, merge, deploy ni producción.

## Paquete captura saneada + plan TEST limpio, 2026-09-07

Director confirmó mediante `psql` en transacción `BEGIN READ ONLY`/`ROLLBACK` que la plataforma actual `dtd-pr28-auth-02b5674f-20260906` contiene el gasto sintético `02430000-0000-4000-8000-000000000001` y el tenant sintético `01680000-0000-4000-8000-000000000001` (`EXISTS=true` para ambos, sin filas mostradas, `exit 0`). `assertFixtureAbsent` rechaza esa condición desde `scripts/seed-e2e.ts:130-167`. No se repite seed sobre esa base, no se borra el fixture y no se omite el guard. `seed-v28-20a` ya había completado seed, por lo que el fixture histórico puede permanecer.

Se congeló un paquete externo nuevo, sin runtime y sin modificar v33, el supervisor compartido ni recibos históricos:

`C:\Users\AKX generator\Desktop\Developer\DTD-backups\pr28-e2e-harness-validation-20260906\local-supabase-auth-feasibility-20260906\seed-v33-canonical-seed-diagnostic-v1-20260907`

Manifiesto `diagnostic-manifest-v1.json`: SHA-256 `5d3d0aae4d0b28e39b6a1121f6936000973eeb12fe5305cd5ae069f25c8691aa`.

Archivos principales e integridad:

- `capture-canonical-seed-v1.cjs`: `b0388dc7867fbffdf80f959b7e82a2427b3d2eb181cbd2a7a8358a53f568f2ea`.
- `fixture-absence-readonly-v1.cjs`: `7ac56a7e9337056dfaf236c225f394faa4055401c6a951967c89f2cc6ad1d7ac`.
- `diagnostic-capture-v1.test.cjs`: `5c28dd471b11743bb7daa0b88e7a4d35222f980b23c986d5a99ef883a12c5879`.
- `diagnostic-contract-v1.json`: `5b6221d573d2cdb16cf586a6255f1c90b28973234b20d2b8381e6617675fc05a`.
- `CLEAN-TEST-INSTANCE-PLAN-v1.md`: `3707563e9318a2979bb0de61d8737aa63e8840a17fccd50f44cfe3c261417a82`.
- `README.md`: `0be445e9fb85127b90d107270b843938c7e86137ee2f7ffa4fc73d7c507a9b70`.

`node --check` de los tres scripts, prueba offline de redacción/propagación de exit y parseo JSON pasaron. No se ejecutó Docker, Supabase, SQL, Auth, seed, Next ni E2E. La prueba verifica que el capturador no persiste el sentinel, claves, email o UUID del mock; usa pipes en memoria, `detached=false`, límite 64 KiB por stream, redacción antes de persistir y solo hashes/tamaños/señales saneadas. El capturador propaga el código de salida y deja el Job Object al supervisor externo; no mata por nombre/puerto ni crea procesos detached.

El plan de ejecución futura exige una **instancia TEST nueva y run-scoped**, distinta de la actual: proyecto/ref nuevo, red Docker dedicada y contenedores dedicados Postgres/Auth/Kong-API/Storage/Realtime/Meta con las imágenes/configuración fijadas por v33. Se reutilizan solo artefactos inmutables: `sourceHead=02b5674fd11df9086732e8b001c1c6470a5a0439`, manifiesto v33 `e02234ef...`, replay real 381 y cadena 262 (`38+195+29`), Auth v29, reconciliación tsconfig v29 y recibo alias v32-r2 `e771b63f...` con manifiesto ligado `bc552097...`; no se reutilizan IDs Docker del proyecto bloqueado ni se copian filas empresariales.

Secuencia mínima: snapshot/identity gates → replay 381/262 → Auth/alias/transport/resource gates → `fixture-absence-readonly-v1.cjs` GET-only (`status=clean`, HTTP 2xx, `auth.complete=true`, sin colisiones) → collection exacta 18 → un solo `capture-canonical-seed-v1.cjs` con `[node,<tsx/cli>,scripts/seed-e2e.ts]`, mismo `cwd` y variables → E2E únicamente tras `seed exit 0` y recibo íntegro → cierre/cleanup del Job Object y aislamiento de la instancia nueva. Cualquier colisión o gate fallido detiene el flujo sin delete, reseed ni bypass.

**FUERA DE ALCANCE DETECTADO**

- Repetir seed sobre `dtd-pr28-auth-02b5674f-20260906` o intentar limpiar sus fixtures.
- Ejecutar ahora la instancia nueva, cambiar el supervisor compartido, modificar v33/recibos históricos, iniciar E2E, tocar producción/main, commit, push, PR, merge o deploy.

## Contrato corregido de clean-start TEST, 2026-09-07

La revisión del Director corrigió el plan anterior. El contrato v2 queda en estado `CONTRACT_REVISED_NOT_EXECUTABLE`; no es una aprobación ni una afirmación de runtime.

Nueva identidad fija para la siguiente revisión, sin tocar la plataforma actual:

- proyecto/ref: `dtd-pr28-auth-clean-20260907-a`;
- red: `supabase_dtd-pr28-auth-clean-20260907-a`;
- puertos que deben comprobarse libres antes del arranque: API `55441`, DB `55442`, mail `55444`, Next `3753`;
- servicios exactos: `db`, `kong`, `auth`, `realtime`, `storage`, `inbucket`, `rest`;
- `meta` excluido;
- raíz runtime nueva: `runtime-clean-start-20260907-a`; la raíz histórica `runtime` y el proyecto `dtd-pr28-auth-02b5674f-20260906` se rechazan.

La fuente `runtime/receipts/source-export.json` se verifica por SHA-256 `ea9e45984c1f5bf07bf230abc5ab1c72db6e67537299a7a776835a8069ee5e0a` y se usa solo como entrada inmutable para una raíz nueva; no se importan secretos del runtime parent. Los recibos históricos de replay 381/cadena 262, transición Auth v29 y alias R2 son antecedentes de SQL/configuración/digests y comportamiento, nunca pruebas de la nueva ejecución ni fuentes de IDs.

La nueva instancia debe emitir recibos propios bajo `runtime-clean-start-20260907-a/receipts`: clean-start, replay desde cero, Auth nuevo, ausencia de fixture, seed capturado, collection y Auth18. El Auth nuevo nace con email habilitado y alias exacto `auth` + `supabase_auth_dtd-pr28-auth-clean-20260907-a`; no se repite la transición diseñada para el Auth viejo.

Paquete externo congelado:

`C:\Users\AKX generator\Desktop\Developer\DTD-backups\pr28-e2e-harness-validation-20260906\local-supabase-auth-feasibility-20260906\seed-v33-canonical-seed-diagnostic-v1-20260907`

- `diagnostic-manifest-v1.json` v2: SHA-256 `6f6663c6d91c90c897c0d8e70cfb6a028c7ae2af20b0df5fbe257637a7c87dd8`.
- `diagnostic-contract-v1.json`: `e1fdaf34260b0087170c69d2b38eb0f656a84212bfa5aba2acfddff2d055dfc9`.
- `CLEAN-TEST-INSTANCE-PLAN-v1.md`: `f666ba0f7c6a456447c67a478eef61a0b3ba6b1eabf1b02fb2e03ccf0f989878`.
- `clean-start-identity-v1.cjs`: `77b394e0542161fb8b627338f66957cdf9c79c2722d13c95cf16dcd707235c43`.
- `clean-start-identity-v1.test.cjs`: `a49076a0084f9fe2b5f8d8605aa413846905bf5533553e0872ed92f70b0c8642`.
- `capture-canonical-seed-v1.cjs`: `b0388dc7867fbffdf80f959b7e82a2427b3d2eb181cbd2a7a8358a53f568f2ea`.
- `fixture-absence-readonly-v1.cjs`: `7ac56a7e9337056dfaf236c225f394faa4055401c6a951967c89f2cc6ad1d7ac`.
- `director-readonly-fixture-evidence-v1.json`: `14ba229f9eaaeb916f8510f348a27530631888d92fbc68d7086e6759e71ee199` (evidencia reportada por Director; Worker no la ejecutó).

Pruebas del paquete: `node --check` de cinco scripts, prueba offline de captura/redacción, prueba de identidad nueva vs proyecto/raíz/puerto antiguos, `--check` de identidad, parseo JSON y comprobación estática GET-only: todo `PASS`. Docker/Supabase/SQL/Auth/seed/Next/Playwright: `NOT_EXECUTED`.

El wrapper conserva el comando exacto `[node,<tsx/cli>,scripts/seed-e2e.ts]` con `detached=false`, pipes en memoria, 64 KiB por stream, redacción antes de persistir y solo hashes/tamaños/señales saneadas; el Job Object sigue bajo el supervisor externo. El probe de fixture es GET-only, no persiste filas/respuestas/credenciales y detiene ante colisión.

El runner parametrizado de clean-start/replay/seed/Auth18 queda `DEFERRED_PENDING_STAGE_APPROVAL`: el runner v33 existente está ligado a IDs, puertos y raíces anteriores, y no se copia ni se modifica en este paquete. Se requiere una etapa de revisión de ese artefacto antes de declararlo ejecutable. No se ejecuta runtime ni cleanup actual.

**FUERA DE ALCANCE DETECTADO**

- Reusar recibos históricos como prueba de la nueva instancia, fabricar la cadena 262, validar IDs/red/Auth antiguos o aplicar la transición del Auth viejo.
- Crear Meta, tocar la plataforma bloqueada, borrar fixtures, bypass del guard, copiar filas empresariales, importar secretos parent, iniciar E2E prematuro, o realizar cambios en producción/main/commit/push/PR/merge/deploy.

## Implementación clean-instance runner v1, 2026-09-07

Se completó la implementación autorizada del runner parametrizado en un paquete externo nuevo, sin modificar el runtime, los recibos históricos ni el conector v33 congelado:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/clean-instance-runner-v1-20260907`

El manifiesto `runner-manifest-v1.json` declara `status=READY_FOR_DIRECTOR_ARTIFACT_REVIEW` y `runtimeExecuted=false`. Su `manifestSha256` es `14f0acbd108e8bd17a70ec9beb466b34eb0ebccf79cf94a2b7470a68f32ba7e6`; el archivo tiene SHA-256 `0c99d652d8c2d23ec292424316f6194b6e3760f633ddb1a443da4220073dee2e`. Una comprobación independiente con canonicalización recursiva confirmó que el hash declarado coincide y que las 26 entradas de archivos coinciden en bytes y SHA.

Hashes de implementación revisada:

- `clean-instance-runner-v1.cjs`: `38e7d9841bcc1e9b9a95f51b896db28065acfedfcc449df60976663ae1751166`.
- `clean-runtime-executor-v1.cjs`: `3d6a90194119e4abed3a33caf9c0fe97f66e4e9bde092a2113961ad50c8473f3`.
- `clean-runtime-stage-adapter-v1.cjs`: `a184301c02e63ee600d4d55ec42eb1464509b25a3866d470854cc29288f4253e`.
- `run-auth18-shared-next-v1.cjs`: `e3fd530ea05d443e2ed7390a081ecdf6c3100a60ae88f95104d43b6c5c3f1ed3`.
- `runner-contract-v1.json`: `51d7ca183e3f7fa831f68be45f9c26278a6cd763a0097cacd682b4a69a7bf08e`.
- `supabase-config-clean-start-v1.toml`: `569898881c8c1c5fd0a33bf0ff3e12b2d5ba46ea64e39130a079d1ba21efa28d`.

La identidad queda separada por ejecución: Docker project `dtd-pr28-auth-clean-20260907-a`, red interna `supabase_dtd-pr28-auth-clean-20260907-a`, owner `01a073a6-f21d-7483-9b74-4d9f3464c295`, API `127.0.0.1:55431`, DB `55432`, mail `55434` y Next `3743`; servicios exactos `db,kong,auth,realtime,storage,inbucket,rest`, con `meta` excluido. El contrato conserva el project ref lógico `local-pr28-02b5674f`, API `http://127.0.0.1:55431` y base `http://127.0.0.1:3743` para satisfacer la carga inmutable del entorno E2E, pero exige que esos endpoints sean servidos por la instancia Docker nueva y que no coincidan con IDs/redes antiguas.

Cambios implementados y cubiertos por contrato:

- Export selectivo atómico de fuente con `proxy.ts`, `pnpm-workspace.yaml` y `.npmrc`; sin secretos del parent, sin copiar `node_modules`.
- Preparación de dependencias antes de Docker: `pnpm install --frozen-lockfile --offline`, configuración npm aislada, lockfile sin cambios, resolución real desde el `sourceRoot` de Next, Playwright, tsx y TypeScript; cache ausente detiene antes de tocar la base.
- Registro de imágenes fijado a `docker.io` y comprobación previa de nombre, Image ID, config digest y RepoDigest inmutables.
- Auth semántico: `globalSignup=false`, `emailSignup=true`, `emailConfirmations=false`; flags efectivos requeridos `GOTRUE_EXTERNAL_EMAIL_ENABLED=true`, `GOTRUE_DISABLE_SIGNUP=true` y `GOTRUE_MAILER_AUTOCONFIRM=true`, antes del replay.
- Replay desde cero con 381 migraciones aplicadas y 18 entradas ledger-only, incluyendo compatibilidad de 0038/0268 y bootstrap Auth antes del tramo que lo necesita.
- Reconciliación C1 ante pérdida de respuesta de creación de red: sólo adopta una red nueva si nombre, labels, red interna, driver y opciones coinciden exactamente; nunca adopta red vieja o ajena.
- Gate de transporte después del arranque: binding efectivo `NetworkSettings.Ports` para `127.0.0.1:55431 -> Kong 8000/tcp`, health host HTTP 200, IDs observados de Kong/Auth/REST, aliases `auth`/`rest` ligados a esos IDs y prueba desde Kong hacia los aliases; las credenciales quedan después del gate.
- Supervisor de seed con stdin abierto, espera de cierre tras timeout/error, recibo durable y distinción entre `closeObserved`, `closeWaitTimedOut`, disponibilidad durable y limpieza completa.
- Auth18/Next separado de Playwright: se registran `nextStopRequested`, `nextTreeClosed`, `nextNaturalClose`, `playwrightTreeClosed`, `playwrightForcedCleanup` y `playwrightExitCode`; la cancelación intencional de Next no se clasifica como cierre natural de Playwright.
- Cierre C3/C4 que intenta todos los contenedores/red propios, conserva errores de trabajo y cleanup, escribe siempre inventario final y recibo create-only; un cierre incompleto marca `requiresAttention=true` y no borra recursos antiguos o extranjeros.

Validación local del paquete, sin runtime: `node --check` pasó en 17 archivos `.cjs`; los 9 tests `*.test.cjs` pasaron. El manifiesto y el contrato de configuración fueron comprobados independientemente. Docker, SQL, HTTP, Auth, seed, Next y Playwright permanecen `NO_EJECUTADO` desde Worker.

**FUERA DE ALCANCE DETECTADO**

- La plataforma anterior `dtd-pr28-auth-02b5674f-20260906` tiene fixtures sintéticos que hacen fallar `assertFixtureAbsent`; no se repite seed allí, no se borran filas y no se omite el guard.
- La pérdida de diagnóstico del seed v33 por stdout/stderr dirigido a `NUL` pertenece al supervisor compartido histórico; este paquete la documenta y captura su propia salida acotada, pero no modifica el supervisor histórico ni reinterpreta `exit 1`.
- No se ejecutó runtime, cleanup, SQL/Auth, Docker, E2E, producción, main, commit, push, PR, merge ni deploy. La siguiente acción requiere revisión del Director y serialización de un clean-start en la instancia nueva.

## Diagnóstico del primer clean-start y paquete v2 diagnóstico, 2026-09-07

El Director ejecutó por primera vez el CLI real de la entrega v1 con un Job externo. El intento terminó antes de `clean-start.json`:

- raíz: `runtime-clean-start-20260907-a`;
- etapa: `supabase-start`;
- comando: `supabase.exe start --network-id supabase_dtd-pr28-auth-clean-20260907-a --exclude studio,postgres-meta,imgproxy,edge-runtime,logflare,vector,supavisor --workdir <sourceRoot> --agent yes`;
- resultado: `PROCESS_FAILED`, exit 1, sin señal, sin contenedores finales; la red nueva fue retirada por finally;
- limpieza externa: Job natural, `beforeCleanupIds=[]`, `survivingIds=[]`; el recibo de cierre interno quedó `cleanupComplete=false` porque el arranque falló, con `unresolved=[]`;
- el `director-cli-result.json` sólo contiene stderr JSON de 91 bytes con `errorCategory=PROCESS_FAILED`, además de SHA y tamaño. No contiene stderr de Supabase.

La comprobación read-only confirmó que `supabase.exe` es la versión 2.116.0 y que la bandera `--network-id`, `--exclude`, `--workdir` y `--agent` existen en `supabase start --help`. La fuente aislada contiene `supabase/config.toml` con el proyecto `...-a`, puertos 55431/55432/55434, migraciones/seed/studio desactivados y hash del template correcto; la instalación offline terminó con recibo íntegro. No hay evidencia conservada que permita atribuir el exit 1 a Docker, red, imagen, configuración, salud, credenciales o migraciones. La causa concreta del fallo de Supabase queda **NO DISPONIBLE** por pérdida de stderr en v1; no se presenta una hipótesis como causa probada.

Se preparó una copia inmutable v2, sin modificar v1, el intento a ni los recibos históricos:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/clean-instance-runner-v2-diagnostic-20260907`

La v2 usa proyecto/red/runtime `dtd-pr28-auth-clean-20260907-b` / `supabase_dtd-pr28-auth-clean-20260907-b` / `runtime-clean-start-20260907-b`; conserva la interfaz de cliente 55431/55432/55434/3743 porque esos puertos quedaron libres y el sourceHead exige esa URL local. Antes de preparar la entrega no había listeners en los puertos nuevos ni en los de la entrega anterior.

Corrección acotada del harness:

- `runProcess` conserva en memoria stdout/stderr sólo hasta clasificar; el error contiene `role`, ejecutable, argv saneados, cwd, exit/signal/timeout, SHA/tamaños, códigos técnicos, SQLSTATE, categorías y conteo de líneas desconocidas.
- No se persiste raw stdout/stderr; valores que siguen a flags `key`, `secret`, `password`, `token`, `authorization` se reemplazan por hash.
- `supabase-start` escribe create-only `receipts/clean-start-20260907-b/supabase-start-failure.json` antes de propagar el error. La clausura conserva además el mismo diagnóstico bajo `errors`.
- Inventario Docker fallido o incompleto tiene un recibo create-only separado; la salida externa anuncia la ruta del recibo sin texto libre.
- Se añadió una prueba sintética de hijo con `ECONNREFUSED`, código 7 y canario secreto: verifica categoría/código, exit, hash-only y ausencia del secreto.

Validación de v2:

- `node --check`: 19/19 archivos `.cjs`, **PASÓ**.
- Tests `*.test.cjs`: 10/10, **PASÓ**.
- `--check` de runner y executor: **PASÓ**, muestra identidad b y `runtimeClaim=false`.
- Manifiesto: 28 archivos y 10 tests; hash canónico declarado `da5e9419dd52df21e7c91e2af3f7d70ddd9efe25ecb94cb222415f1d4a52a194`, hash del archivo `5f6060e449a32d4e2ff4db0311e2a6021704ee7e633dbcf9089d363e34b8458e`, 28/28 entradas coincidentes y cero hashes erróneos.
- Hashes principales v2: executor `396e6af428cd90e3748136f3cc87ca8656f4b1b7c41c81ec3ae07120e8199556`; runner `9aed836f64a16084a0e2faae4586ff9b0da730dd7c21af933cb182e253d4c638`; adapter `80754da0789f8aa60572f1516dd56b92d6e7e697e123f9e4b922bdca7e9cb0c6`; contract `0c9aac032f82ea711d41c1ac1eba1f51fd0909aac72aa20bac75bf41a818bc40`; README `5cc0703a2bb7606b373018613411fd3c0ef98cc36f3c699d3f92406d46c04be3`.

La v2 no ejecutó Docker, SQL, HTTP, seed, Next ni Playwright. No se intentó recrear la plataforma a, no se tocó el proyecto histórico y no se modificó el paquete v1. La siguiente ejecución queda para el Director con una aprobación nueva ligada a la v2 y con la inspección del recibo diagnóstico antes de cualquier etapa posterior.

**FUERA DE ALCANCE DETECTADO**

- Recuperar la causa textual del intento a: el stderr no fue persistido y Docker ya no conserva los contenedores de ese intento.
- Reintentar `supabase start`, aplicar SQL/Auth, ejecutar seed/E2E, tocar producción/main, hacer commit, push, PR, merge o deploy.

## Correcciones finales del paquete clean-instance runner v1, 2026-09-07

Se atendieron los bloqueos adicionales del Director en el paquete externo congelado:

`C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/clean-instance-runner-v1-20260907`

- La identidad de imagen acepta dos formas observables y las liga al pin: `containerd-manifest` exige `Id` igual al digest de manifiesto Linux/amd64, descriptor moderno y RepoDigest exacto; `classic-config` exige `Id` igual al config digest y ausencia de descriptor. El helper rechaza mezcla de formatos, plataforma, digest, alias o RepoDigest ajenos.
- Auth18 crea y valida dos Jobs nativos separados bajo `owned-process-supervisor.exe`: Next con cancelación planificada (`cancelled`, código 130, limpieza completa y `forcedCleanup=false`) y Playwright con salida natural (`exit`, código 0, `beforeCleanupIds=[]`, limpieza completa y `forcedCleanup=false`). El runner externo conserva su propia contención para la primera ejecución, incluyendo `pnpm install`.
- La resolución de pnpm Windows ya no ejecuta el shim `.cmd` directamente: inspecciona el wrapper, resuelve Node absoluto y `pnpm.mjs`/`pnpm.cjs`, fija versión mayor 11 y usa `XDG_CONFIG_HOME` con `source/.pnpm-config/pnpm` nuevo y vacío. `npm_config_userconfig` y `npm_config_globalconfig` siguen apuntando al `.npmrc` aislado.
- La ausencia de fixtures exige las ocho comprobaciones exactas en orden (`expenses.id`, `tenants.id`, `tenants.slug`, `shipments.id`, `nomina_employees.id`, `journal_entries.id`, `nomina_settlements.id`, `nomina_settlement_lines.id`) y la paginación Auth completa, terminada y sin colisiones.
- `psql` usa ahora argv separado `-Atq -U <user> -d postgres -c <sql>`.
- El artefacto compat0038 del paquete es el cuerpo v23 fijado a SHA-256 `d7271d12674794fb7f78b50fc821ec879c4dff65abaef77184840d4cea795714`; no se modificaron los artefactos históricos.
- La colección `--list` invoca Node con el CLI Playwright resuelto desde el `sourceRoot`, pasa seis selectores a cada uno de los tres proyectos y exige título real en las 18 filas antes de Auth18.
- La captura canónica reserva `canonical-seed-capture.claim.json` create-only antes del spawn; la adversaria de segunda invocación confirma que el hijo no vuelve a arrancar y el recibo original no cambia.
- Al final del replay se ejecuta una sola recarga canónica `NOTIFY pgrst, 'reload schema';`. Antes de emitir el recibo `completed`, el ejecutor hace GET con `select=*&limit=0` contra `expenses`, `tenants`, `shipments`, `nomina_employees`, `journal_entries`, `nomina_settlements` y `nomina_settlement_lines`; exige HTTP 2xx, array vacío por tabla y no persiste cuerpos.

La verificación final offline fue:

- `node --check` en los 19 archivos `.cjs`: **PASÓ**.
- Los 10 `*.test.cjs`: **PASÓ**.
- El manifiesto tiene 28 archivos y 10 comandos de prueba; una comprobación independiente confirmó `stored manifestSha256=56e7ce831855eeab74efb5d47f343a4df6b355842850f74f5714d6d0772c9314`, el mismo hash canónico calculado, 28/28 entradas coincidentes y cero hashes erróneos.
- Hash SHA-256 del archivo `runner-manifest-v1.json`: `f1e18c7f793e778df53fd5fb9f3d95aedf9a5411435eb48658cb40c7acd91880`.
- Hashes principales: `clean-instance-runner-v1.cjs` `efd1348413e144d38846fa1ec14dd80551c7ae75db18064d4baf88d517f35f11`; `clean-runtime-executor-v1.cjs` `2e65a41c8418b1e3293d96505ba89da7bc0f5828c7b474704ad33b3a91f82583`; `clean-runtime-stage-adapter-v1.cjs` `ad3a5aeebc8ea30694b28798adcff36914c7415ca2ffdc8e7e8e721ba88be5ce`; `clean-image-identity-v1.cjs` `c9ab2438f52e46573352265e7c2b944e5918c08d2f347af7e1255b1aa3d6e00f`; `run-auth18-shared-next-v1.cjs` `f536c2cd24fd4796b2b348430a6a23af4bea168d8f5b46010cd53169fefb65aa`; `runner-contract-v1.json` `84515d853af21587a623ecdc32be887e5642cae2f6685de3f9e2b9da6a9b01c3`; `README.md` `3b8c2cfb4cc04d2239ab1eb412ca15f222cd7038e1cb4356604e8b2222fd54ff`.

El staging create-only que preparó el Director existe bajo `runtime-clean-start-20260907-a`, pero `source` sigue ausente y no hay aprobación de runtime, Docker, SQL ni HTTP. Worker no lo adopta, no lo borra y no ejecuta allí. El paquete queda listo para revisión y ejecución serializada del Director; Docker, SQL, HTTP, Auth, seed, Next y Playwright continúan `NO_EJECUTADO`.

**FUERA DE ALCANCE DETECTADO**

- No se ejecutó el runtime nuevo ni se consumieron los insumos staging del Director.
- No se tocó el proyecto antiguo con fixtures, ningún runtime histórico, producción, `main`, commit, push, PR, merge o deploy.

## Addendum v2: diagnóstico estructurado de `supabase-start`, 2026-09-07

La revisión final del paquete v2 incorporó la salida estructurada disponible en Supabase CLI 2.116.0. El comando de `supabase-start` conserva ahora el flag global `--output-format json`. Del JSON de error sólo se aceptan `_tag`, `error.code` y `error.message` saneado, además de `messageSha256`; los campos arbitrarios se ignoran. El saneamiento cubre valores de entorno conocidos como secretos, JWT, tokens `sb_secret`/`sb_publishable`, userinfo de DSN y valores Bearer/token. Las líneas no estructuradas quedan como hash y tamaño; `rawOutputPersisted=false` permanece obligatorio.

La prueba del ejecutor usa un JSON realista con `_tag=Error`, `error.code=LegacyStatusDbInspectError`, `ECONNREFUSED` y canarios de secreto/JWT/DSN/Bearer. La cadena productor → recibo create-only → consumidor valida el código estructurado, la omisión de campos arbitrarios, la redacción y la ausencia de raw stdout/stderr. No se presenta esa prueba sintética como causa del intento real `runtime-clean-start-20260907-a`; la causa de ese intento sigue **NO DISPONIBLE** porque v1 no conservó el stderr de Supabase.

La validación offline vigente del paquete externo v2 es:

- `node --check`: 19/19 archivos `.cjs`, **PASÓ**.
- Tests `*.test.cjs`: 10/10, **PASÓ**.
- Runtime Docker/SQL/HTTP/Auth/seed/Next/Playwright: **NO EJECUTADO**.
- Paquete: `C:/Users/AKX generator/Desktop/Developer/DTD-backups/pr28-e2e-harness-validation-20260906/local-supabase-auth-feasibility-20260906/clean-instance-runner-v2-diagnostic-20260907`.
- `runner-manifest-v1.json`: `manifestSha256=f2698332f55e47fc003f4a61c3e702587613a9de80ca7676a0ac4705390e7a41`; SHA-256 del archivo `c8ca3ffe5e6fdf518181476912b69d95848ee2555b148c05b557eef0405341f0`; 28/28 entradas coincidentes.
- Hashes actuales: `clean-instance-runner-v1.cjs` `9aed836f64a16084a0e2faae4586ff9b0da730dd7c21af933cb182e253d4c638`; `clean-runtime-executor-v1.cjs` `f2ef1f36b87ec990153f9245798f5d46bd8924a90cdb263f31baf7396c2b4925`; `clean-runtime-executor-v1.test.cjs` `9ac4df64e712c722873dfb6327b9b9e5e14631174fcf2c51ea80baf9ba02a5e6`; `clean-runtime-stage-adapter-v1.cjs` `264649fe61419091e2510d36f18f4347b4ab6c4162b955cbf76d148e0c2249d3`; `clean-runtime-stage-adapter-v1.test.cjs` `6a33347cd0187a6dd0cd5b702dab23305ea0eb393776b0b85e6734b9033c8564`; `runner-contract-v1.json` `5e7a515aa07f1e0fae8d215d90d64faf483a0d8e62ff3f305ae883f18a9337ba`; `README.md` `88702553c78fad9a866b64f242ba5abf9be2526ccc1cd87b691e231ea723ef88`.

El paquete queda listo para una revisión diagnóstica del Director. No autoriza por sí mismo un segundo `supabase start`; cualquier ejecución sigue requiriendo aprobación nueva ligada a esta v2 y debe conservar el recibo `supabase-start-failure.json` antes de decidir otra etapa.

## Addendum correctivo final v2, 2026-09-07

Se corrigieron tres bloqueos detectados en la revisión offline, sin cambiar la identidad `...-b`, los flujos ni ningún runtime:

- El pin del TOML queda en SHA-256 `80d48c57eeae2ae23f69d878b6182920f0a44cf6b3fed9e0f09245e095253312`. El adaptador calcula `configSha256` leyendo el archivo real bajo `tooling/`; su prueba copia ese archivo y compara el hash calculado del mismo contenido, sin duplicar el literal. El hash anterior `569898...` no aparece ya en el paquete.
- La salida estructurada sólo expone `_tag=Error`; cualquier otro `_tag` queda omitido con `tagSha256`. `error.code` sólo conserva códigos allowlisted; los demás quedan `null` con `codeSha256`. El mensaje redactor cubre cabeceras Bearer completas, `key=value`, `password=...`, `--token=...`, argumentos inline, secretos de entorno, JWT, tokens Supabase y userinfo de DSN. Las pruebas causales confirman que los canarios no llegan al recibo producer → artifact → consumer.
- La escritura del recibo de fallo es best-effort. Un `EACCES`/`ENOSPC` se registra como metadato secundario saneado, no reemplaza el error original y no interrumpe el inventario de contenedores. La prueba con dobles hace fallar el escritor, devuelve siete IDs de servicios, confirma que el inventario se ejecuta y verifica que se propaga el `PROCESS_FAILED` inicial con `failureReceiptError` secundario.

Verificación final vigente del paquete externo:

- `node --check`: 19/19, **PASÓ**.
- Tests `*.test.cjs`: 10/10, **PASÓ**.
- Manifiesto: `manifestSha256=e9faa77f844b879e9b68d02d10ec2e6c17e84a12f6c4e9cab9710f5606841f21`; SHA-256 del archivo `c6f49e8b19e5fb95a7a7e376eec744fffcfa7aee41baf6df9d5c70430bce6bc4`; 28/28 entradas coincidentes y canonicalización independiente coincidente.
- Hashes actuales: `clean-runtime-executor-v1.cjs` `9f3799ef6171d25f859e93472f8f1747e588905cd0d77a8e6ed02470b0b6c19c`; `clean-runtime-executor-v1.test.cjs` `11421511e360ef1ede90842364d1c2fcb43652173496b322a6efaa1e2080e959`; `clean-runtime-stage-adapter-v1.cjs` `ee8f55215ca9e5e1af85e52ed67dc4be1e5edf5c12df4dc1da2f46cad26d1f3`; `clean-runtime-stage-adapter-v1.test.cjs` `22dcffed5137cf68a229dfcbf2fb2288bfc63c4d7121d98f9fa6a73bb2854491`; `runner-contract-v1.json` `e456589544aeda63ba4b28abfd0cf7be9fa880ae9b3e4e51e4d1eb624ec098a2`; `README.md` `ef8ff64a0ed9df5a2759b3eb66257637c6b9f79b6a6102f65dc98b9eecd03265`; TOML `80d48c57eeae2ae23f69d878b6182920f0a44cf6b3fed9e0f09245e095253312`.

Docker, SQL, HTTP, Auth, seed, Next y Playwright continúan **NO EJECUTADOS**. No se escribió `runtime-clean-start-20260907-a/b`, no se tocó v1 ni se realizó commit, push, PR, merge o deploy.
