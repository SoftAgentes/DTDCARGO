# Composición de ocho cabezas revisadas · 2026-11-25

## OBJETIVO ORIGINAL

Preparar por Git el candidato para revisar el bloqueo de publicación, desde `341d77a996916c6eb9f9074339f2810ea4a914c1`, sin promoverlo. Task `task_f8b705ac26bf`, dispatch `ctx_2513ed934528`, sesión/owner `b56d38bb-b014-407d-9e63-d3922830fd68`. Hijo Orca `rebrand-composicion-ocho-revisadas`, rama `SoftAgentes/rebrand-composicion-ocho-revisadas`; guard y claim propios antes de los merges. Sin setup ni dependencias instaladas.

## COMPLETADO

Ocho merges normales, en el orden asignado. No hay cherry-pick, rebase, modificación de otras ramas ni adopción nueva de Tracking. Cabeza de composición de producto: `ac5396514c6797e4e849f2d7b58b82d5ccb988af`. Un commit documental posterior agrega únicamente este handoff y el recibo de procedencia; el SHA final se comunica a Dirección.

| Cabeza exacta revisada | Merge local |
|---|---|
| Admin `3b4d71cfaa75ee3b3cee1cda0cb6163c44cc469e` | `abb53ee21bcf16ef57ed5958163aa419663f377b` |
| Shell `f5b62776073741cde6c1eee232ac0f8378358033` | `dbce17ff4a177d22314c2d6bf22741a796ab279f` |
| Comprobante `b66c212fa94c0e4f62d39269bf0f4e16fca6e856` | `a792a0baa9402a0589506698903f459f320b4bec` |
| Bodeguero `41333673f97e3085e00a3a4240cf4079c087ca33` | `4fd1e9e55b61e7ecc92ebe27da60eb315c22fbdd` |
| DespachoQA `03403cd82750533de47162ff3d76ab396e31aa91` | `03260f5b9233090cb23bfb68f19475db694d0fc7` |
| Enlaces `c9fd6ce1cd32941b6e3ffff109b723d58c38a5d8` | `6089902f473cc9c8141d700d187c6d20b1c74047` |
| Dashboard `973e827fd0325cb4f8b7cc1a0a79948c9dec90a8` | `1f8754a77a7f2da663838403b6682f3851c105de` |
| Diario `78e85bbcc3fbd28956e6fc7773e1c1ef0e71d527` | `ac5396514c6797e4e849f2d7b58b82d5ccb988af` |

Cada segundo padre corresponde literalmente a la cabeza asignada; el primero encadena la composición anterior. El recibo JSON adjunto conserva padres, ancestro común por fuente, ruta y blob fuente/compuesto, incluidas las excepciones.

## CONFLICTOS Y DECISIONES CONSERVADAS

Admin: un bloque de conflicto al final de SDD-0688. Shell: un bloque al final de SDD-0688. Comprobante: un bloque en SDD-0686 y otro en SDD-0687. Bodeguero: un bloque en SDD-0687. DespachoQA, Enlaces, Dashboard y Diario: sin archivos sin resolver. Se concatenaron íntegros ambos lados de cada conflicto documental, retirando los marcadores; no se eligió una versión completa ni se reconstruyeron decisiones de memoria.

El cotejo posterior de las specs 0686/0687/0688 contra base y las ocho cabezas preserva todas las líneas de cada fuente en su orden: 27/27 comparaciones favorables. Se conservan apéndices, decisiones, recibos históricos y sus límites. No se declara aceptación nueva de los resultados anteriores.

`scripts/qa/encabezados.mts` se combinó automáticamente sin conflicto textual. Su blob final es `bb22f9ad1` (identificador completo en el JSON). Diff frente a Despacho: únicamente extrae `nextNotFoundOnly(ast: ts.SourceFile)` exportado, mantiene el reconocimiento estricto de import Next y cambia la llamada de clasificación a `u.ast`, retirando la versión local. Diff frente a Dashboard: únicamente incorpora el seguimiento de objetos `const`, `objectShapes`, spreads y props reenviadas, rechazo de mutaciones/escape y normalización de guards negados de Despacho. Ambas contribuciones permanecen; no hubo resolución manual funcional ni otro conflicto funcional que requiera consulta.

El banco descubierto de encabezados conserva la importación nueva de los casos SSR de Despacho y sus controles de objetos/guards. Dashboard conserva literalmente su prueba de enlaces, que consume el reconocimiento compartido. La corrección de Diario preserva el contrato CI y las tres llamadas `correr(script)` de un argumento, así como la instrumentación por identidad de ruta completa dentro del adaptador. Su ejecución conjunta está pendiente.

## VALIDACIÓN DE PROCEDENCIA

PASÓ por Git: Admin 18 rutas, Shell 10, Comprobante 7, Bodeguero 4, DespachoQA 6, Enlaces 13, Dashboard 4 y Diario 3, calculadas desde el ancestro común de cada cabeza con la base asignada. Todos los blobs coinciden con su fuente salvo las tres specs unidas y el analizador combinado. No se regeneraron bancos o manifiestos para hacerlos coincidir.

Ocho manifiestos conservan identidad con la base: formato-salida-base.json, formato-icu-referencia.json, higiene-estilos-base.json, higiene-migracion-firmas.json, encabezados-pendientes.json, encabezados-matriz.md, encabezados-analisis-props.json y f12-rutas.json. También coinciden todos los `sourceBlobs` declarados en el recibo de Comprobante con la composición. Los hashes allí declarados y los recibos históricos se preservan; no se recalcularon SHA-256 de evidencia externa ni se repitieron sus pruebas.

