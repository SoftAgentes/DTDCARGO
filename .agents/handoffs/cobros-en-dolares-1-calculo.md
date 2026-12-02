# Handoff · cobros-en-dolares-1-calculo

- **Estado del Worker** · lista para revisión independiente.
- **Owner** · `84f25302-4852-46b2-851d-0afbb96057a7` (Codex en Orca). Task `task_5dd644479276`, Dispatch `ctx_13f5a8d81417`.
- **Ruta** · `Orca/DTDCARGO/sdd-0687-cobros-875`.
- **SDD** · 0687 §25, PR 1 de 4. Carril con revisión previa por cobros y montos.
- **Permisos** · commits locales, push fast-forward explícito a la rama existente de la #875 y actualización de su descripción.
- **Seguimiento de revisión** · Task `task_ade23bc6c86a`, Dispatch `ctx_34f09a84c978`, sobre `4465ecfe7572d1446ab3b337d2e5a95c6310815d`.

## OBJETIVO ORIGINAL

Retomar la PR 1 de «Se cobra en dólares». Resolver el dictamen sobre abonos que dejan un remanente no cobrable en USD, saldo único para los formularios, aviso CNY, tasas inferiores a 1 y `paid` negativo.

La revisión independiente pidió distinguir las facturas sin tasa que ya están
liquidadas o pagadas de más. Verificar ambas entradas del helper en VES y CNY
y reservar el cobro en moneda original para saldos positivos.

## COMPLETADO

- `montoDeFacturaDesdeUsd` bloquea el abono que dejaría un saldo positivo redondeado a USD 0,00. Devuelve `abono-deja-saldo-redondeado-a-cero`, `usdSaldo` y la indicación de ingresar el saldo completo. La liquidación envía el saldo exacto en la moneda de la factura.
- `saldoParaCobroEnDolares` expone el mismo `usdSaldo` antes de que se introduzca un importe. Un residual existente devuelve `saldo-redondea-a-cero` con moneda y saldo exacto para que los formularios de PR 2–4 cobren en VES o CNY. Con saldo positivo, `sin-tasa` devuelve el aviso de bolívares en VES y de yuanes en CNY/RMB.
- Ambas funciones devuelven `sin-saldo` en VES/CNY sin tasa cuando el saldo es cero o negativo. Los formularios bloquean el cobro con ese resultado. Se conservan los resultados con tasa y los de USD/USDT.
- Los abonos con tasa inferior a 1 proceden si la reconversión recupera los USD escritos y queda saldo cobrable. Se valida `paid` antes de calcular la deuda y se rechazan los valores negativos.
- El contrato en §25 documenta la diferencia por orden de redondeo. El helper convierte el saldo neto, mientras la lista del Portal y el estado de cuenta convierten `total` y `paid` por separado. La alineación queda para después del PDF. Las RPC conservan el registro de asientos.

## VALIDACIÓN

### Seguimiento de revisión sobre `4465ecfe7572d1446ab3b337d2e5a95c6310815d`

| Comprobación | Resultado |
|---|---|
| Regresiones de `sin-saldo` | PASÓ · ocho casos en VES/CNY, saldo cero y sobrepago, en ambas entradas públicas. Los ocho fallaron con el código de la cabeza anterior y devolvieron `sin-tasa`. |
| Suite focal | PASÓ · 669 pruebas en 27 archivos, incluidas las 50 del helper. |
| Lint focal, TypeScript, docs, numeración y `git diff --check` | PASÓ. |
| `pnpm verify` | FALLÓ · salida 1. Corrieron 14/17 pasos, con 13 aprobados, E2E fallido y tres omisiones. El build de producción y el postbuild aprobaron. |
| CI | La corrida de Calidad continua para el commit de seguimiento de esta PR se confirma en GitHub. Los recibos de la cabeza anterior se mantienen abajo como evidencia histórica. |

El gate global ejecutó la suite unitaria con 12 workers en Windows. Pasaron 23.610 pruebas en 1.479 archivos y se omitieron 47 pruebas en seis archivos. Se omitieron `migrations-applied` por falta de credenciales y `sql-tests` y `schema-rebuild` por falta de Docker.

Playwright con Supabase sintético local registró 221 aprobadas, 22 fallidas, 4 intermitentes y 20 omitidas en la primera pasada. El reintento registró 229 aprobadas, 18 fallidas y 20 omitidas. Persistieron los 15 fallos por separador de miles en la calculadora y los tres por el orden de `frame-ancestors` en Ficha Chat. Ambos grupos están fuera del diff del helper.

Recibos del seguimiento en `%LOCALAPPDATA%/DTD-rebrand-evidencia/cobros-875-ctx_34f09a84c978/`.

### Evidencia histórica de `4465ecfe7572d1446ab3b337d2e5a95c6310815d`


