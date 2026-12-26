# Handoff — task_abd442ca47cd (corrección de observaciones SDD-0762)

- **Fecha:** 2026-12-26
- **Owner:** Worker Orca (`orca_session_id:29b296d0-bb13-4a98-baca-367478028025`)
- **Task ID / Dispatch:** `task_abd442ca47cd` / `ctx_15a78183265a`
- **Revisión atendida:** revisor independiente `ctx_5b2a548045d5` (CON OBSERVACIONES)
- **Repositorio / worktree / rama:** `SoftAgentes/DTDCARGO` · `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\sculpin` · `SoftAgentes/sdd-0762-auditoria-persistencia`
- **Base:** rebasada sobre `15129964c` (`fix(studio): SDD-0603 — pestañas compartidas en Reportes memorizados`, último commit de `integracion-0760-0761`). Rama rebasada limpia; commits anteriores `43e09ed32`/`176077839` reemplazados por los nuevos de esta corrección.
- **SDD:** `docs/specs/0762-reportes-memorizados-persistencia-servidor/spec.md` (`in-progress`).
- **Estado de tarea:** lista-para-revision (sin push, sin merge, sin aplicar migración).

## OBJETIVO ORIGINAL

Corregir SOLO los puntos observados por el revisor de persistencia: (1) fail-open al revocar el último acceso, (2) RLS de accesos para que el beneficiario lea su compartición activa y pueda ver/editar, (3) beneficiario con editar conservando la carpeta del dueño, (4) rebase sobre `15129964c`, (5) contrato SQL formal; además completar adaptador Supabase, server actions y wiring de `ReportesMemorizadosClient` y `BuscadorUniversal` al servidor con datos ficticios, dejando `localStorage` solo como preferencia personal local documentada.

## COMPLETADO (evidencia por punto)

1. **FAIL-OPEN corregido (permisos.ts + RLS 0606):**
   - Nuevo campo `soloDestinatarios` / columna `solo_destinatarios boolean not null default false` (check: solo si `visibilidad='compartida'`).
   - `puedeVerMemoria` (`permisos.ts`): si `soloDestinatarios === true`, solo dueño o compartición activa coincidente; cero accesos activos ⇒ solo dueño. La RLS `reportes_memorizados_puede_ver` replica la misma regla (`not m.solo_destinatarios or exists acceso activo`).
   - `compartir` marca `soloDestinatarios = true`; `revocarAcceso` no la revierte. `editar` solo resetea al pasar a personal o si el dueño la vuelve a compartir abierta desde personal.
   - Prueba nueva en `lib/studio/reportes-memorizados/__tests__/almacen-servidor.test.ts` («revocar el último acceso NO deja la vista visible para todo el tenant») y aserciones en `supabase/tests/0606_reportes_memorizados.test.sql` (Luis/user5/otro tenant dejan de ver `mem-1`; dueña la conserva).
2. **RLS de accesos para beneficiario (0606):**
   - `reportes_memorizados_accesos_select` permite: dueño con `reportes_memorizados_puede_gestionar` (todas) **o** fila activa cuyo `sujeto_tipo/sujeto_id` coincide con `auth.uid()` o `current_studio_role()`; el resto del tenant no lee comparticiones ajenas.
   - El contrato SQL verifica: beneficiario lee 1 acceso activo, tercero del tenant lee 0, dueño lee 1; el beneficiario no puede insertar/actualizar accesos (42501/0) y sí puede actualizar la vista con `permiso='editar'` e insertar historial mientras el acceso está activo; tras revocar se le deniega.
3. **Beneficiario con editar y carpeta del dueño:**
   - Regla documentada en spec §2.3 y aplicada en `almacen.ts` (`editarMemoria`): el beneficiario con `editar` modifica contenido; si no cambia `carpetaId`, se conserva la carpeta del dueño sin exigir que esté en su estado visible (`conservarCarpetaId` + `duenoCarpetaId = actual.propietarioId`); intentar cambiar carpeta o visibilidad devuelve error solo-propietario. `duplicar` sigue creando copia personal sin carpeta.
   - Prueba nueva en `almacen-servidor.test.ts` («un beneficiario con permiso editar conserva la carpeta del dueño y no puede cambiarla») y aserción SQL de actualización de nombre conservando `carpeta_id='car-1'`; trigger de inmutabilidad de propietario/tenant verificado (`23514`).
