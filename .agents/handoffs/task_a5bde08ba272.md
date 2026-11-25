# QA · ESM para correo y calculadora offline

Owner qa-esm-2852273a; sesión 2852273a-a233-4cfa-b079-736ddbea3798; task_a5bde08ba272 / ctx_836dde0b9541.
Hijo nuevo qa-esm-correo-calculadora, rama SoftAgentes/qa-esm-correo-calculadora, base 50cb322f76497291a8127ea0c0799c6e0e42be55, guard/claim verificados.

## OBJETIVO ORIGINAL
Diagnosticar ESLint exit 2 en los dos bancos CJS elegibles, migrarlos a ESM si se confirma la causa y preservar CLI, resolución, salidas, contratos/mutantes y reproducibilidad. Sin reglas/ignores/verify/lock/producto, navegador, servicios o push.

## PREPARACIÓN ESTÁTICA
En 60d2 hay ocho CJS versionados, todos bajo docs/e2e/infra ignorados. En 50cb hay catorce: doce en esas áreas y dos elegibles, scripts/check-correo-bd076.cjs y scripts/check-calculadora-e2e-cifras.cjs. El selector instalado de Next registra react-hooks en js/jsx/mjs/ts/tsx/mts/cts; cjs no coincide, mientras el config del repo asigna reglas react-hooks globales. Causa confirmada después con ESLint real: ambos CJS producen exit 2 por plugin react-hooks ausente al validar react-hooks/set-state-in-effect; ambos MJS producen exit 0.

Antecedente 3b6c8bb76cff5697d2c9891beefe2d4820d2620d convierte otros tres scripts y un observador a ESM/createRequire; no resolvía estos dos. Referencias activas observadas: cabecera del banco correo. Las otras cinco rutas con comandos CJS son handoffs históricos, conservados y documentados por SHA en la guía vigente nueva.

Fuentes base copiadas byte por byte antes de editar a LOCALAPPDATA/DTD-rebrand-evidencia/task_a5bde08ba272/base; inventario-estatico.json registra blobs, SHA256 y todos los CJS. No se ejecutaron bancos ni ESLint durante verify exclusivo.

## DEPENDENCIAS / TURNO
Se esperó cesión directa de Cotizador/Factura ctx_2ac322b2c6fb, después de Proveedores y del cierre del verify. Cesión recibida msg_523acb178763. Preparación anterior exclusivamente estática/Git. Después del focal se cedió físicamente a ctx_456d70fc9aab para TS2769 de Embarques (msg_857089ae3ffe), con aviso a Dirección (msg_7d6d5374f609).

## COMPLETADO
Dos renames CJS→MJS con imports nativos de Node y createRequire(import.meta.url) para conservar require.resolve con paths explícitos/fallback de cwd. Correo sustituye __filename por fileURLToPath(import.meta.url) para su hash propio, comprobado con ruta Windows con espacios. La VM CommonJS interna y requireLocal de calculadora se conservan: no se reescribe producto ni se modifica el sandbox.

Guía vigente docs/runbooks/qa-correo-calculadora-offline.md, enlazada desde docs/README y ambas cabeceras. Se conservan flags, env, salida y códigos; los comandos históricos se identifican por SHA en esa guía, sin alterar cinco handoffs ni sus recibos. No quedan referencias CJS activas en scripts/docs para ejecutar esos dos bancos.

## VALIDACIÓN / CÓDIGOS
ESLint 9.39.5, TypeScript 6.0.3 y JSDOM 29.1.1 reales del árbol con lock coincidente; SHA256 pnpm-lock.yaml FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D. Ejecuciones seriales tras relevo, sin otras suites propias.

| Comprobación por archivo/banco | Base CJS | Candidato MJS |
|---|---:|---:|
| ESLint correo | 2 (6743 ms) | 0 (6043 ms) |
| ESLint calculadora | 2 (5701 ms) | 0 (6396 ms) |
| Correo semántico | 0 (9397 ms) | 0 (9347 ms) |
| Calculadora offline | 0 (747 ms) | 0 (722 ms) |
| Correo --exact | 0 (10252 ms) | 0 (8185 ms) |

Base ESLint: CLI real con --stdin y --stdin-filename de cada ruta CJS original bajo config del repo; input es la copia íntegra preservada antes de editar, identificada por blob/SHA256. Así se evalúa la extensión/ruta real de la base sin introducir CJS de nuevo en el árbol candidato ni lintar una copia externa ignorada. Candidato: CLI real sobre los dos archivos MJS físicos. No se cambian reglas ni se aceptan archivos ignorados como evidencia: calculateConfigForFile de cada candidato confirma plugin react-hooks presente y regla [1] (warn) original. isPathIgnored real confirma los doce CJS restantes, uno por uno.

