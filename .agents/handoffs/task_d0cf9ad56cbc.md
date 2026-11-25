# Diagnóstico focal · tres suites de entorno-prueba

Estado: diagnóstico focal completado con repetición correctiva autorizada y exit 0; timeout global NO REPRODUCIDO FOCALMENTE, causa histórica NO DETERMINADA. El primer resultado se conserva como medición con interferencia, no como aceptación verde.
Owner qa-entorno-2852273a; sesión 2852273a-a233-4cfa-b079-736ddbea3798; task_d0cf9ad56cbc / ctx_91f939332ac1.
Hijo Orca qa-entorno-dobles-timeout-ab499, rama SoftAgentes/qa-entorno-dobles-timeout-ab499; base ab49993d8200c97b9eb706ae56526e9ca3ec7dfe. Sin modificaciones de producto, tests originales ni scripts operativos.

## Cruce de logs 60d2
- Intento 1, líneas 30-32 y 993-1002: infra/ops/tests/migraciones.test.mjs, prueba-migraciones-produccion.sh sale con 0 FALLÓ, 600058 ms. No aparece entrada de entorno-prueba-scripts; eso no demuestra PASÓ.
- Intento 2, líneas 72-77 y 867-876: mismo banco de migraciones, 600371 ms; además scripts/__tests__/entorno-prueba-scripts.test.mjs, las pruebas con dobles salen con 0 FALLÓ, 600088 ms, desarrollo en líneas 108-117.
- Recibo previo de 63/63 conservado en task_e77d5f509c54; no se repitió ese banco.

## Corrida única y cierre
Relevo recibido de ctx_1b4f9de0887a, RAM inicial medida 7,14 GiB. Se ejecutó el it auténtico con filtro de título y un worker Vitest 5.1.0, preservando Promise.all. Observer desechable de spawn mediante preload, sin editar su archivo. Arranques: 1117/1124/1128 ms desde inicio; diferencia 11 ms.

| Hijo | PID Windows | Duración | Resultado |
|---|---:|---:|---|
| prueba-scripts-entorno-prueba.sh | 53696 | 104074 ms | 90 PASÓ, 0 FALLÓ, 3 NO VERIFICADO |
| prueba-aplicar-migracion.sh | 40088 | 31626 ms | 35 PASÓ, 1 FALLÓ por guardia del ensayo |
| prueba-smoke-web-credenciales.sh | 29600 | 26766 ms | 15 PASÓ, 0 FALLÓ, 1 NO VERIFICADO |

Vitest: 1 failed / 1 skipped por filtro; it 104087 ms, total 104,55 s. Cierre físico a 108820 ms, snapshot final vacío, doce snapshots, ningún cierre forzado. Turno cedido directamente al integrador ctx_2ca885fa219c (msg_1b4f349f4e9a). No hubo replay del it.

## Interferencia detectada
La guardia externa solo aceptaba docker en DOBLE_DIR/bin; el último control de aplicar-migracion instala un segundo doble legítimo en T/binario/docker, que crea un SHA256SUMS vacío y delega al primero. La guardia lo rechazó (único DENEGADO del ensayo), produciendo rc 2 en el script y la falla de evidencia binaria. No es un defecto demostrado del repo ni explica el timeout global.

Corrección desechable preparada: acepta únicamente esa ruta y el contenido exacto del shim público, verificando su delegación al doble inicial. Fixture inerte pasó cuatro controles: directo original 0; shim legítimo bajo guardia original 97; shim legítimo bajo candidata 0; shim alterado 97. Nada llama a docker real. La corrida inicial se conserva intacta y no se convierte en verde con esta corrección.

## Aislamiento y evidencia
LOCALAPPDATA/DTD-rebrand-evidencia/task_d0cf9ad56cbc contiene ejecutar.cjs, observar.mjs, bash-env.v1.sh (usada en corrida), bash-env.sh (candidata corregida), hijos.jsonl, procesos.jsonl, vitest.log, recibo.json y control-guardia.json. No contiene secretos reales heredados: entorno con PATH/variables Windows, HOME ficticio, configuración Git vacía, protocolo Git limitado a file y variables propias del observador. No hay .env real en el hijo; solo .env.example público.

Guardia de docker/curl/getent exige resolver al doble temporal; openssl s_client/x509 solo pasa al doble, mientras rand/dgst/base64 locales generan material sintético. Se inspeccionaron los tres bancos, sus dobles y los puntos de invocación. Registros externos sin argv ni valores de los fixtures: 304 llamadas en entorno, diez en aplicar (una denegada), 127 en smoke; las rutas y comandos quedan verificables. No se consultó DB real, staging, VPS ni red real. Las escrituras pertenecen exclusivamente a fixtures temporales y recibos locales.

Dependencias: mismo lock SHA256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D; junction a node_modules existente de rebrand-0687-packing-proveedor-portal. Sin copiar credenciales ni ejecutar verify general.

