# SDD-0688 F9 · procedencia y control discriminante de teclado

## OBJETIVO ORIGINAL

Task `task_8a444fa95b9f`, dispatch `ctx_91a2c52e8d11`, owner/sesión
`cab5e922-244d-43ce-820a-c4f1fb24b967`. Hijo propio
`C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/f9-embarques-teclado-control-0688`,
rama `SoftAgentes/f9-embarques-teclado-control-0688`, base exacta
`a11c44a1f9b04d0a7f52e8c855a789c73fe94d0d`. Guard y claim confirmados.
Único archivo Git autorizado: este handoff. Recibos externos propios en
`%LOCALAPPDATA%/DTD-rebrand-evidencia/task_8a444fa95b9f`.
Antecedente versionado `task_82243ea8b226.md` y sus recibos conservados íntegros.

## COMPLETADO

Fuentes extraídas por `git show <base>:<ruta>` mediante allowlist explícita
de las 65 rutas del manifiesto anterior: solo fixture, clausura y recursos
CSS/WOFF2, sin entornos ni secretos. `sources.json` conserva ruta relativa,
SHA de corte y SHA-256 por archivo. Copia externa `sources/`, sin dependencia
del node_modules del hijo ni de su cwd. Dos junctions propias externas
(fuentes y raíz de recibos para SSR) apuntaron al mismo proveedor
`rebrand-qa-gate-reparado/node_modules`. Ninguna instalación ni modificación
del node_modules del hijo. Ambas junctions retiradas cotejando realpath,
destino esperado y tipo symlink antes de unlink, sin borrado recursivo.

Tres locks cotejados (hijo, raíz del proveedor y `.pnpm/lock.yaml`), idénticos:
`faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`.
esbuild del proveedor produjo browser y SSR con `absWorkingDir` externo.
Antes de abrir listener y Chromium se exportaron ambos metafiles y se
validaron realpath y SHA-256 de cada input físico: 141 registros totales,
118 de fuentes (incluye repetición entre builds) y 23 de paquetes/runtime.
Cada fuente física fue después cotejada contra `sources.json` y su huella
Git; todos los paquetes físicos quedan bajo realpath del proveedor.
Mocks virtuales y stdin identificados en metafiles; no son fuentes físicas.
La transformación de textos ficticios largos y los dobles son los mismos
del banco previo, conservados en `server.mjs`; hashes de fuente son previos
a esas transformaciones declaradas.

SSR ejecutó React y react-dom/server resueltos desde el proveedor; su cache
efectivo se auditó antes de Chromium. Playwright se importó directamente del
proveedor, con su entrada resuelta y sellada antes del lanzamiento.
`runtime-resolution-supplement.json` añade comprobación de clausura CommonJS
de React/SSR/Playwright tras el cierre, distinguiendo ese momento de la
comprobación previa. `negative-control.json` registra rechazo previo de una
ruta a `hijo/node_modules/react/package.json`: ENOENT porque ese destino no
existe actualmente. Límite explícito: ese negativo prueba rechazo de la ruta
ausente; no simula un paquete existente del hijo. El validador además exige
prefijo realpath del proveedor para cualquier paquete existente; la evidencia
positiva de los inputs efectivos no depende del negativo ausente.

Preflight documentado: 6.615.688 KiB libres de 32.896.324 KiB, sin carga DTD
competidora identificada. Procesos de Next ajenos: Akx_Generadores y
ITS_SYSTEM, preservados; no se detuvo ningún proceso ajeno. Un solo banco
Chromium offline, serial, ocho estados 320/390 × DDP/fallback × Adjuntos
sí/no, mismos datos ficticios, selector y consumidor del antecedente.
Ruta HTTP por allowlist, CSP connect-src none, fetch rechazado, acciones de
negocio rechazadas y routing Playwright que aborta URLs fuera del origen local.
No Next autenticado, datos de producción ni integración de negocio.

## VALIDACIÓN

**Fila 28: PASÓ evidencia focal Tab y control discriminante de contorno.**
8/8 Tab reales alcanzan `tested-track`, primer Rastrear del primer marco de
grupos expandido, conservando caja y anillo completos en focusin y asentado.
keydown confiable, consumidor, document.hasFocus, scroll raíz/local,
ancestros, cajas y contorno computado registrados en `measurements.json`.

Control separado en 320/DDP/con Adjuntos: nuevo recorrido Tab real, enlace
visible y contorno ordinario completo. Con foco/caja/marco/scroll raíz/local
idénticos se fuerza outline rojo 1000px y offset 20px; la caja permanece
visible, el anillo cruza bordes reales del marco y queda recortado.
Resultado ordinario **true**, forzado **false**, restaurado **true**.
Restauración del atributo style exacto. PNG ordinary/forced/restored
inspeccionados visualmente: el enlace persiste y el contorno rojo se corta
en el marco; restaurado recupera apariencia ordinaria.

