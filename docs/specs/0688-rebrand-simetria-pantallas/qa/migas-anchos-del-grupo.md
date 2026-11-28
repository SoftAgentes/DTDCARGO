# SDD-0688 · Anchos del grupo de Migas

Fecha: 2026-11-27. Tarea: task_b1e7601a2711. Base y candidato de producto: `8b2d8a0a0a7aee651cb00fc7d6aab56fffdc36b4`. El commit que contiene este informe agrega solamente documentación. Expediente propio: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_b1e7601a2711`.

## Dictamen individual

| Firma | Regla | Dictamen |
| --- | --- | --- |
| 8520d7357d1fa084c1c212e7 | `.item,.actual,.texto { min-width:0 }` | CONSERVAR por incertidumbre contractual. No apareció un contraejemplo causal en los montajes medidos. No se acredita redundancia para todos los valores admitidos y todos los presupuestos de ancho. |
| 15188390454176026bb935d3 | `.item,.actual,.texto { max-width:100% }` | CONSERVAR por incertidumbre contractual. La igualdad observada no demuestra que el límite sea redundante en los tres papeles. No se adjudica una cuota ni una baja. |

Las dependencias específicas pendientes son una cota inferior del ancho disponible de cada elemento flex, incluyendo el contenido mínimo del enlace padre, separador y gap, y una caracterización completa de los valores históricos admitidos por las consultas de códigos y nombre de habilidad. Los ejemplos generados no constituyen esa caracterización. Esta decisión aplica la instrucción de conservar ante incertidumbre; no afirma una regresión observada.

`.item` es un elemento flex de la lista y contiene un enlace inline-flex con mínimo propio de 44 px. `.actual` es simultáneamente elemento flex de la lista y contenedor flex de separador y texto. `.texto` es elemento flex de `.actual`. `overflow-wrap:anywhere` participa en el mínimo de contenido del texto; no convierte automáticamente los tres mínimos automáticos en cero. La envoltura de la lista y el encogimiento tampoco equivalen por sí solos al máximo porcentual en los tres nodos. Las dimensiones de 44 px y todas las reglas de `.enlace` permanecen intactas.

## Fuente y consumidores actuales

`git grep '<Migas'` identifica cuatro invocaciones de producto:

| Padre | Fuente | Valor actual y marco |
| --- | --- | --- |
| Tracking | `tracking/[id]/_components/ShipmentHeader.tsx:52` | `shipment.code`, dentro de Page y Layout reales |
| Facturación | `facturacion/[code]/page.tsx:158` | `invoice.invoice_code`, envoltura `detailPage` de InvoiceDetailPresentation |
| Cotizador | `cotizador/[code]/page.tsx:73` | `quote.quote_code`, envoltura de detalle de la página |
| Catálogo de Agentes | `admin/agentes/[skillSlug]/page.tsx:82` | `skill.name`, `detail` con máximo 880 y marco administrativo |

Admin conserva `grid-template-columns:240px minmax(0,1fr)`, gap 16 y consulta del contenedor a menos de 576 px; en compacto muestra Secciones. Su envoltura de contenido tiene mínimo cero. Ese mínimo pertenece al marco, no prueba por sí mismo la redundancia de los tres mínimos descendientes. El banco compila los layouts actuales, AdminGate, AdminLayout y AdminNav, con servicios ficticios.

Se reutiliza el análisis contractual de `migas-dos-candidatos.md`: Tracking y nombre de habilidad son texto sin extremo finito acreditado; para los otros dos se conservan los ejemplos generados `F-2026-0001` y `Q-2026-0001`. La fuente actual de creación de Cotizador obtiene `quote_code` mediante RPC (`actions.ts:117–138`). No se auditó exhaustivamente el conjunto de escritores históricos ni se acreditó que esos dos ejemplos sean extremos. Esta dependencia limita expresamente el dictamen; no se presentan los datos ensayados como cobertura completa de contratos.

## Candidatos físicos y vigencia

`preparacion.mjs` y `preparar.mjs` verifican el manifiesto heredado de task_b48241c25a5b y compilan cuatro variantes externas: `control`, `ruta` (nombre heredado: sin mínimo del grupo), `enlace` (nombre heredado: sin máximo del grupo) y `ambas`. Los nombres heredados no indican una edición de `.ruta` o `.enlace`: las fuentes físicas muestran únicamente las omisiones del grupo. Son 16 compilaciones independientes con esbuild, una por variante y consumidor, mediante onLoad local-css; no se simula la baja con CSSOM. `builds.json` contiene hashes CSS/JS/HTML y fuente. El HTML carga esos bundles.

`vigencia.json` registra 668 entradas de fuentes locales cotejadas contra HEAD, los tres lockfiles idénticos del worktree/proveedor/instalación y 15 insumos de estilos y fuentes históricos aún idénticos. Proveedor existente `../rebrand-qa-gate-reparado`, sin instalación. No se cambian catálogos ni autoridad.

## Tanda serial propia

Preflight: guard, base exacta, rama propia limpia, claim `codex-task-b1e7601a2711`; consulta de procesos no encontró bancos Node/Chromium con evidencia, Playwright o puerto de depuración. No se cerraron recursos ajenos. Las compilaciones, medición, zoom y calibraciones se ejecutaron sucesivamente.

`mediciones.json`: 144 muestras físicas a 320, 390, 640, 641, 872 y 1280 px. Tracking y Catálogo usan dos textos ficticios: 20 repeticiones con espacios y palabra indivisible de 521 caracteres terminada en Z. Factura y Cotizador usan los códigos generados indicados. Admin incluye Secciones cerrada y abierta a 320/390/640. No se repiten los bancos históricos genéricos.

`resumen.json`: cero diferencias geométricas entre base y cada variante, incluidos rangos de caracteres del texto directo y sus extremos horizontales. La comparación inicial incluía valores computados de mínimo/máximo y marcó diferencias esperadas de estilo; el resumen excluye exclusivamente ese campo para comparar geometría y rangos. No oculta cambios de caja. Los rangos directos corresponden al enlace y a `.texto`; los `li` contienen esos descendientes y no poseen un texto directo equivalente. No se interpreta un arreglo vacío de rangos del `li` como prueba de lectura. Se registra scroll documental, scroll/clientWidth de cada papel y captura posterior a `scrollIntoView` del texto actual. No hay caracteres fuera del ancho del viewport en las muestras. El banco no acredita mediante hit-test todos los recortes de ancestros ni una inspección visual de cada carácter: ese límite refuerza la conservación.

Tab real alcanzó el enlace en las 144 muestras y estados adicionales de Secciones, con foco comprobado y contorno registrado. Enter produjo eventos de enlace cuyo destino href queda en el recibo. El doble de Link cancela navegación; los adaptadores de router no realizan una transición Next. Se acredita activación por teclado, no llegada al padre ni hidratación del router real.

`zoom200.json`: 16 muestras adicionales, cuatro consumidores por cuatro variantes, ventana de 640 y zoom Chrome nativo obtenido con `chrome.tabs.setZoom/getZoom`, valor 2 y 320 efectivos; Admin incluye Secciones abierta/cerrada. Cero diferencias geométricas. Esta pasada conserva el dato base del banco, no extiende la prueba de presión larga a zoom.

`calibraciones.json`: 24 controles, cuatro candidatos por tres papeles por dos propiedades. Forzar mínimo a 2000 px o máximo a 1 px cambia la geometría; retirar el estilo restaura la geometría exacta en los 24 casos. Son controles de sensibilidad/restauración, no contraejemplos causales de omitir el literal de producto. No representan anchos admitidos demostrados de los consumidores.

## Scanner y cierre

El primer intento directo del scanner falló por ausencia de `typescript`; se resolvió con junction temporal al proveedor existente y se retiró al terminar. La búsqueda inicial del catálogo en `continuacion-0688-tanda` no encontró el pin. Se localizó el catálogo de task_0590d6c9e709, y `scanner-final.json` verifica el pin proporcionado por Dirección `725c021da1f93ba0bedac7946f4b27055a08014f9c40751154398feeb4a8a4e7`: ensayo 76 cubiertas, 13 residuales, ambas obligaciones PASO; oficial 89 residuales, cero créditos, ambas obligaciones pendientes. El inventario de Migas conserva ambas firmas. Delta de producto frente a la base: cero; no hay un nuevo crédito. Las variantes externas no son cambios del checkout ni se publican como tales.

La tanda no justifica una baja general. El candidato final de producto es la base intacta, verificada por Git y por el control compilado; el commit documental identifica el cierre. Sin datos reales, auth real, instalación, verify global, PR, push o publicación. Verificaciones focales y cierre de recursos constan en el handoff.
