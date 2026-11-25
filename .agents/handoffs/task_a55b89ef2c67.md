# Cierre del inventario de entorno

Task `task_a55b89ef2c67` · despacho `ctx_fded508f292a` · owner `entorno-qa-0b379446` · 2026-11-25. Hijo `qa-cinco-contratos-vigentes`, rama `SoftAgentes/qa-cinco-contratos-vigentes`. Base `19e5b634e59e306eda05a9acc46be366d713d0ea`.

## OBJETIVO ORIGINAL

Clasificar los once nombres pendientes del inventario de entorno después del cierre parcial 4/5. Conservar los commits y evidencia previos, las nueve parejas autorizadas en el primer corte y los controles de ruta y nombre.

Alcance de escritura en Git: `scripts/__tests__/env-example-contract.test.ts`, `docs/runbooks/qa-contratos-filtros-y-fixtures.md` y este handoff. Instrumentación y recibos locales bajo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_a55b89ef2c67`.

## COMPLETADO

Se cotejaron las lecturas y sus consumidores en nueve scripts versionados. Los once nombres se usan en tres bancos QA para localizar dependencias, elegir focos de prueba, seleccionar carpetas de fixtures o leer y escribir recibos. El contraste en todo el árbol de Git encontró esos nombres solo en los nueve scripts, la documentación y los handoffs. El diff incorpora exactamente 18 combinaciones ruta/nombre y conserva las 23 anteriores, incluidas las nueve del primer encargo. Se mantuvo `.env.example` igual al de la base.

El [runbook de bancos QA](../../docs/runbooks/qa-contratos-filtros-y-fixtures.md#enlaces-carga-f12-y-calendario-f9) documenta cada lectura, rutas y valores por defecto, los focos de F12 y la custodia de la evidencia histórica de F9.

## VALIDACIÓN

| Alcance | SHA o fuente medida | Resultado |
| --- | --- | --- |
| Base de entorno | `19e5b634e59e306eda05a9acc46be366d713d0ea` | FALLÓ, 23/24. El inventario devolvió 11 nombres. |
| Contrato de entorno completo | Candidato, commit que contiene este recibo | PASÓ, 42/42. Inventario vacío y 41 casos de parejas exactas, con controles de ruta de app, ruta operativa, sufijo y mención parcial en cada caso. |
| TypeScript focal | Mismo archivo del candidato | PASÓ, exit 0. |
| ESLint focal | Mismo archivo del candidato | PASÓ, exit 0. |
| Registros y filtros | Cotejo Git frente a la base | NO EJECUTADO en esta tanda. Se preserva el resultado anterior de 4 contratos verdes. |
| Verify, bancos navegador, servicios y publicación | Fuera de alcance | NO EJECUTADO. |

El baseline reutiliza el reporte del despacho previo `ctx_9be8630e38a3` y coteja su blob con el SHA de partida. Sus faltantes fueron `DTD_ENLACES_EVIDENCE`, `F12_DEPS_ROOT`, `F12_FIXTURE_DIR`, `F12_NATIVE_RECEIPT`, `F12_NATIVE_SCOPE`, `F12_NEXT_DIR`, `F12_PAINT_DELAYS`, `F12_PROBE`, `F9_ESLINT_ROOT`, `F9_ESM_RECEIPT` y `F9_NODE_MODULES`. El cierre anterior quedó registrado como fallido, 4/5, en `msg_2106d7ce5017`. Este corte cierra su fallo de entorno y conserva ese registro histórico.

La tanda candidata corrió con Vitest 5.1.0, `--pool=forks --maxWorkers=1 --no-file-parallelism`, caché propia y proveedor compartido de solo lectura. Los tres lockfiles coincidieron en `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`. El primer TypeScript focal falló al resolver los tipos de Node desde la carpeta externa de configuración. La segunda comprobación usó `types: ["node"]` y el `typeRoots` explícito del proveedor. El ajuste quedó fuera del repositorio y se preservaron ambos logs. El inventario y ESLint se ejecutaron una vez.

## COMMITS

Un commit local sobre `19e5b634e59e306eda05a9acc46be366d713d0ea` contiene la clasificación, la documentación y este recibo. Se conservan sin reescritura los tres commits anteriores.

## PR / BRANCH

`SoftAgentes/qa-cinco-contratos-vigentes`, hijo `qa-cinco-contratos-vigentes`. Sin PR ni push.

## PENDIENTES DE ESTA TAREA

Ninguno. El recibo externo enlaza los hashes medidos con el commit final.

## FUERA DE ALCANCE DETECTADO

El cerebro compartido sigue divergido y `git pull --ff-only` abortó. Se conservó su historial y se usó el índice local.

## HANDOFF AL DIRECTOR

El candidato está listo para revisar junto con los tres commits previos. Se devuelve la ventana ligera al cerrar y se libera el claim. El recibo externo registra la verificación de procesos y el retiro de la junction de dependencias.
