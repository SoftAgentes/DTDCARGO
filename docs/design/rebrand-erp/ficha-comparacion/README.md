# Comparación local de Ficha propuesta · SDD-0688 F8

La extracción sigue en **proposed**: faltan veredicto y aceptación. Esta muestra compara los paneles reales de Datos y Plan antes (76e1566cd, listas locales) y después (d439b0c3b, Ficha), sin datos reales ni publicación.

## Abrir la muestra

El archivo autocontenido `index.html` está en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_141fa7fa949d/`. Se abre directamente en navegador, sin servidor ni cuenta. Arranca con lectura completa, vista Compacta, tema claro, ampliación CSS 100% y texto sin seleccionar. Cambia caso, tema o vista con los selectores; el selector de ampliación CSS es una ayuda para explorar y no sustituye el recibo de zoom nativo.

Siete casos: lectura con texto largo; privacidad activa; cero real con zona China; datos ausentes; edición en contenedor con corrección; edición en contenedor sin corrección; edición fuera de contenedor. Los dos lados usan iframes para aislar nombres/IDs y formularios. Acciones y modal están sustituidos por adaptadores sin escritura; presentación, CSS de producto y fuentes son reales.

## Evidencia

- Vitest: 57/57, ocho archivos, exit nativo 0, incluido control negativo de pérdida de nombre/etiqueta. Fixture completo con `satisfies Shipment`; chequeo de tipos focal sin diagnósticos.
- Banco: 378 combinaciones, igualdad de inventario de listas/pares, payload, controles y geometría/fuentes/tamaños antes/después; cero errores de página.
- Contraste mínimo calculado en términos y valores: 6,0279:1 sobre fondo efectivo, ambos temas.
- Zoom nativo 200%: Chromium headless, perfil/extensión temporales propios, chrome.tabs.setZoom/getZoom=2; 126 combinaciones con paneles efectivos de 320/390/632 CSS px, sin desborde.
- Estrés adicional: 252 combinaciones con ventanas físicas 320/390/1280 a 100/200%. A 200%, paneles efectivos de 128/163 CSS px presentan 60 combinaciones con desborde idéntico antes/después; es límite heredado observado y no se corrigió producto en este encargo.
- Nunito Sans y JetBrains Mono cargadas y usadas; Sora embebida en el bundle sin rol de título que la solicite en estos paneles.
- Teclado: Tab desde Origen lleva a Cambiar destino en ambos lados. Selección literal y evento Ctrl+C verificados; Ctrl+V usa adaptador de memoria y no toca el portapapeles global. Esto no certifica clipboard del sistema.
- Lector manual: **NO EJECUTADO**. No se activó lector global ni se interrumpió el escritorio de Sam. DOM semántico no es evidencia de voz/lector real.

`resultado-navegador.json`, `resultado-navegador-equivalente.json` y `resumen.json` contienen el inventario ficticio y las medidas. `manifiesto.json` conserva hashes de CSS, TSX, fuentes y HTML. Capturas al 100% de escritorio claro y 320 oscuro revisadas visualmente. Los PNG fullPage al 200% nativo salen recortados en Chromium: no se usan como prueba visual de todo el contenido; el recibo nativo conserva medidas. La muestra normal no tiene ese recorte.

## Reproducir

Con dependencias congeladas de este checkout:

1. `node scripts/ficha-focal.mjs`
2. `node scripts/ficha-comparacion-build.mjs`
3. Con turno de navegador: `node scripts/ficha-comparacion-check.mjs`
4. Control de ancho CSS efectivo: `node scripts/ficha-comparacion-check.mjs .harness/progress/task_141fa7fa949d/muestra --equivalente`

El primer intento del banco falló al cargar el bundle por process no definido. Se corrigió únicamente el generador con NODE_ENV de producción; el log original se conserva. No se modificaron componentes de producto, catálogo, permisos, acciones ni marca.
