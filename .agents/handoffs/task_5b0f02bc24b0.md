# SDD-0688 · corrección focal de la esquina del cierre superior

## OBJETIVO ORIGINAL

Task task_5b0f02bc24b0 / dispatch ctx_066e8b4d5797; sesión d2e54bee-4faa-46c7-9de7-7cb9898f8026, Director14b98827-b1e5-41f3-aee0-c72c837f96fc. Worktree f9-sidebar-nav-minimo-0688, rama SoftAgentes/f9-sidebar-nav-minimo-0688. Base exactaaa49dca9a4960c632e9ebf4642be9b7a75f4ace9, producto66273b92/documental f963324a según encargo. Guard y claim task_5b0f02bc24b0 propios con árbol limpio, único escritor, sin subagentes.

Aplicar exclusivamente `.mobileControl:focus-visible { border-radius: 0; }`, conservando outline/color/grosor/offset, appearance nativa, semántica, objetivos44 y retorno. Allowlist exacta: StudioSidebar.module.css, adenda spec SDD-0688 y este handoff. Sin tokens/globales/JS, catálogo, cuotas, baseline o autoridad modificados.

## COMPLETADO

**Corrección focal implementada y primer toque recuperado en los dos casos. No aceptación integral:** la comprobación también conserva un fallo preexistente de contraste del disparador al retornar (1,04:1 en base y candidato). El parche permanece en la única declaración autorizada; no se arregla ese otro control ni se debilita el umbral3:1. Scanner informa una alta nueva, no una baja: operativo90/0/2→91/0/2.

Expediente `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_5b0f02bc24b0/`: prepare/build/make-run/run/contrast.py/analyze/scanner/checks/finish-docs, base.html archivado, candidato compilado/manifest/inputs, pipeline.json, preflight.json, resultado.json, analysis.json,22 capturas, contraste.json, recibos de scanner/checks y coordinación/cierre. Reproducción desde base limpia: prepare aplica la adenda/única regla, compila; make-run genera instrumento; run abre el único banco, contrast.py lee capturas y analyze coteja. No volver a ejecutar prepare sobre cabeza final porque exige base limpia sin esa regla.

### Ventana y custodia

Antes del navegador se solicitó reserva mediante msg_99c210e766b5. RUN indicó coordinador detenido sin respuesta y ordenó decidir; se eligió iniciar únicamente con preflight inmediato de cero conflictos, abortando ante otro banco/Chromium automatizado. preflight.json confirmó otherBanks=[] y otherBrowsers=[], memoria libre7.044.252KiB a2026-11-27T13:00:26.424Z. Durante la ejecución llegó msg_3c01b00678ec: ventana exclusiva concedida, censo cero y único dispatch activo; Dirección dejó otros bancos en espera hasta worker_done. No se atribuye reserva respondida antes del arranque; se informa la decisión autónoma y confirmación posterior. Sin reinicio ni segunda tanda; coordinación.md conserva secuencia y elección.

Verificadas14 huellas del diagnóstico aa49, HTML base archivado SHA256 ea1bf0a0e75e3bc07e49b7f2f91a5f3462ca67f598f75e7c3926912780bef191 y4054 inputs previos contra fuentes actuales antes del parche. Candidato compilado desde el archivo CSS **versionado y modificado en este worktree**, no override runtime. CSS final esperado SHA2566e12651e18fd673b11ce458893fc37252a479c65e4022b68036d38d897fdde2e, vinculado con76 inputs del bundle cotejados contra Git salvo esa única adición exacta. JavaScript/fixtures conservados; clase mobileControl tiene un único consumidor TSX en línea700, el cierre superior.

Globals recompilados con PostCSS8.5.23/Tailwind4.3.5/proveedor hermano rebrand-qa-gate-reparado en lectura: outputdf056b536fe795fcf20383b6cced53e991afe5b0c41ad23fc3779a8c3d8ad120 idéntico al previo. Tres locks iguales faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d. Sin instalación/red/servidor/DB. Fuentes locales cargadas mediante fonts.ready y fallback chino del sistema. Sidebar/Topbar/host de ficha reales y dobles existentes Next/Wiring/servicios, datos ficticios, sin WiringProvider completo ni auth/SSR.

### Banco físico sin override

Un Chromium159.0.8154.6 serial, hasTouch/isMobile=true, DPR1, reduced-motion. Base archivada y candidato físico en320×740 ES compacta y390×400 ZH ultra; mismo grupo Operación, role admin y query de ficha. Ningún style diagnóstico se aplicó: Cerrar superior tiene atributo style=null en medidas naturales y de teclado. CSSOM/CDP registra radio de autor del nuevo selector solo en candidato.

