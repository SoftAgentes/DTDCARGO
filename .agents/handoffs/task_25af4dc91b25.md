# SDD-0688 F9 · testigo natural del máximo del diálogo móvil

## OBJETIVO ORIGINAL

Task task_25af4dc91b25 / dispatch ctx_ef5732f7d578; sesión d2e54bee-4faa-46c7-9de7-7cb9898f8026; Director14b98827-b1e5-41f3-aee0-c72c837f96fc. Worktree f9-sidebar-nav-minimo-0688, rama SoftAgentes/f9-sidebar-nav-minimo-0688, base exacta297ffeaaca31a85aadbd77809b68d8ab35a8834e. Producto/spec/scripts/lock sin diferencias contra merge local66273b927727f46043b651d83243fe0b772caa73. Guard OK y claim task_25af4dc91b25 con árbol limpio, único escritor y sin subagentes.

Contrastar exclusivamente max-width:100vw de .mobileDialog, sitio3/firma833e3289c582cf92200c860a. Allowlist condicional CSS/spec/handoff; ante diferencia solo handoff. No revertir bajas del nav, padding ni margen; no otro estilo, TSX ni test versionado.

## COMPLETADO

**CONSERVAR max-width:100vw por testigo natural nuevo.** A320×740 el candidato físico sin la declaración reduce el diálogo de320 a286px, mientras el aside sigue320px y el nav319px; introduce recorte y desborde horizontal local de34px. El control artificial calibró y restauró correctamente antes de los candidatos; la diferencia posterior proviene de la omisión compilada, sin estilo diagnóstico. No es fallo instrumental. Producto y spec intactos, sin crédito/cuota/autoridad ni baja aplicada.

Expediente `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_25af4dc91b25/`: setup/prepare/compile/build/run/analyze, qualify-function.txt, CSS físicos y HTML/manifiestos/inputs por variante, pipeline.json, control-qualification.json, resultado.json, analysis.json y **testigo-833e3289c582cf92200c860a.json**. El testigo durable enlaza firma/ancla scanner, fuente Git y hash, fixture/hash, HTML base/candidato/hash, query/rol/grupo/viewport, muestras completas y control. Su existencia no activa cuota ni catálogos.

### Fuentes y reproducción

Desde la base297ffeaac: setup.mjs genera el instrumento, prepare.mjs extrae fuentes y recompila globals, compile.mjs base y candidate generan variantes físicas; run.mjs abre el único Chromium y analyze.mjs construye dictamen/testigo. run exige control verde antes de variantes. No se repite matriz de los dos resets; tres casos por variante, seis muestras y un contexto previo de calibración dentro del mismo navegador serial. Sin reintento ni relanzamiento.

Git archive actual con4054 entradas/hashes; PostCSS8.5.23/Tailwind4.3.5 y bundler esbuild del proveedor hermano rebrand-qa-gate-reparado existente solo lectura. postcss.config.mjs real, base=stage/optimize=false según receta acreditada. Tres locks iguales faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d. Globals recompiladosdf056b536fe795fcf20383b6cced53e991afe5b0c41ad23fc3779a8c3d8ad120 idénticos, cero diferencias de reglas. Bundle real con Sidebar/Topbar/ficha, fixtures/dobles Next/Wiring/servicios existentes; sin WiringProvider completo ni servicios. Fuentes locales embebidas, fonts.ready y fallback chino del sistema.

Los inputs de cada bundle se cotejan contra Git salvo la única omisión literal ` max-width: 100vw;` en candidate-module.css. Borde/max-height/overscroll y demás bytes conservados; base ya no tiene min-height nav, padding ni margen. Se verificaron intactas58 huellas de task_61503c284df4 y41 de task_944eef90d7e4, sin activación ni repetición de sus bancos. SHA del operativo recibido fc0cdaf8f60986443e20dfe52f5e7b795da827ae02ba20e3467a5cb34b7acf13 comprobado.

### Calificación previa del oráculo

En base320×740 ES compacta, mismo diálogo conectado identificado por referencia. Se guarda atributo style original, inline/value/priority, maxWidth computado, animaciones/timing, cajas y scroll. Solo en el control artificial: transition-property:none!important y max-width:200px normal. Se exige computed200px y ausencia de animaciones activas antes de aceptar geometría: diálogo[0,0,320,740]→[0,0,200,740], aside/nav conservados con recorte evidente. El control se registra antes de assert.

Se retira el máximo artificial manteniendo transición desactivada hasta verificar computed320px; luego se restaura style original null y scroll, se espera ausencia de animaciones y se exige igualdad completa del snapshot original. Control PASÓ y restauración PASÓ. El contexto artificial se cierra antes de los casos comparados. En éstos reduced-motion de producto permanece y se exige diálogo sin style inline; no se desactiva ninguna transición de producto. La prioridad por sí sola no es el criterio de finalización.

### Matriz focal y testigo

| Caso/rol admin | Estado real | Base diálogo | Candidato diálogo | Resultado usado |
|---|---|---|---|---|
|320×740 ES compacta|Operación activa, scroll|320×740|286×740|DIFIERE: recorte natural|
|390×844 ES compacta|Marketing abierto, sin scroll|320×844|320×844|paridad usada|
|640×320 ZH ultra|Operación activa, landscape|320×320|320×320|paridad usada, cruce641|

El nombre interno group='closed' designa el caso de Marketing, no todos los grupos cerrados; resultado.json registra los estados reales. No se acortó navegación por DOM ni se inventaron entradas.

