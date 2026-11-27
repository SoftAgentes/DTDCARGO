# SDD-0688 · F9 · Ciudad completa en Ruta

## OBJETIVO ORIGINAL

Hacer legible la ciudad completa en las opciones de CityPicker. Tarea `task_60d86cd6aebf`, despacho `ctx_c32c6335faf4`, sesión y claim `9e360207-d232-4219-9435-2b8331c9ee48`, Director `14b98827-b1e5-41f3-aee0-c72c837f96fc`. Base `c69041fc9dfcf60a47bd961b4f52e5f418452732`. Rama `SoftAgentes/f9-citypicker-nombre-completo-0688`, hijo `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/f9-citypicker-nombre-completo-0688`.

Alcance local de producto limitado a `app/studio/(app)/admin/rutas/_components/CityPicker.tsx`. Banco propio de Chrome offline en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_60d86cd6aebf`, derivado del banco de `task_dcbadbc6701a`. Verificar origen, destino e intermedia a 320 y 541 px, cajas, teclado, puntero, tacto, nombres largos, radio y delta por sitio.

## COMPLETADO

El bloque de ciudad de la opción abierta usa `overflowWrap: "anywhere"` en CityPicker.tsx:330. El disparador mantiene sus 38 px de alto, su elipsis y el nombre accesible completo de la selección. El estado conserva su línea y el radio de la opción intermedia se lee como `5km`.

En el origen seleccionado se reprodujo el nombre original del banco anterior. Todas las medidas se expresan en píxeles CSS. La columna de texto compara el ancho interior con el ancho de scroll. La caja de la opción ganó la altura necesaria para leer el final.

| Viewport | Texto antes | Texto después | Líneas después | Opción antes → después | Panel interior / scroll | Documento interior / scroll |
| --- | --- | --- | ---: | --- | --- | --- |
| 320 × 900 | 215 / 638 | 215 / 215 | 4 | 260,19 × 47,09 → 260,19 × 93,88 | 306 / 306 | 320 / 320 |
| 541 × 900 | 186 / 638 | 186 / 186 | 4 | 231,19 × 47,09 → 231,19 × 93,88 | 518 / 518 | 541 / 541 |

La segunda opción ficticia incluye un tramo de 72 letras sin espacios y termina en «Terminal Oriente». A 320 ocupó cuatro líneas en los tres selectores. A 541 ocupó cuatro en origen y tres en destino e intermedia. Las mediciones comprobaron que el punto central de la última letra correspondía al texto en pantalla, tanto en la lista recién abierta como tras filtrar. El registro incluye posición, tamaño, interior y scroll de texto, opción, lista, menú, panel y documento, y las cajas de estado y radio.

## VALIDACIÓN

- **PASÓ** la reproducción en 2/2 anchos y la matriz posterior en 18/18 casos, con un contexto por combinación de dos anchos, tres selectores y tres modalidades. Se usaron Enter, clic de ratón y tap táctil de Playwright. Se registró el evento de apertura. La búsqueda recibió el foco inicial, Tab y Mayús+Tab recorrieron opción y búsqueda, y el foco de teclado fue visible. Se comprobaron filtrado por estado y por nombre, mensaje vacío, disponibilidad de «Agregar nueva ciudad», selección con cada modalidad y valor del campo del formulario. En intermedia se verificaron ciudad y radio en la parada agregada.
- **Evidencia reproducible.** En el expediente externo están `build.mjs`, `banco.tsx`, `dobles.ts`, `medir.mjs`, `antes.json`, `despues.json`, manifiestos y PNG por ancho y uso. Se reutilizó el selector real del origen del banco anterior y se localizaron los otros dos por sus etiquetas del panel real. Identidad del HTML base `987e3fd2e2c12035cd0275d569e4c13cd29bc3b3650f6484ed82496f136f8b5d`, producto `0950940105be6dec5149c96694bd7210b29ee10bb50ae649a2eee6ff553f14e4`. De 60 fuentes locales cotejadas contra Git solo cambió CityPicker. El montaje, los datos y los dobles coincidieron entre ambas mediciones.
- **Delta F9.** `delta-f9.json` contiene las filas, multiplicidades, posiciones, trazas y huellas antes/después. Sitio 17 `deeebbd9fc2fb33742201e5e`, `.origen > *` con `min-width: 0`, intervalo [114,127) y fragmento `83015375a00c20cd3889ebf9cee8fd4cba8391b8d09ae89d8a8738ea3c0f0a54` idénticos. RouteDrawer TSX conserva sus 46 usos (42 firmas) y CSS su único uso. CityPicker conserva 29 usos (26 firmas), con siete huellas de fragmento modificadas por el cambio en el subárbol. SHA-256 de CityPicker `2d22ca93202a868633d59bdff10e60109a15bcc1b6efd3867dcd6d4405b8eabe` → `fbe487908d499f7533a12613be9be3b0ed86357a3f3e84efe485007773020d7d`. Scanner `811b3222daad4318f51e8a533e339ad65a3d4cbfdd96fdacd1ff4ec7c29f40e2`. Cero altas, retiros y créditos nuevos.
- **PASÓ** ESLint focal con cero advertencias, TypeScript focal desde RouteDrawer, numeración SDD, índice de documentos, registro de componentes, cápsula de gobernanza del repo y diff --check. **FALLÓ** el validador del plugin instalado con «policy-registry.json está desactualizado», error también registrado en la entrega previa de Shell. `checks.ps1` y los archivos .log y .exit conservan el detalle. Verificación integral **NO EJECUTADA** por alcance focal.
- **Gobernanza Studio, R2.** Cumplimiento observable del reflujo de A11Y-01 v1.1, de la búsqueda probada de BUS-01 v1.1 y de la activación del botón en BTN-01 v1.3. La restauración del foco tras seleccionar tiene una no conformidad previa, detallada abajo. Acciones de dominio, autorizaciones y tratamiento de datos personales no aplican al cambio de estilo.
- **Custodia y límites.** Recibo entrante cotejado con SHA-256 `2c48af066f02a632043ff3fbcea29b8ff86a97a6bcf1dec8fb0fba8e8bb6abc4`, entrega `msg_adc30e063ed8`. Los 14 puertos heredados estaban libres y los procesos del banco anterior habían terminado. Chrome 158.0.8127.37 headless, DPR 1, tema claro, densidad compacta, contexto offline, archivo local con CSP, sin servidor. Se usaron fuentes del repo, React, RouteDrawer y CityPicker reales, datos ficticios y dobles de acciones. Cero intentos de red externos, errores de página e invocaciones de negocio en las muestras. Tacto emulado, sin dispositivo físico, lector de pantalla humano ni backend real. Al finalizar se comprobaron 20 contextos y dos navegadores cerrados, cero procesos propios vivos y cero listeners. Recibo `cierre.json` SHA-256 `91636e1a239429e021d0a81cc3659f6c75a9dcdcbd125004d3b5d351c2f3a57f`.

## COMMITS

Producto y adenda de la spec medidos en `dd80dd07fd49803dad74af51bf1de0b2a09c2bd6`. El commit siguiente contiene este handoff. El recibo externo `entrega.json` identifica ambos SHAs y el cierre del claim.

## PR / BRANCH

Entrega en la rama local identificada arriba. La tanda autorizó commits locales.

## PENDIENTES DE ESTA TAREA

La aceptación visual y las verificaciones focales concluyeron. El Director recibe el turno de navegador con el cierre del despacho.

## FUERA DE ALCANCE DETECTADO

Tras seleccionar, el botón de la opción desaparece y el foco pasa a `BODY`. Se observó en la base con teclado en origen a ambos anchos y en los 18 casos posteriores. El cambio de presentación conserva ese comportamiento. La actualización inicial por avance rápido de dtd-cerebro falló por divergencia. Se consultó el índice y la página local pertinente.

## HANDOFF AL DIRECTOR

El sitio 17 ya permite consultar el final del nombre en el banco de Ruta. El expediente contiene las capturas y cajas para revisión independiente. La única modificación documental de producto es la adenda de SDD-0688. El catálogo F9 conserva su estado anterior.
