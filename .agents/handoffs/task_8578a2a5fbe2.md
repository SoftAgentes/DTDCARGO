# Cuatro arranques focales de Vitest

Task task_8578a2a5fbe2, despacho ctx_efdc5a430496, owner qa-arranques-0b379446. Base d4c69826e629de6fdd57ad886a002d07ba2884a4. Hijo Orca qa-cuatro-arranques-vitest, rama SoftAgentes/qa-cuatro-arranques-vitest, setup omitido. La ventana ligera fue autorizada en la asignación.

## OBJETIVO ORIGINAL

Medir una corrida serial por archivo de los cuatro arranques fallidos de la suite global, con la configuración versionada, los tiempos originales y los flags de aislamiento pedidos. Conservar denominadores y causa textual. El alcance de escritura versionada incluye únicamente este handoff.

## DOBLES Y DATOS ANTES DE ARRANCAR

- Recibos 0068: los casos invocan validadores, builders puros y computeFundsSeparation sobre arreglos sintéticos. El import transitivo de lib/db/admin.ts no abre conexión al importarse. Las lecturas de configuración están dentro de createAdminClient, función que estos casos no llaman.
- Diario: las acciones de contabilidad, el router y los toasts se doblan. El componente real recibe asientos ficticios y usa helpers síncronos al renderizar. No se solicita una sesión ni se instancia una DB.
- Proveedor: token ficticio test-only y localStorage de JSDOM. Los envíos y uploads pasan request como vi.fn con Response sintética. La prueba de Excel comprueba el href sin navegar. La rama de documento compartido no se activa.
- Recepción CN: createReceiptAction, router y toast doblados. Las transiciones resuelven promesas en memoria sobre un almacén ficticio. El formulario bilingüe no integra traducción remota.

## COMPLETADO Y VALIDACIÓN

Se ejecutaron las cuatro invocaciones en el SHA d4c69826e629de6fdd57ad886a002d07ba2884a4. Cada proceso Vitest recogió un solo archivo y usó un solo fork.

| Archivo | Pasaron / recogidas | PID padre / fork | Inicio UTC | Fin UTC | RAM máxima observada (MiB) | Exit |
| --- | --- | --- | --- | --- | --- | --- |
| `lib/studio/__tests__/payment-receipts-0068.test.ts` | 36/36 | 55868 / 87368 | 13:56:52.516 | 13:56:58.180 | 263 | 0 |
| `app/studio/(app)/contabilidad/__tests__/libro-diario-reverso.test.tsx` | 38/38 | 66248 / 49856 | 13:56:59.467 | 13:57:08.534 | 423 | 0 |
| `app/p/[token]/supplier-flow.test.tsx` | 23/23 | 21184 / 26140 | 13:57:09.718 | 13:57:44.598 | 548 | 0 |
| `app/studio/(app)/cn/_components/NewReceiptDrawer.cierre.test.tsx` | 18/18 | 68572 / 53724 | 13:57:45.909 | 13:58:31.272 | 561 | 0 |

**Resultado local: 4/4 archivos, 115/115 pruebas, cero omitidas.** Los logs globales previos de dc2bacf5 reportaron "Failed to start forks worker" con causa "Timeout waiting for worker to respond". Se cotejaron los cuatro blobs de prueba, package.json, pnpm-lock.yaml, vitest.config.ts y vitest.setup.ts. Los ocho coinciden entre dc2bacf5 y d4c69826e. La tanda confirma el arranque en serie y la causa del fallo global sigue abierta.

Node 24.22.1 y Vitest 5.1.0 desde el proveedor existente. Los tres lockfiles dieron SHA-256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D. Opciones: --pool=forks --maxWorkers=1 --no-file-parallelism, configuración versionada, 20 s originales para casos y hooks. Se conservó la advertencia de Vite sobre un futuro cargador nativo. La advertencia no impidió el arranque.

El hijo partió solo con .env.example. El lanzador transmitió las claves ordinarias de Windows necesarias para ejecutar los procesos, sin heredar configuración de aplicación. No se leyó ningún archivo de entorno. Las 68 muestras de TCP filtradas por PID no mostraron conexiones propias. Es muestreo y puede omitir eventos breves. Ningún caso necesita DB. La RAM de la tabla es el máximo muestreado de la suma del proceso Vitest y su fork. Los JSON registran también la RAM libre del host antes y después de cada archivo.

Cada archivo cerró sus procesos. El cierre final verificó cero PID propios y retiró las junctions de dependencias. Los JSON por archivo, stdout/stderr, hashes y cierre están en %LOCALAPPDATA%/DTD-rebrand-evidencia/task_8578a2a5fbe2.

## COMMITS / PR / BRANCH

El único commit sobre la base medida contiene este handoff. Se conservan las pruebas, el producto y la configuración. El commit queda local.

## PENDIENTES DE ESTA TAREA

Ninguno. No hubo error de arranque ni aserción roja que reproducir. Verify, navegador, servicios y bancos Bash de 600 s quedaron fuera de alcance.

## FUERA DE ALCANCE DETECTADO

La causa del pool global y los timeouts de otras suites requieren una medición distinta. El avance rápido del cerebro compartido abortó por divergencia y se consultó su índice local.

## HANDOFF AL DIRECTOR

Se devuelve la ventana ligera. El recibo externo final identifica el SHA del commit documental, la base exacta medida y la liberación del claim.
