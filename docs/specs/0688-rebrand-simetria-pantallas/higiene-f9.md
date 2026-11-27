# F9: contrato progresivo y piloto de radios

Base de producto: `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`. Primera entrega: `c4db5c22ec75e91963bced46493cbc84c5708c52`. Adopción parcial; revisión independiente y DOM pendientes después de Club.

## Gate permanente y alcance

Ejecuta `node --test scripts/tests/higiene-estilos.node.mjs` con dependencias instaladas. Esta ventana usa NODE_PATH al node_modules del checkout principal para TypeScript/PostCSS, sin copiar dependencias ni secretos.

El analizador recorre TSX/CSS versionados en app/studio. Excluye __tests__, fixtures y sufijos test/spec/stories TSX. AST TypeScript recorre atributos JSX style y resuelve objetos const locales por símbolo, aliases, propiedades, spreads y shadowing. Cuenta declaraciones por uso y contenedor, no objetos de datos sin vínculo a style. Recorre ramas condicionales directas de style y de valores. PostCSS recorre declaraciones y at-rules. Son candidatos estáticos, no infracciones automáticas.

Familias: border*Radius; padding/margin físicos y lógicos; gap/rowGap/columnGap; fontSize; width/height y min/max, inlineSize/blockSize y min/max. Acepta números, negativos y listas explícitas px/rem/em/%/vh/vw/vmin/vmax/ch/ex, cero, slash y decimales como .5rem y -.5em.

Excluye utilidades className, shorthand font, CSS-in-JS en strings, SVG, TS sin TSX, propiedades computadas, imports de estilos, bindings mutables, factorías/retornos de funciones y expresiones dinámicas. No atraviesa componentes que reciben style por props. Spreads const locales y condicionales directos sí entran; los ciclos terminan. No demuestra cumplimiento completo de VIS-01/VIS-02.

Clasificaciones: cero y porcentaje son excepciones mecánicas identificadas; dimensiones son geometría funcional **por revisar**, sin permiso automático para cambiarlas; otros radios/espacios/texto quedan pendientes. Los condicionales cero/porcentaje de MonthView siguen intactos y ahora se identifican por rama. No cambia tipografía ni medidas funcionales.

Firma por archivo + cadena de funciones/componentes + tags del contenedor JSX + propiedad/valor normalizado. CSS usa selectores/at-rules + propiedad/valor. No depende de líneas, comentarios, copy ni propiedades vecinas. Multiplicidad por contexto: una alta falla aunque haya una baja compensatoria; las bajas se permiten. Dos sitios con la misma firma/cantidad dentro del mismo contexto son indistinguibles. Callbacks anónimos se etiquetan dentro de su cadena; no se identifican instancias runtime. Renombrar componentes o cambiar la estructura JSX sí exige revisar el delta.

## Baseline y trazabilidad

Schema 2 guarda archivo, contexto legible, familia, propiedad, valor, clasificación, hash y multiplicidad con una firma por línea, reduciendo las aproximadamente 68 mil líneas anteriores a unas 7.650. No se actualiza automáticamente. Antes de regenerarlo se inventariaron las bajas en `scripts/qa/fixtures/higiene-migracion-firmas.json`: procedencia c4db5c22e y cantidades antes/después por archivo/propiedad/valor, con 54 grupos con bajas y 210 con altas. Son cambios de cobertura: datos excluidos, consumidores compartidos, ramas y decimales; no representan deuda solventada ni cambios adicionales de producto. El gate Node es manual en este slice, sin conexión a verify global.

## Piloto y recibo puntual

Siete sustituciones: AgendaView y CalendarClient (una de 10 cada uno), CalendarLegend y EventChip (una de 3 cada uno), MonthView (10 y 3), UpcomingHolidaysCard (10). No se encontraron estilos compartidos del módulo con equivalencias exactas adicionales. Producto preservado respecto a c4db5c22e.

