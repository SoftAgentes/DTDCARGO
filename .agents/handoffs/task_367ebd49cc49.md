# task_367ebd49cc49 · Ciclo de vida externo: identidad y clasificación

## OBJETIVO ORIGINAL

Reparar solo el escenario de ciclo de vida y diagnóstico del observador sintético, preservando paquete y dos intentos de task_20119de32f59. Una tanda serial de hasta60s; no repetir ordinales/barridos si sus fuentes son idénticas. Sin conectar reaper a verify ni modificar producto/tests/scripts/config/pool/límites/lock/baseline.

Base10cbc0f09979c0e13a57cc17dad46deda82599c6; hijo Orca rebrand-observador-ciclo-identidad; rama SoftAgentes/rebrand-observador-ciclo-identidad. Owner/sesión b56d38bb-b014-407d-9e63-d3922830fd68; Dispatch ctx_5af4cd6b114b. Guard/claim previos a escritura. Allowlist efectiva:solo este handoff; paquete y evidencias externos.

## COMPLETADO

Paquete derivado en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_367ebd49cc49/`, README y fuentes reproducibles con hashes. `procedencia-inicial.json` y `procedencia-final.json` acreditan39/39 artefactos originales intactos. Los preloads original y ampliado permanecen idénticos; fixtures previos archivados en regresion-no-ejecutada, sin ejecutarlos. No se sobrescriben intentos anteriores.

Nuevos supervisor-ciclo.py y fixtures parent-ciclo/worker-ciclo:READY explícito,registro de creaciónWindows,parentPID yconsulta alive-matching antes de permitir salida delpadre. Vida propia acotada4s delhijo/6s delpadre;watchdog60s delsupervisor. Sin detached,unref,Job oentorno para forzar supervivencia.

El diagnóstico conserva porconsulta opened,winError,timesOk,exitOk,creationTicks,exitCode,WaitForSingleObject,fuente dehandle yestado interpretado. Distingue acceso fallido,ausente,terminado,desconocido eidentidad distinta. Una creación distinta puede serPID reutilizado oentrada equivocada;no se afirma reutilización real sin evidencia. Solo alive-matching acredita vida. Se retieneHANDLE de la instancia registrada para consultar después de salir elpadre.

Clasificación automática capture-incomplete cuando termina elpadre yno existe child-close,independiente de decidir cleanup. Siempre applicationResult=UNKNOWN. La limpieza valida propiedad,creación yvida sobre el MISMO HANDLE con el que termina;desconocido/acceso fallido/ausente/identidad distinta no se limpian.

## VALIDACIÓN

PASÓ:29/29 controles observados en una sola tanda728,224ms,bajo60000ms. Run ciclo-20261126T145120Z-b95a32. No hubo error ni otro intento. `controles.md/json` vincula resultado/UTC/tiempo ytipo de evidencia porcontrol.

-Regresión estricta:cierre0 normal yninguna clasificación incompleta. Preload propagado alfork porNODE_OPTIONS con rutas /;identidadSO acreditada antes desalir padre.
-Cinco ramas diagnósticas delclasificador con hechos ficticios puros:acceso fallido,ausente,desconocido,terminado eidentidad distinta. No se provocó acceso denegado real ni reutilización real dePID.
-Captura incompleta AUTOMÁTICA delpadre27492/hijo3344,creación134401782808791519,sinchild-close;no fue una reconstrucción documental como en el paquete anterior.
-Consulta delHANDLE retenido después desalir padre:hijo3344 terminated,wait0,exitCode0,creación coincidente. No hubo cierre delobservador ni se conoce actor/causa;resultado delcontrato permaneceUNKNOWN. La duración46,4628ms es child-start→process-exit delpadre,NO vida total delhijo.
-Árbol ficticio vivo alterno:creación errónea rechazada,hijo44108 sigue vivo;ajeno50784 con creación correcta rechazado porfuera deárbol ysigue vivo;positivo termina44108 sobre mismoHANDLE,yelpadre aún vivo recibechild-close ysale0.
-Ajeno50784 confirmado alive-matching DESPUÉS delpositivo yANTES de disposición separada;solo entonces disposición final validó su creación porHANDLE ylo terminó. Ningún proceso delusuario intervenido.
-Logs sin rutas privadas,args/env;0procesos vivos conidentidad coincidente y0estados desconocidos al cierre;lectura física posterior dePIDs registrados confirma ausencia. Gitdiff/alcance selectivo al cierre.

PENDIENTE_NO_REPRODUCIDO:padre terminado conhijo todavía vivo. Elfixture tenía vida acreditada antes desalir padre,pero después elSO lo mostró terminado. Se conserva pendiente,sin cambiar entorno,relajar aserciones oatribuir causa aIPC,Job Object,OOM oantivirus. El encargo permitía probar propiedad conárbol vivo en ese caso;se hizo ylos negativos/positivo quedaron acreditados porseparado. Paquete continúa HOLD,NO aprobado para captura real.

NO EJECUTADO:matrices ordinales/barridos(no cambiaron suspreloads),otra tanda,verify,bancos reales,Vitest,Bash,scripts de despliegue,DB,Docker,red,servicios,instalaciones oconfig deproveedor. Python3.14.7 ypsutil7.2.2 existentes;sin dependencias delrepo agregadas.

## COMMITS

Commit documental selectivo de este handoff sobre10cbc0f09. SHA exacto ymanifiesto externos en recibo-final.json/SHA256.json al cierre;sin autorreferencia enGit. Producto/tests/scripts/spec/config/lock/baseline intactos.

## PR / BRANCH

Solo rama local SoftAgentes/rebrand-observador-ciclo-identidad. Sin push,PR,main opublicación. Hijo y rama conservados;claim liberado trascommit ycomprobaciones.

## PENDIENTES DE ESTA TAREA

Entrega de reparación/diagnóstico completada con el escenario no reproducido explícito;relectura técnica independiente pendiente. No queda autorización de otra tanda. Antes de cualquier captura real,faltan revisión delpuente a supervisor propietario real yaceptación de alcance. No declarar30/30 ni cerrarHOLD.

## FUERA DE ALCANCE DETECTADO

ElpreloadNode no mide subcasos internoscr/va/rb/dp deBash. Esa resolución requiere otra técnica revisada,sin xtrace/argv;no se implementa aquí. Ordinales ficticios no acreditan selección delcasoKommo real;contadores process-wide no delimitan automáticamente una invocaciónVitest. La observación nativa deeste fixture no explica eltimeout delverify322 ni autoriza cambios de pool/límites/runner.

## HANDOFF AL DIRECTOR

Revisar README,controles ydiario delrun único. Separar clasificación incompleta automática,estadoSO yresultado desconocido de la aplicación;separar decisión de limpieza ysu prueba porHANDLE. Los dos intentos y39artefactos originales permanecen intactos;las evidencias nuevas no sustituyen sus resultados.

Recursos propios cerrados:finally ydisposición separada terminaron fixtures;handles se cerraron trasconsultas finales;0vivos coincidentes/0desconocidos. Sin servidor/navegador iniciado ni procesos en segundo plano. Entrega para revisión,conHOLD conservado ysin publicación.
