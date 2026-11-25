# Corrección QA de props · revisión de def0f9802

## OBJETIVO ORIGINAL
Resolver el falso negativo reproducido por SSR sobre una prop JSX de Cabecera local, conservar prop descartada y reenvío simple, conectar el CLI al descubridor Node normal y entregar evidencia reproducible sin producto ni verify general.

Owner qa-props-2852273a; sesión 2852273a-a233-4cfa-b079-736ddbea3798; task_a5bef26b6977 / ctx_4e99c393f581. Worktree propio retomado qa-0688-encabezados-gate, rama SoftAgentes/qa-0688-encabezados-gate, base de esta revisión def0f9802b81eacd7c89473942d0fc21b070e628. SDD-0688 §6. Se conserva la base original de producto 13f460916.

## COMPLETADO
Contribuciones JSX de props locales seguidas hasta su render: parámetros desestructurados/alias, props.titulo, desestructuración local, reenvío por atributo y spread de props conocido, children y defaults JSX simples. La prop descartada no suma. Transformaciones mediante llamadas, rest/computados y spreads no resueltos declaran incertidumbre cuando se detectan. No se afirma interpretación universal de props, JS o CSS.

El mutante original ahora coincide con SSR: directo + prop renderizada da dos h1 y SEGUNDO_H1; la prop descartada da uno y issues vacías. Nueve pruebas SSR cubren esas diferencias, reenvío, default, opacidad y pérdida posterior del único título. Tres controles adicionales limitan la transición de análisis por hashes/rutas y prueban que no compra identidades ni permite un duplicado posterior.

scripts/tests/encabezados.node.mjs entra automáticamente en discoverHarnessTests, usado por harness:test y el paso harness del verify normal; importa los casos y ejecuta el CLI real con solo PATH/SystemRoot/WINDIR/TEMP/TMP. Casos movidos a scripts/qa/encabezados-casos.mts para evitar descubrimiento separado de node:test por Vitest. No se modifica el descubridor ni el producto.

## VALIDACIÓN
- PASÓ: tsc estricto focal con TypeScript 6.0.3, sin diagnósticos.
- PASÓ: `node --test --test-reporter=tap scripts/tests/encabezados.node.mjs`: 39/39, cero fallos/omitidos; 51,306 s. Incluye comparación del inventario real, matriz, descubridor y CLI con entorno mínimo (subprocess exit 0). Log: LOCALAPPDATA/DTD-rebrand-evidencia/0688-encabezados-inventario/qa-props-suite.log.
- PASÓ: referencia AST exacta sigue en 700 TSX / 93 literales / siete canónicos, con igualdad archivo/línea/tipo contra 13f460916.json; los mismos 92 pendientes y 161 entradas de matriz. No se retiraron Nómina/TMS.
- Escenarios históricos reinterpretados en cinco rutas, documentados uno por uno en encabezados-contrato.md: ficha directa y slot de clientes, slot de cliente en embarques, embarques y detalle de tracking. Recibo completo antes/después en revision-props-candidato.json; producto sin diff contra def0f9802.
- Transición pública encabezados-analisis-props.json: hashes SHA256 completos de ambos manifiestos, digest del TSX fuente y cinco rutas exactas. Solo reinterpreta esa pareja de escenarios; el conjunto previo de pendientes se conserva para el ratchet. Nuevas modificaciones no coinciden con el certificado y usan la comparación normal.
- Base limpia: el CLI se comprueba otra vez después del commit mediante su caso Node aislado, sin variables privadas. El recibo final y el log de ese caso quedan fuera del repo; SHA es el commit de este handoff y los cambios QA.
- PASÓ: alcance selectivo y git diff --check; dependencias existentes coincidentes, sin cambios de lock ni copia de env.
- NO EJECUTADO: verify general, suite Node global, Vitest general, navegador ni render de producto. SSR ejecuta exclusivamente fixtures sintéticos, sin consultas ni red.

## COMMITS / PR / BRANCH
Commit local selectivo de esta revisión sobre def0f9802; consultar git log. Sin push, PR, merge ni publicación. Árbol preservado y claim liberado al terminar.

## PENDIENTES DE ESTA TAREA
Revisión del Director sobre este SHA y su recibo. Las bajas de Nómina/TMS siguen pendientes de integración posterior por sus identidades exactas; no se tocó su hijo.

## FUERA DE ALCANCE DETECTADO
Permanecen límites de render real: slots/intercepción, CSS/impresión, contenido dinámico, correlaciones arbitrarias, objetos de props anidados y HOC/componentes opacos no resueltos. Tener cero títulos resueltos con incertidumbre no prueba ausencia de título. Pull ff-only del cerebro sigue rechazando divergencia; no se alteró historia.

## HANDOFF AL DIRECTOR
Este recibo actualiza la entrega anterior: ahora el contrato sí está descubierto por el harness normal y ejecuta el CLI en su suite Node. La corrección de análisis no amplía deuda ni cambia producto. Consultar encabezados-contrato.md para la tabla de cinco rutas y alcance exacto de la transición.
