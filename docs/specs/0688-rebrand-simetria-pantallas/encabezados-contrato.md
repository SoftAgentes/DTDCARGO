# Contrato progresivo de encabezados · SDD-0688 §6

Base de alta: `13f4609161a26886b906058b885028f445072037`. Alcance: QA/spec, sin cambiar producto. La [matriz por ruta y superficie](encabezados-matriz.md) y el [manifiesto de pendientes y escenarios](encabezados-pendientes.json) son parte del contrato. No declaran terminada la adopción de SDD-0688.

## Qué cuenta cada número

El inventario de referencia inspeccionó 700 TSX bajo `app/studio`, sin tests. El analizador TypeScript reproduce los 100 sitios exactos por archivo/línea/tipo: 93 `<h1>` literales y siete instancias directas de `EncabezadoPagina`. Uno de los 93 es la implementación del componente canónico: quedan **92 identidades literales pendientes**, no 93 pantallas pendientes. Las siete instancias corresponden a calendario, clientes, CN, CRM, dashboard, embarques y tracking; varias viven en componentes cliente o intermediarios.

La matriz tiene 161 entradas: 95 páginas de módulo, 43 layouts, cinco redirects sin UI, ocho archivos de slots, cinco estados de error/no encontrado, dos páginas de autenticación, dos paneles embebidos y una superficie de impresión con cuatro variantes. Una entrada de layout o impresión no es una URL extra. Los archivos de slots se identifican por su ruta de código: su URL efectiva y su coexis­tencia con la página dependen de la navegación de Next.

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
