# Contrato progresivo de encabezados · SDD-0688 §6

Base de alta: `13f4609161a26886b906058b885028f445072037`. Alcance: QA/spec, sin cambiar producto. La [matriz por ruta y superficie](encabezados-matriz.md) y el [manifiesto de pendientes y escenarios](encabezados-pendientes.json) son parte del contrato. No declaran terminada la adopción de SDD-0688.

## Qué cuenta cada número

El inventario de referencia inspeccionó 700 TSX bajo `app/studio`, sin tests. El analizador TypeScript reproduce los 100 sitios exactos por archivo/línea/tipo: 93 `<h1>` literales y siete instancias directas de `EncabezadoPagina`. Uno de los 93 es la implementación del componente canónico: quedan **92 identidades literales pendientes**, no 93 pantallas pendientes. Las siete instancias corresponden a calendario, clientes, CN, CRM, dashboard, embarques y tracking; varias viven en componentes cliente o intermediarios.

La matriz inicial tenía 161 entradas: 95 páginas de módulo, 43 layouts, cinco redirects sin UI, ocho archivos de slots, cinco estados de error/no encontrado, dos páginas de autenticación, dos paneles embebidos y una superficie de impresión con cuatro variantes. El corte F15 descrito abajo lleva la matriz a 165 entradas. Una entrada de layout o impresión no es una URL extra. Los archivos de slots se identifican por su ruta de código: su URL efectiva y su coexis­tencia con la página dependen de la navegación de Next.

`h1 posibles` enumera contribuciones de encabezados en los escenarios que el analizador pudo resolver. Se siguen imports relativos, alias `@/`, alias locales, exports nombrados y reexports nombrados; funciones y componentes cliente no se ejecutan. Se interpretan retornos, ternarias, `&&`, ramas `if`, `switch`, `await` y `children`. Los layouts se aplican de adentro hacia afuera: si un layout devuelve un estado de acceso restringido, no se añade el árbol de children que ese layout descartó. Los estados de error de Next se listan aparte y no se suman a la página sana.

El análisis reconoce `memo` y `forwardRef` importados de React. Para condiciones de ruta simples, resuelve `usePathname` importado de Next, alias locales, limpieza de barra final y comparaciones literales. Así `AdminHeader` pertenece a `/studio/admin` y no se suma artificialmente a las subrutas. No se ejecutan hooks, consultas ni código de producto.

## Cómo impide regresiones

1. Cada pendiente tiene identidad `archivo#dueño#literal#hash-del-título#ocurrencia`. No depende de la línea ni de las clases CSS. El hash se calcula del contenido normalizado; renombrar o mover un pendiente exige revisión explícita, porque el gate no presupone equivalencia semántica. Dos títulos iguales simultáneos tienen ocurrencias distintas.
2. Toda alta literal falla aunque otra identidad haya desaparecido y el total siga igual. Una baja exige retirar exactamente su identidad del manifiesto; un ID obsoleto no queda como crédito para reutilizar después.
3. Los escenarios congelan procedencia, cantidad de títulos y adopción canónica por ruta. Un segundo título nuevo falla incluso si se intenta sustituir una deuda literal por dos canónicos manteniendo el total. Las combinaciones múltiples preexistentes se conservan como deuda de ese escenario; no permiten introducir procedencias nuevas.
4. Una ruta nueva debe aportar un único título canónico en cada escenario resuelto. Una ruta ya adoptada no puede perder su título al delegar o sustituir el cliente. El propio `EncabezadoPagina` se inspecciona: no se presupone que sigue devolviendo un h1 si alguien lo cambia a h2 o agrega otro.
5. Cambiar los escenarios requiere reconciliar el manifiesto y la matriz, además de pasar las reglas anteriores. Actualizar el manifiesto no autoriza ampliar pendientes frente a su versión anterior.

La comparación de versiones del CLI usa las últimas dos revisiones del manifiesto; en un diff local toma la última versión distinta, y en un commit que ya actualizó el manifiesto conserva la comparación con su versión anterior. Para una revisión/integración reproducible, fija `QA_ENCABEZADOS_BASE` al SHA revisado que ya contiene este contrato. Un ref explícito sin manifiesto falla; solo el alta inicial puede carecer de historial del manifiesto. No hay un comando que regenere automáticamente la deuda permitida.

## Comandos focales

Desde la raíz del worktree, con dependencias coincidentes:

```text
node node_modules/typescript/bin/tsc -p scripts/qa/tsconfig.encabezados.json
node --test --test-reporter=tap scripts/tests/encabezados.node.mjs
node scripts/qa/encabezados.mts
node scripts/qa/encabezados.mts --inventario
node scripts/qa/encabezados.mts --escribir-matriz
```

El primer comando usa TypeScript real con modo estricto; el segundo ejecuta positivos y negativos aislados con SSR React de referencia, el contrato sobre el árbol real y un subprocess del CLI con entorno mínimo. `scripts/tests/encabezados.node.mjs` queda descubierto por `discoverHarnessTests`: entra en `harness:test` y en el paso `harness` del verify normal. Aquí solo se ejecuta ese archivo focal. Los casos importados se llaman `encabezados-casos.mts` para evitar que Vitest descubra por separado pruebas de `node:test`. El tercero es el gate ejecutable. El último solo actualiza la matriz, no los permisos del manifiesto. El CLI usa archivos y Git del checkout; no necesita variables privadas ni un archivo en LOCALAPPDATA.

## Impresión y estados alternativos

`DiplomaPrint.tsx` contiene cuatro h1 de nombre del estudiante en `VariantA/B/C/D`. Las condiciones `variant === "A"`, etc., son excluyentes; no son cuatro títulos simultáneos en un diploma. La matriz también inspecciona cada variante por separado y exige preservar su contribución única al compararla con su escenario congelado.

`/studio/academia/diplomas` puede contener el encabezado del módulo y dos copias del diploma, una de vista previa y otra de impresión: el análisis encuentra escenarios con uno o tres h1 estructurales. **Eso no prueba tres títulos visibles por pantalla**: las reglas de CSS, selección y medios de impresión necesitan render real. Se conserva la deuda literal y la combinación existente; no se eleva a cumplimiento universal ni se oculta eliminando esos sitios del inventario.

Los estados de error dentro de un componente son ramas, no páginas adicionales. Una rama heredada sin título queda registrada como pendiente de su escenario; el gate no inventa un h1 ni reescribe el producto para poder pasar. Los redirects puros sin UI se excluyen de la exigencia de encabezado; las guardas de autenticación que preceden a una página no convierten toda la página en un redirect.

## Límites que necesitan render real

- Slots paralelos e interceptados: la matriz inventaría sus ocho entradas, pero no modela el router de Next ni todas las combinaciones overlay/página/historial. Falta comprobar el árbol compuesto en navegación directa e interceptada.
- CSS (`display`, visibilidad, portales y medios de impresión), Suspense real, hidratación, breakpoints y condiciones de permisos/datos: los escenarios son posibilidades estáticas, no observaciones del DOM.
- Se propagan contribuciones JSX de props locales cuando la función las renderiza: parámetros desestructurados y alias, acceso `props.titulo`, desestructuración local, reenvío por atributo y spread del objeto props conocido, children y defaults JSX simples. Una prop descartada no suma títulos. No se evalúan valores arbitrarios ni todas las correlaciones entre estados: las transformaciones de una prop con JSX mediante llamadas y los accesos por rest/computados se marcan como opacos cuando se detectan; necesitan render. Se reconocen igualdades de variantes sobre la misma expresión y el caso simple de pathname. No es un intérprete completo de JavaScript ni una prueba de exhaustividad de los valores del dominio.
- Imports de librerías, namespaces, `export *`, componentes dinámicos, HOC distintos de los dos React reconocidos y componentes construidos por llamadas pueden requerir revisión. Un componente opaco no aporta títulos al conteo resuelto; sus children explícitos sí se conservan. Los casos construidos por llamada, recursión, repetición con títulos y try con retornos se marcan cuando se detectan. No se afirma que toda forma opaca sea detectable.
- Los `.map` que producen encabezados se marcan como repetición: el AST no conoce la cantidad real de filas. Si se exceden 128 combinaciones, el escenario se marca incompleto. Una fila con conteo cero e incertidumbre no demuestra ausencia de título.
- La presencia estructural de un h1 no demuestra que su texto dinámico sea no vacío, traducido correctamente o accesible. La verificación real debe contar títulos por pantalla/estado y validar su contenido, también en errores y overlays.

## Reconciliación posterior de Nómina/TMS

Este hijo permanece en `13f460916`; no toca el hijo de Nómina/TMS ni da sus bajas por integradas. Al componer esos cambios, retirar únicamente estas dos identidades si sus diffs efectivamente sustituyen los títulos por el canónico:

```text
app/studio/(app)/nomina/page.tsx#NominaPage#literal#cd7922c7a77643ae#1
app/studio/(app)/tms/page.tsx#TmsPage#literal#b100f8fdced36d4f#1
```

La lista pasaría de 92 a 90 si esas son las únicas bajas. Recalcular los escenarios de esas dos rutas y regenerar la matriz, exigiendo un título canónico sin duplicación en sus ramas resueltas. No retirar por asociación el título de la ficha de empleado ni cambiar estados de error u otros módulos. Conservar recibo antes/después en el hijo del integrador.

## Revisión de props sobre def0f9802

El control SSR reprodujo un falso negativo: `<Titulo/>` más `<Cabecera titulo={<Titulo/>}/>` con Cabecera local que devuelve `{titulo}` rendía dos h1, pero el escáner veía uno y no declaraba incertidumbre. Ahora ambas contribuciones se siguen hasta el punto donde se renderizan; dos h1 directos y dos mediante prop fallan de la misma manera. El control con Cabecera que descarta titulo sigue dando SSR=1, AST=1 e issues vacías. Reenvío, alias y acceso al objeto props tienen referencia SSR; una transformación no demostrada produce `RENDER_REQUERIDO`, sin inventar un conteo de títulos.

La corrección reinterpreta cinco rutas históricas sobre los mismos 700 TSX, sin cambiar un archivo de producto ni una identidad pendiente:

| Ruta de código | Escenarios anteriores → actuales | h1 resueltos antes → ahora | Motivo |
|---|---:|---|---|
| clientes/@ficha/(.)ficha/[markbox]/page.tsx | 1 → 13 | 0 → 0, 1 | Encabezado pasado por prop a ClientDetailClient; ramas conservadoras de encabezado/datos |
| clientes/[markbox]/page.tsx | 1 → 13 | 0 → 0, 1 | Mismo encabezado delegado en acceso directo |
| embarques/@ficha/(.)ficha-cliente/[markbox]/page.tsx | 3 → 15 | 0, 1 → 0, 1 | La rama cliente conserva la delegación de encabezado |
| embarques/page.tsx | 1 → 1 | 1 → 1 | Spread de datos no resuelto: ahora explícito en incertidumbre |
| tracking/[id]/page.tsx | 1 → 1 | 0 → 0 | JSX transformado por llamada en ShipmentHeader: ahora explícito en incertidumbre |

Estos números son escenarios estáticos y no renders históricos observados. No se dan por tituladas las ramas conservadoras que siguen en cero. Las 92 identidades siguen iguales; no se reconcilian todavía las dos bajas de Nómina/TMS.

La transición de análisis queda acotada en [encabezados-analisis-props.json](encabezados-analisis-props.json): hashes SHA256 completos de los manifiestos anterior y nuevo, digest de los TSX normalizados y las cinco rutas exactas. El CLI acepta únicamente esa pareja exacta para reinterpretar escenarios; conserva el conjunto anterior de pendientes para impedir altas. Cualquier otro manifiesto vuelve a la comparación normal. Los negativos prueban hash/ruta alterados, ampliación de pendientes y un segundo h1 posterior al certificado. Esto permite ejecutar el gate en un checkout limpio del nuevo commit, incluido su historial local, sin desactivar la comparación progresiva ni requerir una variable privada de base.

## Conciliación integrada F15 · task_13b3ed8d5596

Base `bff988492ea70fc541f924f739258e023ee240a2`; merge normal `10cfbbadf1c6c62f588d0ced0dc7f5a665aee66e` con F15 `eea2b6e2c98467a1f2c886ef5fa474eb9b1a2c90` (incluye producto `3689cb5d9` y cierre posterior solo documental). La spec conserva los apéndices de ambos padres: 42 encabezados de sección de la base y 37 del lado F15 comprobados presentes. No se edita la fuente F15 ni EncabezadoPagina después del merge.

El recibo de seis fuentes del prototipo `f0c662802` registra dos h1 retirados:

```text
app/studio/_components/EstadoNoDisponible.tsx#EstadoNoDisponible#literal#b45f50c9cf270b5e#1
app/studio/error.tsx#ErrorDeStudio#literal#99a1bcf5abd77166#1
```

**Ninguno pertenecía a los 92 pendientes de bff.** Desde la base asignada se conserva la lista completa por identidad, con cero altas y cero bajas; no se descuentan dos ni se dejan créditos ficticios. El nuevo inventario tiene 706 TSX, 93 literales, nueve instancias canónicas y 165 entradas. Se agregan al manifiesto únicamente tres superficies reales ya adoptadas:

| Superficie nueva | Escenario | h1 | Canónicos | Incertidumbre |
|---|---|---:|---:|---|
| app/studio/error.tsx | principal | 1 | 1 | ninguna |
| app/studio/not-found.tsx | principal | 1 | 1 | ninguna |
| app/studio/(app)/not-found.tsx | principal | 1 | 1 | ninguna |

Los escenarios existentes de bff se comparan íntegramente y permanecen iguales. El manifiesto se construye con sus valores previos y esas tres adiciones verificadas, no mediante una regeneración de deuda. `check(actual, manifiestoNuevo, manifiestoBff)` pasa por las reglas ordinarias, sin whitelist ni transición excepcional. El campo reconciliationF15 conserva base, merge, fuente F15, superficies y hash previo. El certificado de props anterior permanece intacto: no se amplía ni se usa para esta conciliación.

El catch-all `app/studio/(app)/[...rutaNoDisponible]/page.tsx` se clasifica `notFound sin UI` por AST, sin registrar un falso escenario de módulo sin título. La regla es deliberadamente estrecha: import nombrado de valor `notFound` desde `next/navigation`, incluido alias; export default de función normal no generadora; módulo compuesto solo de imports y esa función; cuerpo con una única llamada directa, sin argumentos, como expresión o return. No acepta sombreado por parámetros, imports type-only, declaraciones/código adicional de módulo, helpers locales/importados, condiciones o try/catch. Los vacíos de sintaxis se ignoran. Las formas más amplias quedan como módulos y exigen revisión, aunque pudieran terminar en notFound en ejecución.

Los controles usan el `notFound` real de la dependencia Next en SSR: import directo y alias producen `NEXT_HTTP_ERROR_FALLBACK;404`. Un homónimo local, una rama con UI, una excepción capturable, otro helper opaco, una entrada sustituible y un generador no reciben la exención. Un duplicado conserva dos h1 en SSR y el rechazo SEGUNDO_H1; un homónimo sin título conserva TITULO_PERDIDO. No se cambiaron los fixtures o expectativas anteriores para lograr aceptación.

Hash SHA256 canónico del manifiesto bff: `36cca51d39dc23fa341e40f30a2a685974a4fce28fff10a11e92d33a6f099fd1`; del conciliado: `f621d27d1c94d6ef25daf7c51501f9d70411f46a606fae78857716cdc1d0386f`. Los seis hashes de fuentes y el antes/después se conservan en el recibo local `task_13b3ed8d5596/conciliacion.json`. Fuentes de error y pieza coinciden con el commit F15 final; el hash de la pieza canónica permanece `bce9df81f4cef05e70f0ef14ca250ce42dc0f613303ce3329892fb69b86efbd9`.

Esta clasificación no prueba la selección visual de límites de Next, el foco de navegador, slots ni CSS. Se conserva la evidencia Next anterior como evidencia fechada, sin atribuirla a esta composición ni repetir navegador o verify.

## Composición revisada Nómina/TMS sobre Pila · task_964f5576b134

Base b050648f3, merge normal a06de18ee con e2c895e1a revisado independientemente. Se conservan ambos apéndices de spec, las 13 fichas y todas las fuentes del registro, el analizador F15 (incluido notFound puro), sus casos Node/SSR y el certificado de props. Solo se retiran NominaPage cd7922c7a77643ae y TmsPage b100f8fdced36d4f: 92→90 pendientes por identidad, sin altas ni créditos. Sus escenarios principal conservan titles=1, pasan canonical=0→1 y unknown=[]; los demás escenarios, pendientes y metadatos permanecen idénticos a la base. No se regenera deuda desde el inventario.

CLI de esta composición: 709 TSX, 91 h1 literales, 11 sitios canónicos y 165 entradas de matriz. El h1 de EncabezadoPagina suma un sitio literal en el CLI y se excluye de pending (90); los once sitios canónicos no equivalen a títulos renderizados ni a las trece fichas del registro. Se mantiene el contrato progresivo ordinario, comprobado contra b050648f3 y con historial automático del CLI; el certificado de props no se amplía. La matriz solo cambia dos filas de canónicos 0→1. Recibo por identidad, escenarios y blobs en assets/nomina-tms-composicion/conciliacion.json; banco Node/SSR sobre 4481bd09e completado 51/51, exit 0 sin omisiones, tras cierre ligero de Club. El CLI con historial automático pasó dentro del banco y el CLI adicional con base explícita b050648f3 pasó por separado, sin variables privadas de aceptación ni excepciones nuevas. Sin navegador ni verify general; turno cedido a Calendario al finalizar los procesos.

