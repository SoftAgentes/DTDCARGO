# Contratos locales de filtros y parámetros de fixtures

Este catálogo describe los parámetros de bancos QA y los contratos focales de filtros de Facturación y Almacén CN. Para medir una cabeza en local, usa las dependencias de su lockfile.

## Parámetros QA por archivo

| Archivo exacto | Nombres exactos | Propósito y default |
|---|---|---|
| scripts/check-calculadora-e2e-cifras.mjs | CALCULADORA_TEST_DEPS, CALCULADORA_RECEIPT | Checkout para resolver TypeScript (cwd por defecto); recibo JSON opcional. |
| scripts/check-correo-bd076.mjs | CORREO_TEST_DEPS, CORREO_RECEIPT | Checkout para resolver dependencias (cwd por defecto); recibo y muestras UTF-8 opcionales. |
| scripts/migas-fixture.mjs | DTD_F16_DEPENDENCIES | Raíz del checkout que provee dependencias. Por defecto usa el hermano `rebrand-sistema-continuo`. Fuera de esa estructura, indica un checkout con el mismo lockfile. |
| scripts/copiar-codigo-fixture.mjs | DTD_F17_EVIDENCE | Carpeta opcional de recibos por SHA. |
| scripts/studio-errores-fixture.mjs | F15_PORT | Puerto del servidor local con datos ficticios. Por defecto usa `3149`. |
| scripts/tests/studio-errores-contract.node.mjs | F15_EVIDENCIA | Carpeta opcional de muestras HTML generadas por SSR. |
| scripts/qa/facturacion-paginacion-browser.mjs | F18_EVIDENCE | Carpeta de evidencia del banco DOM. Por defecto usa la carpeta histórica bajo `LOCALAPPDATA`. Para una tarea nueva, usa una carpeta propia. |

`scripts/__tests__/env-example-contract.test.ts` clasifica cada combinación exacta de ruta y nombre. El primer bloque cubre nueve parejas en siete archivos. El bloque siguiente cubre 18 parejas en nueve archivos. El contrato detecta usos desde otras rutas y nombres con sufijos nuevos, incluso si la documentación menciona un nombre más largo.

### Enlaces, carga F12 y calendario F9

| Archivo exacto | Nombres exactos | Uso en el banco |
|---|---|---|
| `scripts/qa/ocho-enlaces-lint.mjs` | `DTD_ENLACES_EVIDENCE` | Carpeta para `lint-contraste.json`. Si se omite, el script crea una carpeta temporal. El contraste exige un checkout limpio. |
| `scripts/f12-loading-contract.mjs` | `F12_NATIVE_RECEIPT` | Ruta a un JSON `native-results.json` de F12 Next en modo `fast`. Activa las aserciones de pintura y sus negativos sobre ese recibo. |
| `scripts/f12-loading-fixture.mjs` | `F12_DEPS_ROOT`, `F12_FIXTURE_DIR` | Usa el checkout de dependencias para resolver esbuild. Escribe el banco React y `routes.json` en la carpeta del fixture. |
| `scripts/f12-loading-regression.mjs` | `F12_DEPS_ROOT`, `F12_FIXTURE_DIR`, `F12_PROBE` | Resuelve Playwright y consume el `routes.json` del generador. El valor `motion` toma una ruta por forma y escribe `motion.json`. La corrida habitual escribe `regression.json`. |
| `scripts/f12-next-fixture.mjs` | `F12_DEPS_ROOT`, `F12_NEXT_DIR` | Genera la aplicación ficticia en el directorio indicado y enlaza el `node_modules` del checkout de dependencias si hace falta. |
| `scripts/f12-next-regression.mjs` | `F12_DEPS_ROOT`, `F12_NATIVE_SCOPE`, `F12_NEXT_DIR`, `F12_PAINT_DELAYS` | Usa el checkout para resolver Next y Playwright. Abre el fixture Next de esa carpeta en `127.0.0.1:8793` y escribe allí `native-results.json`, capturas y `next.log`. |
| `scripts/qa/calendario-radios-comparar.mjs` | `F9_NODE_MODULES` | Directorio `node_modules` con el almacén `.pnpm` para resolver pngjs. El argumento posicional identifica la carpeta de capturas. |
| `scripts/qa/calendario-radios-fixture.mjs` | `F9_NODE_MODULES` | Directorio `node_modules` para resolver TypeScript y esbuild. El argumento posicional indica dónde generar el fixture. |
| `scripts/qa/calendario-radios-historico.mjs` | `F9_ESLINT_ROOT`, `F9_ESM_RECEIPT`, `F9_NODE_MODULES` | Verifica ESLint y `eslint.config.mjs` desde la raíz indicada. Usa `node_modules` para el cotejo y sus procesos hijos. `--evidencia <directorio>` elige los originales. El recibo JSON opcional se escribe en el archivo indicado. |

- F12 usa el directorio de trabajo como raíz de dependencias por defecto. Generador y regresión deben compartir la misma carpeta de fixture. Las salidas React y Next usan, respectivamente, `0688-f12` y `0688-f12-next` bajo `LOCALAPPDATA/DTD-rebrand-evidencia`. Usa carpetas nuevas para mantener los recibos históricos.
- En F12 Next, deja `F12_NATIVE_SCOPE` sin definir para la matriz de rutas y slots. Usa `refresh`, `slots`, `navigation`, `recovery` o `fast` para los focos correspondientes. Solo `fast` lee `F12_PAINT_DELAYS` como una lista de milisegundos separada por comas, por defecto `0,80,240,900`. Para alimentar `F12_NATIVE_RECEIPT`, conserva los casos SSR de 0, 80 y 240 ms y el control de navegación hidratada que genera `fast`.
- En F9, generador y comparador resuelven `node_modules` desde el directorio de trabajo por defecto. El cotejo histórico usa la raíz de su checkout para ESLint y sus dependencias. Pasa una ruta nueva para `F9_ESM_RECEIPT` fuera del directorio histórico. El [runbook de F9](../specs/0688-rebrand-simetria-pantallas/higiene-f9.md) explica la reproducción.

## Filtros: consumidores reales

El contrato común `app/studio/_components/__tests__/url-filter-state-contract.test.ts` conserva las guardas de código fuente contra efectos de sincronización y silencios de ESLint. El caso de Facturación monta el componente real con un router en memoria y comprueba navegación externa y Volver, búsqueda, debounce y parámetros ajenos al filtro. `FacturacionClient.intencion.test.tsx` cubre confirmaciones retrasadas, intención pendiente, exportación de la página confirmada y controles consecutivos. `FacturacionClient.paginacion.test.tsx` comprueba la interacción entre la página y la URL.

`app/studio/(app)/cn/_components/AlmacenCnClient.test.ts` comprueba el helper de URL, la normalización, los parámetros ajenos y la restauración de la búsqueda tras un cambio de query. También conserva las guardas de código fuente frente a copias de query o selección desde efectos. `__tests__/AlmacenCnClient.seleccion.test.tsx` cubre la selección efectiva y comprueba que un lote en curso entregue su resultado y respete una selección posterior.

Los dobles sustituyen navegación, acciones y servicios auxiliares. Los datos son ficticios y la evidencia corresponde a JSDOM.

## Validación focal

Las tandas focales corren Vitest con `--pool=forks --maxWorkers=1 --no-file-parallelism`. Los recibos identifican el SHA base, los archivos exactos del candidato y los casos ejecutados. Consulta el [handoff original de los cinco contratos](../../.agents/handoffs/task_2abb422d68e0.md) y el [cierre posterior de entorno](../../.agents/handoffs/task_a55b89ef2c67.md).
