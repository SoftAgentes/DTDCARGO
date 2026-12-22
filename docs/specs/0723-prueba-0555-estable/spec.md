---
sdd: "0723"
title: "La prueba de mutantes de la 0555 deja de ser inestable: el cursor sin desempate lo cazan T6 o T7"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0652", "0570"]
confidencialidad: interno
---

# SDD-0723 — Prueba 0555 estable

> La prueba `lib/studio/nomina/__tests__/ficha-empleado-0555.migration.test.ts`
> fallaba de forma intermitente en el CI: el mutante «el cursor no desempata por
> id» esperaba `TEST 0555: T7: …` y a veces recibía `TEST 0555: T6: …`. Esta spec
> corrige la causa sin debilitar lo que la prueba verifica.

## Contexto

- La prueba monta la migración 0555 (SDD-0652 fase 2) sobre PGlite y corre el
  contrato `supabase/tests/0555_nomina_ficha_empleado_identidad_foto.test.sql`
  una vez por mutante. Cada mutante es la 0555 con UN defecto y debe caer con la
  aserción que lo nombra.
- El mutante «el cursor no desempata por id» quita el `id` del cursor de la línea
  de tiempo: cambia `(log.occurred_at, log.id) < (v_cursor_at, v_cursor_id)` por
  `log.occurred_at < v_cursor_at`. Su aserción declarada era `T7` (empate de tres
  eventos sembrado con un instante fijo).
- En el CI (run 50763032463) el caso falló porque el contrato, con ese mutante,
  levantó `T6: tres páginas de 3…` en vez de `T7`.

## Diagnóstico

`clock_timestamp()` en PGlite tiene precisión de **milisegundo**, no de
microsegundo (medido: `count(distinct clock_timestamp())` sobre 1.000 llamadas
devuelve 2 valores; sobre 100 devuelve 1). El writer sella cada evento con ese
reloj, y el contrato corre como un solo `exec()`, de modo que dos eventos
escritos casi seguidos pueden caer en el mismo milisegundo.

`T6` pagina los **siete eventos de la ficha Uno** en páginas de 3. Sus eventos
van sellados con `clock_timestamp()`. El par más cercano en el tiempo es
`photo_set` (la segunda foto, `bbbb…`) y `photo_removed`, separados por una sola
RPC; en la máquina local quedan a ~4 ms, y en un CI más rápido pueden caer en el
mismo milisegundo. Ese par es, además, **adyacente en el orden descendente y
justo en la frontera de página 3↔4**: sin el `id` en el cursor, la página 2
descarta el evento empatado y `T6` cuenta 6 en vez de 7.

Por eso el mismo defecto —quitar el desempate por `id`— se detecta por **dos**
aserciones del contrato: `T7` (determinista, empate sembrado) o `T6`
(empate real del reloj, intermitente). Como `T6` corre antes que `T7`, cuando el
empate real ocurre, `T6` salta primero y el mensaje deja de ser `T7`.

La prueba verde (sin mutante) **no** es inestable: con el `id` en el cursor, los
empates se deshacen bien y `T6`/`T7` pasan siempre. Solo la aserción del mutante
era demasiado específica.

## Decisión

El mutante acepta las dos detecciones, que son la misma detección del mismo
defecto:

- `TEST 0555: T6: tres páginas de 3 recorren los 7 eventos sin repetir ni saltar`
- `TEST 0555: T7: con cuatro eventos, tres en el mismo instante`

El campo `cae` de `MUTANTES` pasa a admitir `string | string[]` y la aserción
exige que el error contenga **una** de las aceptadas. No se relaja nada más:

- sigue exigiéndose que el contrato **falle** (`run.green` queda indefinido), así
  que un mutante que deje el contrato en verde sigue poniendo la prueba en rojo;
- solo se amplía el mensaje aceptado para un mutante concreto, no el conjunto de
  lo que se protege.

No cambia producto, migración ni el contrato SQL.

## Allowlist

- `lib/studio/nomina/__tests__/ficha-empleado-0555.migration.test.ts`
- `docs/specs/0723-prueba-0555-estable/` y `docs/specs/README.md`
- `.agents/handoffs/0723-prueba-0555-estable.md`

## Aceptación

1. El mutante «el cursor no desempata por id» sigue poniendo la prueba en rojo
   cuando el defecto no se detecta (el contrato falla con `T6` o con `T7`).
2. El archivo de prueba pasa completo al menos 5 corridas seguidas.
3. `tsc --noEmit` (si viable), ESLint focal, `pnpm docs:check`,
   `pnpm sdd:check` y `git diff --check` pasan.
4. Ninguna aserción existente se debilita: los 14 mutantes y sus mensajes
   originales se conservan, salvo el del cursor, que ahora acepta `T6` o `T7`.
