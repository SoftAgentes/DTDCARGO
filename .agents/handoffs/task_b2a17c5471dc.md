# Etapas de los bancos shell y tres tiempos focales

Task task_b2a17c5471dc · despacho ctx_c3a36c440d23 · claim qa-etapas-0b379446. Base d4c69826e629de6fdd57ad886a002d07ba2884a4. Rama SoftAgentes/qa-etapas-bancos-shell, hijo propio con setup omitido.

## OBJETIVO ORIGINAL

Medir las etapas de los dos títulos que agotaron 600 s en el global, preservando lanzadores, dobles, paralelismo interno y tiempos. Tras verificar su cierre, medir Correo, Admin y el aborto de Kommo por título. Única escritura versionada: este handoff.

## PREPARACIÓN

El banco de migraciones genera repositorio y base ficticios, usa dobles temporales docker/ssh/scp y tiene trap. Entorno conserva sus tres procesos paralelos, fixtures temporales y dobles de Docker, curl, getent y de OpenSSL donde simula red. Fuera de los dobles solo se permite OpenSSL local para rand/dgst/base64. La guardia externa deniega el fallback y registra solo tipo, nombre fijo, PID Bash y época. Kommo aborta cinco entradas antes de psql y tiene /no/existe como servicio. Correo y Admin son inventarios estáticos. El trabajo usa Git Bash, HOME y TMP propios, sin claves de aplicación heredadas.

## COMPLETADO Y VALIDACIÓN

Se midió una vez cada título en d4c69826e, Vitest 5.1.0, lock SHA-256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D, configuración versionada, un fork y sin paralelismo entre archivos. Entorno conservó Promise.all y los tres hijos. El filtro evitó las pruebas con PGlite, y el preflight externo confirmó que psql y curl fuera de dobles se deniegan. El proceso recibió solo variables de sistema y valores propios del fixture. No se copiaron argumentos ni variables sensibles.

| Foco | Resultado | Omitidas por filtro | Título ms | Proceso ms | Exit |
| --- | --- | --- | --- | --- | --- |
| migraciones | 1/1 ejecutadas | 29 | 114161 | 117610 | 0 |
| entorno | 1/1 ejecutadas | 1 | 149044 | 152822 | 0 |
| correo | 1/1 ejecutadas | 28 | 2887 | 7220 | 0 |
| admin | 1/1 ejecutadas | 35 | 2670 | 6748 | 0 |
| kommo | 1/1 ejecutadas | 30 | 682 | 4741 | 0 |

### Migraciones

La aserción versionada exige cero fallos, resultado y exit 0 del hijo. El título tardó 114.161 ms y cerró. Se observaron 37 llamadas al doble Docker, 15 a SSH y 9 a SCP. La primera llamada a Docker ocurrió a +25.837 ms desde el lanzamiento de Vitest y la primera SSH a +80.999 ms. SSH/SCP identifican el tramo remoto simulado. El guardado incremental conserva épocas y PID Bash, y se registró el árbol Windows hasta el cierre.

**Cobertura de etapas parcial.** El observador entró en el proceso Vitest principal vía --require, pero el fork no lo heredó, por lo que los encabezados del primer hijo no quedaron capturados. Las marcas de los dobles permiten ubicar llamadas, y no permiten cronometrar cada encabezado. No se repitió el título. El antecedente task_e77d5f509c54 ejecutó el Bash instrumentado directamente en 60d2, con 63/63 internos y cierre a los 82.170 ms. El banco y el archivo de prueba coinciden por blob, pero las capas de ejecución y captura difieren. En dc2 ambos intentos globales alcanzaron 600.000 ms.

### Entorno

| Banco | PID Windows / Bash | Etapas | ms hasta resultado | Controles internos |
| --- | --- | --- | --- | --- |
| scripts-entorno-prueba | 43328 / 1242 | 7 | 148850 | RESULTADO: 90 PASÓ · 0 FALLÓ · 3 NO VERIFICADO |
| aplicar-migracion | 38484 / 1243 | 5 | 54576 | RESULTADO: 36 PASÓ · 0 FALLÓ |
| smoke-web-credenciales | 34852 / 1244 | 5 | 42621 | RESULTADO: 15 PASÓ · 0 FALLÓ · 1 NO VERIFICADO |

La captura del Bash copia solo encabezados, estado y contadores. El diario nativo aporta UTC de inicio, arranque y cierre por PID Windows. El primer antecedente task_d0cf9ad56cbc quedó interferido por la guardia del shim Docker. El correctivo de ese antecedente pasó en 108.570 ms de Vitest sobre ab499, con tres hijos activos en paralelo y cuatro controles internos NO VERIFICADO. Aquí siguen los mismos tres bancos por blob. El wrapper actual cambia la asignación del nombre de banco a partir de su ruta y conserva el paralelismo. El timeout global de dc2 carecía del cierre del hijo de entorno en el diario y no se reprodujo.

### Correo, Admin y Kommo

Correo y Admin leyeron fuentes. Los antecedentes de ab499 midieron 2.154,25 ms y 1.373,84 ms en esos títulos respectivamente, con blobs antiguos frente a los inventarios Dirent actuales. En Kommo, la comparación del lanzador conserva el archivo y su rechazo previo a conexión. Los cinco abortos devolvieron código 2 en 111–172 ms por proceso, sin línea INICIO ni invocación de psql observada. El recibo conserva motivo, PID y UTC. El diagnóstico anterior de rutas de Bash no explica el timeout global posterior. Se observaron cinco códigos 2 en 111–172 ms por proceso, con su motivo y sin INICIO ni llamada a psql.

## COMMITS / PR / BRANCH

El commit local contiene solo este handoff. Los JSON por título, hashes, etapas, guardia y árbol están en %LOCALAPPDATA%/DTD-rebrand-evidencia/task_b2a17c5471dc. Rama SoftAgentes/qa-etapas-bancos-shell.

## PENDIENTES DE ESTA TAREA

Falta la cronología completa de encabezados del banco de migraciones de esta corrida. La captura de entorno y la tanda por título se conservan. El diagnóstico global del pool sigue abierto.

## FUERA DE ALCANCE DETECTADO

No se ejecutaron verify, la suite global, navegador ni publicación. El avance rápido del cerebro compartido se rechazó por divergencia.

## HANDOFF AL DIRECTOR

En la próxima medición autorizada, comprobar antes de arrancar que el observador se carga dentro de un fork mediante NODE_OPTIONS o el recolector de encabezados de Bash. Mantener el diario por hijo y usar la etapa de duración más alta para una prueba controlada de contención. La propagación del preload por NODE_OPTIONS se verificó luego mediante los cinco registros de Kommo dentro del fork. El verde focal distingue arranque y ejecución serial del problema de la suite global. Se devuelve la ventana tras comprobar cero procesos y retirar los enlaces propios. Se preservó el directorio temporal propio con metadatos de cinco entradas inertes. Las etapas y el diario quedan en la carpeta de evidencia.