Caja estable x=115,578125..204, y=729,734375..761,734375;
marco x=30..290, y=647,0625..900,6875; viewport 320×900.
Anillo ordinario 2px/offset 2px: x=111,578125..208,
y=725,734375..765,734375. CSS computado de outline, color, bordes
geométricos de recorte y anillo forzado/restaurado en el recibo completo.

**Recorte histórico separado, REPRODUCIDO:** en 390/fallback/sin Adjuntos,
focus normal impuesto desde raíz reiniciada deja el anillo inferior en
903,671875 contra viewport 900 (3,671875 px recortados). Caja visible,
contorno incompleto; este resultado no se atribuye a Tab, que pasó en ese
mismo estado. No se declara aprobación global de cualquier vía de foco.

**Fila 31: PASÓ evidencia focal flechas y Creado.**
8/8: marco alcanzado por Tab real, document.hasFocus true, consumidor
`tested-frame`, ArrowRight con isTrusted true y deltas locales registrados.
Scroll final/máximo: 320 DDP sí/no 948/840, fallback sí/no 922/814;
390 DDP sí/no 878/770, fallback sí/no 852/744. Coinciden con el banco previo.
Encabezado y primer td de Creado dentro de marco y viewport, incluidos sus
límites verticales; dato ficticio `24 nov. 2026`. Control local inicio=0,
final=máximo y restauración=máximo en los ocho. Raíz y ancestros registrados;
sin repetir End/Ctrl+End/preventScroll ni suite histórica. Flechas atribuidas
al scroll nativo del marco por target/delta; defaultPrevented registrado en
captura no acredita consumidores posteriores. No extrapolar a todas las
filas, otros navegadores, zoom o rutas autenticadas.

**Integridad: PASÓ con límite del negativo ausente declarado arriba.**
Node v24.22.1, Playwright 1.65.1, Chromium 159.0.8154.6.
Browser y servidor exit 0; cero errores frontend en ocho estados.
No verify ni instalación: no aplican a evidencia externa sin producto.
Preparación inicial tuvo un error de sintaxis al sustituir ruta y luego
una resolución de metafile relativa al cwd incorrecta; se corrigió antes de
Chromium con absWorkingDir y se conservan errores en logs/transcripción.
Ningún banco de navegador adicional se abrió para corregir preparación.

Ejecución final UTC 2026-11-27 07:49:52.465..07:50:16.356,
servidor PID 25692. `execution.json`, logs stdout/stderr por proceso,
`server-closed.json` con solicitudes y `browser-closed.json` conservados.
Cierre elegante mediante stdin close, server.closeAllConnections y close;
comprobación física posterior sin PID propio, listener ni perfiles
Playwright Chromium, ambas junctions ausentes. `physical-closure.json` y
`physical-check.json` contienen recibos comprobables.

Huellas SHA-256:

- `summary.json`: `2526c797596050f5508cb47c1e408a38112e1b1305dffb307f88ad2637458d07`.
- `effective-inputs.json`: `ae36207e7189f2eb3a13c84de0740d701478c617d06901fcecab5d622aa990d4`.
- `sources.json`: `9702e884ab0e79aebd674f043f1f368624938e06d0e2857aff035def66ff1d96`.
- `sha256.json`: manifiesto de recibos externos (excluye su propia huella).

## COMMITS

Commit local selectivo de este handoff; SHA final comunicado en worker_done.
Guard, diff --check y árbol limpio comprobados al cierre; claim liberado.

## PR / BRANCH

Rama propia indicada arriba, sin PR/push/merge/publicación.

## PENDIENTES DE ESTA TAREA

Dirección evalúa las filas 28/31 con estos límites; la aceptación global y
el recorte de foco impuesto permanecen separados. No cambia el corte F9:
87 residuales, 0 créditos, 2 obligaciones pendientes; prueba 50/37,
autoridad nula. No se recalcularon ni editaron catálogos, baseline o cuotas.

## FUERA DE ALCANCE DETECTADO

Pull ff-only de dtd-cerebro rechazado por divergencia; no se reconcilió ni
se escribieron notas fuera del alcance exclusivo autorizado. Índice y página
de pruebas locales consultados. No hay producto modificado ni bug corregido.

## HANDOFF AL DIRECTOR

Impacto documental exclusivo: este handoff y evidencia externa, sin cambios
de reglas canónicas. Revisión de procedencia positiva y control discriminante
disponibles; conservar el negativo ENOENT y el fallo histórico como límites
explícitos. Todo proceso propio cerrado; nada queda ejecutándose en segundo
plano. Intento anterior íntegro, sin atribuirle retroactivamente estas pruebas.
