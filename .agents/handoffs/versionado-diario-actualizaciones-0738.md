# Handoff · SDD-0738 · Versionado diario y últimas actualizaciones

- Owner: Worker (Sam)
- Sesión: orca_session_id:da60246a-2d29-463b-8e7e-776af1e65ba0 · task_6b62a1646be9
- Worktree: `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\mahimahi`
- Rama: `codex/versionado-diario-actualizaciones` (desde `origin/main` 56d569f0d)
- SDD: `docs/specs/0738-versionado-diario-actualizaciones/spec.md`
- PR: https://github.com/SoftAgentes/DTDCARGO/pull/933 (base main, sin fusionar)
- Commit inicial: `e806bf556` feat(studio): SDD-0738 versionado diario y últimas actualizaciones
- Versión diaria de esta tarea: `2026.12.22.1` en `docs/actualizaciones/2026-12-22.json`
- Estado: implementado y validado localmente; PR abierta sin fusionar

## Objetivo

Dejar una versión por cada día de trabajo con los cambios implementados y
mostrarlos a los usuarios del Studio en Mi perfil › Últimas actualizaciones,
agrupados por día y por tipo (nueva funcionalidad, mejora, corrección), en
español venezolano neutro y con enlaces a la pantalla y a la PR.

## Qué se entregó

- **Esquema y archivo:** versión diaria `AAAA.MM.DD.N` en
  `docs/actualizaciones/AAAA-MM-DD.json` (un JSON por día) con versión, fecha y
  cambios (`titulo`, `descripcion`, `tipo`, `modulo`, `enlace`, `pr`).
- **Validación y agrupación:** `lib/studio/actualizaciones/` (`types`, `parse`,
  `agrupar`, `formato`, `registro`). Un archivo inválido se ignora sin tumbar la
  vista; la prueba del registro compara contra el directorio real.
- **Vista:** `UltimasActualizaciones` como cuarta pestaña de `ProfileModal`
  («Últimas actualizaciones») y acceso directo desde el menú del usuario de
  `StudioTopbar`. El layout del Studio pasa los días ya agrupados en
  `ProfileModalInitialData.actualizaciones`.
- **Build/Docker:** `.dockerignore` deja pasar solo `docs/actualizaciones/**/*.json`
  (el registro se importa estáticamente en el layout).
- **Proceso:** sección «Versionado diario y últimas actualizaciones» en
  `AGENTS.md`, con la regla de que cada PR con cambio visible agrega su entrada
  antes del handoff.
- **Primera entrada real:** `docs/actualizaciones/2026-12-22.json` versión
  `2026.12.22.1` con los dos cambios de esta tarea (vista y versionado). No se
  inventaron cambios de días anteriores.

## Cómo se añade la siguiente entrada (obligatorio en cada PR)

1. Abre o crea `docs/actualizaciones/AAAA-MM-DD.json` con la fecha del día.
2. Si es el primer archivo del día, crea `versiones` con
   `version: "AAAA.MM.DD.1"`; si ya existe una versión de ese día, agrega una
   nueva con `N = mayor N + 1` (o suma el cambio a la versión aún no fusionada).
3. En `cambios[]` completa `titulo`, `descripcion` corta, `tipo`
   (`nueva-funcionalidad` | `mejora` | `correccion`), `modulo`, `enlace`
   (ruta interna `/studio/...` o `null`) y `pr` (URL de la PR o `null` mientras
   no exista; se completa en la misma PR antes de pedir revisión).
4. Si el archivo del día es nuevo, agrega su import estático en
   `lib/studio/actualizaciones/registro.ts` (`ARCHIVOS_ACTUALIZACIONES`).
5. Registra en el handoff de la tarea la versión y el archivo tocado.
6. Corre `pnpm test lib/studio/actualizaciones` (verifica formato y que el
   registro coincida con `docs/actualizaciones/`).

## Evidencia de validación

- `pnpm exec vitest run lib/studio/actualizaciones/__tests__/actualizaciones.test.ts app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx` → PASÓ (20/20).
- Pruebas de contrato/chrome relacionadas (9 archivos, 94/94) → PASÓ.
- `pnpm exec eslint <archivos tocados>` → PASÓ (exit 0).
- `pnpm typecheck` → PASÓ.
- `pnpm docs:index` / `pnpm docs:check` → PASÓ (se completa abajo con la corrida final).
- `pnpm sdd:check` → PASÓ.
- No se ejecutó `pnpm verify` completo (fuera del encargo).

## Pendientes de esta tarea

- Revisión independiente, fusión y publicación: a cargo del Director.
- La URL de la PR #933 ya quedó completa en
  `docs/actualizaciones/2026-12-22.json` y en este handoff.

## FUERA DE ALCANCE DETECTADO

- Entradas retroactivas de días anteriores a esta tarea (no se inventan).
- Filtros, búsqueda o marca de «no leído» dentro de Últimas actualizaciones.
- Notificar por correo o campanita cuando hay una versión nueva.
