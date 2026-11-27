# SDD-0688 F9 · ancho útil de Tracking con sidebar real

## OBJETIVO ORIGINAL

Task task_8d2fdfdec463, dispatch ctx_9ca0d421a3e5, sesión/owner 3acb1454-46b2-41a6-aac0-3f8f70c9d258. Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Hijo f9-tracking-sidebar-ancho-0688, rama SoftAgentes/f9-tracking-sidebar-ancho-0688, base exacta 08663d40cd8f69ef854046032c4b77c1df173250. Guard y claim adquiridos antes de escritura. Única ruta Git: este handoff. Encargo de evidencia, sin producto.

Se leyeron checklist-y-color y task_df191295c89e, task_94c6615bdcb2, task_222318f4ef17 y task_2c45ab97a6cb. Catálogo 56/26 y gate operativo 82/0/2 son contexto recibido, no mediciones nuevas. Autoridad nula. Filas 41/45/47 conservadas; fila50 y demás residuales fuera. Ningún crédito propuesto por un estado inutilizable.

## COMPLETADO

**Confirmado en banco offline: el estado anterior sí es alcanzable con StudioSidebar real.** En 320 ultra, sin preferencia, el inicio estable abre a 248 px y deja main 72, zona 36 y caja interior de tarjeta 0 px. No se impuso el ancho de sidebar ni de main: proceden del componente y del flex del shell. El resize real por ratón lleva a 280. Cerrar con Enter recupera 170 px interiores y elimina el desbordamiento documental medido. A 390 también se conserva una columna muy estrecha abierta; 280 deja 24 px interiores ultra y 12 compacta.

