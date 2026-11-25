# Stub auth.users ? task_fb256acca708

## OBJETIVO ORIGINAL

Verificar y reparar exclusivamente el contrato local last_sign_in_at consumido
por 0552:615 desde 62787ff619a287f8609988749a48109651535087.
Owner/sesion: 5a89e19b-fed0-44b3-bc5e-66d42d00ae11.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/qa-auth-stub-last-sign-in.
Rama: SoftAgentes/qa-auth-stub-last-sign-in. SDD-0646 por indicacion del Director.
Padre rebrand-qa-lint-commonjs aprobado intacto; sin main, push ni publicacion.

## COMPLETADO

Stub y migracion identicos a base al empezar (diff vacio). Blobs originales:
- stub: c39c7e026fc161a8760b24f6c26bfa0e208a68ab.
- 0552: c74c6267a76cc815fb54358797a61ff43621b953, conserva ese blob al terminar.

Se agregan solo comentario y `last_sign_in_at timestamptz null`, sin default,
al auth.users simulado. Contrato nativo autodescubierto por harness y apartado
breve en SDD-0646; SDD-0464 sin modificaciones. No cambia Auth ni SQL de producto.
Fuente canonica consultada 2026-11-24:
https://github.com/supabase/auth/blob/master/migrations/00_init_auth_schema.up.sql
Declara `last_sign_in_at timestamptz NULL` (linea 18). No se consulta ninguna
base externa ni se usan datos o credenciales reales.

## VALIDACION

Evidencia: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_fb256acca708/.
- PASO contrato ligero antes/despues: antes exit 1 por columna ausente y despues
  exit 0. Logs contrato-antes.log y contrato-despues.log.
- PASO cuatro negativos del contrato sobre copias externas: columna ausente,
  timestamp sin zona, NOT NULL y default now(); todos exit 1.
  negativos-contrato.json y contrato-negativo-*.log.
- PASO banco sintetico PostgreSQL 17.11: original exit 3, SQLSTATE 42703,
  last_sign_in_at ausente al compilar la funcion REAL extraida de 0552.
  Despues exit 0, tipo timestamp with time zone, nullable YES y default NULL;
  NULL=false, una hora exacta=false, una hora mas un segundo=true.
  Son tablas y filas inventadas; no acredita Auth, RLS ni permisos reales.
  antes.sql, despues.sql, antes.log, despues.log y recibo-sintetico.json.
- FALLO reconstruccion REAL completa: exit 1 tras 521 migraciones aplicadas,
  en 0554_chatwoot_contact_links.sql:483:
  `0554: auth.uid() no lee request.jwt.claim.sub; la comprobacion del actor no serviria`.
  Supera 0552; NO es verde global. rebuild-despues.log y rebuild-exit.txt.
  No se repite la reconstruccion ni se amplian contratos ajenos.
- PASO sdd:check, docs:check, node --check de la prueba y git diff --check.
- NO EJECUTADO verify, lint general, suite completa y build: alcance focal de arnes.

Reproducir contrato: `node --test scripts/tests/supabase-platform-auth-users.node.mjs`.
Banco: desde el worktree, Python en modo UTF-8 (`python -X utf8`) sobre
`%LOCALAPPDATA%/DTD-rebrand-evidencia/task_fb256acca708/sintetico.py`.
Usa postgres:17 ya disponible, contenedor propio con --network none y sin
puertos; extrae el CREATE auth.users del stub y la funcion de 0552, ejecuta
cada version en transaccion y descarta todo. Recibo incluye hashes SHA-256
normalizados a LF de ambos stubs. El primer lanzamiento de Python fallo al
decodificar UTF-8 con cp1252 antes de iniciar Docker; se corrigio solo el modo
de codificacion del runner, sin cambiar producto ni entorno persistente.
Reconstruccion: `node scripts/check-schema-rebuild.mjs` (solo con turno reservado).
Director libero el turno tras ficha-chat; ambos controles corrieron en serie.
Turno liberado por reply msg_89c9286e9c7f al acabar, sin mas corridas pesadas.

Contenedores propios dtd_auth_stub_fb256acca708 y dtd_rebuild_ceb4c700 eliminados,
ausencia comprobada. Rebuild dejaba el suyo al process.exit(1); se elimino tras
verificar montaje read-only a este worktree y PortBindings vacio. No se tocaron
contenedores ajenos. No puertos publicados, secretos ni servicios productivos.

## COMMITS

Ver SHA final en entrega; commit selectivo de los cuatro archivos de allowlist.

## PR / BRANCH

Rama local SoftAgentes/qa-auth-stub-last-sign-in, sin push, PR ni publicacion.

## PENDIENTES DE ESTA TAREA

Ninguno de la reparacion focal; revision e integracion del Director aparte.
La reconstruccion completa sigue FALLIDA y requiere resolver el hallazgo
siguiente mediante encargo propio, no queda aprobada por este arreglo.

## FUERA DE ALCANCE DETECTADO

Contrato auth.uid distinto del contrato auth.users.last_sign_in_at: el stub
lee test.uid, pero 0554 exige request.jwt.claim.sub. Causa y migracion conservadas;
no se modifican auth.uid, 0554 ni politicas. Es un fallo del arnes local, no prueba
de fallo de Auth real. No se conecto a produccion para verificarlo.

## HANDOFF AL DIRECTOR

Aceptar reparacion focal con su banco antes/despues; conservar rebuild FALLIDO
por 0554 como bloqueo independiente. Allowlist: stub, prueba nativa, apartado
SDD-0646 y este handoff. Sin ampliacion del alcance ni publicaciones.
