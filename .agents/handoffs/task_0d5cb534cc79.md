# task_0d5cb534cc79 - Admin F3

Owner b0422864-7077-40fc-a28a-deb7bda0efdd, hijo admin-paneles-0688, base ab49993d8200c97b9eb706ae56526e9ca3ec7dfe, claim propio. SDD-0688 F3. Sin push, DB, APIs compartidas ni servicios reales.

Denominador diez instancias en diez propietarios directos; diez formularios, nueve pies propios y un DrawerFooter existente. No formularios delegados.

| Panel / allowlist productiva exacta | Ancho previo | Tamano propuesto / contenido | Estados / propietario de accion |
|---|---|---|---|
| `app/studio/(app)/admin/_components/BankAccountDrawer.tsx` | {560} | sm: Cuatro controles de cuenta, sin tabla | crear/editar, pendiente/error/exito; saveBankAccountAction,deleteBankAccountAction |
| `app/studio/(app)/admin/_components/CalendarEventDrawer.tsx` | {560} | md: Fechas y pais/tipo en filas; nota | crear/editar, pendiente/error/exito; saveCalendarEventAction,deleteCalendarEventAction |
| `app/studio/(app)/admin/_components/OfficeDrawer.tsx` | {560} | sm: Pais, nombre y direccion | crear/editar, pendiente/error/exito; saveOfficeAction,deleteOfficeAction |
| `app/studio/(app)/admin/_components/WebhookDrawer.tsx` | {580} | md: URL y seleccion de eventos | crear/editar, pendiente/error/exito; saveWebhookAction,deleteWebhookAction |
| `app/studio/(app)/admin/_components/calculator/BulkPriceDrawer.tsx` | {640} | lg: Tabla comparativa lote y dos importes | crear/editar, pendiente/error/exito; bulkUpdateTariffPricesAction |
| `app/studio/(app)/admin/_components/calculator/CityDrawer.tsx` | {480} | md: Identidad y confirmacion destructiva en linea | crear/editar, pendiente/error/exito; action |
| `app/studio/(app)/admin/_components/calculator/TariffDrawer.tsx` | {520} | md: Ciudad, importes y vigencia | crear/editar, pendiente/error/exito; saveTariffAction |
| `app/studio/(app)/admin/agentes/_components/InstallSkillDrawer.tsx` | {560} | md: Modelo, presupuesto y requisitos de skill | crear/editar, pendiente/error/exito; installSkillAction |
| `app/studio/(app)/admin/rutas/_components/CityDrawer.tsx` | {600} | md: Cascada geografica y radio | crear/editar, pendiente/error/exito; action,softDeleteCityAction |
| `app/studio/(app)/admin/rutas/_components/RouteDrawer.tsx` | {680} | lg: Origen/destino e intermedias editables | crear/editar, pendiente/error/exito; action,softDeleteRouteAction |

En Calculadora CityDrawer conserva borrar/confirmar en linea; Rutas CityDrawer conserva cascada y ConfirmDialog. Bank/Calendar/Office/Webhook conservan ConfirmDialog y pending combinado. Route conserva intermedias, borrado y ConfirmDialog. Tariff incluye sinCiudades; Bulk hayCambio, tabla, aviso/error y cierre onDone; Install conserva requisitos/modelo/presupuesto y su pie existente. Acciones y validadores no se editan; permisos permanecen en consumidores/acciones.

Cada pie nuevo usa DrawerFooter.primaryAction con el boton submit original (texto, disabled, form y atributos) y destructiveAction con el bloque destructivo original. Cancelar y pending iguales. Tres onSubmit manuales de Calculadora capturan tambien SubmitEvent.submitter mediante FormData(form,submitter); no cambian guardas ni nombres de campos/payload validos actuales. Anchos limitados a tokens520/640/760, sin cuarto ancho.

