# Handoff — 0723-prueba-0555-estable

- **Owner:** Worker (subagente del Director, Orca)
- **Sesión:** ses_d66efcd8effcdJ6bwCLKhcp3Zb (subagente; claim del worktree: `ses_d670f5f21ffe5WzpmT5JpGQksT`, del Director)
- **Ruta:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\prueba-0555-0723`
- **Rama:** `codex/prueba-0555-0723` (desde `origin/main` `9d35851e5`)
- **SDD:** 0723 — `docs/specs/0723-prueba-0555-estable/spec.md`

## Objetivo original

Estabilizar la prueba inestable de mutantes
`lib/studio/nomina/__tests__/ficha-empleado-0555.migration.test.ts`. Fallo
intermitente en CI (run 50763032463): el mutante «el cursor no desempata por id»
esperaba `TEST 0555: T7: …` y recibía `TEST 0555: T6: …`.

## Causa

`clock_timestamp()` en PGlite tiene precisión de **milisegundo** (medido:
`count(distinct clock_timestamp())` sobre 1.000 llamadas devuelve 2 valores).
El writer sella cada evento con ese reloj y el contrato corre como un solo
`exec()`, así que dos eventos escritos casi seguidos pueden caer en el mismo
milisegundo.

`T6` pagina los 7 eventos de la ficha Uno (páginas de 3). El par más cercano en
el tiempo es `photo_set` (bbbb) y `photo_removed` (~4 ms en local, menos en CI),
que además es adyacente en el orden descendente y está justo en la frontera de
página 3↔4. Sin el `id` en el cursor, la página 2 descarta el evento empatado y
`T6` cuenta 6 en vez de 7. Como `T6` corre antes que `T7`, cuando el empate real
ocurre, `T6` salta primero.

El mismo defecto (quitar el desempate por `id`) se detecta por `T7`
(determinista, empate sembrado con instante fijo) o por `T6` (empate real del
reloj, intermitente). La prueba verde no es inestable: con el `id` en el cursor
los empates se deshacen bien.

## Corrección

- `MUTANTES[].cae` admite `string | string[]`.
- El mutante «el cursor no desempata por id» acepta las dos detecciones
  (`T6` o `T7`), con comentario que documenta el porqué.
- La aserción exige que el error contenga **una** de las aceptadas, conservando
  `run.green` indefinido (el mutante debe seguir haciendo fallar el contrato).
- Sin cambio de producto, migración ni contrato SQL.

## Validación

- Correr el archivo completo 5 veces: **5/5 PASÓ** (28 pruebas en cada corrida, 24–33 s).
- `pnpm exec tsc --noEmit`: **PASÓ** (exit 0).
- ESLint focal (`eslint lib/studio/nomina/__tests__/ficha-empleado-0555.migration.test.ts`): **PASÓ**.
- `pnpm docs:check`: **PASÓ** (703 specs sincronizadas).
- `pnpm sdd:check`: **PASÓ** (sin números repetidos).
- `git diff --check`: **PASÓ** (exit 0).
- Carril (informativo): **rápido** (los 4 archivos son documentos/prueba).

## Commits / PR

- Commit: `9af18fc13a5a52de07285605010fdde6ac43d74a`.
- Rama publicada: `codex/prueba-0555-0723`.
- PR: https://github.com/SoftAgentes/DTDCARGO/pull/919 (OPEN, no draft).
- No se fusionó (frontera de integración del Director).

## Impacto documental

- `docs/specs/0723-prueba-0555-estable/spec.md` (nueva) y `docs/specs/README.md`
  (índice regenerado por `pnpm docs:index`).
- Sin cambios en migraciones, catálogo de gobernanza ni cápsulas.

## PENDIENTES DE ESTA TAREA

- Ninguno una vez registradas las validaciones y abierta la PR.

## FUERA DE ALCANCE DETECTADO

- La resolución de milisegundo de `clock_timestamp()` en PGlite es una limitación
  del runtime, no un defecto de esta prueba ni del contrato; se documenta como
  causa, no se «corrige» el reloj.
- El `T6` del contrato sigue dependiendo de empates reales del reloj para ejercer
  el desempate por `id` con eventos vivos; el contrato lo cubre además de forma
  determinista con `T7`, así que no se toca el `.test.sql`.
