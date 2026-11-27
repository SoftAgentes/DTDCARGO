# Shell F9 · Arrastre táctil del tirador

## OBJETIVO ORIGINAL

Reproducir el gesto de `task_c6e03acba625` en Chromium a 390 × 844, aislar su causa y corregir la recepción del tirador a 200 px. Comprobar persistencia, límites, cancelación, scroll y paridad de teclado y ratón.

- Task `task_2c45ab97a6cb`, dispatch `ctx_a9193652ca04`, run `run_31c6634809ff`.
- Sesión y owner `0166b42b-4e7e-4492-8597-0d4638c36c16`, Dirección `14b98827-b1e5-41f3-aee0-c72c837f96fc`.
- Worktree `C:\Users\AKX generator\Desktop\Developer\Orca\DTDCARGO\f9-arrastre-touch-0688`, rama `SoftAgentes/f9-arrastre-touch-0688`.
- Base `5d6d375fde1ff3d5dabeefbfff77e2c1a7d26102`, producto anterior `2924d3a3039f7021fc960e1579b89fd65667f549`.
- SDD-0688. Allowlist de producto `app/studio/(app)/_components/StudioSidebar.tsx` y `app/studio/(app)/_components/StudioSidebar.module.css`. Documentación en la spec y este handoff. Banco sintético y recibos en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_2c45ab97a6cb/`.

## COMPLETADO

El tirador recibe el gesto horizontal, conserva la captura y guarda la preferencia. En equipos con puntero grueso su estado pulsado se pinta en una caja exterior recortada a los 8 px visibles. Chromium reconoce ese destino táctil y conserva el botón adyacente. La tira admite desplazamiento vertical y zoom. Antes de comenzar un ajuste, el componente comprueba dónde cayó el contacto, porque Chromium también puede entregarle un toque del margen vecino.

Se cotejaron `.agents/handoffs/task_c6e03acba625.md`, su `toque.json` y el dictamen externo `task_c238ce13b0ed/revision-shell-2924d3a3.md`. La única diferencia entre el producto anterior y la base asignada era el handoff de la reproducción. El banco reutiliza el generador y la entrada de `task_222318f4ef17`, el HTML histórico de `task_c6e03acba625` y las fuentes del componente en este hijo. `banco-manifest.json` identifica blobs, CSS, HTML, activos, lock y las 56 entradas de cada variante. Incluye fuentes e isólogo locales, navegación y datos sintéticos.

## VALIDACIÓN

Playwright 1.65.1 y Chromium Headless Shell 159.0.8154.6. Base y candidato se cargaron en la misma página y contexto táctil, a 390 × 844, DPR 1, ultra, puntero coarse y ancho inicial 200. `runtime.mjs` registra puntos, `elementFromPoint`, receptor, `pointerType`, `isTrusted`, captura, ancho y escrituras. `aceptacion.mjs` usa CDP `Input.dispatchTouchEvent`. El recibo `aceptacion.json` registra cero errores de página y cero solicitudes externas.

| Ensayo | Resultado observado |
| --- | --- |
| Gesto de (195,120) a (235,120) | **Base reproducida.** Hit geométrico DIV del tirador. Receptor A de /studio/dashboard, captura de A, cuatro movimientos, pointercancel y pérdida de captura. Ancho 200 y cero escrituras. **Candidato pasó.** Mismo punto y hit, receptor DIV del tirador. Ocho pointermove confiables con captura, pointerup y lostpointercapture. Una escritura real de studio_sb_w de 200 a 240. |
| Botón y marca | **Pasó** en ambas variantes. Botón 44 × 44 en x=[147,191), tira en [191,199). Toque en (190,22) con un click confiable, 200→64. Pie en (31,5;817), 64→200. La marca termina antes del botón. |
| Recarga a 240 | **Pasó.** El navegador leyó 240 antes del montaje y el componente recuperó 240. El banco suprimió únicamente las dos escrituras iniciales del fixture al recargar. Cero escrituras efectivas en esa carga y puente de reposición inactivo. |
| Límites y cancelación | **Pasó.** Gestos fuera del rango terminaron en 200 y 280. Un touchCancel explícito tras llegar a 264 produjo pointercancel, pérdida de captura y limpieza del cursor y selección. Se guardó 264 según el comportamiento existente y el siguiente gesto llegó a 240. |
| Scroll fuera de la franja | **Pasó.** Con filas sintéticas suficientes para desbordar el nav de producto, su scrollTop pasó de 0 a 145. En scroll-bordes.json, el enlace en (185,120), el margen de nav en (190,120) y el contenido en (201,520) desplazaron 41 px el contenedor correspondiente en ambas versiones. Cero escrituras de preferencia. En el margen el candidato recibió el pointerdown en la tira por ajuste táctil, pero el filtro geométrico conservó el desplazamiento. |
| Ratón y teclado | **Pasó** en base y candidato, contexto de escritorio 1440 × 900, puntero fino. Ratón con captura, extremos 200 y 280, escritura 240, doble clic confiable con borrado de la clave y retorno a 248. Botón 32 × 32, Tab y Shift+Tab recuperaron foco con contorno sólido de 2 px. Enter colapsó a 64 y Espacio reabrió a 248. Fuente y recibo en escritorio.mjs y escritorio.json. |

**Mecanismo comprobado.** `sonda.mjs` reprodujo el receptor A con el HTML histórico. Cambiar únicamente touch-action conservó el receptor A. Hacer seleccionable la tira por sí solo alcanzó el DIV, pero Chromium canceló a 220. La primera variante con tabIndex y pan vertical tomó indebidamente el borde del botón. `inicial-aceptacion.json` y `borde.json` conservan ese fallo. `ablacion.mjs` aísla las condiciones del parche definitivo: al retirar solo la regla de estado activo, el receptor vuelve a A y queda en 200. Con la regla presente y touch-action:auto el DIV recibe el gesto pero se cancela a 220. Con la caja activa reducida de 40 a 8 px, el tirador vuelve a tomar el borde del botón. El candidato final conserva los dos destinos. La sonda exploratoria geometria.mjs terminó al navegar un enlace local en su último control, después de guardar los ensayos anteriores. Los resultados de aceptación proceden de las corridas completas del candidato final.

**Delta F9.** Scanner SHA-256 `811b3222daad4318f51e8a533e339ad65a3d4cbfdd96fdacd1ff4ec7c29f40e2`. `delta-f9.json` contiene las 32 firmas, multiplicidades y anclas antes/después. TSX 31→31 y CSS 1→1, sin altas ni retiros. Cambia la huella del fragmento de la firma `6cd8e3cc009d546932540995` (altura del aside) al cambiar su subárbol. Las dos firmas del toggle `a5820f5698c36b1ae1631198` y `024433b4fc62d6ac6fbb427f` conservan huellas y pasan de [23805,25063) a [23994,25252). Ambas siguen con `TypeAliasDeclaration previo`. La CSS `0cad565a1db85d295b0db85b` conserva [838,855) y su huella. Sin créditos ni sellos nuevos.

**Gobernanza y gates.** Shell Studio, riesgo focal R2. Cumplimiento de BTN-01 v1.3 y de foco/operación del botón en A11Y-01 v1.1 según las medidas anteriores. La alternativa de teclado para elegir un ancho intermedio continúa como límite preexistente de A11Y-01 §8. Acciones de dominio, acceso y datos personales no aplican. Lint focal con cero advertencias, TypeScript focal, docs:check, CMP-01 (13 fuentes), cápsula del repo (29 políticas), scanner y diff --check pasaron. El validador del plugin instalado falló con «policy-registry.json está desactualizado», divergencia ya registrada en el dictamen anterior. No se regeneró el derivado. `checks.ps1` guarda comandos, logs y códigos de salida por control. Verify integral no ejecutado por alcance.

## COMMITS

Producto y adenda SDD en `5245b8fefa310f806c5a250dd660feb100b387c6`. El commit documental posterior contiene este handoff. `entrega.json` del expediente registra el SHA de ambos commits, las huellas del banco y el recibo posterior a la liberación del claim.

## PR / BRANCH

Rama local `SoftAgentes/f9-arrastre-touch-0688`. Alcance de entrega hasta commit local.

## PENDIENTES DE ESTA TAREA

Dirección recibe el candidato para revisión independiente y composición. La validación integral corresponde a esa composición. La evidencia táctil cubre el motor Chromium indicado. Dispositivo físico y otros motores quedan sin verificar.

## FUERA DE ALCANCE DETECTADO

Registro derivado del plugin desactualizado. La admisibilidad de las dos firmas JSX, el sello F9 y la alternativa de teclado para redimensionar requieren sus propios dictámenes. La sincronización inicial de dtd-cerebro con pull --ff-only encontró historias divergentes. Se conservó su checkout y se consultó el índice local.

## HANDOFF AL DIRECTOR

Expediente y código reproducible en la ruta externa indicada arriba. El generador usa el proveedor de dependencias comprobado contra el lock y el código de producto del worktree. Desde la raíz, ejecutar en orden `node <expediente>/build.mjs`, `node <expediente>/aceptacion.mjs`, `node <expediente>/escritorio.mjs` y `node <expediente>/scroll-bordes.mjs` en una ventana de navegador asignada. Las sondas de investigación y sus resultados están junto a esos ejecutables.

Recibo físico `liberacion.json`, SHA-256 `ff239bb8fdf627fe5d707070e750eb89aa652e351ef481915f1288d5c91c0667`. Los 14 cierres registrados confirman contexto, navegador y servidor cerrados. Cero escuchas en los 14 puertos registrados y cero procesos propios activos al contrastar 70 PID registrados. Windows reutilizó un PID para conhost.exe. El enlace temporal de dependencias fue retirado. Cesión a Factura y Ruta `ctx_946fd0b7fd78` confirmada en `msg_fcdbf523eaf7`. Dirección recibió el recibo en `msg_e7c72f9fce6d`. El estado final del claim queda en `claim-liberado.json`.