`node scripts/qa/higiene-adopcion-recibo.mjs` compara íntegramente los seis archivos con la base histórica y confirma exactamente esas siete sustituciones. Requiere historia completa; queda fuera del gate permanente. El gate permanente verifica por AST usos/valores de tokens esperados y ausencia de reintroducción de 3/10, sin congelar copy ni exigir commits históricos; incluye una muestra con texto modificado.

CSS real: tokens.css define --r-xs=3px y --r-lg=10px. El control examina todas sus declaraciones en CSS Studio y ausencia de overrides en calendario. No hay redefiniciones de esos radios por temas/densidades. La equivalencia estática requiere confirmar cascada runtime por DOM.

Pendiente fuera del piloto: otros módulos y radios sin equivalente exacto; AgendaView conserva tres de 8, CalendarClient conserva 6/2, CalendarLegend conserva 8 y UpcomingHolidaysCard conserva 6/4. DayDrawer, FairsPanel y WeekView quedan intactos. Conservarlos no los declara aprobados.

## Validación y revisión pendiente

Ocho controles Node sin skips: inventario real; altas compensadas/cambio de valor/duplicado; exclusiones y objetos compartidos; usos focales del piloto con copy modificado; CSS real; tokenización parcial/color/copy sin altas falsas; movimiento A/B y multiplicidad; decimales CSS/comentarios y bindings con shadowing/aliases/spreads/ciclos. Mutantes solo en memoria. Recibo puntual íntegro por separado: 1/1 PASÓ. No se corrió segundo verify, build ni servidor.

DOM base/candidata PASÓ en el encargo task_c338c21f4b39, después del cierre físico de Club. Recibo durable: [calendario-radios-recibo.json](calendario-radios-recibo.json); evidencia completa en LOCALAPPDATA/DTD-rebrand-evidencia/0688-f9-visual-e33da082b, con índice SHA-256. Candidata e33da082be3ab119274c1d1a3609720085bc46dd contra base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1.

24 estados: dos versiones × tres densidades × dos temas × Mes/Agenda, viewport 1280×1000 y DPR 1. Los siete sitios de código se expanden a 11 nodos en Mes y 9 en Agenda (incluidas seis muestras de leyenda). Se registraron 240 observaciones de nodos, 960 valores de esquina y cobertura de 84 combinaciones sitio/tema/densidad/versión. Las 12 parejas tienen DOM registrado idéntico y cero píxeles diferentes: mismas identidades estructurales/textos, cuatro radios, rectángulos, fuentes, colores, padding, bordes, overflow y scroll. El layout de 240 descendientes de Mes y 130 de Agenda también coincide. Se inspeccionaron capturas claras y oscuras; no se observó diferencia visible atribuible al cambio.

Dimensiones de muestra, ancho×alto CSS px; idénticas entre base/candidata y ambos temas:

| Sitio | Normal | Compacta | Súper compacta | Radio |
|---|---|---|---|---|
| AgendaView:1 | 896×228.172 | 896×228.172 | 896×228.172 | 10px |
| CalendarClient:1 (FilterCard) | 320×274.5 | 320×258.5 | 320×252.5 | 10px |
| CalendarLegend:1 (cada muestra) | 14×14 | 14×14 | 14×14 | 3px |
| EventChip:1 | 110.703×17 | 110.703×17 | 110.703×17 | 3px |
| MonthView:1 | 896×728.5 | 896×728.5 | 896×728.5 | 10px |
| MonthView:2 (feria) | 110.703×16.344 | 110.703×16.344 | 110.703×16.344 | 3px |
| UpcomingHolidaysCard:1 | 320×108.5 | 320×96.5 | 320×92.5 | 10px |

