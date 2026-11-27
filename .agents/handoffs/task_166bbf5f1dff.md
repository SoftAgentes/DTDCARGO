# SDD-0688 F9 · dictamen focal nav móvil

## OBJETIVO ORIGINAL

Task task_166bbf5f1dff / dispatch ctx_8e3ef2346a34. Sesión d2e54bee-4faa-46c7-9de7-7cb9898f8026, Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Worktree hijo `f9-sidebar-nav-minimo-0688`, rama `SoftAgentes/f9-sidebar-nav-minimo-0688`, base exacta fbb2e3c631aa67bbb3937ea8add17f74b35de66e; producto app/lib/styles sin diferencias contra 679aaa6802c559d3f5ee6cb960b125d6d427b42a. Guard OK y claim propio task_166bbf5f1dff antes de escribir. Sin subagentes.

Determinar si retirar exclusivamente `min-height: 0` de `.mobilePanel nav`, sitio6/firma50ccdc7952844850c7aac776; ante cobertura material insuficiente, conservar CSS y entregar dictamen.

## COMPLETADO

**CONSERVAR.** CSS de producto intacto por cobertura material insuficiente. La hipótesis tiene evidencia favorable focal, pero esta entrega no aprueba el retiro. No se actualiza la spec porque no cambia producto ni se incorpora una nueva decisión normativa.

Expediente externo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_166bbf5f1dff/`: prepare.mjs, build.mjs, run.mjs, analyze.mjs; HTML y manifiestos por variante, physical-inputs, resultado.json y analysis.json. Reproducción desde este worktree: ejecutar prepare.mjs, run.mjs y analyze.mjs en ese orden con Node. Utiliza proveedor hermano rebrand-qa-gate-reparado en lectura, lock coincidente con su lock instalado; sin instalación ni servidor. Banco de seguimiento reutilizado con Sidebar/Topbar/ficha reales, navegación admin real y grupo Operación (运营 en ZH), fixtures/dobles heredados sin servicios ni datos reales. Fonts locales embebidas; espera document.fonts.ready. Las fuentes físicas incluidas en cada bundle se cotejan contra Git salvo la única omisión exacta candidata. CSS módulo compilado físicamente por esbuild en ambas variantes, sin omisión CSSOM como prueba exclusiva.

## VALIDACIÓN

- PASÓ: 48 muestras, 24 pares base/candidato: 320×740,390×844,390×300,640×320,640×900,641×400, cada uno ES/ZH y compact/ultra. Veinte pares móviles con overflow natural; cuatro pares desktop. Cero diferencias en métricas registradas tras excluir únicamente modo y computed minHeight. Se conserva en bruto el computed `0px` frente a `auto`; el dictamen no se basa en ese valor aislado.
- PASÓ focal: caja usada del nav/panel, scrollHeight/clientHeight, enlaces, cajas de cierres, ficha/main y overflow documental registrados; extremos por foco directo al último enlace y rueda, último enlace visible, Tab dentro, Escape y retorno al trigger; cruce a641 desmonta panel/libera bloqueo. Foco directo no se presenta como recorrido completo por Tab hasta último enlace. Todos los escenarios abren primero la rama activa y luego recorren grupos reales para escoger el de mayor scrollHeight.
- Ejemplos ES compacta, idénticos en candidato: nav scrollHeight866; client589 a320×740 y final277; client693 a390×844/final173; client149 a390×300/final717; client169 a640×320/final697; client749 a640×900/final117. Ultra tiene client597/701/157/177/757 respectivamente. ZH arroja las mismas alturas en este banco; textos localizados sí están registrados.
- PASÓ calibración: ocho controles reversibles (ambas variantes,390×300,ES/ZH,compact/ultra) con minHeight artificial2000px producen caja distinta y restauran caja original al retirar inline. Control independiente del retiro CSS y preservado en resultado.json. No demuestra necesidad del mínimo cero en producto.
- PASÓ scanner canónico por sitio: candidato externo8→7, única baja50ccdc7952844850c7aac776, cero altas. **No es baja aplicada**: producto conserva8 sitios CSS; operativo93/0/2 es el saldo recibido del expediente f9-fila41-review-990dd56b/inventario-679aaa68.json, no una nueva medición integral. No se afirma92/0/2. Catálogo56/37 y obligaciones intactos, sin créditos ni autoridad.
- Cobertura material insuficiente: cero escenarios móviles sin scroll en las medidas finales (hasta640×900 el grupo Operación todavía desborda); globals.compiled.css proviene del banco anterior sin recompilación/cotejo completo actual de sus entradas; cajas de cierres registradas pero no oráculo de elementFromPoint/recepción/clips. Esta evidencia no cumple toda la aceptación para retirar producto. No se ocultan estas carencias bajo los24 pares iguales.
- Límites: Chromium headless, sin lector/AX real, dispositivo touch, zoom nativo, otros motores ni SSR autenticado. A11Y-01/BTN-01/MOT-01 consultadas; conformidad global NO acreditada. Sin alteración de objetivos44, corte, overscroll, reglas globales ni foco inverso.
- NO EJECUTADO: verify integral, instalación, CI, servicios/DB, push/PR/main/publicación, docs/cápsula (sin cambio de producto/spec), scanner operativo integral. Primer intento de prepare falló por URL con espacio codificado (`EPERM`); se corrigió decodeURIComponent antes de compilar; no se atribuye éxito al intento fallido.

## COMMITS

Commit local selectivo exclusivamente de este handoff. SHA y sello del expediente en cierre externo posterior al commit. Diff check y estado final registrados allí.

## PR / BRANCH

Sin PR ni push. Rama propia indicada arriba; no integración.

## PENDIENTES DE ESTA TAREA

Dirección debe revisar este dictamen conservador. Para autorizar la baja falta completar el escenario sin scroll, recompilar globals desde fuentes actuales con inputs y medir recepción/clips de cierres; esta entrega no reclama aceptación del retiro ni cierre F9/SDD. La hipótesis queda sin decisión afirmativa de redundancia.

## FUERA DE ALCANCE DETECTADO

dtd-cerebro pull --ff-only falló por divergencia; preservado, índice local leído. Sin nota/push por alcance explícito de solo handoff/no push. Las siete reidentificaciones y otros16 sitios no se reevalúan. analysis.json registra hashes de archivos superiores de los tres expedientes históricos para custodia, sin activación, edición ni repetición de sus bancos.

## HANDOFF AL DIRECTOR

Impacto documental: únicamente este dictamen durable; no nuevas reglas ni decisión canónica. Banco serial con finally/close de contextos y Chromium, sin servicios/junction propios. `resultado.json.closed=true`, errors/external vacíos. Cierre físico, claim liberado, SHA, estado limpio y huellas externas se comprueban al terminar; no se borra worktree ni rama.
