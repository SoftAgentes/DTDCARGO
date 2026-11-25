# Cinco contratos QA vigentes

Fecha 2026-11-25. Task `task_2abb422d68e0`, despacho `ctx_9be8630e38a3`. Owner `cinco-contratos-0b379446`, sesión Orca `0b379446-c580-4c60-83c6-3937919672ef`. El predecesor `ctx_4dae7222c3fa` figuraba `stopped/process_stopped/exited`. El claim se transfirió después de verificar su custodia y la ausencia de procesos propios.

## OBJETIVO ORIGINAL

Actualizar los cinco contratos QA de la matriz `a786c58ac` sobre `27b503950730493ac80a4b1fb7e6f304ed97e94f` (SDD-0688). Mantener Pila `proposed`, las listas deliberadas, las nueve parejas QA exactas y los negativos. Reutilizar pruebas funcionales de navegación, selección y resultados en curso.

### Allowlist exacta de escritura

- scripts/__tests__/component-registry.test.ts
- .agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs
- scripts/__tests__/env-example-contract.test.ts
- app/studio/_components/__tests__/url-filter-state-contract.test.ts
- app/studio/(app)/cn/_components/AlmacenCnClient.test.ts
- docs/runbooks/qa-correo-calculadora-offline.md
- docs/runbooks/qa-contratos-filtros-y-fixtures.md
- .agents/handoffs/task_2abb422d68e0.md

## COMPLETADO

- Los dos registros exigen la lista explícita de 13 IDs y Pila `proposed`. El fuente verifica implementación y consumidores de Academia y Diplomas. La cápsula verifica implementación y referencia CMP-01. Se conservaron A11Y, el ciclo de deprecación, el contrato read-only, las 29 políticas y los negativos existentes.
- El contrato de entorno reconoce las nueve combinaciones exactas en siete bancos, con controles de ruta, nombre y documentación parcial. Se actualizaron los runbooks de QA y correo/calculadora. El inventario completo del candidato conserva un fallo por once nombres fuera de la matriz.
- Facturación y CN montan los componentes reales con navegación doblada. Los casos prueban búsqueda al navegar, debounce y parámetros ajenos. Se conservaron las guardas fuente y se reutilizaron los bancos existentes para confirmaciones, paginación, selección efectiva y resultados de lotes. El diff de producto, configuración y lockfile frente a la base está vacío.

## VALIDACIÓN

La cesión ligera `msg_3004733590e9` llegó después del cierre físico de Despacho registrado a las 09:33:17 de Caracas. Tanda serial bajo Node 24.22.1 y Vitest 5.1.0, con `--pool=forks --maxWorkers=1 --no-file-parallelism`, cachés propias y proveedor `rebrand-qa-gate-reparado/node_modules` de solo lectura. Los tres lockfiles cotejados dieron `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`. El primer arranque del adaptador externo falló por la entrada CJS de Vitest en Windows. Se corrigió el import a la entrada ESM externa y se conservó el log del intento.

| Medición | Base `27b503950730493ac80a4b1fb7e6f304ed97e94f` | Candidato, commit que contiene este recibo |
| --- | --- | --- |
| Registro de componentes | FALLÓ · 3/4 | PASÓ · 4/4 |
| Registro del plugin | FALLÓ · 6/7 | PASÓ · 7/7 |
| Entorno | FALLÓ · 14/15, 20 nombres detectados | FALLÓ · 23/24, quedan 11 nombres |
| Filtros URL, incluido Facturación | FALLÓ · 13/14 | PASÓ · 14/14 |
| Filtros URL CN | FALLÓ · 1/2 | PASÓ · 3/3 |
| **Total** | **37/42 casos, 0/5 archivos verdes** | **51/52 casos, 4/5 archivos verdes** |

La base se ejecutó cargando en memoria los cinco blobs de prueba con `git show`. Los generadores, componentes, fixtures y demás dependencias versionadas eran los del mismo SHA. El candidato se midió antes del commit. El recibo externo final coteja SHA-256 de las cinco pruebas y los blobs de los consumidores con el commit entregado.

