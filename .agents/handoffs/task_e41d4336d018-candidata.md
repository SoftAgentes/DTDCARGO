# Candidata posterior al banco visual

Base evidencia 01b247e26, padre aprobado f2f197879. Rama hija SoftAgentes/rebrand-0688-costing-agentes-reflujo; owner c49749fb-48cf-4982-b238-3c69f70ce693. Autorización Director msg_71102aa2b72a. Sin cargas pesadas/navegador durante las ventanas del integrador, relevo enviado msg_c50a770d9c4c.

CANDIDATA PREPARADA, NO VALIDADA EN RUNTIME:
- CostingClient header permite wrap del grupo de moneda/acciones; Overview limita la mínima columna al ancho disponible; raíz/Card locales min-width:0.
- Tablas de ranking, ruta, contenedores, templates y forecast tienen región nombrada tabIndex=0 y scroll horizontal local con wrapper de ancho intrínseco. Conserva columnas, valores y controles, sin overflow global oculto ni cambios al formateador.
- Editor tiene container query local en su formulario: resumen/campos apilados bajo 480px disponibles; resumen puede envolver todas las cifras, sin tocar inputs/acciones/precisiones. El shell de diálogo global y su hook permanecen intactos.
- Costing captura el elemento activo antes de abrir el editor (antes de deshabilitar ActionButton). Cuando editor pasa a null, timer de un turno restaura al disparador conectado después de cleanup del drawer. Se cubren apertura del header y botón de ranking. No se cambia el pending/guardado ni el cierre canónico.
- KPI Agentes usa auto-fit con mínimo acotado al contenedor y permite envolver valores, preservando las cuatro columnas cuando hay ancho suficiente. RunsTable/modal se conserva como control sin cambios.

Pruebas nuevas preparadas CostingClient.reflow.test.tsx: foco header/ranking al Escape con acciones mockeadas pero diálogo real; regiones nombradas/foco y monto completo. NO EJECUTADAS aún por ventana reservada; tampoco tsc/ESLint/Vitest/build ni navegador de candidata. Sí se comprueba sintaxis por transpileModule aislado y diff --check (no equivale a tipos/resolución ni layout).

Pendiente: repetir matriz real desde este hijo, viewport/ancestros/última columna/teclado, control modal Agentes y caso dark390 de retorno de foco faltante en evidencia anterior. Zoom nativo pendiente de método compatible, según msg_71102aa2b72a. Luego focales seriales y revisión independiente; no declarar aprobado por preparación.

BCV debe quedar en commit posterior separado con fmtNumeroPantalla(rate), sin redondear la tasa ni alterar FX/exportes; su lectura literal previa conservaba la precisión del Number, así que se conserva la llamada sin opciones. Se agregará regresión de etiqueta, y las pruebas esperarán turno.


CORTES LOCALES: evidencia 01b247e26; candidata de reflujo/foco 4bbfcb7d6; etiqueta BCV en commit posterior. El arreglo BCV usa fmtNumeroPantalla(rate) sin cambiar el valor que consume money/resolveDisplayRate. Regresión preparada 1234.56789 -> Moneda · BCV 1.234,56789; sin toFixed ni cambio de fuente. No se ejecuta aún por turno reservado. Diff --check y transpilación sintáctica sí se revisan; no sustituyen focales/tipos/browser.


## Cierre de la ventana autorizada (2026-11-25)

OBJETIVO ORIGINAL: verificar el banco de componentes reales y corregir reflujo/foco de Costing y Agentes en hijo propio, preservando montos, acciones y contratos. El historial de PREPARADA anterior describe el estado previo; este cierre lo sustituye como estado vigente.

COMPLETADO: candidata de producto 4bbfcb7d6 (reflujo/foco) y 025563b85 (BCV separado). Banco tras relevo fisico msg_0850f9c43b8b: 96 estados, apariencias light/dark y viewport 320/390/1440, siete vistas de Costing mas condiciones parcial/cero y Agentes large/micro/null. documentWidth nunca supera viewport; cero recortes duros de cifras al distinguir los ancestros con scroll intencional. Las 48 comprobaciones de ultima columna son alcanzables; regiones de Costing nombradas y tabIndex=0. Texto visible comparado 96/96 igual al anterior salvo etiqueta BCV autorizada y valor sintetico de tasa del fixture. Inputs canonicos permanecen iguales.

Teclado: 12 recorridos nativos Enter/Tab/Shift+Tab/Escape, editor Costing y modal Agentes como control, ambas apariencias y tres anchos: todos cierran y devuelven foco al disparador. La prueba focal tambien cubre el disparador de ranking y del header. El primer intento focal dio 46/47 por cerrar mientras seguia pendiente la apertura asincrona; el test ahora espera que termine la transicion real antes de Escape, sin modificar producto. Corrida final: 47/47, cinco archivos, exit0.