Reproducción: genera con `node scripts/qa/calendario-radios-fixture.mjs <salida>` (F9_NODE_MODULES puede apuntar a dependencias existentes); sirve salida en 127.0.0.1:4897; abre una pestaña Orca y ejecuta `scripts/qa/calendario-radios-medir.ps1 -Page <id> -Out <salida>`; compara con `node scripts/qa/calendario-radios-comparar.mjs <salida>`. No iniciar sin relevo del Director. El generador agrega solo marcadores data-f9-site; no cambia estilos/handlers del producto. Se usan tokens.css y studio.css reales, puente tipográfico de globals.css y archivos locales Nunito Sans/Sora/JetBrains Mono. Fecha fija y datos ficticios; next/link y next/navigation son dobles locales. Reparación ESM desde 14c: [recibo focal](calendario-radios-esm-recibo.json), 4/4 controles manuales de config/entrada real ESLint 9.39.5, generación equivalente, comparación de evidencia existente y negativos separados DOM/PNG en copias. No regenera inventarios/capturas ni amplía el gate gradual de F9; el gate completo de la futura composición se revisa aparte.

Una pasada diagnóstica inicial sin puente tipográfico mostró fuente de respaldo: se conserva en diagnostico-sin-fuentes-no-aceptacion y no se usa como aceptación. El recibo final exige fuentes cargadas y familia Studio. Consola final: seis mensajes informativos React y cero errores; red capturada completa: 24 entradas, todas locales. El servidor registró peticiones favicon 404 sin impacto en esta comparación.

### Banco automático y reproducción histórica opcional

La entrada `scripts/tests/calendario-radios-esm.node.mjs` sí es descubierta por `harness:test` y `verify`. Construye fixtures DOM/PNG temporales propios, ejecuta los CLI reales y cubre paridad, diferencias DOM/PNG, valores de radios y limpieza ante error. No usa perfil de Windows, variables F9, capturas almacenadas ni ancestros Git. Solo necesita las dependencias instaladas del repositorio. Los temporales se eliminan en finally y se comprueba su ausencia.

Para el generador, `node scripts/qa/calendario-radios-fixture.mjs <salida> --synthetic-base` crea una base hipotética desde las fuentes actuales, sin comandos Git, y declara esa procedencia. Sirve para probar el instrumental; no reemplaza ni vuelve a acreditar el recibo visual histórico.

El cotejo de migración ESM aceptado de task_c702259d2053/0f5f3a617 permanece como herramienta opt-in fuera del directorio descubierto: `node scripts/qa/calendario-radios-historico.mjs --evidencia <directorio explícito>`. Conserva los cuatro controles de config/entradas, oráculo CJS de 14c, paridad y negativos sobre la evidencia aceptada, con sus atribuciones y requisitos históricos. F9_ESLINT_ROOT/F9_NODE_MODULES permiten seleccionar dependencias para esa reproducción opcional; F9_ESM_RECEIPT escribe su recibo externo si se solicita. No hay fallback a rutas personales. Los recibos anteriores conservan sus originales y hashes; los nuevos recibos versionados del banco portable usan rutas relativas.

Validación de portabilidad: [recibo nuevo](calendario-qa-portable-recibo.json). La entrada descubierta real pasó 6/6 sin LOCALAPPDATA/F9 y 6/6 con LOCALAPPDATA vacío, sin skips, sin git en PATH de los CLI y sin temporales restantes. Lint focal ESLint 9.39.5: cero errores/warnings en los tres archivos QA. No se repitió el cotejo histórico ni la medición visual; los fixtures sintéticos prueban el instrumental y no sustituyen su aceptación previa.

Dictamen: **APROBADO focal para la equivalencia visual de los siete radios en esta matriz**. No acredita toda F9, otros anchos, zoom, accesibilidad completa ni flujos/backend/autenticación. El fixture monta CalendarClient real con sus consumidores y estilos, no toda la aplicación Next/layout autenticado ni todos los resets globales. No se alteró producto ni se ejecutó verify general. Pestaña propia 77bf8b1f-8498-4188-a212-de77a1569d5a cerrada con closed=true, servidor Python PID 36892 terminado y puerto 4897 sin listener; relevo físico a Nómina/TMS confirmado por mensaje msg_d1b3b4428493.

