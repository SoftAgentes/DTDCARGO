# SDD-0688 · Conciliación F9 por sitio

## OBJETIVO ORIGINAL

Implementar el primer corte del diseño aprobado en task_c9596945f5a9 desde
bd9948a9aec8a310a591d95dd96699229911fa34. Conservar el piloto Calendar,
el baseline de 7.646 claves y el inventario crudo. Evaluar las obligaciones
de GlobalSearch y srOnly con cero créditos o cuotas activos de producción.

Custodia del hijo qa-f9-conciliador-inicial por task_732812fee499 y despacho
ctx_68ca4fa80e00. Claim f9-inicial-0b379446 de la sesión
orca_session_id:0b379446-c580-4c60-83c6-3937919672ef.

## COMPLETADO

- Extracción AST y CSS por una sola visita compartida con el inventario.
  Registra nodo dueño, rama, selector, traza y offsets UTF-8 canónicos.
  Se preservan las firmas, familias, cantidades y API crudas.
- Entrada estricta con digest de autoridad ajeno a la entrada y fijado
  por revisión del código. Los sets históricos cubren el baseline y los
  actuales deben corresponder uno a uno con los usos extraídos. Los
  traslados consumen bajas y altas por sitio, con débitos, exclusividad,
  retenidos explícitos y control de caducidad. Las cuentas nuevas quedan
  en el residual cuando carecen de cobertura.
- GlobalSearch evalúa ambas anclas aun con delta cero. srOnly evalúa las
  nueve declaraciones y su consumidor y exige las cuatro cuotas juntas
  para activar el grupo. El manifiesto de producción queda en versión 1
  con reviewed nulo y el digest autorizado nulo en el módulo.
- Actualizados [el contrato F9](../../docs/specs/0688-rebrand-simetria-pantallas/higiene-f9.md)
  y [la spec 0688](../../docs/specs/0688-rebrand-simetria-pantallas/spec.md).
  El baseline conserva SHA-256
  a2460d2c0e1c2621504dbc7ffcf98c0c042e62475d5c09e605a704e66e96f567.

## VALIDACIÓN

| Comprobación | Resultado observado |
| --- | --- |
| Node focal sin el gate | PASÓ 17/17, exit 0. Diez controles F9 nuevos y siete controles previos, incluido el piloto Calendar de siete usos. |
| Canjes preservando firmas y conteos | PASÓ. Sello sintético válido antes de fallar por identidad en Plan error/éxito y tono, Datos, Asignar/Rastrear, wrapper/footer, regla CSS y consumidor srOnly. |
| Cotejo externo por sitio | PASÓ. 34 filas candidatas, 31 traslados propuestos para 32 instancias, 72 claves en 15 rutas. Comprobadas multiplicidades en ambos cortes, adjuntos de los sitios y reagrupación. Tres filas rechazadas conservan su estado. |
| Gate real F9 | FALLÓ según el estado esperado, 0/1, exit 1. 97 firmas, 100 ocurrencias, 99 incrementos residuales en 25 rutas, cero créditos activos. GlobalSearch PENDIENTE por adopción del wrapper y srOnly PENDIENTE por evidencia revisada ausente. |
| ESLint focal 9.39.5 | PASÓ con máximo cero advertencias en los dos módulos JS modificados. |
| Documentación y numeración | PASARON docs:check (697 specs) y sdd:check (697 specs y 557 migraciones). |
| Verify, navegador, DB y publicación | NO EJECUTADOS ni necesarios para este corte instrumental. |

Los controles de autoridad, doble cupo, duplicidad de sitio físico, ancla
huérfana o ambigua, fuente caducada, retenido, autoarista, ciclo, baja que
reaparece, reencadenamiento y cuenta nueva están en los diez controles nuevos.
Los controles de identidad mantienen el digest de autoridad fijo para el
negativo de autocertificación y recalculan un sello exclusivamente ficticio
para atravesar la envoltura en los negativos de identidad.

El cotejo usa blobs históricos de 60d2a7a14925731f7df15b242b6d98fda4b8ceb1 y
confirma la identidad canónica de los actuales con
4d98144b74b162bdbcd567c210d2bf0f2c235e30 en las rutas medidas. En los dos sets
de Embarques se confirma Asignar cliente en esSinCliente, Plan separa
state.error de state.ok y Datos separa el título del uso vinculado a notes.
Se identifican dos dueños de padding en GlobalSearch y cuatro firmas en la
regla srOnly. No se observaron colisiones del descriptor cotejado dentro de
las 72 claves. Las demás correspondencias conservan su dictamen previo y
requieren relectura por sitio al construir el manifiesto sellado. Las tres
altas minWidth 0 de GroupedTable, TableFrame y ListaDeContenedores carecen de
origen adjudicable y conservan su rechazo. El título de Datos se ancla al
texto directo «Datos del envío», sin asumir un id inexistente.