Expediente externo: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_8d2fdfdec463/`. Código reproducible prepare.mjs, build.mjs, banco.tsx, fonts.mjs, run.mjs y audit.mjs. Resultado final en resultado.json; entradas físicas en physical-inputs.json y staging-audit.json; locks.json, pipeline.json, banco-manifest.json y evidencia.sha256.json fijan procedencia. Las capturas finales corresponden al estado cerrado editando tras recuperar categorías; no se atribuye una inspección visual a estados que solo tienen medición DOM.

### Procedencia por fuente

|Fuente|Blob Git exacto|Uso y tramo|
|---|---|---|
|app/studio/(app)/_components/StudioSidebar.tsx|5c4d20d6474eca43db514aa7b7a16a32047bbab7|Componente entero real; 63–68 claves y rango, 121–177 inicio/restauración, 208–215 toggle, 244–309 resize/reset, 600 y siguientes aside flex-shrink:0 y ancho variable.|
|StudioSidebar.module.css, mismo directorio|06f44414eda2bb4609282c07b427421359a82ce3|Module real íntegro, sin ablaciones.|
|app/studio/(app)/layout.tsx|e1cf8d58cce8d86c326f78aefe873d5b6e682616|197–215 shell flex, fondo y sidebar hermano; 217–253 main minWidth:0, columna y studio-content con padding/width/margin.|
|app/studio/layout.tsx|d41a363a3c341d68b68e089c485b6712775be25c|Wrapper studio-sys y variables de fuente, 20–31 y 62–75. Tema claro/densidad seleccionados explícitamente por banco.|
|app/studio/(app)/_components/StudioTopbar.tsx|5fc1b218d6c3e9e467ae53c89ca7d75032731865|118–129: host header sticky, fondo, borde y zIndex; clase real studio-topbar. Contenido ficticio mínimo, no consumidor autenticado.|
|app/studio/(app)/tracking/[id]/page.tsx|663536b5961c3a8c1816f8b222e2b831460bf2e6|158 wrapper; 268–286 grid/zona/tarjeta Datos padding24/borde1/radio10. Se conserva operacion y seguimiento vacíos para mantener zonificación.|
|app/studio/studio.css|f57cd44d140176bc84664815069e503564f801c7|CSS íntegro; 69 y siguientes topbar; 1249–1279 zonas/tracks/breakpoints; 2874 content-max.|
|app/studio/tokens.css|5dff1758044eca3bd12e2016527cd2a9a4a3f46f|Tokens íntegros, anchos y densidades reales.|
|tracking/[id]/_components/ShipmentDataPanel.tsx|76dfaebbde6721fc36a7a1c0caa29c9a63691645|Consumidor entero, lectura/edición/controles reales; disparador 176–177 y formulario desde 329.|
|ShipmentEditing.module.css, mismo directorio|7b95c28b3bebcd0feadbb8a3b6fafcfe8661f754|Module íntegro. Todas las declaraciones conservadas.|

Los 70 archivos auditados se cotejaron por bytes contra Git; el manifiesto físico registra 80 entradas, 76 con ruta física/realpath/hash y cuatro adaptadores virtuales. Staging externo extraído de Git, sin .env. Tres locks iguales. CSS globals compilado con PostCSS/Tailwind del proveedor rebrand-qa-gate-reparado; proveedor de solo lectura, sin instalación. Fuentes locales Archivo Black, Nunito Sans, Sora y JetBrains Mono. Identidades de fuentes y dependencias transitivas en manifiestos.

Acceso simulado por props role=admin y defaults de flags reales, LocaleProvider real es-VE/ve, rutas Next simuladas y BandejaBadge nulo. Server Actions reemplazadas por dobles ficticios; no se ejecutaron guardados. PresentacionCarga resuelto se representa con wrappers display:contents. Se excluyen SSR autenticado, Supabase, servicios, notificaciones, permisos de servidor, datos reales, módulos hermanos y cabecera de ficha: no son prueba de comportamiento integral del shell ni de coordenadas verticales de producción. El host topbar conserva su caja, con texto ficticio. Las geometrías horizontales y acciones del consumidor sí se miden en runtime.

## VALIDACIÓN

Una ventana headless serial autorizada, Chromium Headless Shell 159.0.8154.6, Playwright 1.65.1. Viewports 320/390 ×844 con touch habilitado, escritorio 1440×844 como control. Preflight processes/ram: unos 8,6 GiB libres, servidores AKX/ITS identificados y sin carga de pruebas DTD competidora identificada. No servidor propio. file:// con CSP connect-src/form-action none, routing bloquea peticiones ajenas; cero pageerrors y solicitudes externas registradas en corrida final.

|Estado medido|Sidebar|Main|Zona|Tarjeta exterior|Caja interior útil|
|---|---:|---:|---:|---:|---:|
|320 ultra limpio abierto inicial|248|72|36|50|0|
|320 ultra preferencia cerrado240, abierto por Enter|240|80|44|50|0|
|320 ultra máximo por arrastre|280|40|4|50|0|
|320 ultra cerrado por Enter|64|256|220|220|170|
|390 ultra limpio abierto inicial|248|142|106|106|56|
|390 ultra preferencia abierto240 por Enter|240|150|114|114|64|
|390 ultra máximo por arrastre|280|110|74|74|24|
|390 ultra cerrado por Enter|64|326|290|290|240|
|320 compacta abierto248 / cerrado64|248 /64|72 /256|24 /208|50 /208|0 /158|
|390 compacta abierto280 / cerrado64|280 /64|110 /326|62 /278|62 /278|12 /228|
|1440 control abierto280 / cerrado64|280 /64|1160 /1376|625,33 /751,33|625,33 /751,33|575,33 /701,33|

La tarjeta no puede reducir sus 48 px de padding y 2 de borde: su ancho exterior mínimo observado es 50 aunque su zona mida 36, 4 o 0. Caja útil se define como max(0, rect.width − padding horizontal − bordes), no como certificación de legibilidad. Resultado completo registra clientWidth/scrollWidth de sidebar, main, content, zona, tarjeta y documento por estado; overflow visible no implica scroll local independiente. En 320 ultra editando248 tarjeta scrollWidth105 frente a client48 y documento372 frente a320; al máximo documento404. Cerrado tarjeta scroll218/client218 y documento320/client320. En 390 ultra máximo editando documento405/client390; cerrado390/client390. El desborde local puede propagarse al documento: se informa separado.

Inicio con storage limpio y con collapsed=1/width240 en ambos móviles: antes de ejecutar el efecto de preferencias se observa248 en todos; estable respeta64 y240 guardado. El banco retiene exclusivamente la microtarea del componente que lee localStorage para medir ese primer montaje y la libera inmediatamente. **Esto es visualización anterior al efecto en montaje cliente, no una prueba de SSR ni de hidratación autenticada.** La medición estable espera fuentes y fin de transición. Cálculo estático y observación runtime se mantienen separados.

Editar datos abre con foco y Enter reales aun en la caja inutilizable; que el disparador responda no hace usable el formulario. En320 ultra248 los radios tienen ancho0; a390 ultra280 el primero queda6. Cerrado recuperan13; tras recarga y reapertura del editor, el primer radio recibe foco, Espacio lo selecciona y el punto central visible devuelve el propio input. La captura final 320-ultra-false-cerrado.png fue inspeccionada; radioReach registra alcance por scroll vertical en las siete configuraciones. No es recorrido completo de categorías, lector de pantalla ni prueba física táctil. Los hit tests de botones fuera del viewport se registran como tales, sin convertirlos en obstrucción del producto.

Cerrar conserva studio_sb_w=280 y escribe collapsed=1. Recargar conserva64; reabrir con Enter recupera280. Hay persistencia real del control y recuperación de ancho al cerrar. El resize se ejecuta con ratón real, no asignando la variable a una columna. No se repite la batería de toque de Shell ni se acredita gesto táctil nuevo. Control desktop conserva ancho útil abierto y cerrado.

PASÓ: build offline, siete configuraciones secuenciales, toggle/edición/resize/recarga, selección focal por teclado, cotejo de entradas/locks y diff de producto vacío. NO EJECUTADO por encargo: verify, CI, scanner, DB, servicios, PR, push, publicación y autoridades. Primer prepare falló por URL con espacios sin decodificar y se corrigió externamente antes del build; primera lectura PowerShell con corchetes necesitó LiteralPath. Primera corrida sin host topbar se conserva en resultado-sin-topbar.json. Repetición final corrige variables de fuentes heredadas y fuerza carga explícita de las cuatro fuentes; no cambia producto ni declaraciones.

### Disposición para Dirección

El host anterior anticipó correctamente el colapso horizontal: no necesita otro testigo para afirmar alcanzabilidad del escenario36/0. Esta tarea no repite las ablaciones de filas41/45/47: mantiene sus efectos históricos y confirma que su host extremo puede surgir con el componente real. Sigue sin ser un estado válido para otorgar crédito o ampliar producto por cuotas.

Hay una decisión transversal de interacción. Opción A recomendada para evaluar: navegación móvil superpuesta con control de cierre recuperable, manteniendo ancho/estado persistidos de escritorio por separado. Opción B: colapso efectivo automático bajo breakpoint con reapertura móvil temporal que no sobrescriba preferencias de escritorio. Opción C: conservar empuje lateral pero impedir una apertura que deje ficha sin ancho útil; exige definir mínimo útil por consumidor y puede fallar en otros módulos. Son propuestas a Dirección, ninguna implementada ni elevada a regla.

Criterios para una corrección posterior: a320 y390 abrir/cerrar nunca deja controles irrecuperables ni caja interior0; el toggle permanece alcanzable por teclado y toque; categorías y Editar datos conservan espacio y foco; la navegación y el scroll no ocultan el retorno; recarga/orientación/regreso a escritorio preservan deliberadamente ancho y estado de escritorio sin importar accidentalmente la restricción móvil. Debe decidirse breakpoint, overlay frente a colapso y semántica de persistencia antes de intervenir Shell. No basta ampliar max-width de un input ni remover declaraciones en un host inutilizable.

## COMMITS / PR / BRANCH

Commit local selectivo solo de este handoff; SHA final comunicado en worker_done. Rama indicada arriba. Sin PR/push/merge/publicación. Diff de producto vacío respecto de la base exacta.

## PENDIENTES DE ESTA TAREA

Revisión de Dirección y decisión de interacción para una tarea posterior. No cierra F9/SDD ni cambia catálogo, gate o cuotas. Prueba física/otros motores y shell autenticado quedan no verificados.

## FUERA DE ALCANCE DETECTADO

Pull ff-only de dtd-cerebro no pudo avanzar por divergencia, como antecedentes; se consultaron índice local y medir-sin-enganarse. Se preservó su árbol preexistente. Sin nota ni push al cerebro por allowlist exclusiva y prohibición expresa de push en este encargo.

## HANDOFF AL DIRECTOR

Impacto documental limitado a este handoff; no hay nuevas normas ni cambio de producto. audit.mjs verifica bytes/blobs y realpaths físicos, browser cerrado, PID propios ausentes, retira solo junction stage/node_modules y registra cierre.json. Se conserva staging reproducible sin junction y proveedor intacto. Evidencia sellada externamente. Claim liberado y árbol limpio se verifican tras commit; recibos finales y SHA por worker_done.

