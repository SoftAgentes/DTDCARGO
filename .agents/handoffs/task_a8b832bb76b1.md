# SDD-0688: reflujo local de Reportes

OBJETIVO ORIGINAL: eliminar scroll de documento sin perder texto, importes, columnas ni teclado. Base inmutable 0582d9fec. Rama hija SoftAgentes/rebrand-0688-reportes-reflujo, worktree homónimo. Owner c49749fb-48cf-4982-b238-3c69f70ce693. Sin push, verify global ni producción.

COMPLETADO: contenedor local de Reportes con min-width:0 y container query. Resumen conserva 2fr/1fr en escritorio y apila por debajo de 636 px disponibles; Servicios apila también. Card local puede encogerse. Rutas, Navieras y Pipeline conservan sus grillas y todas las columnas dentro de regiones con nombre, tabIndex=0 y scroll interno; el contenido toma su ancho intrínseco max-content, sin anchos estimados ni overflow global oculto. La tabla de Combinados conserva su scroller previo.

VALIDACIÓN: HTML SSR de componentes reales con tokens y fuentes locales; fixtures sintéticos, no sesión autenticada. Banco por vista a 320/390/1440. Antes: documento 652 Resumen, 436 Pipeline, 520 Rutas, 514 Navieras y 632 Servicios en ambos móviles. Facturado y Combinados ya cabían. Después: documentWidth <= viewport en las 21 combinaciones. El texto visible completo antes/después es idéntico en cada combinación; las cifras no cambian. A 1440 todas conservan documentWidth=1440, sin scroll interior innecesario (cliente=scroll de regiones 1278 px).

Scroll interno a 320: Combinados 276/724 px; Pipeline 276/502; Rutas 286/606; Navieras 286/515 (ancho cliente/contenido). A 390: 346/724, 346/502, 356/606, 356/515. Ninguna columna eliminada. Altura/reflujo de encabezados conserva lectura completa. Capturas Resumen móvil y Pipeline escritorio inspeccionadas. Evidencia local %TEMP%/dtd-task_a8b832bb76b1/{before.json,after.json,measure.py,index.html,keyboard.py,tsconfig.json}; capturas en temp/orca-browser-screenshots (b1702e22-c960-482b-ae37-0d2ceeeb774b y da428b1f-0b12-428f-9844-b24b96e57a6d).

PASÓ: banco focal de 6 fixtures y regresión sin-tasa; tipos focales con declaraciones globales de Next incluidas explícitamente (next-env no generado en checkout nuevo); ESLint focal, diff --check. Corridas seriales con junction de dependencias a rebrand-0686-menu-portal y lock idéntico. Fallos iniciales del arnés: moneda de servicio sintética corregida al enum consolidado_lcl y ausencia de tipos CSS por omitir next/types/global; no se debilitó producto.

COMMITS: corte local de reflujo anterior a la corrección de separadores, consultar log.
PR / BRANCH: sin push/PR. Rama hija citada arriba.
PENDIENTES DE ESTA TAREA: revisión del Director y recorrido autenticado. NO EJECUTADO verify/build global por alcance.
FUERA DE ALCANCE DETECTADO: no se auditó todo el resto del ERP. La nueva decisión de separadores de Sam se entrega en commit posterior independiente (SDD-0687); este corte no altera 0582d9fec ni su formato.
HANDOFF AL DIRECTOR: inventario de ancestros demostrado por vista, sin cambios de consultas/FX/cálculos ni esconder overflow de documento. CSS nuevo es local; no modifica primitivos globales. UI-CHECK: tokens, fuentes y componentes conservados, tabla con nombre/foco y columnas completas; no promueve componentes o reglas nuevas. La SDD global sigue propuesta.