Allowlist adicional exacta previa:
- `app/studio/(app)/admin/_components/__tests__/paneles-f3.test.tsx`
- `scripts/admin-paneles-fixture.mjs`
- `scripts/fixtures/admin-paneles.tsx`
- `scripts/fixtures/admin-paneles-datos.ts`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_0d5cb534cc79.md`

Preparacion estatica; focal despues de QA entorno ctx_91f939332ac1, browser despues de Back hover ctx_35556a8a299d. Reutilizar patron Nomina solo banco/dobles y pie, sin cambiar su helper global que no recoge submitter. Cobertura, contraejemplos, SHA y recibos al cerrar; revision independiente pendiente.

Hallazgo del foco: Calendario restablece country CN a VE tras error en base y primer parche; React19 resetea select. Se aplica patron Nomina preventDefault/startTransition a siete forms que conservan action para SSR, capturando submitter y solo guard pending. No se agrega canSubmit a Enter ni se altera validacion nativa; los tres forms manuales mantienen su handler. Sin ampliar allowlist ni APIs compartidas.

## Foco local previo al navegador

PASO41/41 pruebas en una suite serial, maxWorkers=1 y --no-file-parallelism, exit0; tipos focales y ESLint14 archivos exit0 sin avisos. Diez casos de tamano/form, diez de submitter/payload/pending/error sin perder campos, diez de envio sin submitter/exito, diez crear/cancelar sin envio y uno confirma ambos CityDrawer por ruta. Envio implicito en DOM es SubmitEvent sin submitter: Enter real sigue pendiente de navegador.

Baseline original:8/31 favorables,23 contraejemplos negativos (no23 bugs independientes) con fuentes reales originales y mismos dobles; restauracion en finally. Primera version corregida30/31: country de Calendario se reinicia tras error; resuelto sin tocar validadores. Siete forms action ahora conservan action para SSR y hacen dispatch manual, como Nomina, capturando submitter; tres handlers previos conservan guardas y agregan submitter. Segunda corrida accidental repetida tras SyntaxError del script de edicion mantuvo30/31; no se oculta. Tipos detectaron props incompletas de fixtures, WEBHOOK_EVENTS objeto frente a string y option exact de Testing Library; corregidos con contratos reales, sin declaraciones inventadas.

Turno recibido por msg_0b0328ae3337; cierre fisico cedido a Gastos moviles msg_8f347147e404, Direccion msg_f136ae11a028 y composicion msg_ecfd64f73b8c. No procesos de pruebas/tipos/lint propios activos despues de ceder. Browser pendiente despues de Back hover; luego relevo botones shell ctx_7bfd11897cfc segun su confirmacion.

UI-CHECK estatico: sin tokens/colores/fuentes nuevos; DrawerFooter y tamanos canonical reutilizados. Sin cambios a APIs compartidas, acciones, campos ni permisos. Medicion visual y teclado real pendientes; no se declara ausencia de clipping antes de observarlo. Recibo parcial LOCALAPPDATA/DTD-rebrand-evidencia/task_0d5cb534cc79/recibo-focal.json.

Ampliacion exacta previa por evidencia visual: `app/studio/(app)/admin/_components/CalendarEventDrawer.module.css`, solo grupo de dos fechas que rebasa a320px en antes y despues inicial (cal-end). Se apilan a viewport estrecho con breakpoint540 ya usado por paneles del sistema; sin cambiar tipo de fecha, props, valores ni payload.

Ampliacion previa por medida: `app/studio/(app)/admin/rutas/_components/RouteDrawer.module.css`, solo grupo Hub/Ciudad origen. El CityPicker con etiqueta larga rebasa a320px en ambas versiones iniciales; se apila localmente y min-width0, sin editar CityPicker compartido ni selecciones/valores.

## OBJETIVO ORIGINAL

SDD-0688 F3 de las diez instancias Admin del inventario ab49993d8: tamano segun contenido y DrawerFooter por formulario, preservando contratos y estados. Hijo aislado, sin push/servicios reales/APIs compartidas.

## COMPLETADO

10/10 instancias con tamano y DrawerFooter; 2sm,6md,2lg. Ambos CityDrawer conservan identidad por ruta. Nueve pies migrados; InstallSkill conserva el suyo. Botones principales originales via primaryAction, asociaciones de form y submitter preservadas; acciones destructivas originales via destructiveAction. Siete forms conservan action y usan captura manual para evitar reset React19 tras error, con FormData(form,submitter); tres formas manuales originales agregan submitter. Se mantienen guardas pending/disabled, Enter nativo y validacion HTML, sin agregar guardas canSubmit a envio implicito ni modificar validadores/payload.

Calendario agrupa sus fechas en columna en viewport estrecho; Ruta apila Hub/Ciudad origen y min-width0 para etiquetas extensas. Cambios solo locales, dos CSS modules; sin modificar CityPicker ni otras APIs compartidas.

## VALIDACION DE NAVEGADOR

Banco real de componentes sobre Vite local con acciones exclusivamente en memoria, envFile:false y bloqueo de modulos servidor inesperados; Orca browser, una pestana propia, sin Chromium autonomo. Datos sinteticos. Capturas y metricas en LOCALAPPDATA/DTD-rebrand-evidencia/task_0d5cb534cc79/.

20 observaciones ANTES (10paneles x1440x900/320x700):7 con controles fuera del panel. 20 DESPUES iniciales: pies contenidos, pero cal-end y CityPicker origen aun rebasaban. Cuatro suplementos de esos dos paneles x2viewports confirman correccion. `browser-final.json` combina solo sus filas finales (mantiene archivos originales para auditoria):20/20 sin controles recortados, sin overflow del panel ni pagina; los anchos de escritorio son520/640/760 segun inventario. Tablas conservan scroll propio.

Interaccion real a320px:9/9 paneles de texto envian una sola accion con Enter; payload coincide con FormData previo, error mantiene todos los campos, foco queda dentro del panel y Escape cierra/restaura foco al disparador. Lote preserva Enter de NumericInput como confirmacion local (cero acciones), luego Enter sobre Aplicar envia una sola accion:12ids ycostUsdCbm20.5, venta vacia intacta. Su error mantiene foco/pie dentro y una segunda activacion valida cierra/restaura foco. Ultima fila y columna del lote alcanzadas con scroll local (12filas). Confirmacion en linea CityDrawer Calculadora medida a1440/320 sin recortes; ConfirmDialog de Rutas conservado en DOM. `interaccion-browser.json` y `suplemento-interaccion.json` distinguen esos contratos, no afirman que Enter en NumericInput envie.

Incidencias del banco: primer intento de click CLI sin comillas en @e2 fue rechazado por PowerShell, se corrigio; selector de eval con comillas anidadas fallo y se paso a argv estructurado con Python; primera prueba de restauracion de foco abria con click programatico sin enfocar disparador, se corrigio precondicion y se repitio la matriz. No se atribuyen estos fallos al producto. Las medidas de dos reflujos se conservan antes de corregirlos.

## VALIDACION FINAL

PASO41/41 DOM serial tras cambios CSS, exit0, maxWorkers1 y no-file-parallelism,5.68s. Tipos focales exit0; ESLint14 archivos exit0 sin avisos; diff --check PASO. CSS compilados y observados en Vite/Orca. No segundo verify ni build global. Revisiones estaticas UI-CHECK: tokens, pies y tamanos del sistema; sin colores/fuentes nuevos, sin APIs compartidas nuevas.

## CESIONES Y CIERRE FISICO

Browser recibido tras suplemento Costing msg_e0fed8b1640e. Pestana propia16faeef6-9539-454a-ad3b-3aa43eefe9be cerrada; servidores propios detenidos, puertos22245/13052 libres. No se terminan procesos globales de Orca/usuario. RAM libre6.47GiB medida al cierre. Relevo a Botones msg_f06e60c6c543 y Direccion msg_0709bf5e7971.

Margen ligero Tracking autorizado por Direccion y coordinado en msg_7391e0a11a21; cierre de Tracking msg_8da6aba39f99. Despacho concedio pausa expresa msg_45bff437202b/msg_d3a9bed6582c; solo entonces se hizo cierre CSS. Devolucion fisica a Despacho msg_7199320244ae y Direccion msg_307aa3e2df7a. Sin mas procesos propios de browser/servidor/pruebas/tipos/lint despues de estas cesiones.

## COMMITS / PR / BRANCH

Rama SoftAgentes/admin-paneles-0688, commit local y SHA exacto en recibo final. Sin push/PR/merge/publicacion. Claim liberado al terminar escritura; arbol limpio.

## PENDIENTES DE ESTA TAREA

Revision independiente del SHA. No verificacion de autenticacion/permisos reales, DB, SSR completo de Next, servicios, lectores de pantalla, zoom200%, temas oscuros o toda variante de ConfirmDialog. Crear/cancelar cubierto en DOM para diez paneles; geometria y teclado reales corresponden a edicion con datos sinteticos. Focus trap global no se modifica; se mide contencion tras error y restauracion con Escape, no toda secuencia Tab. No se afirma aceptacion humana ni cierre global de SDD-0688.

## FUERA DE ALCANCE DETECTADO

Reset React19 de Calendario se reprodujo en baseline y se corrigio dentro del contrato de borrador de esta tarea. Resto de logica de credenciales/pagos/datos no tocado. Pull de dtd-cerebro --ff-only fallo por divergencia; no se altera su historia. Sin nuevo conocimiento general distinto del patron Nomina ya existente que agregar al buzon.

## HANDOFF AL DIRECTOR

Revisar el SHA exacto con recibo final y los artefactos locales. Documentacion actualizada: adenda SDD-0688 y este handoff; fuente de estado commit/recibo, no las primeras estimaciones de la conversacion. No autoriza merge/deploy.
