# Recepción CN · cierre durante registro

Owner: Codex / 34876d20-c4e3-4976-b92e-f5dcc360d98d. Task task_f77d62cee865.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/cn-recepcion-cierre-pending.
Rama: SoftAgentes/cn-recepcion-cierre-pending. Base: a5e4765b71260319a07e8631a2f2eda556826a41.
Estado: lista-para-revision local. SDD-0688; seguimiento separado del commit de tamaños.

## OBJETIVO ORIGINAL
Reproducir con acción diferida y SplitActionButton real si Escape, Cancelar, X o velo cierran efectivamente durante Registrando; distinguir controles habilitados del desmontaje. Corregir solo estado/guardas del consumidor y comprobar éxito, error, rechazo, tres destinos, una llamada por intento y foco. LocaleProvider real es-VE/zh-CN añadido por el coordinador. Sin mutación, permisos ni datos reales.

## COMPLETADO
Base: el formulario se desmonta efectivamente por las cuatro vías en los tres modos y los dos idiomas (24 casos), mientras la única llamada sigue pendiente. `headerEnabled true` y `formLost true` son observaciones separadas; no se infiere pérdida de una fila real de DB. El montaje del fixture se retira y el foco vuelve al activador; no hubo recepción real registrada.
Candidata: solo NewReceiptDrawer cambia. Una ref bloquea reentrada y cierre inmediatamente; flushSync confirma `isPending=true` antes de esperar la acción, incluso cuando la llamada viene de la transición real del split. Ambos onClose del consumidor usan la guarda; los cierres exitosos autorizados conservan el onClose original. Finalmente se liberan ref y estado en éxito/error/rechazo. No se edita SplitActionButton, DrawerShell, DrawerFooter ni useDialogA11y; no hay afectados compartidos que anunciar.
El consumidor conserva validación, FormData, createReceiptAction, permisos, handlers de cada destino, reset, etiquetas y tamaños del padre. No se añade envío al formulario al pulsar Enter en un campo; el botón de reintento sí se activa con Enter.

## VALIDACIÓN
PASÓ · banco Chromium serial con componentes reales y promesas en memoria, viewport 390x900:
- Base es-VE: TEMP/cn-cierre-IOG8i8/report.json, 12 casos.
- Base zh-CN: TEMP/cn-cierre-Rp4yKB/report.json, 12 casos.
- Candidata es-VE: TEMP/cn-cierre-yXBUWs/report.json, nueve combinaciones modo/resultado.
- Candidata zh-CN: TEMP/cn-cierre-PclFwk/report.json, nueve combinaciones modo/resultado.
En cada combinación candidata se intentan Escape, Cancelar, X y velo con eventos de teclado/puntero: el panel permanece y el borrador se conserva. Tab mantiene foco dentro del diálogo. Cada intento tiene una llamada: éxito directo total 1; error/rechazo y posterior reintento deliberado total 2. No se oculta un doble envío bajo ese conteo.
Menú alternativo real: ArrowDown abre, Escape cierra solo menú y devuelve foco al trigger, reapertura y selección real de cada destino. LocaleProvider recibe es-VE o zh-CN real; se afirma nombre accesible Nueva recepción/新建收货. Los aria-labels del menú siguen en español por comportamiento previo del compartido, que no se modifica.
Error y rechazo muestran causa, mantienen notas, habilitan primaria, Cancelar y X y permiten éxito en el reintento. Registrar/cerrar navega al listado con highlight; registrar/abrir va a /studio/cn/WR-FICTICIO; siguiente paquete no navega, vacía campos y conserva almacén, y permite cerrar. En todos los cierres el foco retorna al activador.
PASÓ · Vitest 5.1.0: 2 archivos / 21 pruebas (18 nuevas con split/shell/LocaleProvider reales y 3 existentes), maxWorkers=1, exit 0. Caso unitario de caja huérfana complementa el cliente asignado del navegador. La primera corrida tuvo nueve fallos de selector chino porque Cancelar también nombra la acción de huérfana; se acotó la búsqueda al footer sin relajar aserciones y se repitió hasta verde.
PASÓ · ESLint focal sin errores ni warnings tras quitar dos imports/parámetros no usados del banco.
PASÓ · governance:check (29 políticas, cápsula vigente), components:check (8 fuentes, sin rutas rotas), docs:check (697 specs) y git diff --check.
NO EJECUTADO · build, verify y tsc generales, por reserva del coordinador; no se usan estas pruebas como cierre general.

## EVIDENCIA / REPRODUCIBILIDAD
Reportes base/candidata completos y hashes en docs/specs/0688-rebrand-simetria-pantallas/assets/cn-recepcion-cierre-evidencia.json. Capturas cn-recepcion-cierre-pendiente-zh.png y cn-recepcion-cierre-error-zh.png al lado. Reproducir con node scripts/cn-recepcion-cierre-fixture.mjs --base, --base --zh, sin flags y --zh. Base fija a5e4765b7, no origin/main móvil. Adaptador de react-dom preoptimizado para conservar flushSync real; no se sustituye por stub.
Banco no consulta DB, no carga env ni usa acciones reales. Sustituye server actions por promesas controladas y bloquea HTTP externo; Vite efímero loopback y navegador se cierran en finally. No quedan servicios persistentes. Fixture y dependencias compatibles reutilizados del padre con junction propio a rebrand-validacion-conjunta, sin copiar credenciales.
Turno confirmado tras Carga, con Ficha solo en Vitest. Navegador liberado y comunicado al coordinador mediante msg_044d83ad9f22 antes de las suites focales. No se ejecutó banco paralelo.

## REVISIÓN DE GOBERNANZA / UI
Superficie R3, delta local de guardas. FRM-01 v1.1 y BTN-01 v1.3: cumplimiento del bloqueo de salida, repetición y recuperación dentro de los casos medidos; A11Y-01: menú/Escape/foco observados. No aplica nueva pieza/promoción CMP, cambio de marca, esquema o permiso. Revisión visual en lectura de la captura zh-CN: texto y estado 登记中… reales; no cambios de geometría, colores ni copy. Esta corrección no afirma conformidad global del módulo.

## COMMITS
Commit que contiene este documento: corrección de cierre, prueba real, banco y evidencia; SHA separado del a5e4765b7 de tamaños.

## PR / BRANCH
Solo rama local SoftAgentes/cn-recepcion-cierre-pending; sin push, PR, merge ni despliegue. Padre Recepción/tarifa y rama Embarques conservados.

## PENDIENTES DE ESTA TAREA
Ninguno de implementación local. Revisión integrada, build/verify y aceptación del conjunto pertenecen al coordinador. Claim se libera al acabar la escritura.

## FUERA DE ALCANCE DETECTADO
No se modifica el aria-label español de SplitActionButton en zh-CN. No se acreditan RLS/auth/DB, cálculo de servidor, lector de pantalla, contraste o distribución Noto Sans SC: los caracteres chinos usan fallback del equipo. No se reejecuta matriz de tamaños/zoom porque no cambia geometría y su evidencia está en el padre.
Pull --ff-only del cerebro sigue rechazado por divergencia; no se cambia historia ajena. Nota nueva de reproducción/corrección queda en buzón local sin publicación por alcance sin push.

## HANDOFF AL DIRECTOR
Revisar delta de consumidor y evidencia de cierre; integrar por el cauce autorizado. El pendiente previamente inferido se reprodujo con pérdida efectiva y ahora tiene corrección separada. Esta entrega no cierra SDD-0688 ni autoriza publicación.