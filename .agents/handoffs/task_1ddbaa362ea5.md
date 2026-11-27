# SDD-0688 · CopiarCodigo en Embarques y Clientes

## OBJETIVO ORIGINAL
Task task_1ddbaa362ea5, dispatch ctx_222187ff69fa. Sesión/owner 91863b76-a5e4-4133-9bb5-5183b5deb80f; Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Base exacta a3027dd2de767703fcc95047f2cf0f40811c52cd. Worktree f9-copia-embarques-clientes-0688, rama SoftAgentes/f9-copia-embarques-clientes-0688; guard y claim propios. Solo este handoff entra en Git; sin push/PR/publicación ni datos reales. Ensayo 63/89, pendientes 26; operativo 89/0/2 recibidos, sin nuevos créditos ni cambio de autoridad.

## COMPLETADO
Expediente externo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_1ddbaa362ea5/`. Fuentes exactas y hashes en fuentes.json, inputs físicos de compilación en inputs.json, recibos embarques.json/clientes.json/touch.json/chip.json/validacion.json y sello hashes.json. Instrumentos build.mjs, css.mjs, entry.tsx, embarques.mjs, debug.mjs (Clientes), touch.mjs y chip.mjs. Los intentos-clientes/cuenta y run-intento se conservan; no equivalen a resultados finales.

Se reutilizó el patrón de task_2a48b45a5c09, compilando CSS actual PostCSS/Tailwind y bundle actual esbuild con dependencias existentes de rebrand-qa-gate-reparado. Lock propio/proveedor cotejado por build. Layout real materializado con await, incluyendo sidebar, topbar, providers, main y studio-content. EmbarquesClient íntegro con agrupación real, contenedor, alertas, cantidades, peso, CBM, expansor y MontoOculto. Clientes ejecuta await ClientDetailContent y conserva ClientDetailClient, franja de identidad, ShippingMarkChip, nombre, tier, asesor, acciones y pestañas reales. identity.tsx fue una preparación descartada: NO se importa en el bundle final. No se ejecuta Page de Embarques/Clientes; se reemplaza su lectura por props explícitas y se materializa el componente efectivo dentro de Layout. La ruta del adaptador next/navigation permanece Tracking: topbar/selección del sidebar dicen Tracking; es límite explícito del host, no navegación acreditada de cada página.

Dobles: sesión, consultas, DB en memoria, acciones use-server y clipboard. combinarDestinos devuelve [] (sin tarifas, no se certifica esa tarjeta); las funciones puras shipment-queries se conservaron reales. inputs.json enumera módulos sustituidos. Primer intento omitió channel del doble; luego combinarDestinos y forma de EstadoCuentaCliente impidieron montar Clientes, corregidos antes del resultado final sin tocar producto. No se atribuyen esos errores al producto. Proveedores no reciben escrituras deliberadas ni instalación; sin junctions o servidores propios. Fuentes locales Nunito Sans/Sora/JetBrains Mono e imágenes de marca data URL. CSP impide conexiones/formularios; routing offline y DNS bloqueado.

Modalidad principal: Chromium headless propio, contexto efímero, viewport CSS/DPR1, densidad compact, hasTouch; no dispositivo físico, SSR/hidratación Next ni lector real. Matriz: Embarques640/641 × corto/largo; Clientes320/641/1280 × corto/largo. Códigos exactos: DEMO-0688 (9), y FICTICIO seguido de 160 X (168). Dobles de promesa explícitos: primer rechazo entra en copia manual; reintento Enter resuelto con éxito produce Copiado y retira input, dos llamadas exactas por escenario. No portapapeles global.

### Dictamen por firma

| Firma | Declaración | Dictamen |
|---|---|---|
| 78aa9e880584357f51234838 | wrapper minWidth:0 | Conservar provisionalmente. Paridad focal ahora con todos los hermanos de Embarques, sin testigo de necesidad en estas muestras; no prueba de redundancia universal. |
| 8aa301dc1c6ae69bace75271 | wrapper maxWidth:100% | Conservar provisionalmente. Paridad focal con calibración geométrica individual sensible; no candidato a baja. |
| a724869390f2fc5789c38cfb | botón minHeight:44 | Conservar; proponer testigo externo individual de reintento manual en Clientes. Efecto 1/0/1 observado con eventos trusted touch del motor, no solo elementFromPoint. |

No se propone baja: no hay candidato compilado de eliminación acreditado en todos los consumidores. Tracking y Factura mantienen el alcance histórico de task_2a48b45a5c09, task_9c7a0176f863 y task_ae336a19d5be; no se reejecutó el banco de once claves. No se ha vuelto a cotejar cada sello histórico completo, por tanto su reutilización es antecedente fechado, no nueva certificación de esos bancos. Los hashes actuales exactos de CopiarCodigo y Embarques coinciden con los documentados allí.

### Wrapper · cajas y cascada efectivas

| Embarques | dirección | ancho padre | ancho wrapper manual | altura wrapper manual | documento |
|---|---|---:|---:|---:|---:|
|640 corto|column|546|530|86|640|
|641 corto|row|343|82.1875|194.78125|641|
|640 largo|column|546|530|86|640|
|641 largo|row|343|82.1875|194.78125|641|

El corte real está en la media query 640. El shell cambia además el presupuesto: sidebar real visible a641 deja 343 al padre; no son los 563 del antiguo fixture. Se omiten min-width y max-width por separado en CSSOM del wrapper, preservando el resto del bundle compilado. En las ocho comparaciones el rect completo del wrapper coincide base/omisión/restauración; validacion.json comprueba también restauración tras calibración. No confundir computed con caja.

Calibración propia min-width2000 obliga crecimiento; max-width16 comprime a16 y aumenta altura; ambos se restauran al rect inicial. Solo calibran sensibilidad instrumental. En column, el alineamiento y presupuesto disponible dan ancho530. En row el wrap interno y presión de hermanos dejan82.1875: quitar el mínimo explícito permite el mínimo automático del inline-flex, pero no cambia el ancho usado aquí; retirar el máximo tampoco lo altera porque el flex ya lo contrae por debajo del techo. La paridad no establece equivalencia bajo otro contenido/densidad/motor.

Expansor observado true→false en los cuatro casos al activarlo, después de completar copia; MontoOculto presente (un botón) y activado revela exactamente el monto ficticio $123,00. Capturas posteriores muestran ambos controles. El texto del código hermano largo se quiebra verticalmente a641: el padre alcanza altura2228.28125; el scroll documental ya llega a1263 durante interacción. Es geometría del encabezado y su código, no desborde horizontal atribuible al wrapper. No se instrumentó un contador de activaciones del expansor durante cada omisión: no declarar esa invariante como comprobada automáticamente.

Input readonly recibe foco, selecciona [0,9]/[0,168]; End/Home recorren su scroll interno. Largo a641 Embarques: End1145, Home0; a640 End697, Home0. Registros incluyen foco, cajas, client/scroll y scroll documental en cada fase. Selección íntegra no significa lectura simultánea; no se hizo conteo de glifos. Scroll vertical causado por el motor para llegar al control es observable, no se promete ausencia de scroll documental. No se acredita aquí navegación completa Tab por todos los hermanos.

### Altura · testigo Clientes

Misma franja, mismo código, mismo punto CSS x96.59375/y242, scroll[0,0]. Manual inducido por un rechazo exacto DEMO-0688. Base botón [68,200,57.1875,44]; omisión [68,200,57.1875,32]; restauración vuelve44. La cascada studio-btn-sm deja32. En la matriz geométrica separada la altura del wrapper pasa127.59375→115.59375→127.59375 a320, conservando ancho228.

| Fase | Receptor real pointerdown/up/click | Nuevas llamadas | Acumuladas | Efecto |
|---|---|---:|---:|---|
|44 base|BUTTON Copiar Shipping Mark|1|2|Copiando; rechazo explícito vuelve a manual|
|omisión32|SPAN sin aria-label|0|2|permanece error manual|
|44 restaurado|BUTTON Copiar Shipping Mark|1|3|Copiando; rechazo explícito vuelve a manual|

Todos los eventos son isTrusted:true y pointerType:touch. Punto inferior queda2px dentro de44 y10px fuera de32; receptor geométrico y evento coinciden, sin retarget hacia botón en la omisión. Foco pasa del botón a body al tocar span y vuelve al botón. La matriz general acredita además éxito por Enter y exactitud del código. touch.json conserva pre/post, eventos, receptor, scroll, foco y llamadas; tres PNG por fase. No se ensayó touch largo ni estados reposo/pending: no ampliar este testigo a ellos.

Testigo preparado externamente por esta única firma: testigo-a724-base.tsx y testigo-a724-omision.tsx, copias ancladas en ocurrencia única `style={{ minHeight: 44, minWidth: 44 }}` del componente real; testigo-cascada.css conserva studio.css. El contraste ejecutado usa omisión inline CSSOM del bundle base; los dos TSX son variantes preparadas, NO una segunda compilación/corrida independiente. fuentes.json enlaza firma, fuente, hashes de ambos consumidores y límites; hashes.json sella archivos. Es propuesta para Dirección, sin promoción de catálogo.

### Hallazgo separado · chip largo

Sí se reproduce al ejecutar ClientDetailContent real, no solo fixture aislado. chip.json: ShippingMarkChip botón1921.8125px y su DIV1921.8125, dentro de identidad228px a320. white-space computado normal; cadena ininterrumpida no tiene punto de corte, wrapper intermedio min-width:auto y overflow visible, propaga scroll1922; documento1990. No atribuirlo al wrapper de copia, cuyo ancho es228 y input permanece accesible. A641 y1280 documento2194; franja345/560.5. Corto: documento328 a320 (8px adicionales de otro tramo, no se diagnosticó causa); a641/1280 no hay desborde documental.

Reproducción mínima de alcance conocido: ejecutar build.mjs/css.mjs desde este worktree y abrir banco.html?cliente=1&long=1 a320; usa identidad y chip reales con 168 caracteres ficticios. chip.mjs registra cadena de cajas sin alterar estilos. No se ha probado que ese código de168 sea admitido por alta/renombrado o persistencia; el ancho es alcanzable por props en el consumidor real, no acreditado en flujo de negocio. Sin reparar chip ni ampliar SDD.

### Fuentes y hashes

- CopiarCodigo.tsx blob1a3adcb0ac86cfe0fc221119b9eacc0a9c9d4dc9; SHA256 a8ca806f90ea337493fa0cb1073e9c4bd21e28253a69eba98633bd5040f92bc1. Wrapper línea40, botón42; consultar fuentes físicas ante drift.
- EmbarquesClient.tsx blob3409d86d115a5d1f484fc04e7bcbbafd78e9e4dd; SHA25634f4d3b23e02770eb936b358a183d3bf665c36e4ee1980c82f692ec36cc1f79e. CopiarCodigo1196, MontoOculto1198.
- ClientDetailContent.tsx blobc032bd99dfa4c80ede1378564c0362f224bcc06f; SHA25662ac1b38c43a9e58deefe4a86884d1f084085ca5148fe830f0b4fa5e7b626e40. Franja372/378, composición600/640.
- ShippingMarkChip.tsx blobb2a26a72ecc61537b39d3106d30178c456bdf3e1; SHA256a3336debcf0190512c1e259bcb9b26e85647d92cdd9bc892c51dcf0abfe3cc5a. Estilos81 y literal95.

## VALIDACIÓN
PASÓ: build actual, compilación CSS, diez escenarios focales, rechazos/reintentos/selección/End/Home, ocho omisiones de wrapper restauradas, seis omisiones de altura, tres fases touch, cero pageerrors en resultados finales. Captura Embarques641 corto inspeccionada visualmente: compresión fuerte del título hermano, copia y monto visibles, sin inferir buen diseño global. PASÓ guard, diff --check y producto intacto frente a base al cierre.
NO EJECUTADO: verify/CI/DB, autenticación real, SSR/hidratación, dispositivo físico/lector, densidades y motores adicionales, reproducción compilada de TSX de omisión. No se interpreta este informe como cobertura integral o aceptación de producto.

## COMMITS
Un commit selectivo local de este handoff. SHA en worker_done.

## PR / BRANCH
SoftAgentes/f9-copia-embarques-clientes-0688. Sin PR/push/merge/despliegue.

## PENDIENTES DE ESTA TAREA
Dirección decide conservar declaraciones y si incorpora el testigo a724. Testigo preparado con evidencia real CSSOM; falta corrida independiente compilada de sus variantes para convertirlo en ensayo automatizado estable. Sin baja propuesta. Validación de admisibilidad de código largo y otros estados touch explícitamente pendientes; ninguna cuota concedida ni cierre de SDD.

## FUERA DE ALCANCE DETECTADO
Desborde del chip explicado arriba; desborde corto8px a320 sin causa acreditada. dtd-cerebro pull --ff-only falló por divergencia: índice y comun/pruebas leídos, sin reconciliar historia ni nota/push por restricción del encargo. No se convierte resultado específico en norma.

## HANDOFF AL DIRECTOR
Solo documentación propia en Git. Preflight leído antes del turno: no se identificó otra prueba DTD activa, se preservaron procesos de otros proyectos. Navegadores/contextos efímeros cerrados en finally; pestaña Orca propia c9f0c19f-cfec-4233-82b6-fd7bfc511aa0 cerrada con confirmación ok/closed:true. Sin servidores/junctions propios. Inventario final sin chrome-headless-shell; no se terminó proceso ajeno. Claim liberado después del commit y estado limpio comprobado al reportar. Mantener instrumentos/evidencia externos para reproducción; no copiar producto ni memoria privada a este repo público.