La primera selección del focal mediante cmd incluyó por error el gate.
Se conserva su log de preparación y se corrigió el filtro en el focal exacto.
El gate seleccionado por separado mantuvo el mismo resultado. El cotejo
externo inicial asumió un id para el título de Datos. El cotejo final usa
el dueño observado. Los intentos se conservan junto con los resultados finales.

## COMMITS

- 5d5dace5ec8a01457297acbbd45a61a97877d69e, conciliador, manifiesto vacío y controles.
- Commit documental de este handoff, identificado con SHA completo en el recibo externo.

## PR / BRANCH

Rama local SoftAgentes/qa-f9-conciliador-inicial. Sin PR ni publicación. La
tanda serial se cerró sin procesos propios y se cedió a GlobalSearch con
msg_abb1aab2845e. GlobalSearch confirmó recepción con msg_614fe8867976.

## PENDIENTES DE ESTA TAREA

Revisión independiente del diff en el SHA candidato. Revisar la custodia
del digest, la correspondencia con los blobs y los negativos con conteo
fijo. No hay una solicitud de excepción activa ni un sello para aprobar.

## FUERA DE ALCANCE DETECTADO

- Corte de adopción GlobalSearch. Aplicar el token al wrapper, dejar el
  padding literal del footer y acreditar los escenarios previstos, incluidos
  densidades, viewports, error y reintento.
- Corte de evidencia srOnly. Acreditar ciclo de carga, nodo accesible,
  separación de la estructura decorativa y evidencia visual. Cualquier
  afirmación sobre el anuncio requiere observar la tecnología asistiva.
- Corte de sellado. Elaborar y revisar la correspondencia por sitio,
  incorporar solo las cuotas con evidencia y fijar el digest en código
  bajo revisión independiente. Las 67 altas residuales proyectadas tras
  los 32 traslados siguen pendientes de dictámenes individuales.

## HANDOFF AL DIRECTOR

El recibo por SHA y sus huellas están en
LOCALAPPDATA/DTD-rebrand-evidencia/task_732812fee499/recibo.md, con
cotejo-sitios.json y el script externo reproducible cotejo-sitios.mjs.
Los insumos son task_d9e57ce4cd42/adenda-conciliacion-f9.md, sus tablas
corregidas y task_c9596945f5a9/relectura-diseno-f9-bd9948a9.md, todos bajo
el mismo directorio de evidencia.

## Corrección de CHANGES_REQUESTED · task_6bcaf2913012

Hijo qa-f9-conciliador-correccion, rama SoftAgentes/qa-f9-conciliador-correccion,
desde e1194b803354f5c3810e3f56c6f3d0aa8bc60a4b. Despacho ctx_eb6dcef73c67,
claim f9-fix-0b379446. Dictamen de entrada
task_fd08b0e77a77/revision-implementacion-f9-e1194b80.md.

1. El span srOnly y el hermano decorativo deben resolver al único símbolo
   de import del CSS Module, mediante el binder TS local. Se comparan los
   nodos efectivos y se exige la sección directa de un único componente.
   El control del revisor pasa por los cuatro buckets CSS y falla por
   SR_ONLY_CONSUMIDOR. También se rechazan dos estructuras y dos funciones
   dueñas. La evidencia visual sigue separada.
2. El sello v2 compromete toda la cadena de condición y brazo. Los if/else,
   guardas previas de salida representable, ternarios, && y callbacks
   directos de map/flatMap tienen brazos explícitos. Paréntesis, contenedores
   TSX y envolturas de tipo transparentes son admitidos. Los flujos
   no modelados dan FLUJO_NO_MODELADO sin alterar la visita cruda. Los
   canjes if(error)→if(retry) y de una guarda exterior fallan por identidad
   con firma, conteos y ancla intactos. Un selector reducido a un sufijo
   también falla. Un flujo no modelado en un sitio futuro requiere
   ampliar el protocolo bajo revisión para poder acreditarlo.
3. El esquema y el orden ordinal de todos los sets se validan antes del
   digest revisado. Su comprobación y la de scannerSha256 preceden la
   apertura del baseline, inventario y fuentes del repositorio. El hash
   cubre el tramo UTF-8/LF crudo hasta la marca F9. La constante externa
   queda fuera de ese tramo. Se importó una copia temporal con modificación
   real en familia y la misma etiqueta para comprobar SCANNER_HUELLA con
   el sello previo válido. Los negativos de forma y orden usan digest
   incorrecto y accesos que fallan si el validador intenta leer antes.

