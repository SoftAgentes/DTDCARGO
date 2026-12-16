# SDD-0541 · drenaje del relevo web

- Owner `codex-relevo-20261216`. Rama `codex/relevo-web-sin-502`, con base `32012a697c005f6dbfcc82ed44cb9998087a2b42`.
- Objetivo. Evitar los 502 al retirar la web anterior y comprobar la ida y la vuelta en staging.
- Alcance. Publicador manual y automático, rollback, pruebas del publicador y documentación de operación. La tarea no incluye merge, despliegue productivo, cambios de Compose en el servidor ni migraciones.

Traefik seguía enviando solicitudes a la instancia anterior cuando su proceso ya empezaba a cerrar. El publicador ahora instala temporalmente un router con la misma regla de hosts, TLS, middlewares y transporte. Antes de parar la instancia anterior, confirma por HTTPS local una respuesta de la ruta temporal con un destino único. Deja un margen de 310 segundos para el apagado y conserva el desvío mientras el proveedor Docker procesa la baja. Después confirma el retorno al router Docker.

La prueba de staging se ejecutó en Contabo con un Traefik 3.7.14 independiente, Docker Compose, TLS y dos servicios HTTP sintéticos. El control de la cabeza final con el orden anterior dio dos HTTP 502 en 520 sondeos. Con el nuevo orden respondieron HTTP 200 los 1.156 sondeos de vuelta y los 884 de ida. Las dos respuestas largas iniciadas en la instancia saliente terminaron completas y la redirección de www devolvió 301 en ambos sentidos. Se retiraron las instancias, el proxy y la red temporales. También se confirmó que Next.js 16.5.2 instala su manejador de SIGTERM y espera a `server.close()` en la imagen que ya sirve producción.

Evidencia del ensayo en `/srv/ops/evidencias/staging-relevo-9ZplRKTy/`. El resultado está en `resultado-staging.json`; los sondeos del publicador están en `evidencias/sondeo-relevo.txt`. El publicador probado tiene SHA256 `cf2c41cbe893da21f8d7212684f7a329f7346c08b956abf5c008f0b9061430f9`. El primer ensayo independiente también pasó con 1.956 respuestas HTTP 200 y reprodujo 54 HTTP 502 en el control. La suite completa del publicador con Node 24.24.0 cerró con 236 casos aprobados y cero omisiones. Su recibo está en /srv/ops/evidencias/staging-relevo-Hu9kgdDL/suite-con-node.log. Pasaron la sintaxis Bash, la comprobación documental y la numeración.

Pendiente. Revisar e integrar la rama y sincronizar el publicador instalado cuando se autorice el corte. En un primer relevo de producción, comprobar tanto 404 como cualquier otro fallo o espera agotada. El entorno Staging compartido y producción siguieron sirviendo las revisiones que ya tenían.


## Respuesta a la revisión independiente

El router temporal permanece activo hasta que el servicio Docker devuelve
HTTP 200 con la marca de la ruta de diagnóstico en una serie consecutiva
que cubre los destinos del balanceo. Si no la confirma, conserva el desvío
y congela. La vuelta atrás mantiene el camino de recuperación cuando el
web anterior ya no está sano. La sonda de staging de la entrega inicial
documentada arriba corresponde a la cabeza 7f91a6ab5. El nuevo candidato
requiere repetir la suite Linux y el recorrido con Traefik real.
