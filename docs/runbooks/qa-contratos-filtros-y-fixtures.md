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

Son nueve parejas en siete archivos. `scripts/__tests__/env-example-contract.test.ts` clasifica cada combinación exacta de ruta y nombre. El contrato detecta usos desde otras rutas y nombres con sufijos nuevos, incluso si la documentación menciona un nombre más largo.

## Filtros: consumidores reales

El contrato común `app/studio/_components/__tests__/url-filter-state-contract.test.ts` conserva las guardas de código fuente contra efectos de sincronización y silencios de ESLint. El caso de Facturación monta el componente real con un router en memoria y comprueba navegación externa y Volver, búsqueda, debounce y parámetros ajenos al filtro. `FacturacionClient.intencion.test.tsx` cubre confirmaciones retrasadas, intención pendiente, exportación de la página confirmada y controles consecutivos. `FacturacionClient.paginacion.test.tsx` comprueba la interacción entre la página y la URL.

`app/studio/(app)/cn/_components/AlmacenCnClient.test.ts` comprueba el helper de URL, la normalización, los parámetros ajenos y la restauración de la búsqueda tras un cambio de query. También conserva las guardas de código fuente frente a copias de query o selección desde efectos. `__tests__/AlmacenCnClient.seleccion.test.tsx` cubre la selección efectiva y comprueba que un lote en curso entregue su resultado y respete una selección posterior.

Los dobles sustituyen navegación, acciones y servicios auxiliares. Los datos son ficticios y la evidencia corresponde a JSDOM.

## Validación focal

La tanda de esta tarea corre Vitest con `--pool=forks --maxWorkers=1 --no-file-parallelism`. Incluye los cinco contratos y los casos funcionales pertinentes, filtrados por título. Los recibos identifican el SHA base, los archivos exactos del candidato y los cambios temporales aplicados en memoria para probar los negativos. El [handoff de la tarea](../../.agents/handoffs/task_2abb422d68e0.md) registra los resultados.
