# SDD-0688 · F9 · código de factura y ciudad de origen

## OBJETIVO ORIGINAL

Medir el span del código de InvoiceDetailPage (sitio 33, `75a5f3c7fcefea347502682a`) y dictaminar si CityPicker permite consultar el nombre completo de la ciudad de origen en RouteDrawer (sitio 17, `deeebbd9fc2fb33742201e5e`). Tarea `task_dcbadbc6701a`, despacho `ctx_946fd0b7fd78`, sesión y claim `0a4c88f4-a320-4ad4-a1d7-c252726bf514`. Director `14b98827-b1e5-41f3-aee0-c72c837f96fc`. Base `5690fdb007316f0a6a3bc93f00f6d8e5c1d48e7e`.

## COMPLETADO

**Sitio 33 — PASÓ.** El código ficticio de 167 caracteres se reparte en varias líneas. El span conserva `min-width: 0px`, `overflow-wrap: anywhere` y el literal íntegro en el árbol accesible. Las medidas provienen del resultado de `await InvoiceDetailPage({params})`, del span anterior a CopiarCodigo en `app/studio/(app)/facturacion/[code]/page.tsx` (líneas 186–201).

| Viewport CSS | Caja del span (px) | Ancho interior / scroll del span | Documento inicial y manual (interior / scroll) |
| --- | --- | --- | --- |
| 320 × 900 | 296 × 162 | 294 / 294 | 320 / 320 |
| 1280 × 900 | 1100 × 72 | 1098 / 1098 | 1280 / 1280 |

En ambos casos Enter activó «Copiar factura». El doble recibió una única solicitud con el código exacto y la rechazó. El botón conservó el foco y su descripción anunció «No se pudo copiar. Selecciona el código para copiarlo manualmente.». Tab alcanzó el campo de solo lectura, con foco visible y selección de 0 a 167. El campo de una línea tenía 278 / 1202 y 612 / 1202 px de ancho interior / scroll respectivamente. La selección cubrió el literal entero. Se ejercitó la alternativa manual hasta la selección, sin escribir en el portapapeles del sistema.

**Sitio 17 — FALLÓ el acceso visual al nombre completo; PASÓ la geometría y el nombre accesible.** El botón cerrado contiene ciudad y estado íntegros en DOM y AX. Enter abre el menú. La opción también conserva el nombre íntegro en DOM y AX y acepta foco de teclado. El control cerrado y la opción abierta muestran elipsis, incluso con foco y puntero encima de la opción. El estado se ve en una línea propia. Las únicas dos apariciones de la ciudad completa en el panel abierto estaban recortadas. El control carece de título o descripción que revele el resto. No se observó desborde horizontal del panel, del menú ni del documento.

| Viewport CSS | Pistas de .origen (px) | Texto cerrado visible / requerido | Ciudad en opción visible / requerida | Panel abierto interior / scroll |
| --- | --- | --- | --- | --- |
| 320 × 900 | 262,19 | 224 / 733 | 215 / 638 | 306 / 306 |
| 541 × 900 | 233,17 + 233,19 | 195 / 733 | 186 / 638 | 518 / 518 |

Los dos hijos directos tuvieron `min-width: 0px`. El documento midió 320 / 320 y 541 / 541 tanto cerrado como abierto. El antecedente `task_10150205860e`, handoff `dce0c18dc`, había medido el control cerrado (215 / 733 y 195 / 733). La cifra de 320 corresponde a 224 / 733 en esta tanda Chrome con puntero fino. Ambos registros se conservan con sus propias geometrías. El complemento actual demuestra el recorte adicional dentro de la opción abierta. Fuentes: `RouteDrawer.tsx:255`, `RouteDrawer.module.css:6` y `CityPicker.tsx:222` y `:333` en `app/studio/(app)/admin/rutas/_components/`.

## VALIDACIÓN

