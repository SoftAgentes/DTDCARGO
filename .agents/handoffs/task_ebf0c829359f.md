# SDD-0688 F9 · borde Contraer/tirador: diagnóstico y producto conservado

## OBJETIVO ORIGINAL

Task `task_ebf0c829359f`, dispatch `ctx_bee74908f9c7`, Worker `d2e54bee-4faa-46c7-9de7-7cb9898f8026`, Director `14b98827-b1e5-41f3-aee0-c72c837f96fc`. Worktree Orca nuevo `f9-borde-toggle-0688`, rama `SoftAgentes/f9-borde-toggle-0688`, base exacta `55539f977efdcd2ed46d73c8c67cfa9f09412d1e`, guard/claim propios, árbol inicial limpio y sin otros agentes.

Aislar el borde de Contraer junto al tirador, con un único control causal reversible y un solo Chromium; sólo compilar/aplicar corrección si el contraste la sostiene. Conservar width32/height32 en todo caso. Única escritura Git de esta entrega: este handoff, porque no se acredita corrección. Expediente externo nuevo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_ebf0c829359f/`.

## COMPLETADO

**CONSERVAR producto; no se compila ni aplica candidato.** Hay un contraste causal/reversible de recorte CSS para ratón, pero la calibración touch del instrumento dispara un doble clic nativo de reset **antes** del control y pierde la condición sidebar200. No existe contraste coarse válido para autorizar un ajuste unificado. Se conservan el fallo de geometría y los rojos previos, sin otra tanda ni otro control.

Esto **no** demuestra que width32/height32 causen el fallo, ni que el problema sea sólo redondeo del motor. Tampoco autoriza convertir el control temporal en parche. El resultado correcto es parcial: ratón discriminado; touch invalidado por secuencia del instrumento; corrección pendiente de un encargo posterior. No se cambian CSS/TSX, handlers, clases, tamaños32/44, blanco del contorno, nav, tokens, catálogo, scanner, baseline, locks, workflows o autoridad.

### Custodia y entorno

Verificadas las52 huellas de task_51797bd1e92f, incluido `acceptance-red.json` con exit1 y oráculo intacto. Ningún archivo anterior se modifica. Base TSX `423e62ae8239790bbc364045f50e6e3c675d2160cf64877695408f4eb2091503` y CSS `97cb3be9894de28f0bb8218f99d0e6667d2c7698204a373efdbfc22f34838657`, obtenidos/cotejados con Git55539f97 y los consumidores sellados. Producto/scanner iguales al corte28406031, cotejo adicional por diff y hashes en cierre.

HTML base reutilizado `4f8008a6d276f932a9e7508daca50265b3166b684bbea03f36f98278fba90ab3`;76 insumos del consumidor cotejados contra Git actual. Globals compilados `df056b536fe795fcf20383b6cced53e991afe5b0c41ad23fc3779a8c3d8ad120`, fixture `8fdaf10d5a26d8d9d6195a39f40a05902d4577e2220aaa239d4f03799c0afc8a`. Sidebar/Topbar/host reales y dobles existentes de Next/Wiring/servicios; fuentes locales/fonts.ready y datos ficticios. No se recompila base sin motivo ni se simula un candidato inexistente.

Proveedor `rebrand-qa-gate-reparado` sólo lectura; tres locks iguales `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`. Sin instalación/servidor/red/servicios/DB. Junctions propias stage/raíz retiradas al cerrar. El build se prepara para transición condicional dentro de la misma instancia, pero su gate impide ejecutarlo al invalidarse coarse: `candidateBuilt:false` y ningún archivo candidato CSS/HTML.

### Única tanda y calibración

Preflight inmediato con cero otros bancos y Chromium automatizados; una instancia serial Chromium159, reduced-motion, tema claro. Cinco condiciones desktop y un control móvil:

- 900×500 ultra fine/coarse y641×500 compacta fine/coarse, DPR1.
- 900×500 ultra fine, DPR1,25 como control de rejilla, visualViewport/DPR registrados; no zoom nativo.
- 640×500 móvil compacta coarse, toggle de marca y tirador ausentes; apertura/cierre superior de base y cuerpo liberado.

**145 ensayos de punto:**60 producto,60 con el único control y25 restaurados. **44 ensayos pierden la geometría de referencia y quedan inválidos para el caso200px**,22 por cada contexto coarse. Cinco arrastres reales iniciales llevan el sidebar a200, guardan preferencias por el handler existente y se verifica ancho tras recarga. Diez capturas completas, cero errores de página y cero solicitudes HTTP observadas. La finalización del driver no se confunde con aceptación del control.

Se calibra centro, x189,5/190/190,25/190,75, frontera191, interior191,25/192/195 y puntos superior/inferior del caso crítico en x190,75; y relativa8px desde extremos evita atribuir esquina redondeada a toda la franja. Coordenadas solicitadas/efectivas, pointerdown/click, captura, orden `elementsFromPoint`, cajas/clip, estados y preferencias están en `resultado.json` y `dictamen.json`.

### Valores observados y control único

Sidebar200: botón fine x159,w32 y coarse x147,w44, límite derecho191. Tira x191,w8 hasta199; altura500,z-index60, posición absoluta, transform none y clip-path none. Intersecciones rectangulares de las cajas completas. En coarse, overflow hidden y pseudo after generado: posición absoluta, inicio0, width40px,height500px, z-index auto, transform/clip none. En fine el pseudo no está generado (`content:none`). Por tanto, no se atribuye el fallo de ratón exclusivamente al pseudo coarse40.

Para el pseudo se guardan estilos resueltos y BCR propietario; **no** se obtuvo un BCR DOM propio ni una prueba completa de su recorte efectivo. BCR/clip directos de botón/tira, DPR/visualViewport y ancestros sí se registran. Esta limitación no se rellena con una caja inventada.

Único control: stylesheet diagnóstico externo que asigna sólo `clip-path: inset(0px) !important` al tirador del panel desktop. No cambia su ancho8, no mueve el botón ni hace que éste capture la función de la tira. Valores usados y animaciones se muestrean tras120ms, no primer frame; snapshots calculados confirman inset0 y restauración none. El stylesheet se retira antes de cerrar cada contexto. No es CSS de producto ni evidencia de un candidato físico.

### Contraste válido de ratón

Las tres condiciones fine (900ultra,641compacta,DPR1,25) mantienen sidebar200 y cajas iguales en base/control/restauración. En cada una:

| Punto | Producto | Control clip | Restauración |
|---|---|---|---|
|x190 interior entero, y medio|BUTTON/colapsa|BUTTON/colapsa|control restaurado crítico documentado por separado|
|x190,25 y190,75 interior, y medio|DIV.resizeHandle/no colapsa|BUTTON/colapsa|x190,75 vuelve DIV/no colapsa|
|x190,75 superior/inferior|DIV/no colapsa|BUTTON/colapsa|vuelve DIV/no colapsa|
|x191 frontera y192 interior tira|DIV/tirador|DIV/tirador|DIV/tirador|

El pedido x190,75 conserva pointerdown confiable clientX190,75; el click registra x190 en producto **y** control, pero cambia el receptor y el efecto. Por eso el click entero aislado no demuestra la causa del fallo. El contraste acredita que un recorte CSS explícito cambia la recepción en este Chromium sin cambiar cajas; no identifica todo el mecanismo ni autoriza afirmar «es redondeo». DPR1,25 conserva el contraste, sin extrapolación a otros motores/dispositivos.

### Touch: causa comprobada de invalidez del instrumento

En ambos contextos coarse, durante fase **product** al pedir(191,25;y medio) se captura un `dblclick` **isTrusted=true**, receptor handle, click x191. El handler real `resetWidth` elimina `studio_sb_w` y la propiedad inline `--sb-expanded`. Antes del control, la caja del botón ya cambió de x147 a x195, conservando44×44, y el sidebar recuperó su ancho inicial. No se atribuye ese movimiento a clip-path: el doble clic ocurrió **antes** de instalar el control.

La secuencia de taps consecutivos del instrumento activó un gesto nativo del producto y no volvió a fijar/verificar ancho200 antes de continuar. Eso es un defecto del instrumento para esta comparación. Los posteriores puntos absolutos x190,75 ya no pertenecen al mismo botón; se excluyen como evidencia de fallo o regresión touch a200. Son44 ensayos inválidos en total, conservados íntegros. Los puntos previos válidos y el antecedente siguen separados; no se usan resultados desplazados para contradecir ni aprobar el borde original.

`analyze.mjs` falla al exigir BCR idéntico: base x147 contra control x195. Se conserva `analysis-red.json` y el analizador estricto. `diagnose.mjs` no lo convierte en verde: localiza evento/diferencia y clasifica coarse **NO VÁLIDO**. No se espera un tiempo distinto y se repite por cuenta propia, ni se neutraliza el handler de reset. Un eventual instrumento posterior debe comprobar200 antes de cada ensayo y aislar secuencias touch para no generar el gesto de doble clic; requiere nueva autorización/ventana.

### Límites y condición de candidato no alcanzada

Al fallar el gate unificado, no hay fuente de candidato ni TSX/CSS editados. No se ejecutan aceptación de arrastre en191/192/195, reset deliberado, teclado y móvil de un candidato inexistente. Los cinco arrastres iniciales sí tuvieron recepción/captura, persistencia/recarga y cuerpo liberado. El doble clic incidental se observa funcionando como reset en base, pero no sustituye un test planificado de una corrección. Foco/contorno base y del control quedan en snapshots/capturas; sin certificación perceptiva integral o contraste nuevo.

Sin SSR/bootstrap, dispositivo físico, zoom nativo, lector, auth/datos reales u otros motores. La condición CSS estática sólo queda discriminada para ratón; no hay propuesta lista para integrar ni prueba de no regresión touch. Las dos bajas width32/height32 siguen fuera de alcance y se conservan.

## VALIDACIÓN

- **PASÓ:**52 huellas previas/rojo preservados, fuentes/76 insumos/HTML/locks y controlador real idénticos.
- **PARCIAL:** único control causal/reversible de ratón a DPR1 y1,25, sin reducir la caja de tira y conservando recepción cruda de sus puntos. No aceptación de corrección completa.
- **FALLÓ / NO VÁLIDO:** constancia de geometría coarse por reset nativo inducido por el instrumento. No se compila candidato ni se oculta el rojo; no segunda tanda ni otro control.
- **PASÓ:** sintaxis Node del instrumento, docs:check, governance:check y components:check exit0. No plugin o autoridad modificados.
- **NO APLICA:** lint/tipos de producto, porque no hay edición CSS/TSX ni candidato compilado; sólo handoff. No se afirma typecheck integral.
- **PASÓ:** diff selectivo/`git diff --check`; cierre por SHA documental con producto/scanner intactos, claim liberado, junctions retiradas y cero browser/PIDs/puertos propios.
- **NO EJECUTADO:** verify global, instalación, red/servidor/servicios/DB, CI, auth/SSR, PR/push/main/publicación.

F9: sin cambio de producto no hay nuevas firmas ni bajas. El recibo final mide scanner canónico sobre el SHA documental exacto, conservando91/0/2. Catálogo previo se coteja por identidad de fuentes aplicable, sin activarlo/revalidarlo o presumir nuevo saldo. No cuota ni autoridad.

## COMMITS

Sólo este handoff en commit local selectivo. SHA documental y fuentes exactas en cierre/worker_done. Preparación tuvo una corrección de escapes al generar el driver, detectada por Node --check antes de iniciar navegador; no fue una tanda adicional ni cambio del producto.

## PR / BRANCH

`SoftAgentes/f9-borde-toggle-0688`, sin PR/push/main/integración/publicación.

## PENDIENTES DE ESTA TAREA

Dirección debe revisar el diagnóstico parcial y decidir si encarga otra ventana con instrumento touch aislado. No queda ejecución activa; no se inicia otro ensayo ni se aplica clip temporal como corrección. Persistencia/arrastre/reset/teclado de un futuro candidato siguen pendientes.

## FUERA DE ALCANCE DETECTADO

Secuencia touch de calibración genera doble clic/reset del tirador. No se repara el producto para compensar el instrumento ni se atribuye el fallo a los dos literales32. Mecanismo exacto de hit testing de frontera no demostrado; la evidencia de ratón es más estrecha que una explicación universal de motor.

## HANDOFF AL DIRECTOR

Conservar producto y las dos dimensiones inline. Revisar evento dblclick anterior al control, cambios de BCR y rojo antes de cualquier nueva hipótesis. Expediente nuevo conserva muestras, estilo diagnóstico/retirada, capturas y todos los resultados inválidos etiquetados. Devolver ventana sólo con cierre físico verificado, sin autoridad ni candidato integrado.