| Comprobación | Resultado |
|---|---|
| `vitest run lib/shared scripts/__tests__/spec-migration-refs.test.ts` | PASÓ · 27 archivos, 661 pruebas. El helper aporta 42. |
| Regresiones con mutantes | PASÓ · los cinco cambios intencionalmente incorrectos dieron los fallos de aserción esperados (1 al admitir un nuevo residual, 2 al ocultar el residual existente, 2 al etiquetar CNY en bolívares, 4 al admitir `paid` negativo y 1 al rechazar toda tasa inferior a 1). |
| `tsc --noEmit -p .` y ESLint focal | PASÓ. |
| `docs:check`, `sdd:check`, `components:check`, `governance:check`, `git diff --check` | PASÓ · índice de 698 specs y numeración sin colisiones nuevas. |
| `pnpm verify` | FALLÓ · salida 1. Se ejecutaron 14/17 pasos, 13 aprobados y un fallo en `e2e`. Tres pasos omitidos. |
| GitHub Actions | La corrida `pull_request` de Calidad continua sobre el commit que contiene este documento es el recibo de CI. Cubre lint, frontera RSC, tipos, Deno, unitarios, harness, Bash de operaciones, gates documentales y build sin secretos. Playwright, ledger y SQL quedan fuera de ese job. |

`pnpm verify` se ejecutó en Windows con Git Bash, Node 26.13.1, pnpm 12.25.1 y seis workers de Vitest. Pasaron harness (396, 5 omitidas por dobles `sh`), lint, frontera RSC, TypeScript, cuatro Edge Functions, unitarios (23.602 pruebas aprobadas, 47 omitidas), docs, numeración, constantes, componentes, gobernanza, símbolos de migraciones y build de producción con postbuild.

Playwright con Supabase sintético local terminó con 227 aprobadas, 2 intermitentes, 18 fallidas y 20 omitidas. Su reintento automático terminó con 229 aprobadas, 18 fallidas y 20 omitidas. Los fallos persistentes son de separador de miles en la calculadora (15) y de orden de `frame-ancestors` en Ficha Chat (3). Las rutas y pruebas de esos módulos están fuera del diff. El cálculo compartido de esta PR aún carece de importadores de producto.

`migrations-applied` se omitió por falta de credenciales de producción. `sql-tests` y `schema-rebuild` se omitieron por falta de Docker. El gate de símbolos reportó cero avisos y errores. Los SKIPs no aportan cobertura de ledger, contratos SQL ni reconstrucción.

Los recibos locales por paso están en `%LOCALAPPDATA%/DTD-rebrand-evidencia/cobros-875-ctx_13f5a8d81417/`. La suite focal cubre el caso sintético Bs. 0,55 a tasa 36,50, el remanente Bs. 0,18, sus límites, los importes exactos y las monedas de ambos avisos.

**Gobernanza.** Cumplimiento de la allowlist de §25 y del cálculo decimal reutilizado (NUM-01). El contrato expone motivo y recuperación accionable (ERR-01). Render, interacción y ciclo de validación de formulario (FRM-01) se validan en las PR consumidoras.

## COMMITS

- `bfc172aa2` · decisión y plan SDD originales.
- `0282c3c23` · helper y pruebas originales.
- `0560e33b6ec8680a7a38841e8648eec822740011` · handoff inicial y cabeza heredada.
- `4465ecfe7572d1446ab3b337d2e5a95c6310815d` · primera corrección, regresiones y evidencia.
- Commit que contiene este documento · resultado `sin-saldo` y regresiones del seguimiento.

## PR / BRANCH

- [PR #875](https://github.com/SoftAgentes/DTDCARGO/pull/875), `SoftAgentes/cobros-en-dolares-1-calculo` contra `main`.
- Base medida `2ea8d3bc2e0f7731cab26504a7a220e497ba9d4b`.
- Rama local aislada `SoftAgentes/sdd-0687-cobros-875`.

## PENDIENTES DE ESTA TAREA

- Revisión independiente del Director y resultado de Calidad continua sobre la cabeza publicada.
- El gate local quedó fallido por Playwright e incompleto por las omisiones ya descritas. El Director conserva la decisión de integración con la evidencia del CI de la cabeza exacta.

## FUERA DE ALCANCE DETECTADO

- La alineación de la lista del Portal y el estado de cuenta después del PDF.
- El pago sin referencia en USD contra una factura VES. §25 lo describe como PR 5 opcional.
- Las pantallas y sus llamadores de PR 2–4, además de la #876.
- Las expectativas de E2E de calculadora y Ficha Chat descritas arriba.

## HANDOFF AL DIRECTOR

Revisar la cabeza exacta de la #875 por el carril con revisión previa. Confirmar el CI de esa corrida y resolver la evidencia local incompleta antes de integrar. Para las PR 2–4, usar el contrato `usdSaldo`, las dos salidas en moneda original con saldo positivo y el bloqueo `sin-saldo` de §25. La spec es el documento canónico actualizado y `project-rules.md` queda para la primera PR que cambie formularios. El Worker libera su claim al finalizar la entrega.
