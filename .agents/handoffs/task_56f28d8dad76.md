# SDD-0688 · seis sitios de CopiarCodigo

## OBJETIVO ORIGINAL

Cerrar evidencia focal de fila.52–57 del ledger externo task_391453d07f7e, sin promover cuotas ni autoridad. Task task_56f28d8dad76, dispatch ctx_2c46748a70c2, sesión/owner 1ac557e2-3a75-4408-9120-0e2a89c781bd. Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Hijo f9-copiar-codigo-seis-0688, rama SoftAgentes/f9-copiar-codigo-seis-0688, base exacta 37b5db1e0993776f5e928888521ee518ebd82370. Guard y claim confirmados antes del banco. Ventana exclusiva confirmada por Dirección en respuesta a msg_e0f8011858aa; cero otros workers del run y bancos identificados en esa comprobación.

## COMPLETADO

Banco focal offline terminado, con **evidencia geométrica discriminante en dos declaraciones y causalidad no discriminada en cuatro**. No equivale a aprobar las seis cuotas. Única modificación versionada: este handoff. Ledger ampliado por archivo nuevo `task_391453d07f7e/adenda-copiar-codigo-task_56f28d8dad76.json`; su SHA-256 es `201e65ae50a642ef3fd6ec62d1d15a89ca3fdb5bc9ccb1145befa2bd04704028`. El resultado anterior y su sello se conservan intactos.

