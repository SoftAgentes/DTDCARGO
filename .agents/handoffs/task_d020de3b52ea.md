# Handoff · task_d020de3b52ea · SDD-0688 fase 8, ejemplos dentro

## OBJETIVO ORIGINAL
Aplicar la elección de Sam: ejemplo breve dentro y discreto, sin fila de ayuda solo para el ejemplo, en piloto y producto Tracking. Sesión/owner 74434333-6d72-4966-b6e8-6a3ccab5c18c; rama SoftAgentes/rebrand-sistema-continuo; raíz C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-sistema-continuo; base 8d873fdaa. Guard/claim propios comprobados; árbol inicial limpio. Autorizado commit local, sin push/PR/producción; turno solo para edición y verificaciones livianas.

## COMPLETADO
- Modelo opcional: «Ej. Ford 350». El dato inicial/defaultValue sigue intacto, etiqueta visible; placeholder desaparece al escribir y vuelve al vaciar.
- Motivo: «Ej. cambio de itinerario». GPS conserva ambos formatos con «Coordenadas o enlace de Maps» y el enlace Abrir en Google Maps existente. Origen/Destino/Notas dejan pistas redundantes.
- ShipmentExamples.module.css colocada junto a paneles, aplicada únicamente a esos campos. Solo regla ::placeholder: ink-soft, opacity 1 y cursiva. El control/dato no recibe opacidad ni cursiva. No modifica estilos globales.
- Piloto abre Dentro, conserva selector de comparación y A/B lectura pendiente de elección separada; sin fila de ejemplo al abrir. Carga directamente la misma hoja CSS local del producto para medir, sin copiar estilos.
- Spec 0688: allowlist exacta y aceptación de este corte parcial. Sin Ficha/Campo/Pila nuevas, sin nueva SDD ni promoción CMP.

## VALIDACIÓN
PASÓ Vitest focal: 2 archivos, 12 pruebas, maxWorkers=1, 9,23 s. Incluye shipment-form-states.test.tsx y regresión shipment-data-panel-cifras.test.tsx. Prueba FormData vacío/escrito, dirty al escribir/vaciar, guardado simulado/reapertura de valor inicial vacío o guardado, cliente bloqueado, peso editable fuera de contenedor y excluido/bloqueado dentro, motivo/permisos y fechas. Guardado es mock de acción, no escritura real. Primeras corridas fallaron por categoría inválida del fixture y una referencia sobrante de la prueba; corregidas sin tocar lógica de producto ni debilitar aserciones.
PASÓ ESLint de dos paneles y test focal. PASÓ docs:check (697 specs). PASÓ diff --check.
PASÓ medición en navegador del piloto, usando CSS del producto: claro ejemplo #6B6B6B/blanco 5,33:1 y dato #0F1E3D/blanco 16,49:1; dato/ejemplo 3,09:1. Oscuro ejemplo #A8B0C4/fondo #16264A 6,86:1, dato #F2F0EC/fondo 13,08:1; dato/ejemplo 1,91:1. La distinción también usa Ej. y cursiva; no exige 4,5:1 entre ambos textos, sí contra el fondo. getComputedStyle(::placeholder).opacity=1 en ambos temas, texto normal sin cursiva. Datos obtenidos del fondo real del input, no solo de la tarjeta.
PASÓ en fixture visual ambos temas: :placeholder-shown true vacío, false escrito, true al vaciar. Con teclado real: escribir, Control+A/Backspace deja valor vacío y vuelve pista; Tab de modelo llega a weight-edit. Móvil: innerWidth=375, scrollWidth=375, visualViewport.scale=1, DPR=1. Etiqueta e instrucciones de fecha/unidades continúan; ayudas de solo lectura no se modifican.
Capturas ficticias antes/después reconstruido en %LOCALAPPDATA%/DTD-rebrand-evidencia/task_d020de3b52ea/: claro-comparacion.png, oscuro-comparacion.png, movil-oscuro.png y escrito-recorte.png. Algunas capturas del tab antiguo tuvieron timeout/fragmentos de frame; las comparaciones finales se tomaron en tab nuevo. No confundir reconstrucción con captura de producción. Ninguna imagen entra a Git.
NO EJECUTADO: verify, build, tsc, suite completa y servidor Next/recorrido de producto autenticado (cargas pesadas esperan liberación del autor 0686). Lector de pantalla y zoom nativo 200 % del HTML modificado no repetidos; recibo del corte anterior no demuestra este hash. La prueba DOM no sustituye runtime visual de producto ni CI. No se tocaron datos reales.

## COMMITS
Commit local selectivo de esta entrega; obtener SHA con git log -1. El historial previo f272a459d/8d873fdaa pertenece al piloto e inventario inicial.
## PR / BRANCH
SoftAgentes/rebrand-sistema-continuo; sin push ni PR de este corte.
## PENDIENTES DE ESTA TAREA
Cierre pesado cuando el Director confirme turno: pnpm verify y checks requeridos, CI/revisión sobre SHA exacto y recorrido de producto con fixtures sin datos reales. El tratamiento A/B de lectura sigue pendiente de elección separada y no entra aquí; no declarar completa toda la fase 8 ni todo el rebrand.
## FUERA DE ALCANCE DETECTADO
Sin cambios ajenos. No se reparó lógica dirty, permisos, cálculos, acciones ni persistencia. No se cambiaron máscaras/formatos de fecha ni unidad/peso. Las clases de disabled y lecturas conservan comportamiento previo.
## HANDOFF AL DIRECTOR
Piloto visible en docs/design/rebrand-erp/piloto-formularios/index.html; abrir directamente como archivo local. Mensaje temprano enviado cuando Dentro quedó visible. Impacto documental: spec 0688 y este handoff; los documentos de marca/políticas no requieren cambio porque el tono, contraste y contrato elegido cumplen FRM-01/CMP-01/A11Y-01 dentro del alcance probado. Producto implementado localmente, pendiente validación pesada y revisión; ninguna integración o publicación.