- Facturación intención/paginación, títulos focales · **PASÓ, 12/12 ejecutados de 13**, en dos selecciones sin solapamiento. Quedó omitido el caso de limpiar.
- CN selección y resultados · **PASÓ, 21/21 ejecutados de 28**, siete fuera del filtro.
- TypeScript focal `tsc -p <recibo>/tsconfig.json` · **PASÓ**, exit 0, cinco rutas de contrato y tres suites reutilizadas con dependencias de tipos transitivas. TypeScript no comprueba JavaScript sin `checkJs`.
- ESLint focal sobre los cinco contratos · **PASÓ**, exit 0, sin advertencias.
- `pnpm verify`, navegador, servicios, publicación · **NO EJECUTADO**, alcance de esta tanda.

### Controles negativos del candidato

Los diez cambios de diagnóstico se aplicaron por anclaje único mediante transformación de Vitest en memoria. Cada corrida salió con código 1 por la aserción objetivo. Los casos correspondientes pasaron con el candidato sin mutar.

| Familia | Mutación y detección |
| --- | --- |
| Facturación · 4/4 | Ignorar navegación externa conserva el borrador. Confirmar borrando escritura posterior falla antes y después del debounce. Componer sobre parámetros viejos pierde orden/sentido. Exportar el borrador cambia el CSV confirmado. |
| CN · 5/5 | Quitar la clave conserva una búsqueda obsoleta. Borrar contexto pierde parámetros ajenos en el helper y en el cliente. Incluir IDs ocultos permite una acción indebida. Remontar la barra pierde el estado del envío. Limpiar desde el callback borra la selección posterior. |
| Entorno · 1/1 | Quitar la restricción por ruta hace fallar los 23 controles de ruta y nombre, incluidas las nueve parejas nuevas. Los 23 controles pasan con la restricción vigente. |

Los negativos versionados de los registros pasaron 5/5: dos del fuente y tres del plugin. Los recibos externos están en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_2abb422d68e0` e incluyen los reportes JSON por caso, stdout, stderr, transformaciones y cierre de procesos.

## COMMITS

- `284706c204c1eb959045db2ff5f2005cbeb4d561` · Registros.
- `c9e82961bed6fa04daf6c41887663571f8b8ba62` · Entorno y documentación de bancos.
- Commit que contiene este recibo · Contratos funcionales de filtros y handoff.

## PR / BRANCH

Rama local `SoftAgentes/qa-cinco-contratos-vigentes`, hijo `qa-cinco-contratos-vigentes`, base `27b503950730493ac80a4b1fb7e6f304ed97e94f`. Sin PR ni push.

## PENDIENTES DE ESTA TAREA

El verde completo de los cinco contratos queda pendiente por el inventario global de entorno. Las nueve parejas autorizadas desaparecen del inventario de faltantes y pasan sus controles exactos.

## FUERA DE ALCANCE DETECTADO

En la base compuesta hay 11 nombres adicionales versionados en nueve archivos, verificados con `git grep` y el rojo de entorno del candidato.

| Banco | Nombres pendientes |
| --- | --- |
| Enlaces QA | `DTD_ENLACES_EVIDENCE` |
| F12 | `F12_DEPS_ROOT`, `F12_FIXTURE_DIR`, `F12_NATIVE_RECEIPT`, `F12_NATIVE_SCOPE`, `F12_NEXT_DIR`, `F12_PAINT_DELAYS`, `F12_PROBE` |
| F9 calendario QA | `F9_ESLINT_ROOT`, `F9_ESM_RECEIPT`, `F9_NODE_MODULES` |

La evidencia de rutas y líneas está en `env-fuera-alcance.txt`. El `pull --ff-only` de `dtd-cerebro` abortó por divergencia y se conservó su historia.

## HANDOFF AL DIRECTOR

Revisar los tres commits locales y resolver el alcance de los once nombres restantes antes de declarar el inventario de entorno en verde. A las 09:42:12 de Caracas terminaron los procesos de la tanda. Se verificaron cero procesos propios, se retiró la junction y se confirmó que el proveedor sigue disponible. El recibo externo final registra devolución de la ventana y liberación del claim.
