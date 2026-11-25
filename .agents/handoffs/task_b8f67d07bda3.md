# task_b8f67d07bda3 · Espera controlada del error final OD

## OBJETIVO ORIGINAL

Resolver el bloqueo QA del caso A+B→B desde 27b503950730493ac80a4b1fb7e6f304ed97e94f, sin absolver producto antes de observar la resolución. Owner y sesión 4c7c8578-875d-4662-8d7d-8b70fafb13c8, dispatch ctx_25b82aca8f51, rama SoftAgentes/despacho-espera-error-final. Se conservó el hijo y el diff del predecesor ctx_d1266f5cea8f. Confirmados su estado detenido, salida del proceso y terminal liberada, se transfirió el claim a esta sesión según la reasignación de Dirección. SDD-0688 y allowlist exacta: prueba DispatchClient.seleccion.test.tsx, adenda propia de SDD y este handoff.

## COMPLETADO

La prueba A+B→B usa una acción de memoria con promesa diferida y componentes React reales. Verifica un único envío de B con dos cajas y el motivo elegido. Dentro del panel busca el `status` de creación por texto y lote, verifica que el botón de envío esté deshabilitado y que aún falte el `alert`. Resuelve con `act`, espera el `alert` del rechazo con su texto y lote, y confirma que B conserva selección, cantidad y motivo, sin segundo envío ni refresco. El aviso de carga fraccionada comparte el rol `status` con el aviso de creación. El botón cambia a `chrome.drawer.submitting` durante la espera bajo la traducción en memoria de la prueba.

La prueba original esperaba la llamada a la acción, una señal anterior al render final. Con la promesa abierta se observó ese estado intermedio sin alerta. Tras resolverla, el producto renderizó el rechazo como alerta. El original con resolución inmediata pasó aislado. Los fallos en las dos corridas globales constan en `a786c58ac`. Esta ventana midió solo Despacho. El diff de la prueba se limita al caso A+B→B. Las fuentes de producto son idénticas a la base.

Gobernanza: la prueba acredita ERR-01, LOD-01 y FRM-01 dentro del escenario al observar el rol del rechazo, el estado de espera y el envío bloqueado. Cambios funcionales, permisos y auditoría de operaciones reales no aplican. Impacto documental en la adenda de SDD-0688 y este handoff, sin cierre global de fase.

## VALIDACIÓN

Ventana de Dirección `msg_a09333c04e3b` y cesión física directa de Tracking `msg_7ad545b5be9a`. Corridas seriales, Node 24.22.1, Vitest 5.1.0, React 19.3.1, un worker Vitest, jsdom y React DOM con la configuración canónica adaptada solo para rutas y cachés externas. Proveedor físico `rebrand-qa-gate-reparado/node_modules` en lectura vía junction local. Locks del hijo, proveedor y `.pnpm` coinciden en SHA-256 `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`.

- **PASÓ base aislada:** 1 caso aprobado, 15 excluidos por filtro, exit 0. Vitest cargó el archivo de prueba exacto de `27b503950730493ac80a4b1fb7e6f304ed97e94f` en memoria. Registro `base.log`.
- **PASÓ control corregido:** 1 aprobado, 15 excluidos por filtro, exit 0. Quedaron registrados dos intentos de calibración de selectores, por múltiples avisos `status` dentro del panel y por el cambio de nombre accesible del botón durante el envío. Los errores ocurrían antes de resolver la acción. Registros `control*.log`.
- **PASARON dos controles negativos:** cada alteración, aplicada a un solo anclaje del presentador en memoria, produjo 1 fallo, 15 excluidos y exit 1 en `Unable to find role="alert"` después de resolver. La primera omitió el aviso final. La segunda conservó el texto del error con tono info y rol `status`. Registros `omision.*` y `status.*`.
- **PASÓ lote sin mutantes:** 21/21, 2 archivos, exit 0. Despacho 16/16 y capacidad 5/5. Registro `lotes.log`.
- **PASARON tipos y lint focales:** TypeScript 6.0.3 y ESLint 9.39.5, exit 0 sin diagnósticos. Pasó `git diff --check`.
- **NO EJECUTADO:** servicios, DB, navegador, build, `verify` y publicación.

Evidencia externa en `LOCALAPPDATA/DTD-rebrand-evidencia/task_b8f67d07bda3/`. `cierre-fisico.json` contiene PID, hora y huella SHA-256 del archivo medido. `recibo-final.json` vincula esa prueba con el commit de entrega y los siete pasos finales.

## COMMITS

Commit selectivo `test(studio): SDD-0688 — esperar el error final de Despacho`. SHA en el recibo externo y en HEAD de esta rama.

## PR / BRANCH

SoftAgentes/despacho-espera-error-final, base 27b503950730493ac80a4b1fb7e6f304ed97e94f. Sin publicación.

## PENDIENTES DE ESTA TAREA

La corrección QA queda lista para revisión e integración por Dirección. El gate de publicación global queda por cuenta de Dirección.

## FUERA DE ALCANCE DETECTADO

`dtd-cerebro` rechazó `pull --ff-only` por divergencia preexistente. El aprendizaje de QA queda en su buzón local, sin commit ni push. La fase global, release y comportamiento servidor quedan fuera de este ajuste.

## HANDOFF AL DIRECTOR

Cero procesos propios comprobados a las 09:33:17 de Caracas. Cesión física a cinco contratos `ctx_4dae7222c3fa` en `msg_3004733590e9`, copia a Dirección en `msg_965f53d37623`. Claim liberado tras el commit. La rama y el worktree quedan disponibles para revisión.
