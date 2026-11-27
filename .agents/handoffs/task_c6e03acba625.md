# F9 · Prueba táctil del sidebar de Shell

## OBJETIVO ORIGINAL

Completar con eventos táctiles de Chromium el oráculo del dictamen `task_c238ce13b0ed/revision-shell-2924d3a3.md`. Probar colapso en el borde interior del toggle, reapertura por el pie, arrastre de la tira a 240 px y recarga del ancho persistido.

- Task `task_c6e03acba625`, Dispatch `ctx_47c764454321`, owner `ead511c6-5a28-41fd-b4ba-cfab37a712d8`.
- Hijo `f9-shell-toque-0688`, rama `SoftAgentes/f9-shell-toque-0688`, base exacta `2924d3a3039f7021fc960e1579b89fd65667f549`.
- Allowlist Git de una ruta, este handoff. Producto en solo lectura e instrumentación externa.

## COMPLETADO

Corrida única del servidor y HTML del expediente `task_222318f4ef17`. `procedencia.json` coteja sus hashes y 16 fuentes y activos del candidato. El HTML servido, incluida la recarga, dio SHA-256 `357ac3612f854594aa10ad5d241187e553c153698d834d013bf9e5a34fb06c6f`. El servidor conservó SHA-256 `97160567cbf7785d08f40a18c8cac636806ee318f7ac304c32d273078ccb80f8`. Playwright 1.65.1 y Chromium Headless Shell 159.0.8154.6 instalado. Una instancia y un contexto móvil `isMobile:true`, `hasTouch:true`, DPR 1, 390 × 844, ultra y `(pointer: coarse)` verdadero. Se usó `Input.dispatchTouchEvent` siguiendo `scripts/proveedores-paneles-fixture.mjs:38–42`. Hubo seis solicitudes loopback, cero externas detectadas por el router y cero errores de página.

## VALIDACIÓN

| Escenario | Resultado |
| --- | --- |
| Estado abierto antes del gesto | **PASÓ.** Aside estabilizado a 200 px y clave `studio_sb_w=200`. Fila de 45 px, 44 px interiores. Toggle de 44 × 44 en x=[147,191) y tirador de 8 px en x=[191,199). Marca completa y fuera de la caja del botón. Los cinco puntos históricos x=191,5…195,5 mantienen hit de tira, fuera del toggle. |
| Toque al borde interior del toggle `(190,22)` | **PASÓ.** `pointerdown` y `pointerup` de tipo `touch`, `touchstart` y un solo `click`, todos confiables (`isTrusted=true`). Barra 200→64. Única escritura `studio_sidebar_collapsed: 0→1`, ancho persistido intacto en 200, sin eventos del tirador ni `pointercancel`. |
| Toque en el pie `(31,5;817)` | **PASÓ.** Eventos táctiles confiables y un solo `click`, con retorno 64→200 y ancho guardado 200. |
| Gesto desde `(195,120)` en la tira, desplazamiento horizontal de 40 px | **FALLÓ.** Justo antes del gesto, `elementFromPoint` devolvió el tirador real. El `pointerdown` de tipo `touch` y el `touchstart` tuvieron como target un `A`. La captura observada pertenece a ese target, no al tirador. Siguieron cuatro `pointermove` capturados sobre `A`, un `pointercancel` confiable y `lostpointercapture` sobre `A`. La secuencia terminó con `touchend`. El ancho del aside y la clave se mantuvieron en 200 px durante los ocho movimientos, sin cursor de resize, escrituras de ancho ni colapso. |
| Recarga sin imponer preferencia | **PASÓ para el valor guardado de 200.** Antes de ejecutar el fixture, el navegador leyó `200` y abierto. En la recarga la instrumentación solo bloqueó sus dos escrituras iniciales, conservó los valores anteriores y delegó cualquier escritura posterior. No escribió el valor capturado. El producto cargó 200 px y estado abierto, con cero escrituras efectivas de esas claves. La recarga de 240 queda sin acreditar porque el gesto no escribió ese ancho. |
| Captura del tirador y límites táctiles 200–280 | **Sin acreditar.** La captura observada fue del target `A`. Se conservó el resultado del único gesto principal sin repetir los límites ni la cancelación provocada. El dictamen previo cubre el rango con ratón. |

La coincidencia geométrica del tirador con el punto inicial no predijo el receptor que eligió Chromium para el evento táctil. La sonda registra el tag `A`, sin `href` ni identidad de enlace. `touch-action` computó `auto` y el scroll observado quedó estable. El recibo acredita la secuencia y su efecto, sin atribuir la causa del retargeting o de la cancelación. La prueba usa eventos de motor Chromium y no acredita un dispositivo físico ni otros motores. No se sustituyó ningún gesto por clic de ratón o acceso por referencia. Se conserva exit 1 del banco como resultado parcial por arrastre táctil fallido.

## COMMITS

Commit local exclusivo de este handoff. `entrega.json` fija base, commit, fuentes y todos los hashes. Producto, gramática, cuotas, autoridad, configuración y lock fuera del diff.

## PR / BRANCH

`SoftAgentes/f9-shell-toque-0688`. Entrega local para revisión independiente.

## PENDIENTES DE ESTA TAREA

Revisión de la evidencia táctil y del fallo en recepción del gesto del tirador. La persistencia a 240 y los límites requieren una prueba táctil favorable para acreditarse. La admisibilidad F9 y su sello siguen en su flujo separado.

## FUERA DE ALCANCE DETECTADO

Un ajuste de producto o del arnés con mayor instrumentación para aislar el receptor necesita su propio alcance. Este corte conserva el candidato geométricamente aprobado y el fallo observado del arrastre.

## HANDOFF AL DIRECTOR

Expediente `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_c6e03acba625/`. `toque.json` conserva cajas, eventos y escrituras, `procedencia.json` las huellas de reutilización y `cierre.json` los procesos, navegador y servidor retirados. Se confirmó puerto 49137 libre y ausencia del runner, servidor y cuatro PIDs de Chromium. Ventana cedida a Vigencia F9 `ctx_2c59ec165333` con `msg_7aa1bdf16950`. Dirección recibió copia `msg_1a0d9d3753db`.