**Ancla del testigo:** .mobileDialog en StudioSidebar.module.css línea3 de la base, firma833e3289c582cf92200c860a; uso real dialog condicional de StudioSidebar. El JSON conserva anchor/useSpan/context/fragmento canónicos. Fixture banco.tsx con `?caso=datos&density=compact&lang=es-VE`, pathname doblado /studio/tracking, rol admin, Operación activa y viewport320×740. CSS/HTML/fuente tienen hashes propios; fuente e instrumentación se preservan externamente para reproducción y revisión.

CDP muestra en base la declaración de autor del módulo100vw y en candidato únicamente el rival UA `dialog:-internal-dialog-in-top-layer {max-width:calc(100% - 2em - 6px)}`. En este Chromium/fuentes el valor computado candidato es `calc(100% - 34px)`, frente a320px base a320. No se afirma34px universal en otros motores/fuentes. A390 y640 cambia también el computed, pero el ancho intrínseco320 cabe dentro del máximo UA; por eso la geometría usada permanece igual. El dictamen distingue esa diferencia computada esperada del recorte usado a320.

A320: diálogo base clientWidth/scrollWidth320/320, candidato286/320; aside320, nav319, origen[0,0] y borde0 en ambos. El diálogo con overflow:auto recorta la franja derecha34px del aside,33px del objetivo superior (rect[0,0,319,44]) y19px del inferior (rect[14,697,291,32], borde derecho305). Ambos centros siguen dentro y elementFromPoint los recibe, pero **no** se certifica el control entero: fullyVisible pasa true→false y clip.right320→286. Se registran24 clics centrales efectivos en total; cuatro eventos candidato320 tienen wholeControlCertified=false. Los clics se envían por ratón al centro medido, evitando scroll automático de actionability que ocultaría el recorte. No se atribuye ratón a touch.

Ficha y main no cambian en este contraste: a320 main x44/ancho276 y grid de ficha x68/ancho228, en base y candidato. Scroll vertical nav589/866 llega277; Marketing693/693 permanece sin scroll y landscape ultra177/866 llega689. Rueda interna no desplaza el fondo; scroll horizontal del diálogo se registra como estado local, no como desplazamiento documental. Tab real llega al último enlace, Escape y ambos cierres restauran trigger/liberan body; no implica que desaparezca el recorte horizontal. Cruce abierto a641×400 en los tres casos libera modal y deja foco visible de escritorio, sin afirmar foco inverso.

Scrim computado rgba(15,30,61,0.55), dialog:modal verdadero. A320 sin regla, el punto extremo derecho sale del aside y cae en DIALOG; con regla cae en ASIDE porque éste ocupa todo el ancho. A390/640 hay área de scrim fuera del panel. Capturas390 por variante preservadas; no se tomó captura320 ni se atribuye inspección visual manual: el testigo se sustenta en geometría/clip/CDP/recepción comprobadas, no en una imagen inexistente.

### Scanner y alcance de la evidencia

Scanner canónico sin editar: candidato externo tendría una única baja833e3289c582cf92200c860a, cero altas. **No se aplica:** CSS real conserva5 sitios; operativo actual medido90 residuales/0 créditos/2 obligaciones PENDIENTE (88 firmas residuales), idéntico al saldo recibido. Catálogo58/32 es dato recibido de Dirección, no revalidado, editado ni consumido. Ningún crédito/cuota/excepción/autoridad/sello operativo. Dirección puede revisar el testigo para eventual cuota de prueba separada, sin que este handoff la autorice.

## VALIDACIÓN

PASÓ control discriminante200px y restauración exacta; dos variantes compiladas/cotejadas y seis muestras completas; CDP módulo/UA; recepción/scroll/foco/cross registrados; cero pageerror/HTTP externos; integridad de históricos y scanner operativo. Resultado de candidato: **NO PASA paridad a320**, aunque390/640 sí mantienen las métricas usadas tras separar computed maxWidth. analysis.json no oculta el caso discrepante.

Sin falla instrumental ni segunda tanda. Warning previo de esbuild `Unexpected =` en utilidad data-loading-shape de globals idénticos se conserva en build logs; no se corrige ni se atribuye al máximo. Diff --check y cierre registrados externamente. NO EJECUTADO docs/cápsula por ausencia de cambio de producto/spec; verify integral, instalación, servicios/DB, CI, auth/SSR, PR/push/main/publicación no autorizados. A11Y-01v1.1/BTN-01v1.3/MOT-01v1.0 solo tienen evidencia focal en las ramas medidas, sin conformidad global. Zoom nativo, lector, touch físico y otros motores NO acreditados.

## COMMITS

Commit local selectivo únicamente de este handoff. SHA y hashes de evidencia/testigo/producto intacto en cierre.json y evidencia.sha256.json externos posteriores al commit.

## PR / BRANCH

Sin PR ni push; rama propia indicada arriba. No integración, main ni publicación.

## PENDIENTES DE ESTA TAREA

Revisión de Dirección del testigo natural y eventual decisión separada de cuota de prueba. No hay baja disponible; conservar la declaración. No cierra F9/SDD ni genera autoridad.

## FUERA DE ALCANCE DETECTADO

dtd-cerebro pull --ff-only falla por divergencia, preservado e índice local leído; sin nota/push por alcance. Otros estilos, sitios, catálogos y paquetes intactos. Sin reparaciones a utilidades generadas ni al plugin derivado.

## HANDOFF AL DIRECTOR

Impacto documental: solo este handoff, sin adenda al conservar producto. Preflight RAM/procesos y PIDs del navegador registrados. Finalmente contextos/browser cerrados; recibo físico verifica procesos/descendientes/puertos propios ausentes y junction retirado. Claim liberado y árbol limpio; worktree/rama conservados. Evidencia adicional sellada fuera de Git, sin servicios ni publicación.
