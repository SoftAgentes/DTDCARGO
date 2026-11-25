# task_f0eba2344a7b · Allowlist HTTP del arnés de tabla

## OBJETIVO ORIGINAL
En hijo de 7a554ce9f79284c9377561d8e6843be48891bfc9, limitar servidor de pruebas a recursos públicos exactos y rutas sintéticas, loopback y 404 por defecto. Prueba HTTP sin competir por navegador; producto intacto.
Owner/sesión: a2cc0d0e-16bf-48f1-b65b-cb90f3f7c2f7.
Rama SoftAgentes/rebrand-0688-fixture-allowlist.
Ruta C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-fixture-allowlist.
Allowlist previa en SDD-0688: runner, spec y este handoff.

## COMPLETADO
scripts/clientes-tabla-fixture.mjs elimina resolución de archivo por ruta HTTP solicitada. Solo responde GET del bundle en memoria, tres CSS y dos WOFF2 con rutas exactas a archivos fijos. HTML solo en /, /studio/clientes y /studio/clientes/ficha/DTD-0000 o DTD-8002, también con query sintética. Ningún startsWith para ampliar rutas. Cualquier otra ruta/método devuelve 404 sin cuerpo. Bind 127.0.0.1 conservado.
Modo --http-check levanta el mismo servidor, construye bundle y SSR actuales y usa fetch de Node para verificar respuestas sin importar/iniciar Playwright. El finally cierra las conexiones y el listener. No cambios de producto ni de los escenarios de tabla.

## VALIDACIÓN
PASÓ node scripts/clientes-tabla-fixture.mjs --http-check.
Reporte C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-tabla-2uTiwH/http-report.json.
13 comprobaciones HTTP: cuatro rutas sintéticas 200 con HTML; tres CSS y dos fuentes 200 con MIME correcto y contenido exacto del recurso fijo; bundle 200 con contenido exacto del bundle recién construido; tres 404 sin cuerpo.
Fuentes: firma wOF2 y bytes no vacíos. Loopback 127.0.0.1 verificado, browserLaunched=false.
Negativos inocuos: /recurso-ficticio-inocuo.txt; /scripts/fixtures/clientes-tabla.tsx (fixture sintético existente y fuera de la lista); /studio/clientes/fixture-inexistente. No se solicitan ni leen rutas privadas ni se ensayan rutas de ataque.
PASÓ node --check y ESLint focal del runner, docs:check y git diff --check.
PASÓ git diff --name-only 7a554ce9f -- app lib: vacío, producto intacto.
NO EJECUTADO navegador ni verify general, por alcance explícito. Esta prueba verifica transporte/recursos, no repite aceptación visual.
Dependencias existentes principal por junction, sin instalar ni copiar env.

## COMMITS
Commit local de esta corrección: consultar git log -1; sin push.

## PR / BRANCH
Sin PR ni publicación. Rama local indicada arriba.

## PENDIENTES DE ESTA TAREA
Revalidación independiente en el SHA entregado. Matriz visual anterior permanece como evidencia fechada de producto, que no cambia.

## FUERA DE ALCANCE DETECTADO
La actualización del cerebro se intentó sin reconciliar ramas ajenas; no se modifica su historial. Sin cambios en el otro runner de rastro, fuera del hallazgo asignado.

## HANDOFF AL DIRECTOR
Revalidar con node scripts/clientes-tabla-fixture.mjs --http-check; no usa navegador ni servicios externos. Producto idéntico a 7a554ce9f. El origen HTTP no convierte el checkout en servidor estático general. Sin push, main ni producción.
