# task_743c669bef1e · espera de recuperación de ConvertLeadDrawer

## OBJETIVO ORIGINAL

Owner b56d38bb-b014-407d-9e63-d3922830fd68; dispatch ctx_0eebd4b93868. Hijo rebrand-crm-conversion-espera desde 78df31788ae6e8c37bd520b7fbcb9473f92a4d2f, rama SoftAgentes/rebrand-crm-conversion-espera. Base y evidencia original intactas.

## ALCANCE Y ACEPTACIÓN

Allowlist: app/studio/(app)/crm/_components/ConvertLeadDrawer.test.tsx; docs/specs/0688-rebrand-simetria-pantallas/spec.md; este handoff. Investigar con promesa controlada error visible, transición pendiente y recuperación del botón real. Solo corregir espera si producto recupera; conservar selección, privacidad, payload42/contacto exacto, único envío, callbacks y foco. No cambios de producto/ActionButton/guardas/config/lock, sleeps ni timeout mayor. Ante defecto de producto, detenerse y proponer antes de ampliar alcance.

## VALIDACIÓN PREPARADA

Una tanda serial con baseline, candidato y copias externas negativas que omitan el error o bloqueen recuperación, sin retries manuales. Suite ConvertLead completa, tipos y lint focales con configuración vigente y caches propias. Fuentes/SHAs y reportes por fase en LOCALAPPDATA/DTD-rebrand-evidencia/task_743c669bef1e. Sin globales,verify,build,navegador,DB ni servicios.

## PENDIENTES / HANDOFF AL DIRECTOR

Resultados y commit pendientes. Revisión independiente y aceptación posteriores; no release ni cierre SDD. Los otros rojos del verify322488230 permanecen fuera de este slice. Impacto documental previsto: adenda0688 y este handoff.

## COMPLETADO

La espera de recuperación consulta ahora el botón /Convertir con/ y comprueba que esté habilitado dentro del mismo waitFor. No espera solamente la llamada al doble, no hay sleep ni aumento de timeout. Los cinco casos originales conservan selección, privacidad, payload exacto42/contacto en ambas llamadas, doble clic/envío único, callback exactamente una vez, cierre y foco.

Se añadieron dos controles de orden, uno por resultado devuelto/rechazado, con promesa de acción controlada y una barrera explícita del resultado de onAction. El wrapper de prueba renderiza el ActionButton real y su useTransition real; solo en esos dos controles retiene la publicación del resultado después de doConvert. Los cinco casos originales pasan onAction sin retención. La barrera se libera en finally, incluso si la prueba falla. Es una adaptación deliberada del banco para fijar la ventana, no una medición de duración, pintura, navegación Next ni comportamiento temporal natural del navegador.

## VALIDACIÓN Y LÍMITES DE LOS INTENTOS

Evidencia original: task_b676da553ea6/vitest-intento-2-fallos-limpio.txt, ambos casos en la consulta antigua de línea45 con DOM Procesando. El componente y ActionButton son idénticos a esa base. En la ejecución local, los cinco casos originales no reprodujeron espontáneamente el fallo. El baseline instrumentado conserva la consulta antigua: confirma error visible+aria-busy=true, luego producto recuperado y habilitado, pero captura rechazo de la consulta antigua. Así falla de forma controlada en los dos controles nuevos sin atribuir defecto al producto.

| Fase | Casos | Resultado |
|---|---:|---|
| Preparación inicial con flushSync vacío |7|5pasaron/2fallaron antes de confirmar el error; control no válido, conservado|
| Baseline instrumentado con consulta antigua |7|5pasaron/2fallaron por consulta prematura; producto recuperado en ambos|
| Candidato |7|7pasaron,0omisiones|
| Copia externa sin error visible |7|3pasaron/4fallaron por texto/alert ausente|
| Copia externa con recuperación bloqueada |7|1pasó/6fallaron por botones deshabilitados|

Los negativos alteran solo copias externas por posiciones AST: suprimir los dos setError no nulos de doConvert, o cambiar su setConverting(false) final a true. No modifican producto ni permisos. Se conservan títulos, errores y DOM en reportes JSON/logs; los fallos son aserciones pertinentes, no montaje/importación.

Tipos: el primer intento focal omitió los archivos reales vitest.setup.ts y next/types/global.d.ts y produjo24diagnósticos de matchers/CSS no disponibles. Se conserva ese intento; se corrigieron únicamente las raíces del arnés externo, no el test ni config del repo para ocultarlo. El chequeo focal completo heredó opciones del tsconfig real, añadió esos dos archivos reales de contexto y dejó incremental=false para no escribir cache:766archivos,0diagnósticos. No es types global. Lint focal del test:exit0,0errores/0advertencias. No se repitió el candidato ni los negativos; sí hubo los dos intentos de preparación corregidos que constan arriba. No se afirma una ejecución sin incidencias de arnés.

Dependencias propias offline/frozen/ignore-scripts, pnpm11.19.0 y0descargas; Node24.22.1, Vitest5.1.0, TypeScript6.0.3, ESLint9.39.5. Lock SHA256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D intacto. Config de Vitest externa importa la vigente, forks1, sin paralelismo de archivos y caches externas distintas; timeout heredado intacto. Los100enlaces de paquetes de fixtures se retiraron después de la matriz. Sin env, servicios ni DB reales.

## COMMITS / EVIDENCIA POR SHA / HANDOFF AL DIRECTOR

Commit selectivo local de las tres rutas permitidas; el recibo externo posterior fija SHA y comprueba que el blob del test ejecutado se conserva en ese commit. Matriz realizada antes de commit, sin rerun después; fuentes baseline instrumentada/candidata y preparación fallida preservadas. Artefactos: baseline.json/log, candidato.json/log, sin-error.json/log, sin-recuperacion.json/log, preparatorio.json/log, tipos-contexto-incompleto.json/log, tipos.json/log, matriz.json y fixtures.json en LOCALAPPDATA/DTD-rebrand-evidencia/task_743c669bef1e. Las ejecuciones y negativos no se suman como cobertura adicional.

Revisión independiente pendiente: evaluar también el tamaño de la adaptación controlada frente a la espera mínima. No se identificó defecto funcional nuevo que requiriese ampliar allowlist, y no se modifica componente ni ActionButton. Los otros rojos y críticos sin medir del verify anterior siguen fuera de alcance, sin declararlos resueltos. No globales,verify,build,navegador,config,lock,push,PR,main ni publicación. Sin release ni cierre SDD. Impacto documental: esta adenda y el apéndice0688; guard/claim propios se liberan al cerrar recursos y escritura.
