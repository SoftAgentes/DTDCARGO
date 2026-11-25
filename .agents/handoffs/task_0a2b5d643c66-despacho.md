# OBJETIVO ORIGINAL
Corregir Despacho: tras sustituir A por B no debe quedar Crear OD operable con cero paquetes; al reducir parcialmente la cola conservar IDs y cantidades legítimas, también con panel abierto.

## COMPLETADO
Task task_0a2b5d643c66; dispatch ctx_539c7c9d9a29; owner c305a2b3-28aa-4561-ad82-5651ff32fcce.
Hijo C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/cn-despacho-seleccion-visible; rama SoftAgentes/cn-despacho-seleccion-visible, base bb6db054b049e31fa0679fdc4b1456ac282789b1.
Guard/claim comprobados antes de editar y antes de commits. Allowlist local previa registrada al iniciar este handoff y ahora también en adenda SDD-0688: DispatchClient, DispatchQueueTable, CreateOdDrawer, DispatchClient.seleccion.test.tsx, spec y este handoff. SDD-0029 conserva negocio/controles servidor.
Selección y cantidades se guardan en un único Map y se proyectan sobre queue elegible recibida del servidor. Se podan antes del commit de React: contador, casillas, callbacks y panel no ven IDs retirados. Cantidad elegida conserva su valor válido por ID, se recorta a disponibles si baja el total y no se expande si sube. Cambio de cantidad ignora IDs que no siguen seleccionados/visibles.
No se redefine elegibilidad por política de pago, scoring o permisos en cliente. queue sigue siendo la proyección de negocio del servidor; mínimo de cajas y topes del formulario se conservan.
Crear OD comprueba el conjunto efectivo; panel solo con paquetes efectivos y retira query view/od de la URL si se queda vacío. El panel parcial actualiza su resumen/payload y conserva motivo de B mientras siga parcial; los motivos de retirados o que pasaron a completos se podan y no reaparecen automáticamente.
Tabla agrega nombres accesibles a casillas y cantidades por Shipping Mark. Filtros, rutas, camiones, choferes, capacidad, motivo obligatorio y botones/pending del formulario conservados.

## VALIDACIÓN
Ver el handoff CN para el detalle común de turnos y correcciones de fixture/tipos. Ninguna tabla, barra o panel de este banco está sustituido: solo router/realtime/i18n y acciones de memoria.
ANTES: restauración temporal de DispatchClient base propio, finally repone corregido. Vitest -t 'A→B por': exit 1, 2 fallos esperados (refresh/hub), 5 omitidos por filtro, 4.20 s; panel real muestra 0 paquetes seleccionados con Crear OD aún en la barra. El formulario heredado sí bloqueaba el envío vacío; no se presenta como escritura real ocurrida. despacho-antes.log.
DESPUÉS: 7/7 Despacho. Tanda final sobre ambos módulos y borrado CN heredado: 24/24, 3 archivos, cero skips, exit 0, 16.47 s.
Comando: node node_modules/vitest/vitest.mjs run AlmacenCnClient.seleccion.test.tsx AlmacenCnClient.borrado.test.tsx DispatchClient.seleccion.test.tsx --pool=forks --maxWorkers=1 --no-file-parallelism.
Casos: refresh/hub A→B sin panel vacío y retorno A no marcado; A+B→B conserva B=2 cajas, contador 1 y C no marcado, solo B en JSON y en acción de memoria; formulario exige motivo de parcial antes de habilitar; panel abierto preserva motivo legítimo de B, elimina A y su cantidad, y motivo B se retira al pasar a completo y no resucita al volver parcial; pérdida total retira panel y view; reducción de cajas recorta 4→3 y conserva B=2; Limpiar elimina cantidades y nueva selección toma el total actual; pending bloquea repetición, denegación simulada muestra error y conserva selección.
Payload comprobado: [{ package_kind: warehouse_receipt_cn, package_id: B, boxes_shipped: 2, split_reason: cliente_pidio_esperar, split_reason_text: null }]. Los IDs/ruta/camión/chofer y el resultado son ficticios, sin escrituras.
PASÓ tipos focales de los seis archivos de ambos módulos con TypeScript 5.9.3, extends real, aliases y referencias Next reales, noEmit/incremental=false: exit 0, cero diagnósticos. PASÓ ESLint focal: cero errores/advertencias. La última modificación posterior solo agrega aserciones de motivos; no cambia APIs ni producto.
PASÓ docs:check, gobernanza canónica y diff --check. Acciones/page CN y Despacho tienen diff vacío. No se debilitan validación ni guards del servidor.
Evidencia y recibo sin operaciones reales: %LOCALAPPDATA%/DTD-rebrand-evidencia/0688-acciones-lote/cn-despacho-real-bb6db054b/recibo.json, cn-antes.log, despacho-antes.log, final.log, tipos-final.log, lint.log y tsconfig.json. Los tests versionados son el banco reproducible; el recibo resume aserciones verificadas.
Se usó junction de dependencias preexistentes, sin instalación ni .env ni secretos/lockfile. Vitest 4.1.12 con config repo de 20 s, pool forks, un worker, serial; advertencia ESM/CommonJS futura sin ocultar.
NO EJECUTADO: navegador/Next/servidores, verify/build o suite general, matriz RBAC completa, DB/impresora/servicios reales, producción. Permisos de CN se prueban por capabilities y bloqueos; Despacho recibe denegación simulada de su acción, no acredita matriz RBAC. Acciones ya enviadas antes de un refresh no se revierten por este ajuste; se impiden acciones posteriores sobre ocultos.

## COMMITS
CN separado: 411c5ca2c847279e6d9d09d17b8aaf6497be8136; ver .agents/handoffs/task_0a2b5d643c66-cn.md.
Este commit posterior contiene exclusivamente Despacho, su prueba, adenda y handoff; SHA exacto en worker_done y git log -1 de la rama.

## PR / BRANCH
Solo commits locales; sin push/PR/merge/deploy. Base del integrador fija; cierre QR 327bb57f2 se revisa aparte y no se incorporó aquí.

## PENDIENTES DE ESTA TAREA
Ninguno de la corrección focal CN/Despacho. Director conserva revisión, integración y gates generales. No es aceptación global de las barras de lote de SDD-0688.

## FUERA DE ALCANCE DETECTADO
Ninguna reparación ajena incorporada. Copy singular heredado del panel/barra y layout no se rediseñan. dtd-cerebro pull --ff-only falló por divergencia, sin alterar historia.

## HANDOFF AL DIRECTOR
R2 por integridad de acción; TBL-01 cumplimiento focal por identidad/cantidad; A11Y-01 nombres de controles de selección. UI-check advisory por diff: no se agregan estilos/anchos ni componentes, solo nombres accesibles y conjunto actual; React DOM acredita este delta de comportamiento sin consumo de navegador autorizado. Matriz visual global no verificada.
Impacto documental: adendas separadas SDD-0688 y handoffs por módulo; SDD-0029 sin cambio de negocio. No se promueve componente compartido ni regla nueva.
Ventana confirmada por Dirección: composición → QA color → CN/Despacho. Relevo físico recibido msg_a7cdb3335f3d y entregado al banco decimal por hilo válido msg_f511700c06bf, salida msg_ba724b95d6a7; no quedan pruebas, navegador, servidores o instalaciones propios. Luego solo scripts documentales livianos y commits. Claim liberado al terminar.