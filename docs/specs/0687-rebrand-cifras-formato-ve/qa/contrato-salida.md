# Contrato de salida y paridad de cifras

Base congelada: `9d4a48a8ccac58f2d0b023bb7adacbe224c808c7`.
Encargo: `task_e819256e6e2f`. No modifica producto.

Se reutiliza el criterio de `fechas-contract.test.ts`: pendientes congelados y
bajas que obligan a actualizar la lista. El control nuevo usa sitio AST y no
solo archivo o total: ruta, dueño sintáctico, método, firma de tokens y cantidad
de repeticiones. Una retirada no paga una introducción distinta. Cambiar líneas,
espacios o comentarios no cambia la firma; modificar la expresión sí exige
revisión. Dos llamadas idénticas bajo el mismo dueño tienen multiplicidad.

`scripts/qa/fixtures/formato-salida-base.json` partió de 75 firmas, cada una con
expresión real y justificación: 65 lecturas humanas pendientes, 4 exportes
humanos, 2 APIs compatibles y 4 locales dinámicos revisados conservadoramente.
Son pendientes de esta base, no autorizaciones para añadir usos ni declaración
de cumplimiento global. Para una migración, retirar su entrada; no regenerar
la lista para aceptar una introducción. No se exime una carpeta de producto.

### Integración y binding visible · task_45e0bc121835

En la composición `d31753859` se retiran selectivamente tres firmas ya migradas:
`lib/portal/portal-types.ts`, `lib/studio/agent-types.ts` y
`lib/studio/costing/types.ts`. La lista activa queda en 72 firmas, cero altas.
`reductions` conserva los tres registros originales completos y los SHAs de
composición y arnés; no se regeneró la lista ni se alteró la matriz de ICU.

El P2 del revisor mostró que una constante exterior `l='es-VE'` podía ocultar
el parámetro homónimo de `function f(l)` llamado con `en-US`. El analizador
ahora consulta el binding visible mediante el binder de TypeScript sobre un
solo SourceFile en memoria, sin librerías, imports ni diagnósticos de tipos.
Parámetros (incluido default), imports, destructuring y bindings mutables se
tratan como dinámicos; solo se sigue el inicializador de una const simple
resuelta en su ámbito. La protección de ciclos usa identidad de declaración.
Constantes reales de función/bloque se conservan; bloques y funciones hermanas
no se mezclan. No se infiere el locale de un parámetro a partir de un caller.

Los controles cubren el parámetro sombreado con llamada inglesa real,
parámetros de flecha/default/desestructurados, catch, var y bloque mutable,
alias local del parámetro, constantes locales y ámbitos hermanos. El gate
registra la introducción dinámica. Matriz anterior de 72 textos conservada:
los blobs y SHA-256 de money.ts, cifras.ts y cbm.ts coinciden con ba6a092fe.

| Caso | Clasificación y alcance |
|---|---|
| Importe, tasa, cantidad o conteo visible | Se congela por sitio, incluso en proveedor, debug, moneda no USD y helpers locales. No cambia su salida desde QA. |
| Formateador compartido compatible | Se clasifica explícitamente y se congela; no se confunde el contrato histórico de `fmtUsdCompact` con `fmtUsd`. |
| PDF, recibo e impresión | Son texto humano, por eso se conservan los cuatro sitios como pendientes. Un PDF no es un dato máquina por su extensión. |
| CSV, Excel numérico, DTO y cálculos | No se declaran humanos por una búsqueda de texto. En esta base no apareció un sitio `en-US` de esas categorías entre los 75. `toFixed` se inventaría aparte, sin prohibirlo ni localizarlo automáticamente. Una futura llamada de locale no reconocida exige revisión, aunque esté en un exportador. |
| Fechas | `toLocaleDateString`/`toLocaleTimeString` no son el objetivo numérico. Un receptor AST `new Date(...)` se clasifica como fecha. El sitio dinámico de `PackingListGuidedForm` usa `new Date(entry.t)` y queda fuera del gate numérico. Una fecha cuyo tipo no se pueda probar no se exime por el nombre de variable: queda en revisión conservadora. |
| Pruebas y fixtures | Se enumeran aparte por `.test`, `.spec`, `__tests__`, `__mocks__`, `fixtures`. No constituyen sitios de producto. No se buscan textos dentro de comentarios ni strings de código simulado. |
| Identificadores | Un código, shipping mark, locale literal, URL o nombre de moneda no es una llamada de formato numérico. No se localizan ni se cuentan por mencionar `en-US`. |
| Locale dinámico | Se incluye si es desconocido o si una rama local puede ser `en-US`; no se presume que es inglés ni se excluye silenciosamente. |

