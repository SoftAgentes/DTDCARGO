# SDD-0687 §25 · Conciliación de sobrepagos

- Fecha: 2026-12-03.
- Tarea y dispatch: `task_6a09860fb0a4` / `ctx_c392c06a7fae`.
- Owner: `80f18334-e7d4-495d-85ec-6272ada0bb49`.
- Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0687-estado-sobrepago`.
- Rama: `SoftAgentes/0687-estado-sobrepago`. Base: `0aa640e433a0f24545f78ad295b8ba0464de3d89`.
- SDD: [0687 §25](../../docs/specs/0687-rebrand-cifras-formato-ve/spec.md#25-addendum-se-cobra-en-dólares-2026-12-02).
- Alcance original: ledger, su prueba focal existente y este handoff. La corrección documental de la revisión #881 añade la spec al alcance de la PR.
- Entrega: commit y PR hacia `main` para revisión y CI. Integración y producción quedan fuera del encargo.
- Dependencias: ninguna de datos o servicios de negocio. Casos sintéticos.

## Objetivo original

Corregir el punto 5 de la revisión de #880, heredado de #877. La conciliación debe distinguir el piso a cero de los saldos pendientes del redondeo por conversión. El aviso histórico de sobrepagos, los importes contables y los movimientos deben conservarse.

## Completado

- En la base exacta, USD 100 pagados con USD 101 dejan un saldo de lectura interno de USD −1, que se muestra como USD 0,00. Como el neto contable también es USD −1, el rótulo del informe no se reproduce para ese ejemplo.
- En VES, un cargo de Bs. 0,50 y un abono de Bs. 1,00 a tasa 36,50 sí reproducen el rótulo. La conversión del saldo da USD −0,01 y la de los dos movimientos por separado da USD −0,02. El ledger mostraba «Saldo […] USD 0,00» junto a una «Diferencia por redondeo» de USD 0,01.
- La conciliación compara ambos saldos pendientes con piso en cero. El ledger conserva los movimientos, el saldo contable y el aviso histórico. También se cubre un sobrepago VES cuyos movimientos convertidos quedan iguales.
- La prueba focal existente `lib/portal/statement-ledger.test.ts` pasa las filas por la proyección real `facturaEnDolares` y verifica notas, movimientos, totales y aviso histórico.

## Validación

| Comprobación | Resultado |
| --- | --- |
| Ledger en la base con los casos USD y VES | **FALLÓ según lo esperado**. El caso VES falló por el rótulo. USD y los otros 19 casos pasaron. |
| Ledger con piso aplicado solo a los movimientos | **FALLÓ según lo esperado**. El segundo caso VES, con movimientos iguales, seguía emitiendo el rótulo. |
| Ledger, facturas en dólares, saldo de cuenta, documento de estado, moneda de impresos y ruta PDF Studio | **PASÓ**, 108 pruebas en 6 archivos con datos sintéticos. La diferencia legítima USD 0,01 frente a USD 0,02, las notas sin tasa y residual, las facturas normales y el estado vacío tienen cobertura. |
| `pnpm lint lib/portal/statement-ledger.ts lib/portal/statement-ledger.test.ts` y `git diff --check` | **PASÓ**. |
| `pnpm verify` y build local | **NO EJECUTADO**. El encargo pide las comprobaciones focales y remite la validación de PR a CI. |

## Commits

El commit que contiene este documento lleva la corrección y sus casos de regresión.

## PR / Branch

Rama propia `SoftAgentes/0687-estado-sobrepago` hacia `main`. El SHA y el enlace de la PR se consignan en el cierre de Orca.

## Pendientes de esta tarea

Revisión independiente y CI de la cabeza publicada.

## Fuera de alcance detectado

Los demás puntos de la revisión de #880 pertenecen al flujo de reporte de pagos.

## Handoff al Director

Revisar el cambio de conciliación y el resultado de CI en el SHA publicado. El guard se libera tras concluir la escritura. La decisión de integración corresponde al Director.

## Corrección documental de la revisión #881

- Tarea y dispatch: `task_be2d9acb8494` / `ctx_f71cdfc4167d`. Owner: `d664da41-2c37-4bc5-bb85-58682afb134b`.
- Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0687-881-cierre-sdd`. Rama local: `SoftAgentes/0687-881-cierre-sdd`.
- [PR #881](https://github.com/SoftAgentes/DTDCARGO/pull/881), rama `SoftAgentes/0687-estado-sobrepago`. Cabeza revisada `2526aeb03fd7bc548b6bc09055d7e8cc47d74bc0`, base revisada `0aa640e433a0f24545f78ad295b8ba0464de3d89`.
- El commit que incorpora esta sección documenta en §25 la comparación de ambos saldos pendientes con piso a cero antes de restar, el alcance del rótulo y la allowlist exacta de la PR. Los movimientos, el saldo contable y el sobrepago histórico conservan su cálculo. Este commit abarca la spec y el handoff.
- Validación de este cierre: `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check` y `git diff --check` **PASARON**. Pruebas de producto y build **NO EJECUTADOS** para el cambio documental. Quedan pendientes el dictamen y el CI de la nueva cabeza.