La línea base reprodujo tres falsos verdes (0/3 en la prueba de regresión)
con sellos ficticios y conteos intactos. El intento de preparación del
candidato dio 21/22 porque el helper de prueba restauraba una copia y el
caso del sufijo mutaba la referencia anterior. La tanda final corrigió la
custodia de esa referencia y pasó 22/22, incluyendo el piloto Calendar.
El inventario completo coincidió por bytes en ambos cortes, con 7.657
firmas, 8.838 ocurrencias y SHA-256
7db1f958ee0d69115b47a529c777ad3399bff833f21e6b6c6779a0239e592c73.
El gate focal real reportó 97 firmas, 100 ocurrencias y 99 incrementos
en 25 rutas. GlobalSearch y srOnly siguen pendientes y los créditos
activos en cero. No se tocaron el baseline de 7.646 claves ni el
manifiesto vacío. La evidencia histórica de 72 claves conserva sus
alcances previos y el protocolo v2 aún no acredita ninguna cuota real.

El SHA de esta corrección, sus comprobaciones y los hashes están en
LOCALAPPDATA/DTD-rebrand-evidencia/task_6bcaf2913012/recibo.md. Queda
relectura independiente, incluyendo formas admitidas y negativos por
causa, y posteriores cortes de adopción y sellado.

## Admisibilidad tras la relectura de dacbf316 · task_2ad05f31006e

Hijo qa-f9-conciliador-admisibilidad y despacho ctx_28b1ea2a9ac6.
Base dacbf316bb3aac1fc0114ebb01ec07d7b934fb20. Instrumental validado
37a524948e17c907d33d00b0111195a6394c036d. Dictamen de entrada
task_8eb19d9ed46e/revision-f9-dacbf316.md.

- Las guardas reales !canEdit en Plan y Datos conservan condición y brazo
  after-else. El brazo opuesto admite preparación sin transferencias seguida
  de un retorno garantizado. Plan error y Datos título y notas pasan bajo
  autoridad ficticia. Cambiar la condición conservando inventario rompe la
  identidad. Hacer que el brazo pueda continuar produce FLUJO_NO_MODELADO.
- srOnly conserva el vínculo al import y exige que la sección sea el valor
  devuelto directamente por EsqueletoOperacion. Las envolturas de expresión
  admitidas conservan el retorno. Una sección declarada y descartada con
  el mismo JSX y CSS falla por SR_ONLY_CONSUMIDOR. La sombra sigue rechazada.
- Un array histórico de un elemento usado como clase de rama falla por
  SELECTOR_RAMA antes del digest incorrecto o de los accesos vigilados.

La base reprodujo 0/4 en las regresiones correspondientes. Plan y Datos dieron
FLUJO_NO_MODELADO, la sección descartada no lanzó el error esperado y la clase
de rama mal tipada llegó a AUTORIDAD_DIGEST. El candidato pasó 25/25 controles
Node, incluido Calendar, y el lint e índices focales. El inventario completo
reprodujo byte a byte 7.657 firmas y 8.838 ocurrencias, SHA-256
7db1f958ee0d69115b47a529c777ad3399bff833f21e6b6c6779a0239e592c73.
El gate real reprodujo 97 firmas, 100 ocurrencias, 99 incrementos en 25 rutas,
dos obligaciones pendientes y cero créditos. El baseline congelado de 7.646
claves y el tramo crudo del scanner conservaron sus bytes.

Se cotejaron 31 movimientos y 32 instancias en 12 rutas, con 124 sets
completos (69 sitios observados). Cada set histórico y actual pasó por el
criterio efectivo del validador bajo sello ficticio. Los 122 sets admitidos
respaldan 29 movimientos y 30 instancias que también pasaron como traslados
ficticios con el baseline congelado. Las asociaciones multisitio de Plan y
Datos se resolvieron por rama, texto o ID según el testigo. Los dos sets
rechazados corresponden a destinos de estos movimientos:

- CityDrawer.tsx:285, firma 3536972db087915fd0f5606d. El JSX nace dentro
  del prop destructiveAction de DrawerFooter. La cadena incluye JsxAttribute,
  JsxAttributes y JsxSelfClosingElement sin modelo.
- AlmacenCnClient.tsx:1267, firma 1c67b9ec23c2ccb989cb6286. El
  espaciador de BulkBar tiene IfStatement previo a la altura de 1258–1262.
  Incluye guardas de preparación que pueden continuar antes de la guarda
  de salida. Su combinación queda fuera del criterio de este corte.

Quedan relectura independiente, resolución específica de esos dos destinos
si corresponde y evidencia para cualquier sello futuro. El recibo y el
cotejo por ruta, set y sitio están en
LOCALAPPDATA/DTD-rebrand-evidencia/task_2ad05f31006e/recibo.md y
admisibilidad.json. El manifiesto de producción sigue vacío.