## Autorización de repetición
El timeout no apareció durante la primera corrida, pero la interferencia impidió declarar aceptación limpia. Dirección autorizó una segunda y única repetición correctiva (respuesta msg_880643b745ac), después de CSV y QA 0559 ctx_eb5cdfb08cce. Se recibió cesión física de QA 0559 (msg_a1d8944b0dca), y la repetición usó el subdirectorio ensayo2 sin sobrescribir logs del primero. La cesión física previa al integrador vigente ctx_7264c07027d2 no bloqueó su primera composición.

## OBJETIVO ORIGINAL / COMPLETADO
Se corroboraron los intentos por archivo+título, se inspeccionaron las tres suites y se midió el it auténtico con Promise.all intacto, después del relevo y con margen físico. No se repitió el banco anterior 63/63. No se encontró defecto reproducido del repositorio que justifique cambiar producto, timeouts o scripts operativos. La única reparación fue de instrumentación desechable propia, con control inerte antes/después y negativo independiente.

## VALIDACIÓN · repetición correctiva
RAM inicial 7,94 GiB, cierre 7,79 GiB. Fuente HEAD ab49993d8200c97b9eb706ae56526e9ca3ec7dfe, sin diff en scripts/infra. Mismo comando focal y un worker Vitest; diferencia de arranque de los tres hijos 9 ms, preservando paralelismo interno.

| Hijo | PID Windows | Duración de spawn a close | Resultado final | Última fase real |
|---|---:|---:|---|---|
| prueba-scripts-entorno-prueba.sh | 87392 | 108149 ms | 90 PASÓ, 0 FALLÓ, 3 NO VERIFICADO | crear-prueba.sh, control --solo-arrancar --con-dns y RESULTADO |
| prueba-aplicar-migracion.sh | 70944 | 37915 ms | 36 PASÓ, 0 FALLÓ | evidencia SHA256SUMS en formato binario y RESULTADO |
| prueba-smoke-web-credenciales.sh | 87712 | 29549 ms | 15 PASÓ, 0 FALLÓ, 1 NO VERIFICADO | controles rojos y RESULTADO |

Vitest: PASÓ, 1 passed / 1 skipped (bash -n excluido por filtro), it 108152 ms, total 108,57 s. Exit 0 del proceso; cierre físico final a 112800 ms, doce snapshots, cero procesos propios vivos, ninguna señal ni cierre forzado. No se mataron procesos ajenos.

Los tres NO VERIFICADO de entorno son permisos 0600 de .env, secretos/clave-web.txt y cuentas-prueba.txt sobre NTFS; el de smoke es el caso de archivo ilegible que este usuario puede leer. No se transforman en cobertura completa por exit 0.

Registros externos de la repetición: 304 llamadas en entorno, trece en aplicar (incluido el shim encadenado verificado) y 127 en smoke, cero DENEGADO. Docker/curl/getent/openssl de red resuelven a dobles; solo OpenSSL rand/dgst/base64 y herramientas locales de archivos/Git son reales y offline. Fixtures generan material sintético nuevo, sin credenciales reales heredadas ni lectura de negocio. No hubo DB real, staging real, red real ni despliegue.

Tiempos por etapa de entorno: env 12,379 s; aislamiento 34,538 s; clave 1,118 s; semilla 4,529 s; reset 22,114 s; despliegue simulado 10,204 s; crear 22,779 s. Aplicar: guardas 0,578 s, generación 8,267 s, rechazos 3,885 s, ejecutar 19,942 s y evidencia 4,417 s. Smoke: sin opción 2,742 s, con opción 5,585 s, puerta 11,406 s, archivos inválidos 0,812 s y controles rojos 8,653 s. Son tiempos de recepción observados, con costo de guardia y muestreo; no un benchmark del pool global.

Evidencia completa separada en LOCALAPPDATA/DTD-rebrand-evidencia/task_d0cf9ad56cbc/ensayo2: ejecutar.cjs, observar.mjs, bash-env.sh, hijos.jsonl, procesos.jsonl, vitest.log y recibo.json. El recibo raíz conserva el primer ensayo y control-guardia.json conserva sus cuatro controles inertes. Recibo 63/63 de task_e77d5f509c54 intacto. NO EJECUTADO: verify general, replay del pool global, suites efímeras ni banco 63.

## COMMITS / PR / BRANCH
Solo este handoff en commit local de SoftAgentes/qa-entorno-dobles-timeout-ab499; SHA consultable en git log. Instrumentación local fuera de Git, sin push, PR, merge ni publicación. No se cambió ningún test original o script operativo.

## PENDIENTES DE ESTA TAREA
Ninguna ejecución pendiente. La causa del timeout global sigue desconocida: la interferencia de la primera medición está probada y corregida, pero no explica los 600 s históricos. No se atribuye por nombre de test ni se infiere por éxito focal. Una investigación del pool global necesita otro encargo autorizado; no se inició.

## HANDOFF AL DIRECTOR
Cierre físico y cesión efectiva a Admin F3 enviados como msg_0b0328ae3337, al integrador vigente como msg_07d58325b33e y a Dirección como msg_6ef12fc6e14f. No habrá más carga propia; quedan únicamente documentación/Git de cierre. Impacto documental: recibos y este handoff; sin cambios de reglas o producto. Claim liberado al terminar la escritura.
