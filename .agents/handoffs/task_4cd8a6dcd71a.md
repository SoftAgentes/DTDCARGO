# Handoff — task_4cd8a6dcd71a (segunda corrección de observaciones SDD-0762)

- **Fecha:** 2026-12-26
- **Owner:** Worker Orca (`orca_session_id:29b296d0-bb13-4a98-baca-367478028025`)
- **Task ID / Dispatch:** `task_4cd8a6dcd71a` / `ctx_4d98dfa8faeb`
- **Revisión atendida:** revisor independiente `ctx_587507e63a53` (CON OBSERVACIONES: 3 hallazgos nuevos)
- **Repositorio / worktree / rama:** `SoftAgentes/DTDCARGO` · `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\sculpin` · `SoftAgentes/sdd-0762-auditoria-persistencia`
- **Base:** `15129964c` (`fix(studio): SDD-0603 — pestañas compartidas en Reportes memorizados`), ancestro verificado.
- **SDD:** `docs/specs/0762-reportes-memorizados-persistencia-servidor/spec.md`.
- **Estado de tarea:** lista-para-revision (sin push, sin merge, sin aplicar 0606).

## OBJETIVO ORIGINAL

Corregir SOLO los tres hallazgos nuevos: (1) endurecer trigger/RLS 0606 para que solo el propietario cambie `carpeta_id`, `visibilidad` y `solo_destinatarios` por UPDATE directo, con aserción SQL; (2) excluir `eliminada_en` de lecturas (RLS y/o adaptador) con prueba; (3) agregar controles UI de compartir/revocar en `ReportesMemorizadosClient` usando las acciones ya cableadas, con pruebas de UI, y documentar diferencias menores de ruta y baja lógica.

## COMPLETADO (evidencia por punto)

1. **Endurecimiento de 0606 (trigger + aserción SQL):**
   - `reportes_memorizados_validate` (trigger `BEFORE INSERT OR UPDATE`): en `UPDATE`, si cambian `carpeta_id`, `visibilidad` o `solo_destinatarios` y `old.propietario_id IS DISTINCT FROM auth.uid()`, lanza `42501` («solo el propietario puede cambiar carpeta, visibilidad o solo_destinatarios»). Un beneficiario con `editar` sigue pudiendo actualizar el contenido (nombre, período, filtros, etc.) pero no la carpeta ni la exposición.
   - Contrato `supabase/tests/0606_reportes_memorizados.test.sql`: Luis (beneficiario con `editar` activo) intenta por UPDATE directo `carpeta_id = null`, `visibilidad = 'personal'` y `solo_destinatarios = false`; las tres fallan con `42501` y una lectura posterior confirma que `visibilidad = 'compartida'`, `solo_destinatarios = true` y `carpeta_id = 'car-1'` quedaron intactos. Total del contrato: 72 aserciones.
2. **Baja lógica excluida de lecturas:**
   - `reportes_memorizados_puede_ver`, `reportes_memorizados_puede_editar` y `reportes_memorizados_puede_gestionar` agregan `m.eliminada_en is null`, por lo que RLS de memorias, accesos e historial oculta las filas dadas de baja.
   - `almacen-supabase.ts#listarMemorias` agrega `.is("eliminada_en", null)` además del filtro de tenant; prueba `almacen-supabase.test.ts` verifica el filtro.
   - Contrato SQL: crea `mem-baja`, la dueña la da de baja lógica (`eliminada_en`, `eliminada_por`), y se verifica que la dueña y el tenant obtienen 0 filas para `mem-baja`, que `ve_memorias` no suma la baja y que la fila tombstone sigue existiendo en la tabla (rastro).
3. **UI de compartir/revocar en `ReportesMemorizadosClient`:**
   - Nuevo bloque «Compartir y accesos» (componente interno `CompartirMemoria`): solo el propietario con `puedeEditar` y vista `compartida` ve el formulario (Tipo de destinatario rol/equipo/usuario, Destinatario, Permiso ver/editar) que invoca `acciones.compartir(memoria.id, [{ sujetoTipo, sujetoId, permiso }])`; lista los accesos activos y cada uno tiene botón «Revocar» (`aria-label="Revocar acceso a <sujetoId>"`) que invoca `acciones.revocarAcceso(accesoId)`. Ambos actualizan el estado con lo que devuelve el servidor y muestran aviso de éxito/error. El beneficiario solo ve sus accesos activos en modo lectura (sin formulario ni botones); una vista personal muestra el aviso de cambiar a Compartida.
   - Prueba nueva en `ReportesMemorizadosClient.test.tsx`: con acciones ficticias (`vi.fn` sobre `compartir` y `revocarAcceso`), llena rol `accounting` + permiso `ver`, verifica llamada `compartir("mem-s", [{sujetoTipo:"rol", sujetoId:"accounting", permiso:"ver"}])`, aparición de «rol accounting · ver» y aviso; luego pulsa «Revocar acceso a accounting», verifica llamada a `revocarAcceso(accesoId)`, desaparición del acceso activo y `revocadoEn` en el estado. La prueba existente de vista compartida ajena verifica que no aparecen formulario de compartir ni botones de revocar para no propietarios.
   - **Diferencias menores documentadas en spec §2.5:** ruta de gestión `/studio/reportes-memorizados` vs ruta de apertura `/studio/reportes/<slug>?…` (validada por app y trigger, admite query base); baja lógica de memorias (`eliminada_en`/`eliminada_por` + historial, sin `DELETE` para `authenticated`, tombstone conservado y excluido de lecturas) vs borrado físico de carpetas por el dueño con memorias movidas a «sin carpeta»; `localStorage` limitado a preferencia local (recientes/UI).