4. **Rebase:** `git rebase 15129964c` aplicado limpio antes de los cambios; HEAD incluye `fix(studio): SDD-0603 — pestañas compartidas en Reportes memorizados` (`15129964c`) como ancestro.
5. **Contrato SQL formal:**
   - `supabase/tests/0606_reportes_memorizados.test.sql`: fixture autocontenido (roles, auth.uid, tenants, user_tenants, helpers get_user_tenant_id/current_studio_role/studio_can_read_money), aplica la migración real con `\ir`, 60 aserciones sobre tablas, RLS, triggers, helpers, compartición por usuario y rol, edición de beneficiario, revocación fail-closed, filtros con cifras rechazados, fechas inválidas, rutas externas, inmutabilidad, sin DELETE/UPDATE indebidos, anon y tenant ajeno.
   - Runner PGlite: `lib/studio/reportes-memorizados/__tests__/0606-reportes-memorizados.migration.test.ts` (verde + control rojo sin migración).
   - Migración `0606_reportes_memorizados_servidor.sql` **sigue NO APLICADA a producción**; sin merge ni integración.
6. **Implementación aislada completa (con datos ficticios/mocks):**
   - Adaptador Supabase real: `lib/studio/reportes-memorizados/almacen-supabase.ts` (`crearPuenteSupabase`, cliente de sesión/RLS, filtros por tenant en cada operación) + prueba con cliente ficticio `__tests__/almacen-supabase.test.ts`.
   - Actor de sesión: `actor.ts` (`actorReportesDeSesion`, fail-closed `moduloReports && leeDinero`, `rol` visible) + `sesion-servidor.ts` (perfil/autor, catálogo real) + prueba `actor.test.ts`.
   - Server actions: `app/studio/(app)/reportes-memorizados/actions.ts` (`cargar`, `crear`, `editar`, `renombrar`, `duplicar`, `eliminar`, carpetas, `compartir`, `revocarAcceso`), resuelven sesión y ejecutan el almacén del servidor.
   - Wiring página/UI: `page.tsx` carga estado inicial del servidor y pasa acciones a `ReportesMemorizadosClient.tsx`; el cliente ya no lee/escribe `localStorage` y usa `estado.accesos` para permisos; carpeta/visibilidad bloqueadas para beneficiario no dueño; probado con acciones ficticias en `ReportesMemorizadosClient.test.tsx`.
   - Wiring buscador: `layout.tsx` inyecta `cargarMemoriasAction` -> `StudioTopbar.tsx` -> `BuscadorUniversal.tsx`; el grupo Memorizados se carga del servidor con sus accesos y deja de leer `localStorage`; `indice.ts#elementosDeMemorizados` acepta accesos y `actorDe` expone rol. Prueba nueva en `BuscadorUniversal.test.tsx` (ignora memoria sembrada en localStorage, muestra vista restringida concedida por acceso activo).
   - `localStorage` solo queda documentado como preferencia local (recientes del buscador / UI), no como persistencia de vistas memorizadas.

## VALIDACIÓN (resultados reales)

