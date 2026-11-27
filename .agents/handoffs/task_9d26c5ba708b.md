# Dictamen independiente · Embarques · SDD-0688 F7/F9

**APPROVED para la corrección de copia manual estrecha en la entrega `136eb48b915c77ca26cd9055f341ddaefbc61101`.** El expansor contiene el código y la ayuda queda en su propia fila a 320 px. El teclado permite seleccionar los 64 caracteres y reintentar la copia. A 1280 px la alternativa manual queda a la derecha. La identidad de píxeles entre sesiones sigue abierta.

## OBJETIVO ORIGINAL

Revisar de forma independiente el criterio de la [spec, apartado de copia manual estrecha](../../docs/specs/0688-rebrand-simetria-pantallas/spec.md#embarques--copia-manual-en-cabecera-estrecha--task_443f122cd256) y el [handoff de implementación](task_443f122cd256.md). Proyecto `SoftAgentes/DTDCARGO`, host Windows local Orca. Director `orca_session_id:14b98827-b1e5-41f3-aee0-c72c837f96fc`, tarea `task_9d26c5ba708b`, dispatch `ctx_1ff3918286e8`, Worker `orca_session_id:7384febc-d5bf-423a-9ad4-bdba17112215`. Ruta del hijo `C:\Users\AKX generator\Desktop\Developer\Orca\DTDCARGO\f9-dictamen-copia-0688`.

## COMPLETADO

- La base, el producto medido y la cabeza forman una cadena de dos commits. El primero cambia el consumidor y la spec, el segundo agrega únicamente el handoff original. En producto medido y entrega, el blob de `EmbarquesClient.tsx` es `a0772f19493dc32a5488ec036bae7d82ef03d27d` y el de la spec es `d58a6ccc19257214936dfefe62e8f7d481c7426b`.
- En `EmbarquesClient.tsx:1062` la nueva clase identifica el contenedor flex. En las líneas 1249–1256, `@media (max-width: 640px)` incluye el límite. La fila pasa a columna con `:has(input[readonly])`; solo el `span` hijo directo que contiene ese campo se estira y recibe margen `var(--s-2)`. El límite de 640 px se comprobó en la fuente. Los anchos observados en el banco fueron 320 y 1280.
- El expansor nativo conserva `aria-expanded`, `aria-controls` cuando abre y su handler (líneas 1069–1074). `CopiarCodigo` es hermano del expansor (línea 1197). La primitiva conserva botón con nombre, relación con la ayuda, estado anunciado por `role="status"`, campo de solo lectura y selección en foco (`CopiarCodigo.tsx:33–43`). La fila también puede alojar `MontoOculto` cuando el consumidor recibe esos datos. La variante del banco acredita la cabecera ficticia DDP 64 que aparece en las capturas.

## VALIDACIÓN

**Procedencia e integridad · PASÓ.** Banco de la entrega en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_443f122cd256`, antecedente en la carpeta hermana `task_148aaae1f5b8`. Recalculé SHA-256 de los 41 archivos de `sha256.json` y cotejé las 65 fuentes de `source-hashes.json` con los bytes de los blobs Git de la entrega. Frente al manifiesto histórico difiere solo `EmbarquesClient.tsx`. Verifiqué las huellas históricas de `controls.json`, `source-hashes.json` y `coverage-15.json`. Revisé los cuatro PNG de la entrega y `copy-manual-320.png` del histórico. Los anchos de la tabla siguiente son píxeles CSS del DOM. Los PNG del candidato tienen 310 × 899 y 1270 × 900 píxeles.

| Viewport y estado | Expansor, ancho × alto | scrollWidth / clientWidth | Ubicación de la copia |
|---|---:|---:|---|
| 320 histórico, reposo | 200,30 × 363,77 | 200 / 200 | Derecha |
| 320 histórico, manual | 40 × 1180,29 | 136 / 40 | Botón y ayuda cruzan el código partido carácter por carácter |
| 320 candidato, reposo | 202,51 × 363,80 | 203 / 203 | Derecha |
| 320 candidato, manual | 276,80 × 243,75 | 277 / 277 | Debajo, con 8 px entre cajas |
| 1280 candidato, reposo | 1162,51 × 73,15 | 1163 / 1163 | Derecha |
| 1280 candidato, manual | 630,61 × 237,30 | 631 / 631 | Derecha |

**Geometría y teclado · PASÓ.** Recalculé sobre `interacciones.json` los diez estados a cada ancho: reposo, pendiente, resuelto, rechazo, campo con foco, recuperado, API ausente, campo con foco sin API, colapsado y expandido. Los 20 estados tienen cajas de texto medidas, cero cruces con los hijos del bloque de copia y cero cajas de texto fuera del ancho del expansor según la tolerancia de 1 px de la sonda. Conservan el código, DDP 64 y su referencia. En la captura estrecha el código envuelve en líneas legibles. El input muestra una porción en su ancho visible y conserva el valor seleccionable completo.

El arnés inicia con foco programático en Copiar. Doble Enter en pendiente produce una sola llamada con el código. El rechazo presenta la ayuda y mantiene foco en Copiar. Tab selecciona [0,64] en el campo. Shift+Tab y Space producen la tercera llamada, «Copiado», desaparición del campo y dirección de fila. Con la API ausente vuelve la ayuda, el contador se mantiene en tres y Tab vuelve a seleccionar [0,64]. Con foco colocado en el expansor, Enter colapsa y Space expande, con foco en el mismo botón y cambio de `aria-expanded`. No se midió navegación completa desde el inicio de la página ni lector de pantalla.

**Tabla F7 · PASÓ el contrato focal.** El comparador de escritorio observa la primera tabla de grupo con Adjuntos. En las ocho etapas de copia a cada ancho son estables el ancho, el marco y las nueve columnas. Hay nueve `col`, nueve encabezados con `scope="col"` y nueve celdas en la primera fila. En orden aparecen Selección, Código, Ruta, Servicio, Estado, Progreso, CBM, Adjuntos y Creado. Anchos declarados en px: 48, 180, 200, 140, 140, 190, 90, 108, 110. A 320, tabla 1206 y marco 251,20. A 1280, tabla 1209,60 y marco 1211,20. La sonda consulta el primer marco del documento, por lo que colapsar DDP 64 no identifica por sí solo la tabla que devuelve en ese estado.

**Contraste histórico estricto · FALLÓ en 20 de 144 aserciones.** Verifiqué los nombres fallidos contra los resultados individuales en `oraculo-estados.json` y las mediciones de origen. Las 124 restantes pasaron.

| Clase | Fallos | Evidencia |
|---|---:|---|
| Outline del campo y del expansor | 8 | En ambos anchos, 2 estados del campo y 2 del expansor. La expectativa era 2 px sólidos. El candidato registra azul sólido de 1,6 px, foco activo y selección o expansión correctas. |
| Ancho de la tabla de escritorio | 8 | Las ocho etapas de copia miden 1209,60 frente a 1208 históricos, fuera del margen estricto de menos de 1 px. El marco histórico mide 1210. |
| Dimensiones ordinarias del expansor a 320 | 4 | Frente al histórico, reposo y pendiente aumentan 2,21 px de ancho, con diferencias de alto inferiores a 0,05 px. Resuelto y recuperado aumentan 2,21 px de ancho y disminuyen 11,97 px de alto. En los cuatro estados el selector manual está inactivo. |

**F9 por sitio · PASÓ.** Ejecuté `analizar` y `extraerSitios` del escáner versionado sobre los dos blobs de la base y los de la entrega. Contrasté inventarios completos por fuente, firmas, ordinales, hashes de fragmento, rangos de uso y trazas de declaración con `coverage-15.json` y `f9-sitios.json`. TSX conserva 58 firmas y 60 instancias, CSS conserva 1 y 1. Las 15 filas tienen delta crudo cero. Ambos extremos de las anclas y de sus trazas se desplazan +47 bytes UTF-8 en la fila 18, +289 en 19–31 y 0 en 32. Servicio y Estado (26 y 27) conservan sendos usos de 140 con firma compartida y ordinal distinto. El SHA-256 completo del TSX pasa de `2e9c153d9506d785b193ca6d9e7ec88941ff01f958f7e3a5b6857c1d93a7f49a` a `c70ced750e14e1c181a603fdd747401598286f7374417b29dc39e3cba4efeafc`. El CSS conserva `0bff0aaf2a1e1f1f1b46d552b1221823f6ce07bb954121e6535e8f83f02376fb`. Cero créditos F9. Un set anterior ligado al hash completo del TSX requiere relectura.

**Alcance de las pruebas.** Esta revisión usó Git, recibos, capturas y escáner local. El banco original registró Vitest 10/10, lint y tipos focales aprobados tras corregir la ruta de tipos de Next, cápsula versionada aprobada y registro derivado del plugin desactualizado. Navegador nuevo, `pnpm verify` y gate general F9: NO EJECUTADOS en este despacho.

## COMMITS

Base `5690fdb007316f0a6a3bc93f00f6d8e5c1d48e7e`. Producto medido `3bb1926972d996389139af45b698c9dab2baa068`. Entrega revisada `136eb48b915c77ca26cd9055f341ddaefbc61101`. El commit del dictamen agrega únicamente este handoff.

## PR / BRANCH

Rama local `SoftAgentes/f9-dictamen-copia-0688`. Guard y claim adquiridos con owner `7384febc-d5bf-423a-9ad4-bdba17112215`. La liberación posterior al commit se confirma al Director en el cierre de Orca.

## PENDIENTES DE ESTA TAREA

Ninguno para el dictamen focal. Para atribuir las diferencias históricas o certificar paridad visual, el Director puede reservar un turno A/B. Servir base A y producto B con el mismo arnés, fixture, fuentes, CSS de entorno, navegador, zoom, DPR, barras y densidad. Registrar versiones, `innerWidth`, `clientWidth`, escala y fuentes cargadas. Alternar A–B–A a 320 y 1280, con el mismo scroll y foco, y tomar las medidas y capturas tras cargar fuentes y estabilizar el layout. Comparar por estado, conservando la tolerancia histórica de diferencia absoluta menor de 1 px para dimensiones. Para foco, cotejar estilo, color y grosor entre A y B y conservar por separado la expectativa histórica de 2 px. Para la corrección, B debe tener cero cruces, código completo seleccionable, columna solo en modo manual estrecho y retorno a fila tras el reintento. Una diferencia repetida entre A y B con A estable habilita investigar el cambio. Si A también difiere del histórico y coincide con B en los controles, registrar la divergencia del banco histórico sin asignarle una causa más precisa.

## FUERA DE ALCANCE DETECTADO

La cobertura corresponde al fixture sintético hidratado y a su portapapeles simulado. La aceptación global F7/F9, las variantes con controles opcionales, el zoom accesible, Next autenticado, CI y release requieren su propia evidencia. El intento de actualizar la memoria compartida por fast-forward falló y se consultó el índice local. El impacto documental de este encargo se limita al dictamen.

## HANDOFF AL DIRECTOR

Registrar APPROVED sobre la cabeza de entrega indicada para este defecto. Mantener las 20 discrepancias en el registro con sus clases y reservar el A/B únicamente si se necesita atribución causal o paridad entre versiones.