| Caso | Base primer toque(318,43) | Candidato primer toque | Malla base→candidato |
|---|---|---|---|
|320 ES|ASIDE, touch confiable, no cierra|BUTTON enfocado, touch confiable, cierra|18/19→19/19|
|390 ZH|ASIDE, touch confiable, no cierra|BUTTON enfocado, touch confiable, cierra|18/19→19/19|

Tras el primer cierre candidato: focus retorna a mobileTrigger, :focus-visible=true y body overflow vacío; capturas retorno-touch registran ese estado exacto. Radio superior5→0 tanto con foco natural como teclado. Caja319×44, clip rectangular, appearance:button, outline blanco2px sólido/offset-2 y demás propiedades usadas conservan paridad. Disparador mantiene radio5, cierre inferior radio7 y sus contornos/cajas idénticos entre variantes. Selector nuevo no incluye trigger/pie/grupos/hojas.

La malla previa de19 puntos contiene esquina derecha, reflejo y centro, con absolutos/relativos y elementsFromPoint.32 ensayos touch principales y4 mouse; todos confiables con pointerType esperado. Además4 cierres inferiores por touch confiable, también efectivos con retorno/liberación; aperturas preparatorias no se cuentan como ensayos. En candidato todos los ensayos superiores evaluados cierran, incluida esquina natural, teclado, reflejos/interiores, centro/franja y mouse. Base conserva su fallo de esquina; no se exige que una base roja pase como candidato.

Tab entra dentro del diálogo, Shift+Tab vuelve a Cerrar y conserva indicador, Escape libera modal y devuelve foco visible a trigger; Enter sobre Cerrar también cierra/restaura. No se repite una matriz modal exhaustiva. Caja de main/ficha/panel y scroll local/documental iguales en ambos pares: nav real conserva866px scrollHeight, client589 a320 y256 a390, extremos277/610. No scroll de fondo nuevo; cierre inferior conserva caja y comportamiento. Top no enfocado conserva radio0 en ambas variantes, verificando que el cambio queda condicionado al foco.

### Indicador, contraste y capturas

22 capturas con snapshots de rectángulo/clip/foco/colores. Indicador del cierre natural y de teclado, retorno touch/teclado, trigger enfocado y pie enfocado registrados. Se inspeccionaron visualmente candidate-320ES-cierre-foco-natural.png y candidate-320ES-retorno-touch.png: el primero muestra contorno rectangular blanco del cierre sobre navy; el segundo muestra el disparador blanco muy poco distinguible sobre fondo claro.

contrast.py usa biblioteca estándar (struct/zlib) para leer PNG8 RGB/RGBA **sin editar**. Coteja píxeles de ambos bordes del trazo en cuatro lados medios contra el color CSS del outline y vecinos observados a4px; calcula luminancia/contraste. La extensión externa del outline es0 (2px+offset-2), dentro de la intersección efectiva; los22 indicadores tienen trazo pintado en los cuatro lados muestreados y no corte geométrico. Esto no certifica todos los píxeles/esquinas ni percepción universal.

- **PASÓ cierre superior:**8 capturas base/candidato, contraste mínimo observado10,909648:1, outline blanco255/255/255 preservado, sólido2px/offset-2. Esquina candidata y foco visibles, no se recorta el trazo medido.
- **PASÓ pie conservado:**4 capturas, mínimo17,928727:1 y radio7px/contorno sin cambios.
- **NO PASÓ disparador/retorno, preexistente e idéntico:**10 capturas base/candidato, blanco contra vecino claro251/250/247 produce1,043781:1, inferior al mínimo3:1 de foco. Incluye retorno touch candidato. El trazo está pintado y geométricamente dentro, pero eso no equivale a contraste normativo. No se declara que este requisito integral pasó ni se altera el color/fondo del trigger, expresamente fuera de alcance.

contraste.json mantiene passed=false para el conjunto, analysis.json clasifica el fallo heredado; no se elimina esa medición para obtener verde. El retorno funcional/foco visible por pseudoestado sí está probado, su contraste es el límite separado. Requiere revisión/encargo independiente si Dirección decide corregirlo.

### Scanner por firma y SHA

Base exactaaa49: scanner canónico90 residuales/0 créditos/2 obligaciones PENDIENTE,5 sitios CSS. Para esa medición se repusieron temporalmente solo bytes base del CSS propio y se restauró candidato en finally, bajo claim, antes del banco. Recibo before-inventario.json conserva SHA fuente/scanner. Working del candidato físico:91/0/2,6 sitios CSS.

