# QA · escenarios de encabezado en Despacho

- Encargo: task_76ccff96804a / ctx_f6edb7c6940e.
- Base: dc2bacf5724fe75bffaa3732eb7d085a61d06f36.
- Árbol: qa-despacho-encabezado-escenarios; owner qa-despacho-2852273a; guard y claim aprobados.
- Producto intacto. Preparación estática mientras verify y Tracking conservan el turno físico.
- Log revisado: task_9ed6b885728f/pasos/harness-intento1.log: 475 casos, 468 pasan, 2 fallan, 5 omitidos; fallan inventario y CLI de encabezados por escenarios de Despacho.
- Hipótesis por comprobar: spread de objeto local marcado opaco y condiciones negadas sin correlacionar. No se atribuye a otro banco ni se altera el timeout.
- Prueba prevista: Node serial, AST y SSR con página, DispatchClient, CreateOdDrawer y DrawerShell reales; consultas, acciones y navegación solo en memoria; sin servicios ni credenciales.
- Límite: el adaptador de hooks permite ejecutar callbacks y reconstruir estados para SSR; no acredita scheduler, hidratación, foco, CSS ni interacción de navegador.
- Pendiente: cesión física directa de Tracking ctx_b90716b53eb5, baseline focal, reparación mínima justificada y conciliación manual por hashes si corresponde; preservar 90 identidades de deuda.

## Corte estático de preparación

El manifiesto tiene exactamente 90 identidades pendientes. Despacho registra `principal`, un literal `app/studio/(app)/despacho/page.tsx#DispatchPage#literal#920b17449d6a3a20#1`, cero canónicos y cero opacidades. No se ha modificado ni ejecutado el manifiesto o el analizador.

SHA256 de archivos antes del focal:

| Archivo | SHA256 |
|---|---|
| encabezados-pendientes.json | 1B29CDD045DCB68276006E00DBE348408A5237A712CB9F5F6558C55E0425B062 |
| scripts/qa/encabezados.mts | 9721AACB2ABCAAFDEF55F68EBA208693F15C867F5CC5B84D5CFEA663078C83D9 |
| despacho/page.tsx | 4CD7A0D3D30FE32153D92C05A2C2907AE23FEE7ABF2F98D15194C133F975F8B9 |
| DispatchClient.tsx | AEBE3C771E45917AA07CAD4984BC7522C87C9D80162E1A3C243AA46420CCC119 |
| CreateOdDrawer.tsx | F891B891754C89CEFA361FDD1DBF2CBE160120DA00693C0FD3221FA2294A0D16 |

Fixture preparado en `scripts/qa/despacho-encabezados-casos.mts`, todavía sin ejecución ni entrada en el descubridor. Ejecuta las fuentes reales mediante TypeScript/VM y SSR; reemplaza navegación, consultas, acciones, realtime, traducción, icono de cierre y efecto de foco. Un adaptador de hooks conserva estado en memoria y permite invocar callbacks reales; los efectos están desactivados y no se acredita comportamiento automático del cierre por efecto ni semántica concurrente de React. La ruta de cancelación falla explícitamente si se alcanza. Cualquier dependencia fuera de la allowlist falla cerrada.

Tracking confirmó que todavía espera el cierre de verify y dará cesión directa (msg_1174f5a1214b). El sucesor de ocho enlaces ctx_10b9929a6314 espera mi cierre efectivo, confirmado por respuesta msg_68a0ab80b6d2. No hay procesos de pruebas propios.

## OBJETIVO ORIGINAL

Diagnosticar los escenarios nuevos de Despacho en el harness de la base asignada, demostrar encabezado y resultado persistente con fuentes reales y corregir únicamente QA, sin navegador, verify ni operaciones reales.

## COMPLETADO

- Se conserva producto completo. `DispatchPage` tiene el h1 fuera del cliente; `DrawerShell` tiene h2. El resultado persistente se alterna con el cajón por `createDrawerVisible`.
- Causa del rojo: el analizador no resolvía `createResultado`/`resultado` al cruzar spreads locales y props. Además combinaba negación y afirmación como independientes. No era evidencia de dos encabezados reales ni de pérdida del título.
- Reparación: estructura de propiedades demostradas con TypeScript, seguimiento de objetos locales const y reenvío por props, opacidad conservadora ante mutaciones/escapes/getters, correlación limitada de negación solo al comparar. No cambian reglas del ratchet, timeouts, skips ni excepciones.
- El manifiesto de 90 pendientes y toda la matriz permanecen idénticos por bytes; no hubo conciliación ni certificado nuevo. El escenario de Despacho vuelve a `principal`, con la identidad previa, titles=1, canonical=0, unknown=[]. No hay crédito por bajas ficticias.
- Se integra el fixture SSR en la entrada Node ya descubierta. Casos reales de callbacks: rechazo de selección inexistente, límite de cantidad, selección A/3 cajas, apertura conservando filtros, envío pendiente, cambio a B, error/éxito, cierre con aviso persistente de A y reapertura con B/5 cajas. Mutantes de página solo en memoria prueban conteos de dos y cero h1 con/sin cajón.

