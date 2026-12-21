# Handoff — arnés SQL: `auth.uid()` lee los claims del JWT (corte 18 del rescate)

- Fecha: 2026-11-30 · Encargo: Dir_DTD · Rama: `SoftAgentes/arnes-sql-auth-claims-desde-main` (desde `origin/main` `89f2694dc`, sin fetch)
- Origen: cadena no fusionable, punta `5227e7bb2`, base `fc36b40c5`. Solo se trajo el arnés SQL.
- Sin push ni PR (lo decide el Director).

## Hecho

`auth.uid()` del stub compartido deja de leer el GUC `test.uid` y lee `request.jwt.claim.sub` y, si falta, `request.jwt.claims ->> 'sub'`, como la función real de Supabase Auth. El stub añade `auth.users.last_sign_in_at timestamptz null`. Los consumidores del stub que fijaban `test.uid` pasan a fijar `request.jwt.claim.sub`.

Archivos (traídos tal cual con `git checkout 5227e7bb2 -- <archivo>`; ninguno cambió en `main` desde `fc36b40c5`, así que no hubo fusión a mano):

- `supabase/tests/_supabase-platform-stubs.sql`
- `supabase/tests/0012_rls_perf_and_rpc_guards.test.sql`, `0022_receipt_photos`, `0028_bug_reporter`, `0097_documentos_hub`, `0179_nomina_settlements`, `0236_supplier_scorecard` (solo cambia el GUC)
- `supabase/tests/0559_registro_link_correo_comprobado.test.sql` (assert de privacidad, ver abajo)
- `scripts/qa/cobro-factura-race.mjs` (consume el stub y fijaba `test.uid`; fuera de las rutas listadas, pero sin él la carrera quedaría anónima y la prueba nueva de `auth-uid` fallaría)
- `scripts/tests/supabase-platform-auth-uid.node.mjs` (nueva: fija el cuerpo de `auth.uid()` y prohíbe `test.uid` en los consumidores del stub y en la carrera de cobro)
- `scripts/tests/supabase-platform-auth-users.node.mjs` (nueva: `last_sign_in_at` nulo, que pide la 0552; el regex contra `0552_registro_portal_por_link.sql` sí casa en `main`)

Ninguna migración ni policy tocada.

## Excluido

- `supabase/tests/0573_facturacion_pagina_y_conteos.test.sql`: va con su migración en otro corte (OK de Sam).
- `scripts/tests/verify-e2e-sin-supabase.node.mjs`: depende de un título de `e2e/ficha-chat.spec.ts` que en `main` sigue siendo «cabeceras: solo el chat la enmarca…».
- `scripts/tests/{calendario-radios-esm,cifras-salida-contract,encabezados,entorno-hijos,higiene-estilos,higiene-vigencia-f9,studio-errores-contract}.node.mjs`: no son del arnés SQL y dependen de `scripts/qa/*` y fixtures que no están en `main`.
- `.agents/plugins/**/policy-registry.json` y su prueba: cápsula de gobernanza de otras políticas; ajena al arnés y desincronizaría `governance:check`.
- Handoffs y evidencia de la cadena.

## Usos de `test.uid` que quedan (revisados, no rotos)

- Consumidores del stub compartido (21 `.test.sql`): ninguno conserva `test.uid`.
- Archivos que definen su propio `auth.uid()` con `test.uid` y no cargan el stub: 0329, 0330, 0332, 0333, 0449, 0469, 0541, 0544, 0548, 0549, 0550, 0558, 0560, 0564, 0567, 0569, 0570, 0571. Sus `_carrera` (0449, 0469, 0564, 0569) reproducen el prólogo del archivo hermano por `dblink`, así que siguen coherentes.
- `supabase/tests/_tenant-isolation.assert.sql`: fija `test.uid`, `request.jwt.claim.sub` y `request.jwt.claims`; con el stub nuevo funciona igual.
- Vitest con PGlite (`lib/studio/__tests__/oficina-paso3b.test.ts`, `oficina-webhook.test.ts`, `oficina-acuse-escalado.migration.test.ts`): definen su propio `auth.uid()` o cargan el contrato 0560, que trae el suyo; no cargan el stub compartido.
- `_supabase-platform-stubs.supabase.sql` (modo Supabase real) no cambia: allí `auth.uid()` ya es el de la imagen.

## Assert de privacidad de 0559

Antes: `position('8001' in internal_email) = 0 and position('ana' in internal_email) = 0`.
Ahora: existe un UUID en `extensions.uuid_emitidos` tal que `internal_email = 'c-' || hex(uuid) || '@sin-comprobar.invalid'`; el doble de `extensions.gen_random_uuid()` anota cada UUID que emite (la migración usa `extensions.gen_random_uuid()` en la línea 154).

Veredicto: igual o más fuerte; no se conserva el anterior.
- El anterior solo descartaba dos subcadenas. `'ana'` ya era imposible por la forma `^c-[0-9a-f]{32}` (la `n` no es hexadecimal), y una derivación de datos del cliente que no contuviera `8001` (p. ej. `md5(client_id)` o `md5(email)`) pasaba.
- El nuevo exige procedencia exacta de un aleatorio emitido: cualquier derivación de la ficha falla salvo colisión de 128 bits.
- El anterior podía fallar al azar si el hex aleatorio contenía `8001`; volver a ponerlo reintroduce ese falso rojo sin añadir cobertura.
- Límite: el nuevo acepta un aleatorio emitido para otra cosa (p. ej. el `id` de la fila, que también sale de `extensions.gen_random_uuid()`); sigue sin ser dato del cliente.

## Comprobaciones

- Lectura de diffs, consumidores del stub, `run-harness.mjs` (descubre `*.node.mjs` solo) y del regex de 0552: PASÓ.
- `pnpm harness:test`, contratos `.test.sql`, reconstrucción de esquema, `pnpm verify`: NO EJECUTADO (la PC no tenía turno ni memoria; lo valida el CI de la PR).

## Pendientes de esta tarea

- Publicar la rama y abrir la PR (Director). El carril: `supabase/tests/**` y `scripts/qa/**`; que lo decida `scripts/carril.mjs`.
- Leer en el CI: `harness:test` (las dos pruebas nuevas) y los contratos SQL de los 7 archivos migrados más 0559.

## FUERA DE ALCANCE DETECTADO

- La prueba nueva de `auth.uid()` cita «SDD-0650» en su cabecera, pero `docs/specs/0650` es «ficha-360-cliente»; la referencia parece equivocada. Se trajo sin tocar.
- 18 archivos `.test.sql` mantienen su propio `auth.uid()` basado en `test.uid`; migrarlos a los claims sería otro corte.
