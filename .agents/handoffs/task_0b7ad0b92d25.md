# SDD-0688 F9 · Función táctil focal del mínimo vertical de Migas

## OBJETIVO ORIGINAL

Task task_0b7ad0b92d25, dispatch ctx_180799cfa4e5; sesión/owner 472d523f-eb78-4767-b46f-e9dd69727e8b; Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Worktree propio f9-migas-altura-toque-0688, rama SoftAgentes/f9-migas-altura-toque-0688, base exacta 57656a7432a125a2da56a5c78b2110d881414a9d. Guard exit0 y claim exit0 antes de escribir; primer claim con prefijo orca_session_id rechazado por formato, sin escritura previa. Único archivo Git autorizado: este handoff.

## COMPLETADO

Se conserva d22be22f5c95c9e2ef21c328, `.enlace min-height:44px` de Migas.module.css. Ningún cambio de producto, scanner, catálogo, baseline o autoridad. Operativo82/0/2 y catálogo de prueba56/26 conservan el corte asignado por identidad del producto, sin nueva ejecución del scanner ni crédito. No se repitió la matriz anterior ni se investigaron otras bajas.

Leídos Worker, orchestration, orca-cli, runbook, spec, higiene F9, checklist-y-color y handoffs task_8d88afdc3545/task_96d0a15d46d2. Evidencia externa en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_0b7ad0b92d25/`: runner, HTML idéntico al archivado, resultado, resumen, ocho PNG, cierre y hashes. Sello SHA256 hashes.json: `a1dc7153ac0712a7788b98a989be2ba320957e78f79256f82da80f8c67d906bf`.

Banco archivado reutilizado sin recompilar: CSS completo PostCSS/Tailwind y módulos reales de Migas y presentación de factura, fuentes embebidas. Diff Git de app/lib/configuración sin cambios frente a la base del banco archivado (git diff --exit-code, exit0; recibo git-vigencia.txt). 66 inputs de pipeline cotejados con Git HEAD y staging original; 14 inputs físicos del bundle cotejados por SHA256 contra archivos existentes; tres locks idénticos (checkout, proveedor y lock instalado). Proveedor exclusivo rebrand-qa-gate-reparado/node_modules en lectura. No instalación, junction nueva ni modificación del staging archivado. El banco conserva wrappers de consumidores reales y ancla local en sustitución de next/link; no monta páginas servidor, shell autenticado, sidebar, AdminNav, guards o DB. Se conserva esta frontera del antecedente.

## VALIDACIÓN

Una ventana Chromium headless serial offline, viewport1184×1000, oscuro/compacto, texto ficticio normal. Tracking ancho de wrapper1136; Facturación y Cotizador tope1100; Catálogo útil880 tras columna240 y gap16. No se usa el antiguo grid de16. Nunito Sans cargada; Sora declarada sin uso. Zoom nativo previo de task_96d0a15d46d2 se reutiliza solo como evidencia histórica de reflow a getZoom2, no como medición nueva ni como alcance táctil a200%.

| Consumidor / href real | Caja inicial x,y,w,h | Punto CDP x,y | Altura presente/omitida/restaurada |
| --- | --- | --- | --- |
| Tracking /studio/tracking |24,18,49.859375,44|48.9296875,60|44/19.5/44|
| Facturación /studio/facturacion |24,18,67.984375,44|57.9921875,60|44/19.5/44|
| Cotizador /studio/cotizador |24,18,56.40625,44|52.203125,60|44/19.5/44|
| Catálogo de Agentes /studio/admin/agentes?tab=catalog |280,18,124.75,44|342.375,60|44/19.5/44|

PASÓ focal4/4: `Input.dispatchTouchEvent` touchStart/touchEnd produce touchstart y click con isTrusted=true sobre A y href correcto, interceptado en captura con preventDefault. Sin dispatchEvent. Cada punto está dentro de caja/viewport y ancestros efectivos, dos píxeles por encima del fondo, en espacio adicional creado por el mínimo. Al omitir solo min-height de la regla CSSOM original, el mismo punto recibe DIV, sin href ni activación del enlace; al restaurar vuelve A con click confiable del href correcto. Scroll0,0 en todas las fases; x/y/ancho del enlace estables, altura19.5 en omisión. No fue necesario elegir otro punto. URL file permanece local; no se abrió destino real ni navegador visible. Se preservan nombres, href, aria-current y estructura AX inicial en resultado; no se afirma captura AX completa independiente por fase. Centro histórico y estos cuatro puntos no certifican banda íntegra ni todos los píxeles táctiles.

PASÓ foco y control de contorno4/4: Tab llega al enlace, foco activo y :focus-visible. Control temporal reversible añade padding16 y overflow:hidden al section, con caja estable entre anillo ordinario y artificial. Anillo ordinario2px+offset2: extensión4 dentro del viewport y todos los ancestros que recortan. Anillo artificial400px+offset2: caja del enlace estable, su extensión geométrica cruza límite superior/izquierdo del viewport y límites del section. Ocho capturas inspeccionadas: ordinario visible completo; ampliado queda truncado en los bordes rectos del section (x24/y18; fondo y126 para Tracking, y106 para los otros). Este recorte es por overflow del ancestro diagnóstico antes de alcanzar el borde del viewport: no se confunde con recorte de screenshot. La captura1184×1000 limita lo observable al viewport; la geometría acredita extensión nominal fuera de él, no pintura fuera de captura. No se exige contacto con esquina redondeada. Restauración exacta de estilos originales de section/ancla y cajas, manteniendo foco activo; no hay captura adicional del restaurado, sí recibo geométrico/computado. El control artificial demuestra sensibilidad al clipping en el host diagnóstico; no demuestra que producción tenga ese overflow ni certifica contorno en todo shell.

Cero pageerror; runner y finalizador exit0. PASÓ diff --check. verify, CI, DB, servicios, PR, push y publicación NO EJECUTADOS por alcance. No aceptación global A11Y/LNK, lector humano ni SDD done.

## COMMITS

Commit local selectivo solo de este handoff; SHA exacto en worker_done.

## PR / BRANCH

SoftAgentes/f9-migas-altura-toque-0688; sin PR, push, merge o publicación.

## PENDIENTES DE ESTA TAREA

Entrega focal completa con dictamen transversal parcial: conservar mínimo44. Quedan fuera de lo acreditado el mapa íntegro de recepción, dispositivos físicos, shell autenticado, router y llegada al destino, AX por fase y certificación global. No solicitar otra ventana por trámite ni extrapolar a textos/anchos no medidos.

## FUERA DE ALCANCE DETECTADO

Pull --ff-only de dtd-cerebro falló por divergencia; se leyó índice y página de pruebas sin alterar historia. No nota/push allí por allowlist específica de único Git y prohibición de push. No nuevas reglas canónicas.

## HANDOFF AL DIRECTOR

Preflight observado6102848KiB libres (~5.8GiB), sin carga DTD de pruebas filtrada; procesos Next AKX/ITS ajenos conservados. File URL con CSP connect-src none, rutas no file bloqueadas y resolución externa deshabilitada. Contexto/navegador cerrados en finally, PIDs propios ausentes en comprobación final; cero servidores/puertos propios, cero junctions creadas. Claim se libera tras commit y árbol limpio se confirma en worker_done. Impacto documental: solo handoff y recibos externos; sin cambios canónicos.