F12/Calendario conservan las fuentes y bancos cotejados respecto a 341d77a99, incluido el host único del layout: no tienen delta por estas ocho incorporaciones. Tracking tampoco tiene delta. Lock, package.json, configuración Vitest y scripts verify no tienen cambios en esta composición. Los errores F15 permanecen; Enlaces agrega únicamente un comentario de excepción ESLint justificada para la recarga documental existente en el error del grupo autenticado, sin cambiar su comportamiento.

`git diff --check` del rango completo NO PASÓ: `scripts/admin-paneles-fixture.mjs:21: new blank line at EOF`. Se reprodujo el mismo diagnóstico comparando la base con la cabeza Admin; es una línea vacía heredada, no un conflicto ni un cambio introducido al componer. Se conserva el blob revisado, sin reparación cosmética que rompa la identidad. El diff documental propio se verifica aparte antes de commit.

NO EJECUTADO: suites, lint, tipos, build, verify, instalación, navegador ni servicios. Las pruebas de cada handoff fuente son históricas sobre sus respectivas cabezas, no validación del candidato combinado. Solo Git, lectura y procesamiento pequeño de salidas para el recibo; ningún proceso intensivo nuevo mientras Tracking ocupa las ventanas. La auditoría `ctx_895287e9b215` conserva la revisión de los seis contratos y tiempos/pool; esta tarea no los resuelve ni los da por aprobados.

## CONTRATOS CONJUNTOS REQUERIDOS · PENDIENTES DE VENTANA

Esta es la lista de superficies afectadas que debe coordinarse con el dictamen de los seis contratos de la auditoría; no sustituye su inventario ni autoriza ejecutar verify.

1. Encabezados Node completo (`scripts/tests/encabezados.node.mjs`): clasificación/inventario/CLI con manifiesto actual, negativos notFound/F15, objetos/spreads mutados o reenviados y guards de Despacho, más SSR con/sin cajón y resultado pendiente/error/éxito. Confirmar que ninguna deuda o escenario ajeno cambie. La combinación del analizador es la prioridad nueva.
2. Dashboard (`dashboard-enlaces-existen.test.ts`): todos los negativos de destino y reconocimiento estricto de 404, junto con los casos Node notFound que comparten analizador. Un filtro favorable previo no acredita esta combinación completa.
3. Diario/CI: contrato literal afectado de `ci-workflow-contract.test.mjs`, cuatro sintéticos de `entorno-hijos.node.mjs` y sus identidades/eventos/limpieza. Los tres scripts auténticos y sus tiempos/pool quedan sujetos a la auditoría, sin subir límites para obtener verde.
4. Cifras: contrato original `cifras-salida-contract.node.mjs`, prueba real de Comprobante y prueba Bodeguero, con manifiesto intacto y recibos de salida/umbrales. Los datos y servicios deben seguir ficticios; el PDF hermano no se modifica.
5. Admin/Shell: `paneles-f3.test.tsx`, `chrome-botones-type.test.tsx` y pruebas focales de sus interacciones; después, solo si se coordina navegador, Enter/submitter y conservación del borrador, foco/restauración y área pulsable en anchos ya comprometidos. No sustituir navegación Next con adapters sin identificarlo.
6. Enlaces: `ocho-enlaces-navegacion.test.tsx` y su lint focal para confirmar Link donde corresponde y la recarga documental justificada de F15. Mantener los ocho casos y los negativos existentes.

Adicionalmente permanece pendiente el chequeo de composición F12/Calendario ya propuesto en task_64abd0311d25: router ficticio Next con Link/refresh, slots directos/interceptados, error/catch-all, aparición y duración pintada frente a contenido inmediato, ambos anchos/movimientos y Mes/Agenda. Sus fuentes no cambiaron aquí; no se repiten recibos históricos para aparentar validación nueva. Lint y tipos reales se programan en serie solo tras cesión; un verify completo requiere autorización posterior al dictamen de auditoría.

## COMMITS / PR / BRANCH

Ocho merges arriba, más commit local documental selectivo. Sin push, PR, main ni publicación. El claim se libera al cerrar la escritura; rama e hijo permanecen para revisión. El SHA final limpio se entrega por Orca, sin crear otro hijo ni repetir commits.

## PENDIENTES DE ESTA TAREA

Ninguno de preparación Git si el cierre confirma árbol limpio. Pendientes de integración: dictamen de contratos/tiempos/pool, chequeo conjunto en ventana autorizada y decisión de Dirección. La composición no levanta el bloqueo de publicación.

## FUERA DE ALCANCE DETECTADO

Advertencia whitespace heredada de Admin, descrita arriba; se conserva la identidad aprobada. `dtd-cerebro pull --ff-only` volvió a fallar por divergencia: se consultaron el índice y la página Git/worktrees local, sin resolver historia ni publicar. No se obtuvo una regla nueva que requiera nota de buzón; las técnicas ya constan en esa página. No se incorpora la adopción nueva de Tracking ni se modifica su tarea activa.

## HANDOFF AL DIRECTOR

Recibo de identidad: `.agents/handoffs/task_f8b705ac26bf-procedencia.json`. Revisar especialmente el único blob combinado `encabezados.mts` y las pruebas conjuntas propuestas. Distinguir identidad estática de pruebas ejecutadas y de aceptación de publicación. La preparación local queda disponible, con el bloqueo de publicación y los turnos intactos.