| Comprobación | Resultado | Observado |
|---|---|---|
| `pnpm test lib/studio/reportes-memorizados "app/studio/(app)/reportes-memorizados" app/studio/_components/__tests__/BuscadorUniversal.test.tsx lib/studio/busqueda/__tests__/indice.test.ts` | PASÓ | 8 archivos, 63 pruebas (incluye contrato SQL 0606 en PGlite con control rojo) |
| `pnpm test scripts/__tests__/spec-migration-refs.test.ts` | PASÓ | 5 pruebas |
| `pnpm typecheck` | PASÓ | `tsc --noEmit` sin errores |
| `pnpm exec eslint` focal (memorizados, indice, BuscadorUniversal, reportes-memorizados, StudioTopbar, layout y prueba del buscador) | PASÓ | exit 0, sin errores ni warnings |
| `pnpm docs:index` / `pnpm docs:check` | PASÓ | 742 specs sincronizadas |
| `pnpm sdd:check` | PASÓ | 742 specs · 580 migraciones, sin números repetidos |
| `pnpm governance:check` | PASÓ | 29 políticas aprobadas, cápsula vigente |
| `git diff --check` | PASÓ | sin errores |
| Smoke PGlite de la migración 0606 | PASÓ | contrato SQL completo en PGlite (aplica migración real, 60 aserciones) |
| `pnpm verify` completo / e2e / suite Vitest completa | NO EJECUTADO | validación proporcional pedida; CI los cubre |
| Aplicar migración a producción | NO EJECUTADO (prohibido) | 0606 sigue pendiente de OK nominal y revisión |
| `pnpm sdd:next` | NO COMPLETADO (sesión previa) | colgado >60 s; número 0606 verificado por archivos/worktrees (máx. 0605) |

## COMMITS

- `a47f88e8e` — `fix(studio): SDD-0762 — revocación fail-closed, accesos y carpeta del dueño`: migración 0606, contrato SQL y su runner PGlite, tipos/permisos/almacén/almacén-servidor/resolver y pruebas de revocación/beneficiario.
- `01a6ed057` — `feat(studio): SDD-0762 — adaptador Supabase, server actions y wiring al servidor`: adaptador, actor/sesión, actions, page/client/buscador/topbar/layout/indice y pruebas con dobles.
- Commit que contiene este documento — `docs(studio): SDD-0762 — spec y handoff de la corrección de observaciones`.

## PR / BRANCH

- **PR:** ninguna (sin push, por instrucción).
- **Rama local:** `SoftAgentes/sdd-0762-auditoria-persistencia` (rebasada sobre `15129964c`), worktree `sculpin`.
- **Publicación / merge / despliegue:** NO realizados. Sin Sentry/cron/producción.

## PENDIENTES DE ESTA TAREA

- Nueva revisión del revisor independiente sobre `HEAD` de esta rama (no integrar ni aplicar 0606 hasta su aprobación).
- Si se aprueba: aplicar `0606_reportes_memorizados_servidor.sql` a producción con OK nominal de Sam y `docs/runbooks/aplicar-migraciones-prod.md` (migrate-first antes de publicar el código que consulta las tablas).
- Decidir si se importan al servidor datos de `localStorage` existentes de usuarios (no hecho; sin migración de datos personales).
- Soporte SQL de `sujeto_tipo='equipo'` cuando exista modelo de equipos (hoy queda fail-closed en SQL, resuelto en aplicación vía `ActorMemoria.equipos`).

## FUERA DE ALCANCE DETECTADO

- No existe tabla de equipos en el esquema; la compartición por equipo en SQL no concede hasta que exista resolución (documentado).
- No se tocó `lib/studio/reportes/catalogo-reportes.ts` ni `app/studio/(app)/reportes/**`.
- El handoff histórico `task_17d4588dc103.md` conserva los SHAs previos al rebase como evidencia fechada; este handoff registra los SHAs vigentes.

## HANDOFF A DIRECCIÓN

- **Siguiente acción:** pasar a revisión independiente del revisor `ctx_5b2a548045d5` sobre el SHA final de esta rama; no hay push.
- **Cambios compartidos:** `app/studio/(app)/layout.tsx`, `StudioTopbar.tsx`, `BuscadorUniversal.tsx`, `lib/studio/busqueda/indice.ts` y `lib/studio/reportes-memorizados/*`; cualquier trabajo paralelo en esas rutas debe coordinarse.
- **Ownership:** worktree `sculpin` de esta tarea; no se tocaron `arowana`, `hawksbill` ni `grampus`. Sin rama remota ni publicación pendiente.
