# F9 · Evidencia residual de Carga y Shell

## OBJETIVO ORIGINAL

Completar las medidas focales de las filas **1–8 y 13–16** en `task_9ade9d0a5a52/dictamen-residuales.md`, según el primer grupo del mapa `task_272d27f3efd3`. Las filas atómicas 9–12 de `srOnly` y las dos dimensiones del toggle reutilizan sus recibos con identidad de fuente.

- Task `task_8c2e4aef9322`, Dispatch `ctx_601d50c9ab71`, owner `ead511c6-5a28-41fd-b4ba-cfab37a712d8`.
- Hijo `f9-residuales-carga-shell-0688`, rama `SoftAgentes/f9-residuales-carga-shell-0688`, base de producto `78cd1ca4849df42905fe705bf44967843fb27fc8`.
- Allowlist Git de una sola ruta, este handoff. Carga y Shell se ejecutaron con fuentes reales de esa base en un bundle, un servidor loopback y una pestaña Orca. Reproduje la composición ficticia del banco `srOnly` para Carga y monté `ChromeBotonesFixture` de Shell, con los mismos dobles de Next y `BandejaBadge` del banco anterior. Locks y dependencias se cotejaron sin instalaciones. CSP cerró conexiones y sirvió el isólogo desde loopback.

## COMPLETADO

Seis montajes de `EsqueletoOperacion` en densidad normal, formas `list`, `board` y `dashboard` a 390 y 1280 CSS px de ancho. El fixture retiró cada montaje y puso un artículo con código ficticio. Como control del corte, se ajustó el ancho del mismo `list` a 641 y 640 sin montar un séptimo esqueleto.

En Shell, una sola configuración coarse/ultra a 390 × 844 con sidebar en su mínimo de 200 px al estabilizar. La fila de marca mide **45 px** de alto exterior, incluidos 1 px de borde, para **44 px** interiores. El botón superior tiene caja de **44 × 44 px** y el clic central lo colapsó. El botón inferior reabrió la barra desde el estado colapsado.

## VALIDACIÓN

### Carga · `OperacionCargando.module.css` y `EsqueletoOperacion.tsx`

**PASÓ 6/6 montajes y sustituciones**. Todos los bloques estuvieron contenidos en horizontal y el último fue alcanzable por scroll de página. En dashboard a 390 se requirió scroll vertical de 452,5 px. Tras resolver no quedaron `data-loading-shape` ni bloques decorativos y el artículo obtuvo caja visible. Valores CSS en `navegador.json` y un PNG de carga por montaje. El alto de captura del banco fue 900 CSS px y DPR 1.

