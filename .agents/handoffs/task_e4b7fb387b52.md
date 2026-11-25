# BD-076: etiquetas físicas

Owner worker-06929347-etiquetas, sesión 06929347-64e8-4e83-b9fa-881bacde1d8c.
Rama hija SoftAgentes/rebrand-0686-papel-etiquetas desde 76e1566cd.
Factura/estado aprobados conservados en su rama independiente.

## OBJETIVO ORIGINAL / allowlist antes de editar producto

Shipping Mark e insignia de almacén en tinta; vino reservado a identidad y
línea de encabezado. Conservar códigos/QR, estructura y formato físico.

- `app/studio/(app)/etiquetas/_components/Label.tsx`
- `app/studio/(app)/etiquetas/__tests__/papel-bd076.test.tsx`
- `docs/specs/0686-rebrand-color-accion-azul/spec.md`
- `.agents/handoffs/task_e4b7fb387b52.md`

Sin backend, datos reales, impresora física, correo, chat, push ni producción.

## Inventario de vías reales

1. `/studio/etiquetas`: LabelGeneratorClient genera planchas mediante Label y
   window.print, con @page dinámico. QR de cliente, sin código físico de caja.
2. `/studio/cola-qr/[id]/imprimir`: HubLabelSheet reutiliza Label y FORMATS;
   código de caja real en QR y texto, o modo legacy por conteo sin código.
3. ShippingBoxLabel es otro generador: compras/etiquetas del Portal, proveedor
   `/p/[token]`, SharedSupplierDocument y editor administrativo de presentación.
   No importa Label. Shipping Mark ya hereda tinta; estructura y tamaños propios.
4. lib/studio/document-import/pdf.tsx genera PDF confirmado con react-pdf,
   A4 de seis etiquetas y fuente CJK configurada. Es distinto de las planchas
   FORMATS y no se presume equivalencia geométrica. Mark en tinta, mismo helper QR.

Inspección de Label: fondo blanco, borde tinta, QR tinta/blanco, bloque BOX
invertido tinta/blanco. Se conservan. Vino previo en markbox, insignia del
almacén y nombre chino de identidad; encabezado discontinuo previo en tinta.
El cambio aplica a nombre latino y línea en vino, conserva nombre chino en vino,
markbox a tinta e insignia a fondo tinta con letras blancas.

## COMPLETADO

Solo cambian cuatro colores y el comentario descriptivo de Label. Shipping Mark
en #0F1E3D; insignia YIWU invertida tinta/blanco; nombre latino y línea discontinua
del encabezado en #7F0F1A; nombre chino ya era identidad en vino y se conserva.
QR, códigos, fuentes, bordes, fondos restantes, contenido y medidas sin cambios.

## VALIDACIÓN

- PASÓ baseline 36/36 y resultado 40/40: white-label, QR, escaneo y nuevo
  contrato de papel en los cuatro formatos. Vitest directo, maxWorkers=1.
- PASÓ ESLint focal, docs:check, governance:check, components:check y diff --check.
- PASÓ 16 casos reales antes/después: cada uno de los cuatro formatos por
  código corto DTD-0001, largo ABCD-123456, HUB con DTD-B-000001 y legacy.
- PASÓ cuatro formatos físicos: A4 8up (99×67,7), A4 4up (99×139), térmica
  100×150 y 100×100 mm. Una página por caso, cajas de página dentro de 1 pt
  de la medida nominal por redondeo de Chromium. Sin overflow de contenedor.
- PASÓ extracción completa: texto ES/CN, tamaños, fuentes, bbox, origen y
  orden de spans idénticos antes/después; DOM y geometría de todos los dibujos
  conservados, incluidos bordes y módulos QR. Shipping Mark confirmado en tinta.
- PASÓ 36 QR antes y los mismos 36 después: raster de PDF a 300 dpi y decoder
  ZXing C++ independiente. Igualdad exacta contra labelVerifyUrl, incluido
  parámetro de caja en HUB y ausencia en proveedor/legacy. No se abrió ninguna URL.
- Fuentes reales: Archivo, Archivo Black y JetBrains Mono locales del repo;
  NotoSansSC-VF.ttf existente en Windows para chino. Auditoría CDP confirma
  los cuatro nombres PostScript y uso custom real; sin sustitutos de prueba.
- Revisión visual de etiqueta térmica 100×100 larga: código íntegro, QR separado,
  ES/CN legible, insignia tinta, borde intacto y formato físico conservado.

Evidencia: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0686-etiquetas-worker/`.
generar.cjs, comparar.py, fuentes.cjs y fuentes-reales.json; antes/ y despues/
contienen PDF y metrics.json, después incluye PNG y texto. comparacion.json
registra SHA-256 antes/después, conteos QR y resultado de los 16 casos.
baseline-tests.txt y resultado-tests.txt conservan resultados de Vitest.

Método: SSR del Label real en plancha con geometría FORMATS para proveedor;
HubLabelSheet real para HUB y legacy, incluido su CSS de impresión. Headless
Chromium por Playwright para page.pdf, porque orca browser de esta versión
solo ofrece identidad get/set y no exportación PDF. El generador de Studio
usa la misma composición de plancha; no se montaron sus selectores ni se
ejecutó window.print en una sesión autenticada. Esa interacción queda NO VERIFICADA.
Las fuentes se incrustan en el arnés local, sin editar la configuración del producto.
Decoder zxing-cpp 3.2.0 instalado solo en decoder/ de la evidencia; no cambia
dependencias del repo. Las pruebas usan node_modules existente mediante junction.

## Otros generadores: equivalencias y límites

ShippingBoxLabel no es equivalente a Label en medidas, presentación ni layout;
solo comparte labelVerifyUrl y printMarkbox. Shipping Mark ya es tinta. Se leyó
su código y sus consumidores sin modificarlos; sus propios PDF no se generaron.
El PDF confirmado se invoca desde lib/studio/document-import/http.ts con
superficie labels: usa react-pdf, A4/6up, QR raster y fuente CJK estática explícita
por DOCUMENT_IMPORT_PDF_CJK_FONT_PATH. Ese backend no se invocó, no se configuró
su variable ni se cambió el renderer. No se afirma equivalencia física con
FORMATS ni se extiende aceptación del Label a ese documento. El helper de URL
es común, pero su rasterización y lectura final quedan NO VERIFICADAS aquí.
No se leyeron filas, datos privados ni documentos de negocio.

## COMMITS / PR / BRANCH

Commit selectivo local en la rama hija indicada. Sin push, PR ni merge.
Factura/estado aprobados siguen en su rama. SDD-0686 global no se marca done.

## PENDIENTES DE ESTA TAREA

Revisión del Director y validación global al integrar. NO EJECUTADO verify/build
global ni prueba de impresora física; no equivalen a las verificaciones PDF.
Impacto documental: sección de etiquetas de SDD-0686 y este handoff.

## FUERA DE ALCANCE DETECTADO

El comentario previo llamaba compacto al térmico 100×100, pero el predicado
real es cell.h < 80: 100×100 usa la variante grande. Se preservó sin cambiarlo.
Pull de dtd-cerebro falló indicando que refs/heads/main no fue fetched; se
conservó el repo sin reconciliar historia ni publicar notas. No se promovieron
reglas nuevas: este corte aplica BD-076 existente.

## HANDOFF AL DIRECTOR

Revisar diff contra 76e1566cd y comparacion.json; muestras finales en despues/.
El alcance es Label y las vías que lo reutilizan, con límites explícitos de
generadores alternos. No hay validación de dispositivos ni aceptación humana.