## VALIDACIÓN

Reproducción desde checkout con dependencias del lock: `node --test --test-concurrency=1 scripts/tests/encabezados.node.mjs`. No requiere variables privadas. El doble de consultas no carga Supabase; todos los imports adicionales fallan cerrados.

| Control | Resultado | Evidencia local |
|---|---|---|
| Base dc2: contrato original completo | FALLÓ exit 1; 49/51; inventario y CLI rojos; 63855,8465 ms | baseline-node.log |
| Diez controles nuevos contra analizador base | FALLÓ exit 1; 4/10; seis negativos discriminan el defecto; 903,4726 ms | mutantes-base.log |
| Los mismos diez contra primera reparación | PASÓ exit 0; 10/10; 919,5675 ms | mutantes-candidato.log |
| Primer candidato amplio | FALLÓ exit 1; 61/63; incertidumbre ajena por evaluar objetos en general | candidato-node.log |
| Candidato acotado | PASÓ exit 0; 64/64; 57273,0883 ms | candidato-node-final.log |
| Aceptación final, con dos casos de reenvío seguro/mutado adicionales | PASÓ exit 0; 66/66; 52704,9217 ms; cero omisiones | aceptacion-node.log |
| SSR tras reemplazar tipos any del adaptador | PASÓ exit 0; 3/3; 1598,549 ms | ssr-final.log |
| ESLint focal inicial / final | FALLÓ exit 1 por 20 any nuevos / PASÓ exit 0 sin avisos, sin desactivar reglas | eslint-focal.log / eslint-final.log |
| Diff whitespace y alcance | PASÓ; producto, reglas, ignores, lock y verify intactos | Git local |
| Navegador, servicios, verify general | NO EJECUTADO por alcance | — |

Directorio de evidencia: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_76ccff96804a`. Los intentos fallidos se conservan; el inventario intermedio no es el resultado aceptado. La aceptación final verifica `check(actual, manifiesto) = []`, matriz exacta y CLI con historial automático en un entorno de variables reducido.

Dependencias reutilizadas por junction desde `rebrand-0687-packing-proveedor-portal/node_modules`, tras cotejar ambos locks: SHA256 `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`. Sin instalación ni cambio de lock. RAM antes: 5294916 KiB; lectura posterior al cierre: 5637140 KiB. Los comandos nativos acabaron; la consulta final no encontró Node de estas pruebas. No se mató ningún proceso.

Hashes finales: analizador `724F6AEF8C3177EECE28CB0C9FF14E676001552B9C5D2DFBF34A79A29F646A57`; manifiesto conserva `1B29CDD045DCB68276006E00DBE348408A5237A712CB9F5F6558C55E0425B062`; matriz `E88EF6837BBD6155C062331142AD0F1342A720DE56943DFA1C592E0C57B1D4A5`. Los hashes de las tres fuentes de producto anteriores permanecen iguales. No cambia el inventario de sitios: 709 TSX, 91 literales incluido el canónico, 11 sitios canónicos, 165 entradas.

## COMMITS / PR / BRANCH

Rama `SoftAgentes/qa-despacho-encabezado-escenarios`; commit selectivo al cerrar. Sin push, PR, merge ni publicación. El SHA final se entrega por el mensaje de cierre de Orca; este archivo forma parte de ese commit.

## PENDIENTES DE ESTA TAREA

Ninguno de implementación o aceptación focal. Dirección conserva la revisión e integración del SHA.

## FUERA DE ALCANCE DETECTADO

No se acredita React concurrente, efectos automáticos, foco, CSS, hidratación ni navegador. El adaptador de hooks es un modelo secuencial para ejecutar callbacks reales y SSR, no una reproducción del runtime completo. No se amplía el análisis a todas las mutaciones entre funciones o transformaciones dinámicas; se documentan esos límites en el contrato.

## HANDOFF AL DIRECTOR

Tracking cedió por msg_b73391dfa7aa; se respetó la pausa breve Admin y su devolución efectiva msg_7199320244ae. La tanda propia está cerrada y el recurso se cedió directamente a ocho enlaces ctx_10b9929a6314 por msg_c2e036190edb, con aviso a Dirección msg_8f9c6c0c6a03. Solo siguieron documentación y Git local, sin nuevas cargas.