- Banco y recibos en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_dcbadbc6701a`. Archivos principales: `mediciones.json`, `banco-manifest.json`, `verificar.mjs`, `relevo-shell.json`, `cierre.json` y capturas por caso. El verificador comprobó 4/4 muestras por ancho, identidad del código, foco, selección, cajas, accesibilidad, recorte, rutas de datos y cierre.
- HTML local SHA-256 `60bc263b8b692731b68aae069b0fa0ffa8d5fdb3efd9510db34c4e5ce4afb2f2`. esbuild con lock local coincidente, 60 entradas locales cotejadas byte a byte con Git. React, Page, CopiarCodigo, Migas, RouteDrawer, CityPicker, CSS de Studio, fuentes del repo y LocaleProvider es-VE reales. El banco aporta el contenedor, montaje asíncrono, datos ficticios, preflight y puente tipográfico. Ejecución Chrome 158.0.8127.37, DPR 1, puntero fino, tema claro y densidad compacta, desde archivo local.
- Antecedente de Factura: `facturacion/__tests__/detalle-cifras.test.tsx:10` y `:38`. Se doblaron autorización, clientes y consultas, reloj, enlaces/navegación, los dos hijos de acciones ajenos al encabezado y las acciones de rutas. `createAdminClient` y la firma de comprobantes lanzan si se invocan. El manifiesto identifica los módulos reales y sustituidos. La traza de Factura contiene solo el gate y lecturas en memoria; Ruta no invocó acciones. Contexto offline, CSP sin conexiones y filtro de solicitudes. Cero intentos externos detectados y cero errores de página en las muestras aceptadas.
- El primer registro de Ruta se interrumpió al volverse ambiguo el selector del disparador después de abrir el menú. Se conservó en `mediciones-tanda-inicial.json` y se repitió solo Ruta con el nombre exacto del disparador en `ruta-complemento.json`. La medición de Factura procede de la primera tanda.
- Cesión inicial `msg_9732e04937f5`, entrega final Shell `msg_fcdbf523eaf7`, confirmación de Dirección `msg_f92c909dbc31`. Antes de arrancar se cotejó el SHA-256 del recibo Shell y se verificaron sus 14 puertos libres. El único PID histórico presente era un conhost reutilizado, ya identificado en el recibo. Se cerraron seis contextos y dos ejecuciones de Chrome. Cero procesos propios activos y cero listeners; el banco abrió cero servidores y puertos. Cierre SHA-256 `2c48af066f02a632043ff3fbcea29b8ff86a97a6bcf1dec8fb0fba8e8bb6abc4`, turno devuelto en `msg_adc30e063ed8`.
- Verificación general de producto NO EJECUTADA. Alcance de evidencia con un único handoff versionado. El catálogo permanece en su base. Créditos F9 otorgados: **0**.

## COMMITS

Commit local selectivo de este handoff. La identidad se recupera con `git log -1 -- .agents/handoffs/task_dcbadbc6701a.md`.

## PR / BRANCH

Rama `SoftAgentes/f9-evidencia-factura-ruta-0688`. Hijo local `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/f9-evidencia-factura-ruta-0688`. Sin push, PR, merge ni publicación.

## PENDIENTES DE ESTA TAREA

Las cuatro mediciones están verificadas. La corrección de producto requiere un encargo propio. La propuesta mínima es permitir que el nombre de la ciudad ocupe varias líneas dentro de la opción abierta de CityPicker, conservando el botón cerrado compacto. Verificar a 320 y 541 px que se pueda leer el final del nombre por teclado y al abrir con puntero/tacto, con el estado identificable y sin introducir desborde. Revisar las demás instancias del selector que comparten esa fila antes de integrar.

## FUERA DE ALCANCE DETECTADO

La actualización inicial de dtd-cerebro por avance rápido no estuvo disponible por divergencia; se consultó únicamente el índice y la página local pertinente. No se modificó ese checkout. Las cifras corresponden al consumidor en el banco aislado; integración de servidor, servicios reales, lector de pantalla humano y producción quedan fuera de la prueba.

## HANDOFF AL DIRECTOR

Registrar el sitio 33 como medido y el 17 con defecto reproducible de acceso visual al nombre largo. El defecto corresponde a la presentación del texto dentro de CityPicker. La regla de dos columnas y el ancho mínimo de los hijos pasaron sus controles. Impacto documental limitado a este handoff.