**Alta exclusiva610beba9fc6d0b4f9b5b90f3**: `.mobileControl:focus-visible|`, prop borderRadius, raw0, familia radio, clasificación cero, count1. Cero bajas, ninguna compensación/crédito/cuota. Baseline/scanner intactos. El recibo definitivo after-inventario/after-delta se ejecuta sobre la cabeza local final tras commit, con beforeHead aa49 y sourceSha idéntico al CSS compilado. Contador no se presenta como mejora del saldo F9: crece90→91 por la corrección autorizada.

Catálogo previo60/30 permanece histórico, sin revalidación ni presunción de vigencia tras el CSS. No sello, cuota, autoridad, crédito ni autorización de release.

### Gobernanza y alcance

Riesgo R2 del shell, revisión de Dirección sobre SHA siguiente. A11Y-01v1.1/BTN-01v1.3: recuperación del área receptora, semántica/objetivos44, teclado/foco/retorno y contraste del cierre pasan en casos focales; contraste del trigger no cumple3:1 y queda explícito. SGE-00v1.0: acción Cerrar mantiene resultado/contexto, no nueva primitiva/JS ni fricción; accesibilidad y estado visible tienen límite heredado identificado, sin conformidad global. Obligaciones financieras/datos/tenant no aplican a este único estilo y no se ensayaron servicios. No se eleva la propuesta anterior ni una excepción a regla general.

## VALIDACIÓN

PASÓ banco funcional de esquina, aislamiento del selector, paridad geométrica/scroll y de trigger/pie,36 toques CDP evaluados (32 superiores+4 pie),4 mouse, Tab/Shift+Tab/Escape/Enter y retorno; cero pageerror/HTTP externos. PASÓ diff --check, docs:check697 specs, cápsula29 políticas y componentes13 fuentes mediante hook externo del proveedor sin instalación. Focal CSS se prueba con el bundle físico, no con test que refleje una implementación.

FALLÓ contraste agregado por el trigger1,04:1 ya explicado. FALLÓ plugin derivado previo: `policy-registry.json está desactualizado`, recibo conservado, sin regenerar para aprobar. Warning previo esbuild Unexpected '=' de utilidad data-loading-shape preservado en globals idénticos. La primera sonda estática Python no encontró PIL; se usó lector PNG propio estándar, sin instalar. Primera comparación estática tras banco incluyó por error radio de Shift+Tab entre propiedades que debían ser idénticas; se corrigió la clasificación del delta previsto, exigiendo explícitamente5→0 y todas las demás propiedades iguales. No se cambió dato observado ni se repitió navegador; no se redujo umbral de contraste.

NO EJECUTADO verify global, instalación, servicios/DB, CI, auth/SSR, push/PR/main/publicación. CDP focal no acredita dispositivo físico, lector, otros motores, zoom nativo ni confirmación integral. Ningún test versionado ni otra regla modificada.

## COMMITS

Commit local selectivo de las tres rutas autorizadas. SHA final medido, blobs/hashes, scanner definitivo, checks/contraste y cierre físico en cierre.json/evidencia.sha256.json externos posteriores al commit. No rebase ni integración.

## PR / BRANCH

Sin PR ni push; rama propia indicada arriba. No main ni publicación; Dirección revisa antes de incorporar.

## PENDIENTES DE ESTA TAREA

Revisión de Dirección del SHA, alta F9 y validación parcial. Corrección local de esquina disponible; no aceptación integral por contraste heredado del retorno. Cualquier corrección de color/fondo/trigger necesita otro alcance, no se propone parche adicional aplicado aquí.

## FUERA DE ALCANCE DETECTADO

Contraste del disparador blanco sobre claro, preexistente en base y candidato; no reparado. Plugin derivado y utilidad generada previos preservados. dtd-cerebro pull --ff-only falla por divergencia, preservado e índice local leído; sin nota/push por alcance. Sin cambios a catálogos o autoridad.

## HANDOFF AL DIRECTOR

Impacto documental: adenda focal y este handoff, sin nuevos documentos normativos. Ventana solicitada, decisión autónoma y concesión posterior registradas, con preflight cero conflictos y único browser. Finally cerró contextos/Chromium; cierre físico comprueba cero procesos/descendientes/puertos propios, retiro de junction staging, claim liberado y árbol limpio. Se devuelve el turno con worker_done y ese recibo, conservando rama/worktree y todos los antecedentes.