## Despacho · objetos locales y variantes de creación · task_76ccff96804a

Base `dc2bacf5724fe75bffaa3732eb7d085a61d06f36`. El fallo de `task_9ed6b885728f/pasos/harness-intento1.log` corresponde al inventario/CLI de este contrato, no a una pérdida observada del encabezado. `DispatchPage` conserva su h1 literal «Cola de despacho» fuera del cliente. `createDrawerVisible` decide entre el resultado persistente y `CreateOdDrawer`; el shell real del cajón titula con h2.

El analizador sigue propiedades de objetos literales locales `const` y spreads simples, incluidas las estructuras reenviadas como prop hasta otro spread. Conserva las contribuciones de JSX por propiedad: una prop descartada no suma títulos; una prop renderizada sí. Getters, claves computadas, variables mutables, escrituras, alias que escapan y llamadas que reciben el objeto no se certifican como objetos locales inmutables y siguen exigiendo revisión. No se ejecuta código de producto durante el análisis AST. La correlación de `!binding` con `binding` se limita al mismo identificador simple y se usa para descartar combinaciones contradictorias, sin renombrar los guards históricos. No se supone equivalencia entre expresiones arbitrarias.

No hace falta conciliar el manifiesto: los objetos `createResultado` y `resultado` no agregan títulos y ambas alternativas conservan la misma contribución. Despacho vuelve al escenario `principal` existente, con un título, cero canónicos y `unknown=[]`. La identidad es `app/studio/(app)/despacho/page.tsx#DispatchPage#literal#920b17449d6a3a20#1`. El manifiesto y la matriz completos quedan idénticos por bytes; permanecen las 90 deudas, sin altas, bajas, créditos ni certificado nuevo. Los demás escenarios permanecen iguales, comprobados por el gate ordinario y la comparación exacta de matriz.

`scripts/qa/despacho-encabezados-casos.mts` se descubre desde `scripts/tests/encabezados.node.mjs`. Transpila las fuentes reales de página, cliente, tabla, resultado, cajón y shell con TypeScript y produce SSR React. Las consultas, acciones, navegación, realtime, traducción y efecto de foco se sustituyen por dobles cerrados en memoria; una allowlist bloquea cualquier dependencia adicional. El fixture usa selecciones ficticias A/B y callbacks reales de selección, cantidad, apertura, envío y cierre; comprueba un único h1 con/sin cajón, h2 del cajón, aviso de error/éxito persistente del lote enviado y conservación de B si cambia durante el envío. Los mutantes sobre la fuente de página duplican o retiran el encabezado únicamente en memoria y cambian el conteo SSR a dos o cero.

**Límites:** el adaptador de hooks reconstruye estados secuenciales para SSR; no acredita scheduler concurrente, transiciones optimistas reales, hidratación, foco, CSS ni interacción de navegador. Los efectos no se ejecutan: el cierre automático por efecto queda fuera de este recibo; se invoca el callback real de cierre. Cancelación no se ejercita y falla explícitamente si el fixture la alcanza. El análisis de objetos no es un análisis universal de alias, mutaciones entre funciones ni código dinámico; componentes externos y transformaciones no modeladas conservan los límites anteriores. No se ejecutó navegador, servicio ni verify general.
## Encaje preparado de rest y SSR · task_9d55c35b3885

Preparación inicial, posteriormente verificada en el recibo de cierre de esta tarea. Se conserva la incertidumbre histórica de la llamada transformada en ShipmentHeader. El nuevo reenvío de DataSection a DataContent se trata mediante un análisis acotado del objeto rest de props conocido: retirar claves desestructuradas y seguir únicamente su spread, manteniendo opacos los accesos directos/computados. Escrituras, alias y escapes no modelados continúan requiriendo render. Las dependencias de useEffect/useLayoutEffect importados de React comparan identidades; sus callbacks se inspeccionan también. Un helper local solo puede recibir el objeto si desestructura claves estáticas sin rest y sus bindings se leen exclusivamente como condiciones de if; el retorno/reenvío/transformación de esos valores no recibe la exención. Los demás casos continúan opacos.

Se preparan referencias SSR/AST de reenvío, descarte, pérdida/duplicación y controles de mutación/escape, junto a render de los consumidores Tracking reales con datos ficticios y acciones cerradas. El SSR Despacho admite solo Link semántico para conservar el enlace de reglas; no acredita navegación Next y sigue rechazando imports no autorizados. El helper notFound compartido se importa desde Dashboard con specifier `.mjs`, a comprobar con TypeScript y Vitest reales, sin cambiar el detector.