| Fila y firma | Sitio y media | Propietario y comprobación | Límite focal |
| --- | --- | --- | --- |
| 1 · `39b8d5c234daf25ddc2d1acf` | `.root` L1, `width: 100%`, base en ambos anchos | `section[data-loading-shape]` en las tres formas. La caja igualó el ancho interior del host flex en las seis, 358/358/348 px a 390 y 1088 px a 1280. | El scroll vertical de dashboard estrecho reduce su ancho disponible. La medida se compara con el host, cuyo max-width pertenece al banco. |
| 2 · `f9db93f03e661afac72090e3` | `.root` L1, `min-width: 0`, base efectiva | Mismo `section`, `0px` computados, caja contenida en el host y sin overflow horizontal de página en las seis. | Sin ensayo de quitar el mínimo o de forzar min-content con texto externo a la pieza. |
| 3 · `edcdf06b20a6aa85551b0117` | `.heading` L3, `max-width: 45%`, efectiva por encima de 640 | Encabezado común dentro de `.structure`. A 1280, 489,59 px de 1088 px en las tres formas. A 641, 274,05 px de 609 px en el control. | Bajo la media 640 gana la declaración de la fila 13. |
| 4 · `e2cd42096244416a49b86d64` | `.block` L5, `min-width: 0`, base efectiva | `Block()` en encabezado, cards, toolbar, filas, columnas y widgets. **172** cajas en total, con `0px` computados y contención horizontal. | Bloques decorativos sin contenido intrínseco. Compatibilidad con todas las formas fuera de list/board/dashboard queda sin medir. |
| 5 · `1fe29c080089e87732072998` | `.block:last-child` L6, `width: 70%`, base efectiva salvo toolbar | **64** últimos bloques con 70 % de su track o del ancho interior del padre, según el layout. Último de heading a 390, 175,41 px en list/board y 170,52 en dashboard. A 1280, 342,71 px. | El último bloque de toolbar coincide con ambos selectores. Gana la fila 6 por orden de cascada. |
| 6 · `3d7dd0e6e14fbe78698d77de` | `.toolbar .block` L10, `width: 30%`, base efectiva | Dos hijos de toolbar en `list`, cuatro medidas. Cada uno mide 107,40 px de 358 o 326,40 de 1088. El 30 % se conservó en el último hijo. | No entra toolbar en board/dashboard. Formas warehouse/document fuera del banco. |
| 7 · `00dd76e887713b28b70bbf7a` | `.column` L15, `min-height: 18rem`, base efectiva | Cuatro columnas de `board` por ancho. Mínimo computado 288 px. Cajas reales 336 px con 2 × 2 tracks a 390 y 344 px con 4 × 1 a 1280. | En este contenido la caja excede el mínimo. Se acredita la declaración aplicada y el reflujo, no una altura final fijada por 18rem. |
| 8 · `d8671abe9232cfe7f3260a07` | `.widget` L17, `min-height: 12rem`, base efectiva | Cuatro widgets de `dashboard` por ancho, con mínimo y caja de 192 px. `.fields` pasa de 1 × 4 a 2 × 2. Último alcanzable por scroll y retirado con el resto del esqueleto. | Sin contenido de negocio ni widgets dinámicos. |
| 13 · `1f549252e06c7585205a19d2` | `.heading` L21, `max-width: 70%` bajo `@media (max-width: 640px)` L20 | A 390, 250,59 px de 358 px en list/board y 243,59 de 348 en dashboard. En el mismo list a 640, media verdadera y 425,59 de 608 px. A 641, media falsa y 45 %. | Un cruce a cada lado del límite. No se extrapola a anchos distintos de los observados. |

Las cuatro filas `srOnly` 9–12 conservan la revisión **APPROVED** de `task_f0d709aac4f6`. El consumidor, el CSS Module y los tokens tienen los mismos blobs que `bd9948a9`. `antecedentes.json` enlaza los recibos de AX y raster del aviso recortado y la estructura decorativa en `list`. El banco nuevo no ejecutó una matriz AX ni midió anuncios de voz.

### Shell · `StudioSidebar` en coarse/ultra

| Fila y firma | Sitio | Evidencia |
| --- | --- | --- |
| 14 · `0cad565a1db85d295b0db85b` | `.brandRow` L28–29, `@media (pointer: coarse)` L22 | El `div` directo de marca bajo `aside` usa `height: var(--topbar-h)` con token ultra de 44 px y `min-height: 45px` computado. Exterior 45 px, borde inferior 1 e interior 44. La media fue efectiva. Al volver de 64 a 200 px tras expandir, se mantuvo el alto y el centro siguió dando al toggle en el hit test. |
| 15 · `a5820f5698c36b1ae1631198` | `StudioSidebar.tsx:673`, `width: 32` del botón superior | El recibo Shell `f5b62776` mide ancho 32 desktop y 44 coarse normal/ultra para el mismo botón. En el caso nuevo, `width` inline 32 y `min-width` computado 44. La caja nueva mide 44 px, con la salvedad de puntero del párrafo siguiente. |
| 16 · `024433b4fc62d6ac6fbb427f` | `StudioSidebar.tsx:674`, `height: 32` del mismo botón | El recibo mide alto 32 desktop y 44 coarse normal/ultra. Nuevo caso, `height` inline 32, `min-height` computado 44 y caja de 44 px verticales dentro de la fila. Se conservó y no se repitió la matriz histórica de foco. |