PASÓ igualdad byte por byte de stdout base/candidato en ambos bancos. Correo: recibos semánticos completos iguales, normalizando únicamente hash del propio ejecutable y rutas de muestras; se verificó cada runnerSha256 contra sus bytes reales. Fuentes/blobs, HTML/hashes, casos, resultados, mutantes y runnerHead se comparan intactos. Calculadora: recibos completos idénticos sin normalizar. AST con TypeScript real compara todas las sentencias de contratos, funciones, casos, oráculos y mutantes, excluyendo exclusivamente el prólogo de imports/resolución y normalizando solo la lectura del hash propio; PASÓ.

Manifiesto esperado y observado de correo: veinte fuentes, 37 renders, dos transportes ficticios con negativos de fallo, dos mutantes del productor real, control de comentario legítimo, negativo de vino y dos contrastes. Calculadora: once checks, tres rojo/verde, seis negativos, dos specs E2E y tres proyectos conservados; no prueba DOM/hidratación. --exact conserva su auditoría de fuente completa y pasó en ambas versiones sobre este checkout; no se debilita para futuras diferencias legítimas.

PASÓ deps explícitas: correo 9644 ms y calculadora 640 ms, exit 0, recibos iguales a los candidatos predeterminados. Resolved paths de TypeScript/JSDOM comparados con createRequire desde CJS/MJS, tanto en cwd como en checkout alternativo con espacios; iguales. El fallback sin variables y ambas variables opcionales están ejercitados.

Defensa offline en preload: net/tls/http/https/dns/dgram/fetch bloqueados antes de importar bancos. Cero intentos registrados. VM de correo con transporte ficticio y DB trampa, calculadora con módulos puros; sin seed ejecutado, cliente de correo real, servicios, navegador o servidor.

## EVIDENCIA Y PROCEDENCIA
LOCALAPPDATA/DTD-rebrand-evidencia/task_a5bde08ba272 contiene inventario-estatico.json, base byte por byte y probar.cjs/offline.mjs desechables. intento1 contiene codigos.json, logs stdout/stderr de cada invocación, recibos JSON y muestras UTF-8 en subcarpetas separadas, recibo-final.json y procesos-cierre.json. No se sobrescribieron recibos anteriores. Los scripts y recibos se escribieron directamente como UTF-8; no se redirigió consola a un JSON de banco.

Hashes SHA256 de ejecutables probados:
- Correo CJS d12e728d0eba485641c3389f955dcdcbcfd8edcf3eb72045070aabec00533c1f; MJS 9287c1dfffa796507e37d54c9332265f19f9ff5cbcb2208fee2a1f87c4c91e66.
- Calculadora CJS 05d6633895fa526016541abb4ee8a1a030039dfc06c03ac265bdee614ad248fa; MJS cf5d5c057b3c275d1c264808473fb957d1327e4a3a1b5df86e8c86b364ca1e96.

Los bancos se ejecutaron sobre producto HEAD 50cb322f y candidatos sin commit identificados por esos hashes; runnerHead/head conservan esa procedencia real. El commit final contiene exactamente esos ejecutables, más documentación/handoff, y su SHA se registra por separado: no se afirma que el campo interno de recibos antiguos cambie al SHA final.

## COMMITS / PR / BRANCH
Commit selectivo local de dos renames y documentación/handoff. Sin push, PR, merge o publicación. ESLint config/ignores, verify, lock/package, app/lib/e2e y cinco handoffs históricos sin diff frente a 50cb322f. NO EJECUTADO: lint global, verify propio, navegador, servicios o suites de producto.

## PENDIENTES DE ESTA TAREA
Revisión e integración por Dirección. Ninguna prueba pendiente de este alcance; no se afirma que el lint global haya pasado, solo que se reprodujo y corrigió esta causa con los dos archivos elegibles y se cotejó el resto del censo.

## FUERA DE ALCANCE DETECTADO
Los cuatro TS2769 de Embarques pertenecen al siguiente encargo, no se editaron ni se probaron aquí. El --exact histórico puede rechazar comentarios legítimos en otras cabezas; se conserva ese contrato.

## HANDOFF AL DIRECTOR
Cierre físico: cero procesos Node focales observados, sin servicios/puertos propios. RAM inicial 3,51 GiB y al cierre 7,90 GiB; no se infiere causalidad de esa diferencia. Recurso cedido a ctx_456d70fc9aab y Dirección avisada, sin cargas posteriores; solo documentación/Git. Impacto documental: comandos vigentes y límites en guía única; recibos históricos preservados. Claim liberado al finalizar escritura.
