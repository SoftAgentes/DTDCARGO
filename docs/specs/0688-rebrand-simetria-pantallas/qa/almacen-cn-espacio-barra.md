# Almacén CN: espacio junto a la barra de selección

Base exacta `8c6dcb88e068b88ebc4d0a416cca6c4e129237cc`. Tarea `task_7b817a3b5a0d`, rama `SoftAgentes/f9-almacen-espacio-barra-0688`. Producto conservado. Dictamen: **función focal de recorrido acreditada; suficiencia móvil refutada en el montaje; traslado histórico no admisible**. Cero créditos oficiales y ninguna modificación de autoridad o catálogo.

## Árbol actual

`AlmacenCnClient.tsx:138` intersecta selección con datos visibles y ámbito de consulta. El consumidor mantiene BulkBar fuera de la vista con key (`:150`). En BulkBar, las guardas de preparación `:1258–1262` limpian confirmaciones; la salida efectiva `:1263` es `count === 0 && !busy && !feedback`. El espaciador `:1267`, firma `1c67b9ec23c2ccb989cb6286`, y la región fija se montan juntos después de esa salida.

Se alcanzaron mediante el consumidor: reposo sin selección; selección de la última de 35 recepciones ficticias por Espacio; Tab al botón de acciones de la última recepción; pago simulado pendiente; cambio legítimo de consulta a `?hub=YIW` con datos que excluyen la seleccionada; cero pendiente; resolución ficticia de éxito con feedback persistente; restauración de datos. No se forzó estado React. El doble conserva argumentos enviados y resuelve una promesa local: no envía pagos ni llama servicios. La selección nueva no se usó para fingir cero.

En cero pendiente y cero con feedback persisten región y espaciador. Volver a los mismos datos no borra el feedback. No se acreditó regreso a idle por simple espera: el código no programa caducidad ni ofrece cerrar este resultado en cero. Se acreditó idle después de recargar el montaje, distinguido en `idleAgain`. No equivale a un cierre automático del resultado.

## Función del espacio y límite móvil

Se compilaron físicamente base, omisión exclusiva del nodo de 96 px y restauración; el CSS emitido es idéntico. A 320/390/1280 × 844, al llegar al final mediante scroll, la omisión baja la última casilla exactamente 96 px y la restauración recupera la geometría base. El espacio aporta recorrido; no es por sí mismo una garantía de accesibilidad ni una necesidad demostrada en todos los estados.

| Ancho | Altura barra seleccionada | Límite inferior útil sobre barra | Última casilla, base | Sin 96 |
|---|---:|---:|---:|---:|
| 320 | 277 | 551 | 631.03125 | 727.03125 |
| 390 | 277 | 551 | 631.03125 | 727.03125 |
| 1280 | 87 | 741 | 630.65625 | 726.65625 |

En móvil, aun con el espacio, la casilla queda bajo la barra. En escritorio queda arriba de la barra incluso sin ese espacio; no se acredita necesidad de 96 en ese corte. La tabla real también tiene columnas que exceden el ancho móvil: el hit-test horizontal se registra y no se confunde con solapamiento exclusivamente vertical. El banco conserva ambos fenómenos. El foco llega por teclado a «Acciones de la recepción», pero obtener foco no demuestra que el control esté despejado. `results.json` conserva caja, área útil, receptor geométrico, foco y argumentos del pago local. `pointer-partial.json` añade receptor del clic central, resultado checked y caja/hit del control siguiente en 15 muestras completas. En base a 320/390 el clic central llega a DIV y la casilla permanece marcada; a 1280 llega a INPUT y la desmarca, tras lo cual se restaura por Espacio para continuar. No se declara aceptación humana ni accesibilidad global.

**FUERA DE ALCANCE DETECTADO:** con 35 filas ficticias, viewport 320/390 × 844 y selección de la última fila, el espacio fijo es insuficiente frente a una barra que envuelve a 277 px. No se repara ni se elimina el espacio. El resultado corresponde al montaje offline con shell actual y fuentes locales; requiere revisión de Dirección antes de atribuirlo a una sesión Next productiva.

## Histórico separado y control de guarda

Fuente histórica del consumidor `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`, firma anterior `827934eb3dc1dcf9c944d77d`: el padre condicionaba espaciador y BulkBar a `selected.size > 0`. Se compiló esa fuente física con sus manejadores y tabla, dentro del shell/CSS actuales, explícitamente **sin reconstruir todo el checkout histórico**. No se generalizan sus cifras geométricas a la interfaz histórica desplegada.

En ese consumidor, la sustitución de datos en la misma URL no equivale a la intersección actual: la selección histórica puede conservar IDs que ya no están en la lista. Por eso el corte comparativo usa cambio real de ámbito de consulta además de datos. Al pasar a cero por ese cambio durante la promesa, la guarda del padre desmonta BulkBar: cero pendiente y cero feedback persistente de esa instancia no son alcanzables. Resolver la promesa no vuelve a montar su resultado.

Control discriminante actual: sustituir exclusivamente la salida por `if (count === 0) return null` suprime barra y espacio durante cero pendiente y cero feedback. En las tres anchuras difiere de la base. Este es un contraejemplo observable al traslado semántico de la guarda histórica. El montaje histórico muestra también desaparición por su condición exterior, no una equivalencia de funciones internas.

El checklist de 26 sitios no se usa como prueba de este destino. `195f2f32b39dc00d0b7b790ea01110e6a92eedb2`, handoff de conciliación, excluye expresamente `AlmacenCnClient.tsx:1267` porque su combinación de guardas queda fuera del criterio de aquel corte. Este informe no cambia ese dictamen ni fabrica una cuota.

## Recibos y límites

Expediente externo propio: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_7b817a3b5a0d/`. Incluye seis fuentes físicas, builders, HTML/CSS/JS, inputs con hashes, fixture, scripts, resultados, capturas, `assertions.json`, propuesta por firma y `manifest.json`. Proveedor existente `cn-despacho-resultados-en-curso`; lock idéntico SHA256 `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`. Sin instalar dependencias. Preflight: memoria libre aproximada 11 GB y sin banco DTD Node/Chromium competidor identificado; se conservaron procesos ajenos.

Banco Chromium serial offline: 18 muestras finales de geometría/estados, seis variantes por tres anchos. Consumidor/lista, Layout, Sidebar, Topbar y CSS reales; auth, DB, consultas, navegación Next y acciones son dobles locales. Preflight Tailwind en capa base, fuentes Archivo/Sora/JetBrains locales embebidas. Marca sustituida por imagen inerte. CSP sin conexiones y bloqueo de solicitudes externas. No demuestra SSR/hidratación Next, navegación a detalle, backends ni dispositivo físico. Se preservan intentos previos: fallo inicial de imagen ficticia y medición preliminar sin fuentes definitivas. La ampliación de puntero completó 15 casos y falló al buscar la casilla después del clic en historical-omit a 320: no se acredita ese recorrido restante ni se afirma causa del desmontaje; se conserva como intento fallido separado. Las 18 muestras anteriores se conservan íntegras y son las verificadas por seal.mjs. Capturas selected de la ampliación y capturas de idle final están diferenciadas por nombre.

La propuesta externa `propuesta-firma.json` identifica ruta, firma, ancla, SHA fuente y vigencia focal para revisión; **no es sello autorizado**. Aserciones comprueban 18 muestras, CSS idéntico, recuperación base/restauración, delta de 96 y discriminación de guarda. Chromium se cierra en finally; no se abre servidor ni puerto. Verify integral, DB, PR, push y publicación: NO EJECUTADOS por alcance. No cierra F9 ni SDD-0688 global.