No se cambia matriz, manifiesto de 90 pendientes ni certificado de props. La tanda serial final pasó 81/81 Node, 21/21 Dashboard y 5/5 render de consumidores Tracking; tipos dirigidos y lint canónico focal exit 0. La comparación íntegra conserva la matriz anterior y su unknown de ShipmentHeader. Se rechazaron JSX devuelto por helper, escrituras, alias, escapes y hooks homónimos en los controles nuevos. El recibo de task_9d55c35b3885 diferencia versiones, ajustes posteriores sin efecto funcional del loader y selección SSR final; no se suman corridas solapadas. Los renders ejercitados conservan cero h1 propios de Header/Datos: no se declara adopción visual nueva ni conformidad universal. Cualquier conciliación posterior sigue necesitando propuesta exacta sustentada en render y revisión antes de editar esos archivos. No hubo verify o navegador.
## Corrección preparada de identidad y receptores · task_e56f4de0d998

El focal independiente sobre 077a17d65 reprodujo tres falsos verdes: hook importado sombreado, helper del módulo sombreado y delete con receptor entre paréntesis. La reparación QA exige símbolo vinculado idéntico a la declaración del módulo, única y sin reasignación, para conceder las exenciones anteriores. Si no se demuestra, se conserva incertidumbre y RENDER_REQUERIDO. No basta el nombre de una función o import. El binder del mismo AST no ejecuta código ni resuelve imports externos.

Se desenvuelven paréntesis y envoltorios de tipo del receptor en comprobaciones de escritura/delete; ante un receptor no modelado que referencia rest se conserva opacidad. Tres contrastes del revisor y equivalentes mínimos comparan conteo SSR con AST/rechazo. El focal original y su oráculo negativo se conservan externamente, separados del candidato. Pendiente la matriz final sobre commit limpio; matriz, 90 pendientes, certificado, positivo Tracking y loader Link/Dashboard permanecen intactos. Sin verify o servicios.

Cierre dirigido sobre 7a2a45594: focal exacto de regresión rojo en 077 (tres falsos verdes) y verde en candidato por opacidad/RENDER_REQUERIDO. Node 89/89, Dashboard 21/21, render Tracking 5/5, tipos dirigidos Node/app y lint canónico focal exit 0, sin editar fuentes durante la matriz. No se cambió matriz/manifiesto/certificado ni el unknown histórico de ShipmentHeader. Los ocho contrastes nuevos cubren los tres defectos y equivalencias mínimas de sombra/receptor; no constituyen un intérprete universal. Recibo y límites en task_e56f4de0d998; relectura independiente pendiente, sin verify o navegador.
## Lista positiva de referencias · task_f01a57b6a197

La revisión de 26b5 reprodujo dos escrituras del helper no reconocidas: patrón array y for-of. La corrección preparada elimina el catálogo parcial de escrituras para conceder estabilidad únicamente cuando las referencias del símbolo son su declaración y llamadas directas demostradas. Todo patrón, bucle, actualización, alias o escape no admitido conserva opacidad; no se interpreta si la asignación efectiva ocurre. Se distingue el valor de una propiedad shorthand y el target local de export specifiers para seguir el símbolo correcto.

Se agregan los dos contrastes exactos y representantes de objeto/anidación/default/rest, for-in, receptores parentizados, compuestas/update y escape shorthand, con SSR real y exigencia de unknown/RENDER_REQUERIDO. Las formas que convierten el helper en no invocable acreditan excepción SSR, no un número de títulos inventado. Pendiente matriz final con fuentes fijas; las 90 identidades/matriz/certificado y los casos anteriores permanecen intactos. Sin producto/configuración o verify.

Cierre sobre 666b2442c: focal exacto rojo en 26b5 con dos falsos verdes y candidato con rechazo de directo/array/for-of; matriz final Node 106/106, Dashboard 21/21, render Tracking 5/5, tipos dirigidos Node/app y lint focal exit 0. Los 17 casos nuevos cubren el subconjunto estructurado sin ampliar intérprete, incluyendo excepciones SSR y opacidad conservadora cuando el conteo no cambia. Matriz/manifiesto90/certificado y fuentes Link/import/render intactos por blob, sin editar fuentes durante la única matriz final. Recibo y límites en task_f01a57b6a197; relectura independiente pendiente, sin verify o servicios.
