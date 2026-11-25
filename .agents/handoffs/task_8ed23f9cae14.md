# OBJETIVO ORIGINAL
Corregir solo la prueba de cabeceras de Ficha DTD, contrastando primero el contrato autorizado, sin modificar cabeceras del producto ni otros casos.

## COMPLETADO
Task task_8ed23f9cae14; dispatch ctx_cba6ee4579fd; owner/sesión c305a2b3-28aa-4561-ad82-5651ff32fcce.
Hijo Orca propio C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/qa-csp-frame-ancestors; rama SoftAgentes/qa-csp-frame-ancestors; base exacta 62787ff619a287f8609988749a48109651535087. Guard y claim adquiridos antes de editar.
Contrato: SDD-0585 E2-D28 (:314) original admitía el chat; SDD-0680 «Segundo bug» (:71–75) lo amplía explícitamente a self + chat por Studio › chat › ficha. next.config.ts:419–429 coincide. No hay desacuerdo vigente; no se cambió producto. Director indicó reutilizar 0680 con adenda, sin SDD nuevo.
Prueba compara una sola directiva frame-ancestors y sus dos fuentes exactas ordenadas; usa chatwootOriginFromEnv, el mismo resolver que Next. expect.soft permite continuar hasta la aserción independiente de ausencia de X-Frame-Options aunque falle CSP; ambas siguen fallando el caso según corresponda.
Solo se modifica el caso de cabeceras y su import. Otros dos casos intactos. Diff fc36b40c5..62787ff61 de e2e/ficha-chat.spec.ts y next.config.ts vacío: falla preexistente al rebrand.

## VALIDACIÓN
PASÓ reproducción sintética de la regex original extraída con git show de 62787ff61: rechaza la cabecera autorizada self + chat antes de XFO. Script %TEMP%/qa-csp-before.cjs.
PASÓ 10 controles sintéticos sobre callback real transpileado del test, con request falso y aserciones instrumentadas: esperado y orden inverso aceptados; origen distinto, fuente extra, falta self, falta directiva y duplicación rechazados; XFO detectado por separado y con CSP incorrecta; origen alternativo de configuración aceptado. Instrumentación registra fallos soft y llegada a XFO, no representa runtime del producto. Script y log %TEMP%/qa-csp-controls.cjs y qa-csp-controls.log.
PASÓ gate local dirigido, 3/3, cero skips, cero reintentos, exit 0, 1.2 min:
CHATWOOT_URL=https://chat.example.test E2E_PORT=3187 E2E_WORKERS=1 CI=1 node node_modules/@playwright/test/cli.js test e2e/ficha-chat.spec.ts --grep 'cabeceras:' --workers=1 --retries=0 --reporter=list
chromium 13.4 s; mobile-chrome 525 ms; mobile-safari 226 ms. El caso usa APIRequestContext: verifica HTTP en tres proyectos, no renderizado/iframe real en tres motores.
Instancia Next propia (Webpack del harness, admite junction) y servidor deny-only sintético propios, sin reutilizar servidores de otro checkout, sin .env copiados ni credenciales ni peticiones al chat. CHATWOOT_URL ficticia compartida por runner y Next. Junction a dependencias preexistentes autorizadas en Desktop/Developer/DTDCARGO/node_modules; no se escribió en su destino ni lockfile. No se necesitó instalación local.
Gate log %TEMP%/qa-csp-gate.log; advertencias NO_COLOR/FORCE_COLOR sin fallo. Procesos propios Next y deny-only terminados por Playwright; comprobada ausencia de PIDs 19480,44588,3208 y listeners de app/sintético (3187/13187) al cierre.
PASÓ git diff --check y diff de producto vacío. NO EJECUTADO: suite general, verify, producción, tráfico al chat real y otros casos E2E.

## COMMITS
Commit local que contiene este handoff; SHA exacto en worker_done y git log -1 de la rama propia.

## PR / BRANCH
Sin push, PR ni integración. Cabeza conjunta intacta.

## PENDIENTES DE ESTA TAREA
Ninguno de la corrección focal; Director revisa e integra si corresponde. Ventana del gate finalizada y recursos propios liberados.

## FUERA DE ALCANCE DETECTADO
dtd-cerebro pull --ff-only rechazado por divergencia, conservado intacto. No hay nueva regla compartida: evidencia específica queda en este handoff. La cabecera de comentario histórica del archivo sigue describiendo el contrato original; los otros casos no se modifican por alcance.

## HANDOFF AL DIRECTOR
Cambios limitados a e2e/ficha-chat.spec.ts, adenda de alcance en SDD-0680 y este handoff. No se amplió ninguna política del producto. Revisión global de rebrand/integración sigue separada de este verde focal.