Evidencia en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_56f28d8dad76/`. `resultado.json` reúne 24 casos finales: cuatro consumidores × 320/390/1280 × código corto/largo. `resumen.json`, `cotejo-seis.json`, `pipeline.json`, `custodia.json` y `cierre.json` permiten revisar medidas, procedencia, firmas y cierre. Instrumentos externos build.mjs, banco.tsx, run.mjs, refine.mjs, supplement.mjs, combine.mjs, custodia.mjs y seal.mjs conservados. Sello `hashes.json` SHA-256 `f28cae132b2b4854ba15490867686f2044c4bd2bd70ee192bd330a957afac1a7`.

### Consumidores y entorno

Git identifica cuatro usos de producto, excluyendo tests:

- Tracking: ShipmentHeader.tsx:80, `shipment.code`, tipo `envío`. Padre inmediato flex, align-items center, gap14, flex-wrap wrap. El código vecino usa overflow-wrap anywhere y min-width0. El nivel superior usa flex, align-items flex-start, justify-content space-between, gap24 y wrap.
- Factura: facturacion/[code]/page.tsx:201, `invoice.invoice_code`, tipo `factura`. Header flex/center/gap14/wrap, margen inferior24; página max-width1100 y `.detailPage` con min-width0/overflow-wrap anywhere.
- Clientes: ClientDetailContent.tsx:378, `client.markbox`, tipo `Shipping Mark`, después de ShippingMarkChip. ClientDetailClient.tsx:109 lo coloca en `.studio-ficha-identidad`, flex/wrap/center, gap de s-2 y s-3, min-width0, flex1 1 420px; vive en `.studio-ficha-franja`, flex/wrap/center, space-between, sticky salvo breakpoint móvil. Chip: envoltorio relative/flex-shrink0 y botón inline-flex con texto sin regla de quiebre.
- Embarques: EmbarquesClient.tsx:1197, `c?.containerNo`, tipo `contenedor`. Copia es hermana del expansor, en `.emb-cont-heading-row`, flex/center; sección con overflow hidden. Expansor flex1/min-width0/width100%, grid 24px/minmax(0,1fr)/auto. A ≤640, `:has(input[readonly])` apila la fila y estira la copia con margen s-2. Se extrajo el bloque CSS real de esa cabecera, incluidas estas reglas.

Se monta **CopiarCodigo real** desde el checkout; los alrededores son fixtures equivalentes de presentación, sin ejecutar páginas servidor. No se montan todos los hermanos, badges, historial, acciones de ficha, datos financieros, sidebar o shell autenticado. El encabezado de texto vecino es ficticio; el chip reproduce su rama deshabilitada sin historial. Tracking reproduce el flex inmediato, sin la fila completa superior ni Migas. Factura reproduce header/tope, sin montar su página ni cargar el módulo de presentación; los dos valores de `.detailPage` se identificaron por lectura. El fixture agrega un título ficticio, y márgenes locales de separación; no atribuir geometría absoluta de página a producción. Las medidas corresponden a estos anchos disponibles. Los wrappers pertinentes y los seis estilos de CopiarCodigo son los reales, sin parche al componente.

CSS compilado mediante PostCSS8.5.23 y @tailwindcss/postcss4.3.5, optimize:false, configuración real del repo; globals/recursos/noticias/prealertas/Studio completos, tokens importados por Studio y fuentes Nunito Sans/Sora locales. Proveedor existente rebrand-qa-gate-reparado, lock cotejado, sin instalación. El preflight procede del compilador. globals compilado conserva `cbb9f431e8c58b40dbed2e776c6dcf9ff3f4b5084c640ac417f3907eeb4bcbfb`, coincidente con task_692c80ed86fc y task_70e22b02f176; Studio compilado coincide por hash con este último. Cascada global en capas; estilos inline del componente intactos. Tema oscuro, densidad compacta, DPR1. Otras densidades/temas NO VERIFICADOS.

### Resultado por firma

Cada omisión se hace sobre una propiedad inline del DOM, en estado manual, y se restaura antes de la siguiente. Las 144 restauraciones conservan cajas, computed, selección, foco y estado. El orden textual de style no es un oráculo de geometría; el DOM completo se conserva por separado.

| Sitio | Firma | Evidencia y límite |
| --- | --- | --- |
| fila.52 | 78aa9e880584357f51234838 | Wrapper min-width0 observado. Retirarlo produce auto sin cambiar las cajas en los 24 casos. Flex-wrap, contenido de ayuda con anywhere y ancho de entrada permiten el mismo reflujo. Causalidad geométrica **NO DISPONIBLE** en esta matriz; no se fabrica un desborde. |
| fila.53 | 8aa301dc1c6ae69bace75271 | Wrapper max-width100% observado. Omitirlo cambia computed a none sin delta de caja. El ancho auto y la distribución flex ya contienen la copia en los casos ensayados. Efecto propio del tope **NO DISPONIBLE**; contención observada no prueba necesidad. |
| fila.54 | a724869390f2fc5789c38cfb | Botón nominal 57,1875×44 CSS px. Omitir min-height44 baja a32; restaurar devuelve44. Regla `[data-density="compact"] .studio-btn-sm`, studio.css:2678, explica el mínimo32 expuesto. Efecto aislado **OBSERVADO**. |
| fila.55 | 0cc0cac4ff3f147b3cd2a8d4 | min-width44 observado; omisión deja auto pero conserva57,1875px. Texto «Copiar», fuente, padding y borde ya exceden44. Necesidad del mínimo horizontal **NO DISPONIBLE**; recepción de la caja nominal sí observada. |
| fila.56 | 5369e23dbeebd06f8559edad | Input min-width0 observado. Omitirlo deja auto sin cambio de ancho/scroll/selección. El input conserva width100% y la distribución del wrapper. Efecto aislado **NO DISPONIBLE** en estos casos. |
| fila.57 | e8f81503e2367d6e0163181c | Input width100% observado. Omitirlo produce164px, ancho nativo del campo; restaurar devuelve el ancho del wrapper. Efecto aislado **OBSERVADO**. |

La atribución de ausencia de delta es una explicación de la cascada/layout ensayados, no una demostración de redundancia universal. No se alteró CSS fuente ni se simuló una falla de producto.

### Estados, recepción y selección

Cada caso usa writeText sustituido antes del montaje: promesa diferida, resolve y reject explícitos. Enter inicia una llamada; Enter y Space durante pending mantienen una sola. Resolve anuncia Copiado; el siguiente Space inicia el rechazo, aparece el readonly y Tab lo enfoca. El botón conserva nombre/tipo/clases y foco al copiar; el suplemento registra además identidad del nodo en las transiciones de envío y Shipping Mark. En factura/contenedor la identidad se acredita por DOM, localización y foco, sin testigo de referencia de objeto. Reintento por Enter resuelve y retira el campo. Cero activaciones de la fila instrumentada; en Embarques tampoco se invoca el expansor hermano. El callback contador es doble local, no el toggle productivo.

En los 24 casos: documento activo, botón con foco visible tras teclado, contorno computado2px solid rgb(127,170,240), offset2; campo manual con foco visible y selección [0,9] o **[0,168]**. «FICTICIO» +160 X es un literal no quebrable de168 caracteres. El doble recibe exactamente ese valor. En copia manual larga a320: wrapper272px en los tres headers y254px en Embarques; campo client254/scroll1108 y236/1108 respectivamente. A390 son324/1108 y306/1108. **Selección íntegra no significa que todos los caracteres se vean simultáneamente**. El input es de una sola línea.

Se comprobaron centro y cuatro bordes interiores (1px) del botón: **120 hit tests y activaciones**. A320/390, CDP dispatchTouchEvent con pointerdown confiable touch; a1280, ratón confiable. ElementFromPoint devuelve el botón correcto; cada activación produce una sola llamada y cero filas. Caja nominal y recepción se registran por separado. No se infiere recepción de la caja omitida de32px ni un área exterior al borde; no se acredita dispositivo físico. AX conserva el nombre del botón y del textbox con valor; DOM fija status/polite, aria-describedby, aria-busy y readonly. Playwright ariaSnapshot no sustituye lector real ni certifica anuncios audibles. Captura Shipping-Mark-320 inspeccionada: foco exterior y chip largo recortado por viewport, coherentes con las medidas.

### Recibos reutilizados y límites

CopiarCodigo conserva blob `1a3adcb0ac86cfe0fc221119b9eacc0a9c9d4dc9` y SHA-256 `a8ca806f90ea337493fa0cb1073e9c4bd21e28253a69eba98633bd5040f92bc1` en la base histórica5690fdb0, el producto Embarques3bb19269 y esta base. Cotejo por las seis firmas del ledger, sin volver a ejecutar scanner. `pipeline.json` coteja insumos runtime montados y consumidores con Git/checkout. `custodia.json` agrega blobs y hashes de layouts/chip/contextos/fuentes.

task_443f122cd256 acredita su consumidor real, apilado manual estrecho y recuperación, conservando sus20 discrepancias auxiliares históricas. Este banco no repite la tabla ni declara paridad con sus dimensiones. task_dcbadbc6701a acredita la página Factura con frontera servidor sustituida y selección [0,167] de su propio literal; su manifest fija el mismo componente. task_10150205860e se leyó desde Git dce0c18dc6bf9e99ff989ffe96151656bbaee9c6 y su recibo externo: acredita su header/selección, no Factura ni foco visible de aquel enlace. No se incorporó ese commit. Los hashes de los tres recibos están en cotejo-seis.json; se reutiliza su alcance documentado, sin afirmar reejecución ni igualdad exhaustiva de todos sus bundles.

La primera matriz tuvo envío mal recodificado por una lectura/escritura PowerShell sin encoding y simplificaba el chip de Clientes. Se conserva en resultado-inicial.json/banco-inicial.*; se reemplazan solo envío y Shipping Mark mediante12 muestras suplementarias con etiqueta envío correcta y chip/contexto corregidos. No se reutiliza la etiqueta incorrecta como evidencia. Dos intentos anteriores abortaron por comparar orden de style y por medir durante transición; conservaron cierre finally. La compilación inicial requirió corregir resolución local de Tailwind y ruta URL escapada. Ninguno fue defecto productivo. Matriz final:24 casos,144 omisiones/restauraciones,120 recepciones,24 selecciones; cero pageerrors y recursos externos observados.

## VALIDACIÓN

PASÓ banco focal y cotejos anteriores; PASÓ git diff --check. A11Y-01/BTN-01/ERR-01/LOD-01: cumplimiento focal de nombre, selección, foco, estados y bloqueo de repetición en el banco; no dictamen global. No aplica cambio de comportamiento/allowlist de producto: solo evidencia. Verify, CI, DB, servicios reales, instalación, zoom nativo y lector real: NO EJECUTADOS por alcance. Gate operativo90/0/2 conservado como referencia del handoff de composición; no reejecutado ni convertido en aprobación.

## COMMITS

Commit selectivo local con este único handoff; SHA comunicado al Director en worker_done. Producto/scanner/catálogo/autoridad/baseline/cuotas intactos respecto de la base.

## PR / BRANCH

SoftAgentes/f9-copiar-codigo-seis-0688. Sin PR, push, main ni publicación.

## PENDIENTES DE ESTA TAREA

Revisión de Dirección. Cuatro declaraciones no tienen contraste geométrico discriminante en esta matriz y no reciben cuota. Las seis filas conservan crédito operativo0. No cierra SDD-0688 ni la accesibilidad integral de los consumidores.

## FUERA DE ALCANCE DETECTADO

ShippingMarkChip con literal ficticio largo: el fixture fiel a flex-shrink0/texto sin quiebre desborda el documento a1777px a320 y390. CopiarCodigo y su campo siguen contenidos. Evidencia de fuente y reproducción en fixture, **pantalla autenticada NO VERIFICADA**. Corrección mínima propuesta para un slice propio: permitir contracción del envoltorio del chip y quiebre del literal dentro de su botón, preservando historial/edición y sus objetivos; validar ese cambio en el consumidor real. No implementado ni probado como corrección.

## HANDOFF AL DIRECTOR

Chromium headless aislado1255, hash de ejecutable cotejado con task_1db7f822c639/task_c6e03acba625; Playwright1.65.1. Sin navegador de usuario. file:// con routing limitado al banco, CSP sin conexión/formularios, contextos efímeros secuenciales y browser.close en finally. Cierre físico comprobado: cero chrome-headless-shell remanentes, PIDs propios ausentes, sin servidor; junction temporal node_modules retirada sin tocar proveedor. Cierre y huellas externos conservados. Claim se libera tras el commit y árbol limpio se verifica al entregar. Impacto documental limitado a este handoff y adenda externa, sin reglas nuevas. Cerebro pull --ff-only abortó por divergencia; se consultaron índice/reglas/pruebas sin reparar historia. No se añade buzón por alcance exclusivo de handoff y prohibición de push del despacho.
