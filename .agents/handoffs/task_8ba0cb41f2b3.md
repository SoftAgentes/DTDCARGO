# SDD-0687 ? correccion de revision task_8ba0cb41f2b3

## OBJETIVO ORIGINAL
Corregir fixture chino, contratos de lectura y evidencia PDF del flujo real;
incorporar hallazgos del revisor sin tocar servicios, datos reales o calculos.
Owner: f9a68a7b-89f7-47d0-baed-e59bc8e6d420.
Rama: SoftAgentes/rebrand-0687-packing-proveedor-portal. Base 365c9bef3.

## COMPLETADO
- Fixture con caracteres chinos reales (?? y ??), satisfies PackingListRowInput[],
  GuidedFields, PackingListDeCompra y CotejoDeCajas; sin casts as never.
- El modo guiado oculta la copia de pantalla con clase solo @media screen,
  evitando que hidden de Tailwind impida el PDF; etiquetas conservadas.
- Precision visible por campo: cantidad/peso 3, CBM 4, precio unitario hasta 20,
  importe 2. Borrador vacio queda vacio; texto invalido bloquea request y explica
  el error; cero genuino se puede confirmar. Sin cambios de computeTotals/payload.
- Placeholders se conservan en pantalla y se suprimen en impresion mediante CSS.
- Padding de impresion de 7px por lado: separa cantidad y precio sin reducir
  fuente, ocultar cifras ni convertir moneda. Caso largo 1.234.567,125 visible.
- ProviderShareClient y SharedSupplierDocument no fueron editados. Sin servicios,
  tokens reales, transacciones, migraciones, envios, push, build o deploy.

## VALIDACION
PASO: Vitest 3 archivos / 24 pruebas: packing-cifras (6), ProductsStep y compra/page.
PASO: tipos focales con qa/tsconfig.json (incluye consumidores transitivos reales).
PASO: ESLint de los tres TSX editados; fixtures en docs estan ignorados por ESLint,
pero forman parte de la comprobacion focal de tipos. PASO: git diff --check.
PASO: qa/verificar-pdf.py en nueve PDF; texto no vacio, CJK, moneda, campos,
identificadores, contactos escritos y ausencia de hints en campos vacios.
PASO: bboxes dentro de pagina y separacion entre palabras numericas de ambas filas;
cantidad 2 y precio 12.323,50 tienen 10,5pt de espacio en las seis variantes y
casos adicionales. Antes habia un span unido 212.323,50; despues son palabras distintas.
PASO: revision visual de rasters de paginas y comparacion de columnas; numero largo,
contactos vacios y etiquetas inspeccionados a tama?o completo.

PDF generados desde ProviderShareClient -> PackingListFormSection SIEMPRE montado:
selector de idioma y modo, Borrador y herramientas -> Ver documento -> Imprimir/PDF.
El dialogo NO se imprime: el handler printDocument selecciona packing-list y aplica
CSS de impresion real. Orca bloquea el dialogo del sistema; orca pdf guarda esa
superficie. Runner comprueba dataset.printSurface antes de cada exportacion.
Las etiquetas se imprimieron con su accion real y confirmacion, selector labels.
Packing: A4 horizontal, 2 paginas (documento y reglas); etiquetas: A4 vertical, 1.
Idioma UI es/en/zh confirmado por recibos; documento bilingue zh+es o zh+en.

## COMMITS
0c5bac6e7: contratos, superficie, precision, invalidos, placeholders y fixture.
5ce5ba6c112a8b9ca9b7a2382f9a2fc2455ace98: codigo/fixture de los PDF de revision,
con separacion de cifras y caso largo. Commit de cierre posterior solo evidencia.

## PDF LOCALES Y SHA256
Ruta raiz absoluta de artefactos:
C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-packing-proveedor-portal/output/pdf/
Los PDF previos final-* y packing-guiado-zh-en.pdf se conservan; los vigentes son
revision-*. Las muestras invalidas de automatizacion se conservan como prelim-*.
Los PDF del revisor en TEMP no se tocaron.

| PDF vigente | SHA256 | Paginas |
|---|---|---|
| revision-clasico-en-largo.pdf | 71016f7fece68f0ebc7aad59fde32b015e241688d93ff04fc9a77d7228aa8e44 | 2 |
| revision-clasico-en.pdf | 2acbb145d67a7e8e116e43ea0d56cd9f7b5e425e0a046cb87e652ccb83be4fcd | 2 |
| revision-clasico-es.pdf | dc8c083eb4fea97a0f2a88ace20b211df6155776d798d05e4229cf9afc7d7712 | 2 |
| revision-clasico-zh.pdf | cb28204e101b4fb90f35a3a0208441e06c82b5cd60579c4499fe2b3a91c4facb | 2 |
| revision-etiquetas.pdf | 38cda9c7f98fda8d320d6ecb15aff4100f1e44d4307b04e9895e4ea1684e9f7a | 1 |
| revision-guiado-en-vacio.pdf | 53f39b3487bf77611741455c6433695ae4a78fd177ec872fa70a7f8d525fa17d | 2 |
| revision-guiado-en.pdf | e2849e9ae85d431cf5a094ca8613b950ecdced848fb4359a17e1cad5a44e2661 | 2 |
| revision-guiado-es.pdf | ae84b94cccaf6c628a5a4dd8d4b5d8840a02488e045d3b3e0167fe1d2f168c0d | 2 |
| revision-guiado-zh.pdf | 9db04038281b69412bf296ef70acd61a95f506001d9dc79133e340173a7d792c | 2 |

Manifiesto local: output/pdf/manifest-revision.json; comparacion antes/despues:
output/pdf/comparacion-separacion.json. Rasters y texto extraido junto a cada PDF.
Recibos de selector/idioma/modo: output/pdf/generacion-revision.txt.
Reproducir: node docs/specs/0687-rebrand-cifras-formato-ve/qa/serve-print.mjs;
abrir tab local y ejecutar qa/generar-pdf.ps1 -Page <id>; luego python qa/verificar-pdf.py
(desde raiz; usar las rutas completas del directorio qa en los comandos).

## PR / BRANCH
Solo local; sin PR/push. Artefactos PDF locales sin commit; hashes durables aqui.

## PENDIENTES DE ESTA TAREA
Revision independiente del nuevo SHA y PDF por el Director; verify/build general
no ejecutados por instruccion del conjunto. La evidencia local no es publicacion
ni aceptacion humana final; SDD global conserva estado aprobado.

## FUERA DE ALCANCE DETECTADO
La primera generacion automatizada no siempre esperaba la superficie correcta:
se detecto por dimensiones y selector, se preservo como prelim y se corrigio el
runner para fallar ante un recibo no OK o selector incorrecto. El archivo de
contacto vacio requirio parametro empty-contact, corregido en runner sin producto.
No se ejecuto documento remoto real SharedSupplierDocument: archivo sin cambios,
consumidores transitivos incluidos en tipos focales; no se afirma prueba remota.

## HANDOFF AL DIRECTOR
Impacto documental: SDD, fixture reproducible, tipos focales, verificador y este
handoff. Hallazgos msgs c020e6f8ff0a, 62b98a7bca02 y 51bbda600797 incorporados.
Comparacion anterior conserva defecto de spans; nuevos PDF y manifiesto por SHA.