## VALIDACIÓN (resultados reales)

| Comprobación | Resultado | Observado |
|---|---|---|
| `pnpm test lib/studio/reportes-memorizados "app/studio/(app)/reportes-memorizados" app/studio/_components/__tests__/BuscadorUniversal.test.tsx lib/studio/busqueda/__tests__/indice.test.ts` | PASÓ | 8 archivos, 64 pruebas (incluye contrato SQL 0606 en PGlite con 72 aserciones y control rojo, adaptador con filtro `eliminada_en`, y prueba UI compartir/revocar) |
| `pnpm test scripts/__tests__/spec-migration-refs.test.ts` | PASÓ | 5 pruebas |
| `pnpm typecheck` | PASÓ | `tsc --noEmit` sin errores |
| `pnpm exec eslint lib/studio/reportes-memorizados "app/studio/(app)/reportes-memorizados"` | PASÓ | exit 0, sin errores ni warnings |
| `pnpm docs:check` | PASÓ | índice sincronizado con 742 specs |
| `pnpm sdd:check` | PASÓ | sin números repetidos |
| `pnpm governance:check` | PASÓ | 29 políticas aprobadas, cápsula vigente |
| `git diff --check` | PASÓ | sin errores |
| Smoke PGlite independiente (script efímero fuera del repo, dos aplicaciones de 0606) | PASÓ | `PGLITE_0606_SMOKE_OK`: idempotente, trigger rechazó los 3 cambios protegidos de beneficiario, `eliminada_en` oculta la vista y conserva tombstone |
| `pnpm verify` completo / e2e / suite Vitest completa | NO EJECUTADO | validación proporcional pedida; CI los cubre |
| Aplicar 0606 a producción | NO EJECUTADO (prohibido) | queda pendiente de OK nominal + runbook tras revisión |

## COMMITS

- `4fba98614` — `fix(studio): SDD-0762 — endurece 0606, oculta baja lógica y agrega UI de compartir`: migración 0606, contrato SQL, adaptador Supabase y su prueba, UI `ReportesMemorizadosClient` y su prueba.
- Commit que contiene este documento — `docs(studio): SDD-0762 — spec y handoff de la segunda corrección`.

## PR / BRANCH

- **PR:** ninguna (sin push, por instrucción).
- **Rama local:** `SoftAgentes/sdd-0762-auditoria-persistencia`, worktree `sculpin`, base `15129964c`.
- **Publicación / merge / despliegue:** NO realizados. Sin Sentry/cron/producción. Migración 0606 **NO APLICADA**.

## PENDIENTES DE ESTA TAREA

- Nueva revisión independiente sobre el HEAD de esta rama; no integrar ni aplicar 0606 hasta su aprobación.
- Si se aprueba: OK nominal de Sam y aplicación de `0606_reportes_memorizados_servidor.sql` con `docs/runbooks/aplicar-migraciones-prod.md` (migrate-first antes de publicar el código que consulta las tablas).
- Decidir si se importan datos locales existentes de usuarios y soporte SQL de equipos cuando exista modelo (fuera de esta corrección).

## FUERA DE ALCANCE DETECTADO

- No hay tabla de equipos en el esquema; `sujeto_tipo='equipo'` sigue fail-closed en SQL y resuelto en aplicación vía `ActorMemoria.equipos`.
- No se tocaron catálogo de reportes, pantallas `app/studio/(app)/reportes/**`, RLS/tablas existentes ni `migrations-baseline.json`.

## HANDOFF A DIRECCIÓN

- **Siguiente acción:** pasar a revisión independiente del revisor `ctx_587507e63a53` sobre el SHA final; sin push.
- **Cambios compartidos:** `supabase/migrations/0606_reportes_memorizados_servidor.sql`, `supabase/tests/0606_reportes_memorizados.test.sql`, `lib/studio/reportes-memorizados/almacen-supabase.ts`, `app/studio/(app)/reportes-memorizados/_components/ReportesMemorizadosClient.tsx` y sus pruebas.
- **Ownership:** worktree `sculpin`; no se tocaron otros worktrees.