## Conciliación F9 por sitio

El corte inicial incorpora conciliación a la comprobación Node de F9. El manifiesto
«scripts/qa/fixtures/higiene-conciliacion-0688.json» tiene versión 1 y autoridad
vacía. Conserva cero traslados y cuotas activos. La salida distingue firmas y
ocurrencias crudas, incrementos residuales por ruta y obligaciones pendientes.
El piloto Calendar mantiene su comprobación independiente.

La visita de TypeScript y PostCSS que emite el inventario también permite extraer
el nodo de uso, su propietario, la rama y la traza de declaraciones. Al reagrupar
los sitios se obtiene el inventario original. La identidad exige un selector
único antes de comparar sus offsets de bytes y su digest de fragmento. Los
conjuntos histórico y actual cubren todos los sitios de cada clave afectada.
La ruta es la ruta versionada y exacta, con barras «/». Los offsets y el SHA-256
de fuente se calculan en UTF-8 con LF y sin BOM inicial. La procedencia histórica
registra por separado el objeto Git y el SHA-256 del payload crudo. La comparación
de los datos históricos contra Git corresponde al sello revisado.

El digest autorizado se fija en el módulo del conciliador mediante un cambio
revisado de forma independiente. Cubre la versión, la procedencia, los sets
completos, los enlaces, los débitos, las huellas y la evidencia funcional. Un
manifiesto editado no puede renovar su propia autoridad. Con un sello válido, el
conciliador vuelve a extraer los sitios actuales y exige su correspondencia
exacta. Una modificación de contenido en una fuente sellada requiere relectura.
Los cambios de LF a CRLF y el BOM inicial se normalizan al cotejar fuentes.

Cada traslado consume una baja histórica y un alta actual distintos. Un sitio
retenido, consumido por otro traslado o cubierto por una cuota no se vuelve a
usar. La capacidad por clave exige que débitos ≤ base − retenidos y que el total
actual ≤ base − débitos + traslados recibidos + cuotas. Todos los sitios nuevos
requieren cobertura individual. Las autoaristas, ciclos, bajas aún presentes
y el reencadenamiento de un alta se rechazan. Las altas ajenas al manifiesto
siguen en el residual crudo.

Las dos obligaciones se evalúan aunque el incremento crudo sea cero.

| Obligación | Estructura y vigencia exigidas | Evidencia que sigue pendiente |
|---|---|---|
| GlobalSearch | Wrapper de la rama de error con «var(--s-2) var(--s-4)», su párrafo con margin 0 y reintento de servicio. Footer distinto con los tres hints, borde y literal «8px 18px». | Adopción del wrapper en su corte propio y prueba focal de error, reintento, texto largo y geometría en densidades y viewports del diseño. |
| Carga srOnly | Una regla con las nueve declaraciones del patrón y un span hijo directo con role=status, clase del módulo CSS y texto «Cargando contenido…» en la sección aria-busy. La estructura decorativa permanece aria-hidden. Las cuatro cuotas se acreditan juntas. | Prueba funcional y visual del ciclo de carga y nodo accesible. Cualquier afirmación sobre el anuncio exige comprobarlo en la tecnología asistiva correspondiente. |

El gate real debe seguir rojo en este corte. El objetivo de conciliación no
autoriza incorporar las 32 instancias de traslado propuestas ni conceder las
cuotas residuales. Cada activación requiere revisar fuentes, sitios, evidencias
y digest en el SHA a acreditar. El recibo y las rutas pendientes de cotejo están
en [.agents/handoffs/higiene-conciliacion-0688.md](../../../.agents/handoffs/higiene-conciliacion-0688.md).

### Corrección de identidad y autoridad tras la revisión independiente

