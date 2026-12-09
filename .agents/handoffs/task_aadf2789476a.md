# Continuidad técnica del carrusel

- Fecha: 2026-12-09.
- Owner y sesión: claim local de esta tarea; identificadores conservados en Orca, fuera del repositorio público.
- Ruta relativa: `Orca/DTDCARGO/continuidad-carrusel-1209`.
- Rama: `SoftAgentes/continuidad-carrusel-1209`.
- Base comprobada: `9efc6883d8876d1697ce9560da89b8936e5c8189`.
- SDD: no aplica provisionalmente; solo prueba E2E, sin cambio de producto.
- Estado: lista para revisión; turno E2E asignado por el Director.

## OBJETIVO ORIGINAL

Reutilizar el helper de hidratación en el spec del carrusel y entregar evidencia de causalidad y estabilidad sin debilitar las aserciones.

## COMPLETADO

Raíz, rama, árbol limpio inicial, base y guard comprobados; claim adquirido. Leído el handoff histórico únicamente como referencia, sin modificar su árbol ni copiar cambios. El spec reutiliza `esperarHidratado` antes de los gestos y espera un video por frame antes de seguir recorriendo. No cambia producto ni relaja aserciones. La prueba sin JavaScript conserva su recorrido. La demora preexistente de 1500 ms comprueba que la selección manual se conserva; no se agregó ninguna demora fija para sincronizar.

## VALIDACIÓN

- PASÓ: guard de aislamiento y adquisición de claim.
- Dependencias: `pnpm install --frozen-lockfile`, PASÓ, lockfile sin cambios.
- Antes de cada corrida: procesos Node inspeccionados para detectar verify/Playwright, puertos propios 3109/3110 libres y memoria disponible registrada. Ningún proceso ajeno detenido. Memoria libre inicial de las cuatro frías: 6028960, 7353776, 7237932 y 8365344 KB.
- Frío: servidor nuevo y caché `.next` ausente al arrancar; las cachés propias anteriores se movieron a artefactos locales ignorados, sin tocar otros árboles. No se copiaron `.env` ni credenciales. Entorno local con Supabase sintético deny-only del harness.
- Comando de las cuatro frías: `node node_modules/@playwright/test/cli.js test e2e/company-photo-carousel.spec.ts --reporter=list,json`, con puertos propios por entorno, sin override de workers ni proyectos. Perfil de concurrencia real de verify: ocho workers en esta máquina de 22 núcleos lógicos, tres proyectos, límite de WebKit móvil conservado.

| Corrida | Inicio UTC 2026-12-09 | Duración | Primer intento | Flaky | Omitidas | Concurrencia efectiva |
|---|---|---|---|---|---|---|
| Base 1 | 07:29:29 | 48,2 s | 10 PASÓ | 0 | 2 | 8 |
| Base 2 | 07:30:31 | 39,0 s | 10 PASÓ | 0 | 2 | 8 |
| Arreglo 1 | 07:31:36 | 43,0 s | 10 PASÓ | 0 | 2 | 8 |
| Arreglo 2 | 07:32:41 | 40,4 s | 10 PASÓ | 0 | 2 | 8 |

Concurrencia efectiva calculada por máximo de intervalos solapados `startTime` a `startTime + duration` de resultados no omitidos del reporte JSON; ocho configurados y ocho ejecutando simultáneamente. Las dos omisiones por corrida son las capturas de los proyectos móviles, previstas en el spec. Las cuatro corridas cubren este spec con la concurrencia de verify, no la suite general de verify.

**Control causal, Chromium, un worker, sin reintentos:** sonda local temporal retiene las respuestas `/_next/static/*.js`, navega hasta `commit`, comprueba que el control es visible y `sondearReact(...).hidratado === false`. Ejecuta Enter en Anterior, el mismo deslizar sintético del spec o recorre los dos frames antes de liberar scripts. Tras liberar scripts y comprobar hidratación, fallan respectivamente `8 de 8`, `2 de 8` y el conteo de videos (uno de dos). Tres rojos funcionales confirmados a las 07:34:14 UTC. Con la espera de hidratación antes de los gestos y la espera por video antes de abandonar cada frame: tres PASÓ a las 07:35:01 UTC. Sin demoras fijas. Primer intento de la sonda de deslizar descartado: construía un Touch sin identifier; corregido usando exactamente los eventos sintéticos del spec y repetida la tanda completa.

**Interpretación:** queda demostrada la pérdida de gestos sobre HTML sin hidratar y la pérdida de observación del primer video si se abandona antes de montar el observador. El fallo histórico espontáneo no se reprodujo en las dos líneas base de hoy. No se atribuye ese fallo histórico exclusivamente a esta causa ni se descarta HMR en otras condiciones; no se incorpora mitigación de HMR ni fixture global. Ningún cambio actual de producto invalidó los oráculos.

- PASÓ: TypeScript focal con `--ignoreConfig --noEmit --skipLibCheck --strict --target ES2022 --module esnext --moduleResolution bundler --types node` sobre el spec y helper importado. Intentos iniciales sin `--ignoreConfig` y sin `--types node` fallaron por opciones del compilador; no se cuentan como validación.
- PASÓ: ESLint focal con `--no-ignore`; la primera invocación normal omitía el archivo y no se cuenta como cobertura.
- PASÓ: `pnpm docs:check` (699 specs), `git diff --check`.
- PASÓ: comprobación de mutantes, Chromium, un worker, cero reintentos: `onClick` anterior vacío da rojo en `8 de 8`; umbral horizontal imposible da rojo en `2 de 8`; `setShow(false)` da rojo esperando el primer video. Cada modificación temporal fue restaurada en `finally`; diff de ambos componentes vacío al terminar. Los mutantes y sus utilidades no se incluyen en Git.
- PASÓ: producto restaurado, spec completo en Chromium con un worker y cero reintentos: cuatro casos al primer intento, 31,4 s.
- NO EJECUTADO: `pnpm verify` completo, build, unitarios y pruebas de release/DB. Cambio limitado a prueba E2E y documentación, sin producto; se ejecuta la aceptación E2E específica y comprobación estática del delta. No representa cierre de producto ni release.

## COMMITS

`c9bd11fb9e4db523a1eefa201d8c0f8dd6de7248`: prueba y documentación del carrusel. El commit posterior de cierre solo registra esta PR y no cambia código probado.

## PR / BRANCH

PR draft [#888](https://github.com/SoftAgentes/DTDCARGO/pull/888), base `main`, rama propia indicada arriba. Rama publicada con push explícito a sí misma. Sin ready, merge ni deploy.

## PENDIENTES DE ESTA TAREA

Impacto documental: actualizado `e2e/README.md` con las esperas del carrusel y videos y el recorrido sin JavaScript. Sin documentación de producto afectada. Censos, sonda local, mutantes y evidencia cruda se conservan fuera del commit, en artefactos locales ignorados. Sin pendientes de implementación; integración y publicación de producto corresponden al Director.

## FUERA DE ALCANCE DETECTADO

La actualización inicial de memoria compartida falló con `Cannot fast-forward to multiple branches`; se resolvió usando `git pull --ff-only origin main`, que confirmó `Already up to date`. Sin hallazgos de producto ajenos que bloqueen esta tarea.

## HANDOFF AL DIRECTOR

Revisar delta de prueba/documentación y la evidencia resumida anterior. Conservar PR en borrador según el encargo; no se ejecutó `gh pr ready`. CI del draft, integración y publicación de producto son estados separados. El cierre verifica y libera el claim propio tras la última escritura; ningún claim ajeno fue modificado.