Fixture: importa componentes, CSS Studio, tokens y fuentes locales Sora/Nunito Sans/JetBrains Mono. Sustituye autenticacion, shell de sesion, next/navigation, enlaces, servidor de acciones y fuentes metricas por datos sinteticos; bloquea acciones y trafico externo. No acredita una sesion autenticada, acciones persistidas ni servicios reales. Se incorporo el bloque @theme exacto de app/globals.css, ausente en la primera carga del banco: el margen negativo estaba en DOM pero perdia contraste por token faltante. Se repitieron las seis condiciones del editor con el token real: -$122.222.222,00 visible, rgb(246,146,154), JetBrains Mono; capturas reemplazadas e interacciones guardadas en editor-shared-theme.json. La matriz anterior sigue siendo evidencia de dimensiones/texto, no del color corregido del editor.

BCV: 12 casos en ambas apariencias a 320/1440 con tasas 36.45123456, 1234.56789 y 0.12345678; lectura 36,45123456 / 1.234,56789 / 0,12345678 y monto VES esperado presentes, props intactas. fmtNumeroPantalla(rate) conserva precision de lectura por defecto, sin redondeo a dos decimales ni cambio de tasa, computo o exportacion. El parametro rate pertenece solo al fixture. Intento inicial de comparacion tuvo '?' en el literal del script por encoding de PowerShell; corregido con TextDecoder UTF-8 y String.fromCharCode(183), luego 12/12. No fue fallo del producto.

VALIDACION: Vitest focal PASO 47/47 exit0; tsc focal PASO exit0 con tsconfig archivado en evidencia; ESLint focal PASO exit0; node --check y git diff --check PASO. pnpm exec intento reinstalar dependencias por chequeo de pnpm11 y aborto ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY antes de pruebas; se uso el Vitest instalado directamente, sin aceptar purga ni editar lock. No verify global ni build adicional en esta ventana: autorizada solo verificacion focal serial de candidata tras build/paridad del conjunto. No push, datos reales ni produccion.

EVIDENCIA LOCAL: %LOCALAPPDATA%/DTD-rebrand-evidencia/costing-agentes-candidata-025563b85/: resumen.json, matriz.json, comparacion.json, interacciones.json, editor-shared-theme.json, tasas.json, scripts reproducibles y PNG light/dark en movil/escritorio. El intento de encoding esta marcado separado. Evidencia base: costing-agentes-task_e41d4336d018. Selectores: [role=region][aria-label] para tablas de Costing; [role=dialog] y sus campos/resumen; AgentKpisRow grid y tr[tabindex] para abrir modal. Los JSON guardan todos los ancestros/rectangulos y estados de foco.

PENDIENTES DE ESTA TAREA: zoom NATIVO 200% NO DISPONIBLE mediante CDP: Input could not be routed directly to the browser page, so it was not sent. Se mantiene pendiente un metodo compatible, conforme a msg_71102aa2b72a y msg_40aad3af21ee; no se sustituye por CSS zoom ni se declara aprobado. Revision independiente e integracion corresponden al Director.

FUERA DE ALCANCE DETECTADO: no nuevos defectos de fuente/canonicos. No se tocaron Reportes ni fuentes de metricas. No hay cambios de API compartida.

HANDOFF AL DIRECTOR: navegador propio cerrado; servidor detenido; puerto3091 sin listener; focal terminado sin procesos propios pendientes. Relevo fisico a Back ctx_5c6de83844c2 msg_8c336a2442d3 y aviso al Director msg_dd61b87ae124. Sin mas navegador/pruebas durante su turno. Impacto documental: este handoff y evidencia local; SDD-0688/0687 mantienen allowlists previas, sin marcar done por el limite de zoom. Rama local SoftAgentes/rebrand-0688-costing-agentes-reflujo; commit final de banco/test se entrega al cerrar, sin publicacion.

Gobernanza focal: R2, A11Y-01 v1.1 cumplimiento observado para foco/reflow/tablas; zoom200 pendiente, sin declarar conformidad total. VIS-02 v1.0 cumplimiento focal de fuentes reales; NUM-01 v1.2 cumplimiento de lectura BCV sin alterar precision, campos/canonicos no aplican a este ultimo diff de banco. validate-governance.mjs FALLO exit1: policy-registry.json esta desactualizado en plugin0.1.2; no se regenera ni se modifica el plugin por este encargo, siguiente gate Director/integrador. No constituye aprobacion independiente.