El protocolo de sitios pasa a «f9-sitios-v2». El selector compara la cadena
completa de condiciones y brazos. Registra if/else, guardas previas de salida
demostrable, el brazo derecho de &&, el ternario y callbacks directos de map
o flatMap con callee identificado. Admite envolturas transparentes de expresión,
TSX y tipos borrados por TypeScript. Los controles de flujo ajenos a esas
formas impiden acreditar el sitio e indican su clave y el contexto rechazado.
La visita del inventario crudo conserva sus reglas y salida.

La obligación srOnly liga las clases del span y de su hermano decorativo al
símbolo efectivo del import de OperacionCargando.module.css. Una sombra de
styles, una segunda estructura o un consumidor fuera de la sección acreditada
impiden el reconocimiento. La regla CSS completa y las cuatro cuotas
indivisibles siguen sujetas a evidencia funcional y visual independiente.

Para un manifiesto con autoridad, el validador verifica primero todas las
formas internas y los sets en orden ordinal. Las rutas se ordenan por ruta,
las claves por ruta y firma, los retenidos por referencia histórica y los
demás sets por ID. Conserva el orden semántico de ramas y trazas. Luego compara
el digest de autoridad y scannerSha256. Esta última huella corresponde a los
bytes UTF-8/LF del tramo crudo desde el inicio del módulo hasta la marca F9,
con la constante de autoridad fuera del tramo. Validado el sello, se leen las
fuentes del repositorio y se resuelven sitios, obligaciones, débitos y cupos.
El manifiesto de producción sigue vacío y el gate continúa pendiente.

### Admisibilidad de Plan, Datos y retorno efectivo de srOnly

Una guarda previa puede sellar el brazo que continúa cuando el brazo opuesto
termina en un retorno o lanzamiento directo. Antes de esa salida se admiten
declaraciones, expresiones y bloques de preparación. Un if de preparación
solo se admite si sus brazos carecen de transferencias. Las caídas alternativas
y las transferencias sin modelo mantienen el diagnóstico de flujo no modelado.
Esto conserva la guarda !canEdit de ShipmentPlanPanel y ShipmentDataPanel en
el testigo del formulario y sus destinos.

La sección de EsqueletoOperacion debe constituir el valor de un retorno directo
de la función, con paréntesis o envolturas de tipo transparentes. Una declaración
con el mismo JSX, seguida de un retorno null, falla como consumidor. El
validador también comprueba que la clase de rama sea una cadena antes de
consultar el esquema de brazos y cotejar el digest.

El cotejo de las propuestas reúne los sets completos de origen y destino en
ambos cortes y aplica el validador con sellos ficticios. Las entradas que no
resuelven la identidad o contienen flujo sin modelo quedan registradas por
ruta y sitio. Este cotejo no concede créditos ni cambia el manifiesto vacío.

### Revisar las dependencias externas de una composición

Desde la raíz del checkout del candidato, quien revisa proporciona el SHA completo
del commit, la identidad previamente aprobada del catálogo y el cuerpo del catálogo
por entrada estándar. La guarda devuelve JSON con el SHA, la identidad cotejada,
los conteos 10 y 2, y cero créditos productivos. El código de salida es 0 si todo
coincide o 1 si falta una entrada o falla alguna comprobación.

En un intérprete POSIX, con `F9_GUARDA` apuntando a una copia revisada de
`scripts/qa/higiene-vigencia-f9.mjs`:

```sh
node "$F9_GUARDA" "$F9_SHA" "$F9_IDENTIDAD_REVISADA" < "$F9_CATALOGO"
```

En Windows, la misma redirección en **cmd.exe** conserva los bytes del archivo:

```bat
node "%F9_GUARDA%" "%F9_SHA%" "%F9_IDENTIDAD_REVISADA%" < "%F9_CATALOGO%"
```

