# SDD-0688 · Dos candidatos físicos de Migas

Fecha: 2026-11-27. Base: 881b11638bdf8bda3547c23405618c605bd2646c. Tarea task_35a0036568c7.

## Decisión

Se retira únicamente bc2384db55a7be981255616e: min-width:0 de .ruta. Los cuatro consumidores colocan el nav en flujo normal dentro de div de bloque: ShipmentHeader.tsx:51, facturacion/[code]/page.tsx:157, cotizador/[code]/page.tsx:72 y admin/agentes/[skillSlug]/page.tsx:81. detailPage y detail no los convierten en flex/grid. El mínimo automático del bloque no impone el mínimo de contenido de un ítem flex/grid. Los rótulos actuales largos conservan las defensas agrupadas de item/actual/texto.

Se conserva 769573c77fccc858b25e043c (.enlace max-width:100%). Hubo paridad observada, pero el presupuesto disponible del li no tiene un mínimo contractual independiente del contenedor. El consumidor más exigente es Catálogo de Agentes, con el literal padre más ancho y marco administrativo adaptable. La prueba de presión sobre actual no demuestra un límite inferior del ancho del padre. Esta conservación no afirma una regresión observada: falta justificación estructural suficiente para una baja general del límite. Contraste cerrado; no se pide otra matriz genérica.

## Compilación y aislamiento

Banco heredado verificado archivo a archivo contra manifest.json (digest comunicado por Dirección 1b2d1fa7c97e43f7b7c3a7656869c80fb87a3fb0da23d7f96d51dadcadf61517). Proveedor ../rebrand-qa-gate-reparado, mismo lockfile, fuentes, HTML y tipografías embebidas. Cuatro variantes externas compiladas por separado para los cuatro consumidores. El onLoad local-css lee la fuente candidata; no se editó CSSOM para simular la baja. El HTML contiene exactamente los bundles compilados correspondientes. delta.json prueba una sola declaración omitida por candidato y dos en conjunta, ninguna añadida. Control compilado coincide en CSS con el banco heredado. El producto conserva ambas dimensiones táctiles de 44px y las reglas agrupadas completas.

## Consumidores y datos

Únicamente cuatro invocaciones de producto. Padres literales y href: Tracking → /studio/tracking; Facturación → /studio/facturacion; Cotizador → /studio/cotizador; Catálogo de Agentes → /studio/admin/agentes?tab=catalog. Actual es shipment.code, invoice.invoice_code, quote.quote_code y skill.name respectivamente. getSkillBySlug (agent-queries.ts:149) consulta skills activas y devuelve name sin truncarlo. 0002_shipments.sql:34 y 0015_agents.sql:40 declaran code/name como text. createShipment en tracking/nuevo/actions.ts:57,72 comprueba obligatoriedad de code, sin cota de longitud en esa validación; updateShipment no lo edita. installSkillAction escribe el nombre de agents, no skills.name: su límite no acota esta miga. No se afirma haber auditado toda migración o escritor histórico.

No hay extremo máximo finito acreditado para estos text. Tracking Concierge es valor de seed, no extremo admisible. La cadena ficticia heredada de Tracking tampoco es un máximo. Se ensayaron 2056 caracteres (FICTICIO + 2048 W) como presión DOM local sobre actual de Tracking/Catálogo, no como escritura de servicios. Se conservaron códigos generados F-2026-0001 y Q-2026-0001 para los otros dos consumidores.

## Resultados y límites

96 comparaciones físicas: cuatro páginas × 320/872/1280 × dato base/presión × cuatro variantes; Facturación/Cotizador conservan su código en ambas pasadas. Paridad de geometría, texto, reflujo, scroll local y documental en todas las muestras comparadas. Catálogo a 320 incluye Secciones cerrada/abierta. 16 montajes adicionales a viewport físico 640 con zoom Chrome nativo comprobado 2, innerWidth=320; cuatro adicionales de Catálogo con Secciones cerrada/abierta a ese zoom: todos con paridad. No se repitieron los 112 controles históricos.

Árbol AX capturado por CDP: navigation Ruta de navegación y link con cada literal exacto. El foco programático se situó en el enlace en todos los estados. El contorno fue visible con Secciones cerrada. En las 12 observaciones de Catálogo con Secciones abierta mediante puntero, el enlace recibió foco programático y el contorno computado fue none, tanto en el control como en los candidatos. Enter y toque produjeron eventos trusted cuyo receptor es A, con href exacto. El banco cancela navegación mediante un doble de Link: URL queda en el montaje. NO se comprobó llegada al padre con router Next real, ni se afirma esa llegada; el contrato interactivo aquí es del doble. Los tests existentes sí comprueban Tab/Siguiente y Shift+Tab en jsdom; el banco nuevo no acredita secuencia Tab real. Esta limitación de navegación no se utiliza como prueba causal CSS.

Negativas mínimas externas (negativas.json): min-width:2000px en ruta/enlace, restauradas retirando el style; no equivalen a justificar una baja. No se conectó DB, auth o servicios; sin instalación, verify global, push, PR ni publicación.

## Validación

Migas y consumidores: PASÓ 2 archivos/16 tests, también tras la baja. docs:check y components:check PASÓ mediante proveedor enlazado temporalmente por cierre.mjs; enlace retirado finalmente. governance:check PASÓ, 29 políticas. Ejecución directa de componentes sin proveedor produjo falta de ajv; no invalida la ejecución completa con proveedor que consta en componentes.log. Primer cierre falló por un directorio en lib/font-files: se corrigió solo el script externo filtrando archivos; cierre posterior exit 0.

Ensayo fijo antes de editar: 70/27 con digest 6f3570ece1b5f49f8d1c1b3f989981936ae81932262f2305d9cba1378dadf365. Tras la baja: rechazo genuino FUENTE_CADUCADA app/studio/_components/ui/Migas.module.css, conservado en scanner.json. Catálogo y autoridad intactos. Inventario oficial: 0 créditos y residual 96 (antes 97), no se adjudica 71/26 al ensayo caducado.

## Hashes de fuente por variante

- control: 02884443f48388d0de5b3db911e19f2d8e1d21482a7507ef6000fe65bf76e2f8
- ruta: 806765ff868141715e75a6ac56f91d5aacda0d413c86cde7274e88071807366e
- enlace: 03178e858d7b629ff7912d38ebc6c5a34c3e8fe23955588cb3e5f2841cc73cff
- ambas: 711003802fdc591f957f3b0e5fbeca9c49dd63184d63085764704c25685340e8

Hashes SHA256 de CSS/JS/HTML por página en builds.json externo. Los hashes de fuente anteriores incluyen el espacio en blanco del candidato; el producto retira la línea completa, con el mismo delta compilado.

Evidencia externa local: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_35a0036568c7 (preparar.mjs, builds.json, delta.json, mediciones.json, zoom200.json, zoom200-secciones.json, negativas.json, scanner.json y logs).