El recorrido cubre `.ts/.tsx/.js/.jsx/.mts/.cts/.mjs/.cjs` bajo `app`,
`components` y `lib`, como §1; no recorre docs, scripts, salida de build ni
dependencias. Reconoce llamadas y constructores, acceso opcional y con
corchetes, constantes locales, ternarios y aliases locales de NumberFormat.
No es análisis de flujo interprocedimental ni type checking: símbolos de locale
importados/desconocidos quedan como dinámicos. Un wrapper arbitrario que oculte
por completo el nombre del método necesita análisis adicional, no está
acreditado por este control. No es auditoría general de todos los formatos.

## `toFixed` se trata aparte

`inventario-tofixed.json` enumera 203 sitios AST: 195 de producto y 8 de pruebas.
No es una lista de infracciones visuales. Es un inventario fechado para revisar
contexto: la devolución puede alimentar un Number, una operación, texto, una
coordenada SVG o un archivo. No se exige que baje con cada localización ni se
acepta sustituirlo mecánicamente por un formateador humano.

El control inyecta en memoria `Number(n.toFixed(4))` en el archivo real de CBM:
el sitio queda inventariado, pero no rompe el contrato de locale visible. El
otro control retira una llamada real de QuoteDrawer e introduce otra diferente
en el mismo archivo: el gate registra tanto la baja como la introducción y
rechaza el cambio aunque no aumente el número de usos. Nunca se edita producto.

## Node, navegador e ICU

`formato-paridad.ts` importa ocho APIs reales de `lib/money`, `cifras` y `cbm`.
No copia implementaciones ni adapta su salida. Nueve valores: cero, -0,
negativo, miles con decimales, cuatro cifras, millones, medida diminuta, NaN e
infinito. Son 72 textos por runtime. La referencia se guarda por API: ante NaN
`fmtUsd` conserva `$0,00`, `fmtAmountPantalla` devuelve raya y
`fmtNumeroPantalla` conserva `NaN`; el contrato no fuerza una política común.

`formato-icu-referencia.json` fija Node v24.22.1, ICU 78.3, CLDR 48.0 y Unicode
17.0, opciones resueltas y textos. El test compara versión ICU y texto, y pide
revisar expresamente un cambio de versión. No supone que el navegador use esa
misma versión: la API web Intl no la publica. El recibo web registra ICU como
`null`, motivo, user agent, opciones resueltas y el mismo vector. La igualdad
de texto es comprobable aun cuando la versión interna no sea observable.

## Reproducir

En un checkout con las dependencias ya disponibles, ejecutar en serie:

```powershell
node --test scripts/tests/cifras-salida-contract.node.mjs
node scripts/qa/formato-salida-inventario.mjs
node scripts/qa/formato-paridad.mjs "$env:LOCALAPPDATA/DTD-rebrand-evidencia/task_e819256e6e2f/paridad"
```

El último comando prepara HTML sin red ni servicios y recibo Node. Cargar
`paridad.html` en Chromium mediante Orca, leer `globalThis.reciboCifras` y guardar
el resultado; comparar `vector` contra `node.json` y la referencia. El bundle
usa esbuild ya transitivo de tsx. No instala paquetes. La prueba nativa entra
automáticamente por discovery del harness existente. Esto no sustituye verify,
build, pruebas de pantallas autenticadas ni aceptación visual.

La comparación automática del recibo web guardado se ejecuta con
`node scripts/qa/formato-paridad.mjs --comprobar ruta/al/recibo-navegador.json`.
Exige identidad del runtime, user agent, referencia ICU Node y los 72 textos
exactos; un desacuerdo sale distinto de cero. `fuentes.json` conserva hashes
SHA-256 de los tres módulos reales y del HTML generado.