El catálogo v1 es un array JSON de doce pares `["ruta","sha256"]`, en el orden
de la tabla. Las filas tienen exactamente dos campos. Para preparar el cuerpo
que se somete a revisión, del recibo se toma `sourceUtf8LfNoBomSha256` para
texto y `gitPayloadSha256` para WOFF2. El archivo de doce pares puede residir
en cualquier ubicación que suministre quien revisa.

| Grupo | Ruta literal | Comparación |
| --- | --- | --- |
| Runtime | `app/globals.css` | Texto |
| Runtime | `lib/font-files/jetbrains-mono-latin-wght.woff2` | Bytes |
| Runtime | `lib/font-files/nunito-sans-latin-wght.woff2` | Bytes |
| Runtime | `lib/font-files/sora-latin-wght.woff2` | Bytes |
| Runtime | `lib/i18n/es-VE/chrome.ts` | Texto |
| Runtime | `lib/shared/cifras.ts` | Texto |
| Runtime | `lib/studio/global-search/classify.ts` | Texto |
| Runtime | `lib/studio/global-search/facets.ts` | Texto |
| Runtime | `lib/studio/modules.ts` | Texto |
| Runtime | `lib/studio/rbac.ts` | Texto |
| Entorno | `package.json` | Texto |
| Entorno | `pnpm-lock.yaml` | Texto |

La identidad esperada es el SHA-256 del **texto completo del catálogo revisado**.
Se conservan espacios, orden y salto final si lo hay. Tanto el catálogo como
las dependencias de texto se decodifican en UTF-8 estricto, se retira un BOM
inicial y se convierten CRLF a LF. Un CR suelto o un BOM interno invalida el
texto. Las huellas se escriben en hexadecimal minúsculo.

La fuente de cada comparación es el árbol del SHA de 40 dígitos. La guarda
invoca Git por argumentos, desactiva los objetos de reemplazo y admite solo
blobs de nombre literal y modo 100644 o 100755. También exige que HEAD señale
ese commit, que el índice conserve cada entrada y que los doce archivos del
checkout tengan las mismas huellas. Comprueba los componentes de la ruta
antes de abrir cada archivo. Un enlace, submódulo, ruta ausente o cambio
pertinente produce un fallo, aunque el inventario de Studio coincida.

**Uso futuro en CI.** Cuando exista un catálogo operativo autorizado, el job
obtendrá del proceso de revisión la guarda y la identidad aprobadas por fuera
del candidato. Ejecutará el comando anterior en el checkout aislado del SHA
que va a compilar, antes de `conciliarRepositorio`. Un fallo detendrá el uso
del recibo para las cinco cuotas y las dos obligaciones. Calcular el argumento
esperado a partir del catálogo recibido en ese mismo job permitiría que un
cambio renovara su propio sello. La independencia se establece al suministrar
el argumento desde la revisión. Su procedencia no se puede deducir de sus 64 dígitos.

Esta comprobación cubre la identidad de los archivos. La reproducción del banco
requiere además instalación con lock congelado y cotejo del entorno y del CSS
generado. El sello de los tres WOFF2 identifica sus bytes. La selección efectiva
de fuente, la cobertura del shell, el anuncio mediante tecnología asistiva y
los permisos reales requieren sus propias mediciones. Los módulos de RBAC y
facetas se conservan por su presencia en el grafo resuelto del banco de búsqueda.

En el contraste técnico de `5690fdb007316f0a6a3bc93f00f6d8e5c1d48e7e`, las
dos obligaciones pasaron con el catálogo ficticio y quedaron **63 residuales**
tras 35 créditos ficticios. En el mismo corte, el manifiesto productivo recibió
**0 créditos**, conservó los **98 incrementos crudos** y dejó
`globalsearch.dos-anclas` y `carga.srOnly` pendientes por
`EVIDENCIA_REVISADA_AUSENTE`. El comando local opera fuera del gate productivo.
Su prueba reproducible es `node --test scripts/tests/higiene-vigencia-f9.node.mjs`.

