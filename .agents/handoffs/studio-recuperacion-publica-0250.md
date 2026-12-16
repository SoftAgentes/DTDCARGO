# Recuperación pública de Studio

## OBJETIVO ORIGINAL

Restituir el acceso anónimo a `/studio/login/recuperar` en la base `306660998fde6b3c1429cfccc2ee62cf47114631`. Se reportó que la versión servida `6f02f645` devolvía un 307 a login aunque el formulario de entrada enlaza la ruta exacta.

## COMPLETADO

- El proxy admite la ruta exacta de SDD-0252 para solicitar el enlace de SDD-0250. Las rutas vecinas conservan la guarda de sesión. La página y la acción conservan el prefijo y límite del throttle, la respuesta genérica y la emisión del enlace.
- Las guardas de mantenimiento permanecen antes de la resolución de sesión. Login, Ficha DTD y la salida de Chatwoot conservan su comportamiento.
- La [adenda de SDD-0252](../../docs/specs/0252-cierre-roles-permisos/spec.md#adenda-de-ejecución--acceso-anónimo-exacto) registra la allowlist exacta. El 307 reproducido era una no conformidad respecto al autoservicio sin sesión establecido en esa spec.

## VALIDACIÓN

- **PASÓ** la suite focal tras el cambio, 62 casos en seis archivos. Antes del cambio fallaban específicamente los dos casos anónimos de la nueva suite. La regresión cubre GET y POST, rutas vecinas, usuario autenticado, login y mantenimiento. Las pruebas existentes verifican las excepciones de Chatwoot y la emisión con el envío sustituido por un mock.
- **PASÓ** Chromium 159.0.8154.6 contra Next dev y un doble HTTP limitado a loopback. El enlace del login llevó al formulario. El GET anónimo y ambos POST a la acción obtuvieron HTTP 200. El caso de cuenta inexistente y el origen limitado mostraron el mismo acuse genérico. El doble recibió una búsqueda de usuario y aplicó el corte antes de una segunda búsqueda. Las tres rutas vecinas ensayadas devolvieron 307.
- **PASÓ** ESLint focal, `pnpm typecheck`, `docs:check`, `governance:check`, `components:check` y `git diff --check`.
- **PASÓ** el cierre del laboratorio. Se comprobó que los procesos y los dos puertos de la corrida terminaron y que el runner restauró `tsconfig.json`.
- La prueba sintética se puede repetir en este worktree con `node outputs/studio-recuperacion-publica/smoke.mjs`. En ese directorio local ignorado quedaron el recibo `resultado.json`, el log, el cierre y la captura. El SHA-256 del recibo es `af64e6f09457cc0444554fd3fcb77532f4b4a18958f58f2607da3bfa9e8493da`. El recibo identifica los bytes ensayados de `proxy.ts`.

## COMMITS

Commit selectivo del proxy, su regresión, la adenda y este handoff.

## PR / BRANCH

`codex/studio-recuperacion-publica-0250`, candidato local.

## PENDIENTES DE ESTA TAREA

El candidato está listo para revisión independiente. `pnpm verify` completo queda sin ejecutar en este corte focal.

## FUERA DE ALCANCE DETECTADO

Acceso a cuentas y envío real de correo. La prueba de navegador usó una dirección ficticia inexistente, y la emisión se verificó en la suite con un mock.

## HANDOFF AL DIRECTOR

Revisar el cambio exacto de `proxy.ts` y la regresión. La prueba sintética cubrió el HTTP del formulario y la guarda de sesión.