**Hallazgo para revisión de Shell.** Con el sidebar hidratado a 200 px, la caja del botón va de x=152 a 196 y la de marca acaba en x=153. La intersección de cajas es de **1 × 31 px**, y el rango de texto del wordmark se prolonga dentro del área horizontal del botón. El barrido con `elementFromPoint` al centro vertical dio **39/44** muestras al botón. Las cinco últimas, x=191,5 a 195,5, entregaron el puntero al `div` «Arrastra para ajustar el ancho del menú». La geometría de caja acredita el efecto de `min-height: 45px` y la interacción central. El barrido impide afirmar que todo el ancho de esa caja sea accionable en esta configuración. El Shell previo buscaba solapes entre `button,a,input`, selección que no incluye el `div` de redimensionamiento. La primera aserción de separación falló y queda en `navegador.json`. El diagnóstico siguiente se limitó a confirmar ese mismo estado en la misma pestaña, con `shell-200-confirmado.json` y su captura. Es una sonda de hit test, sin medir físicamente gestos táctiles, todos los píxeles del control o lectores de pantalla. No se cambió producto.

### Huellas y límites de la tanda

| Fuente de producto | Blob Git | SHA-256 |
| --- | --- | --- |
| `EsqueletoOperacion.tsx` | `edd944f71eabeb329d7e10ad8c9d508caf0fd537` | `e432b8c05216d0cbc686b90b9cc7084be0820a0bccb4b77ddbb827e84db1aa51` |
| `OperacionCargando.module.css` | `fd07dd27b774f8921396b34795109813140b3d4e` | `38cb1c989802ebc16d80fbbc5d2a785b0efefe27addefbc94f7708763ea49059` |
| `StudioSidebar.tsx` | `0ef6a1fed965634a0b14ab5119d40744a9b70529` | `307e3257d20d5f70000dbb8d68aa4b1e31c4b525d77e2605b7d4cf76772e687d` |
| `StudioSidebar.module.css` | `108c1674a0bcf3eb840156972787f4debcfac769` | `1ec008b26b3ad4c3aa736bfcb6d5922b1b61231e1770e9fd05e7ea2cb5eb0ff6` |
| `app/studio/tokens.css` | `5dff1758044eca3bd12e2016527cd2a9a4a3f46f` | `14089d89f75fd72aa9b78e3e7caab904c04b0d0f1d13da65ee0ae088662131ad` |

`antecedentes.json` coteja en Shell ocho blobs, incluidos componente, CSS Module, estilos globales, tokens, BrandMark y el fixture y arnés previos. Chromium de Orca, datos ficticios y montajes en memoria. **NO EJECUTADO** verify, gate F9, DB, servicios reales, foco histórico, flujo autenticado, SSR y otros motores. Este encargo aporta evidencia a la revisión de sitios, sin activar el catálogo o las cuotas.

## COMMITS

Commit local exclusivo de este handoff. `entrega.json` registra identidad exacta del commit, comprobantes y hashes.

## PR / BRANCH

`SoftAgentes/f9-residuales-carga-shell-0688` en revisión local.

## PENDIENTES DE ESTA TAREA

Dirección debe revisar la evidencia por sitio y conservar la observación de Shell al clasificar los dos ejes. El resultado del puntero requiere una decisión técnica separada si se abre corrección.

## FUERA DE ALCANCE DETECTADO

Cambios de producto, rediseño de la fila lateral, catálogo, sello y ajustes al gate F9.

## HANDOFF AL DIRECTOR

Expediente `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_8c2e4aef9322`. `navegador.json` registra Carga y el primer ciclo Shell. `shell-200-confirmado.json` conserva la medida estabilizada y el barrido del botón. `cierre.json` acredita cero pestañas y procesos propios, puerto 18956 libre. Cedí a `ctx_c574f0d47f98` con `msg_d642c8b35c78` y copié a Dirección con `msg_a0ce1f7da748`.