### Candidato focal: alias de tipo local previo (task_5d0cc96b83b6)

Este candidato de precisión no concede adopción, traslado, cuota ni autoridad.
`guardasPrevias` puede omitir exclusivamente un hermano previo que cumpla
`aliasTipoLocalPrevio`: `TypeAliasDeclaration` directo del bloque que es el
cuerpo de una función, sin modificadores y con `parseDiagnostics` vacío en
su SourceFile. No incluye tipos en SourceFile, namespaces o bloques locales
anidados. Decoradores/modificadores en la declaración y errores sintácticos
no entran en la excepción. La comprobación es sintáctica y conservadora para
todo el archivo; no resuelve imports, nombres de tipos ni errores semánticos.
Un tipo que referencia un nombre no resuelto puede seguir siendo borrable.

El predicado se incluye antes del delimitador del tramo crudo para que su
cambio invalide `reviewed.scannerSha256`. No cambia el inventario, las firmas,
las ramas ni sus anclas. `preparacion`, `simple(rest)`, `salidaGarantizada`,
el contexto, la resolución de valores y la contabilidad conservan su contrato.
Un alias dentro de una guarda no vuelve garantizada su salida; alias seguido
de if no terminal, for, try, enum, namespace, clase o callback arbitrario
conserva el rechazo correspondiente.

Las declaraciones de valores, hooks y mutaciones que el modelo ya admitía
como preparación siguen con ese comportamiento, solas y junto al tipo local.
Si su único rechazo anterior era el alias de tipo, obtienen nueva elegibilidad
**sintáctica**. El scanner sigue sin modelar sus efectos. No se puede deducir
equivalencia de ramas concretas de React de `unsupported:[]` ni del mismo
JavaScript emitido al quitar un alias de tipo. Para sostener esa equivalencia
faltaría cotejar dependencias, guardas y efectos de ambas ramas y, donde
corresponda, un ensayo discriminante de estado/interacción; esta excepción
no lo sustituye.

Los negativos focales se encuentran en los tests `unidad F9: alias…` del
archivo Node existente. Incluyen modificadores/decoradores/sintaxis inválida,
otros flujos, guarda cambiada y anclas permutadas. El banco externo compara
base/candidato en la fuente de Sidebar sin mover `Unit`, conserva todos los
campos salvo el mensaje de opacidad y verifica inventario y saldos idénticos.
El catálogo externo anterior debe fallar por `SCANNER_HUELLA` con su digest
correcto; una copia externa que sólo cambia la huella usa una identidad de
prueba nueva y debe conservar sitios/saldos. Usar el digest anterior en esa
copia debe fallar por `AUTORIDAD_DIGEST`. Ningún archivo de catálogo,
baseline o digest productivo se modifica mediante este contrato.

#### Corrección del vínculo entre huella y aplicación (task_4eb45cbdf441)

El contraste de revisión de844c3d49 demostró que sellar sólo el predicado no
ligaba el catálogo a su aplicación: quitar la llamada de `guardasPrevias`
restauraba el rechazo sin alterar la huella. Se mueve `guardasPrevias`
**intacta** junto al predicado y antes del delimitador del tramo crudo.
Quedan cubiertos tanto el predicado como esa llamada y el cuerpo existente
de la función; no se amplía la huella al archivo completo ni se introduce
un número manual de versión. Las funciones de preparación/salida, el
descriptor y la validación posterior conservan sus límites de cobertura.

El negativo versionado retira la llamada por su texto exacto único, sin
depender de una línea, y exige una huella diferente. El contraste externo
ejecuta esa única copia alterada: el alias válido vuelve a ser opaco y un
catálogo ligado a la huella candidata se rechaza por `SCANNER_HUELLA`.
Esto cubre la regresión concreta reproducida, no prueba que toda posible
mutación fuera del tramo sellado quede detectada ni modela efectos de React.
