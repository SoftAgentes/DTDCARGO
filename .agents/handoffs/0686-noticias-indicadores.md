# SDD-0686 · indicadores de Noticias · entrega local

## OBJETIVO ORIGINAL
Corregir ScorePill >=3 y StepIndicator activo/completado conservando puntuación, umbral, estado editorial y controles, con evidencia antes/después.

Task `task_016d37ec8b50`, dispatch `ctx_6aef5e61c7f7`, owner/sesión `8d325852-778d-4ccb-9d48-453b78504246`. Hijo Orca propio `rebrand-0686-noticias-indicadores`, rama `SoftAgentes/rebrand-0686-noticias-indicadores`, base exacta `059a0570571876741113f4bdffe59227668b06eb`. Guard y claim adquiridos antes de editar. Allowlist exacta en SDD-0686: RouteIdeaPanel.tsx (solo ScorePill), StepIndicator.tsx, spec y este handoff.

## COMPLETADO
ScorePill alto conserva `--success-bg`, usa tinta fija de papel `--color-ink` y mantiene score >=3, número, caption y estados bajos intactos. StepIndicator activo/completado usa mezcla de los tokens existentes de éxito/blanco con tinta fija; círculo del número sobre blanco, sin el blanco/20 que reducía contraste. No hay colores nuevos ni cambios globales. Pendientes mantienen su paleta y todos mantienen sus etiquetas, orden y aria-current.

Significado accesible cotejado con snapshots: score y «de 5» ya se leen como texto dentro del resultado y no se ocultan. El paso completado sustituye número por icono; su etiqueta permanece y se añade «Completado» solo para lectores con sr-only. El actual mantiene exactamente un aria-current=step. No se agregan controles ni se altera puntuación, clasificación, callbacks ni publicación. No se depende únicamente del color para reconocer completados.

## VALIDACIÓN
PASÓ banco `indicators.cjs`: 48 contextos antes y 48 después, scores 0/2/3/5 y current 0/1/2/3 × claro/oscuro × 320/390/1100 reales. SSR + hydrateRoot de RouteIdeaPanel/StepIndicator reales, CSS Studio/tokens/Tailwind compilado y Nunito/Sora locales; composición alfa y color(srgb) del círculo antiguo resueltos, fuentes/tamaño/peso y fondo compuesto registrados por hoja. Sin servicios ni acciones reales, solicitudes de red abortadas. Dependencias existentes resueltas desde checkout principal, sin instalación/copia/enlace. Baseline de ambos consumidores cargado por esbuild directamente desde git show del SHA base, sin modificar archivos del árbol.

| Texto/estado | Antes | Después |
|---|---:|---:|
| Score alto claro: 22px/700 y caption 10px/600, sobre rgb(229,238.8,231.4) | 3,68:1 | 13,99:1 |
| Score alto oscuro: mismos tamaños, sobre rgb(228.6,243.98,234.82) | 1,70:1 | 14,49:1 |
| Score 0/bajo, ambos temas, rgb(51,51,51) sobre rgb(242,240,236) | 11,10:1 | 11,10:1 |
| Progreso activo/completado: etiqueta 12px/600, ambos temas | 4,33:1 sobre verde | 14,55:1 sobre mezcla rgb(233,243,239) |
| Número actual 11px/700, ambos temas | 3,12:1 sobre verde/blanco20 | 16,49:1 sobre blanco |
| Pendiente: etiqueta 12px/600 y número 11px/700 | 4,68:1 / 5,33:1 | iguales |

Antes: el número de Score claro grande/negrita cumple su umbral de 3:1, pero caption no cumple 4,5:1; oscuro falla en ambos. El banco aplica el umbral según tamaño/peso y exige muestras no vacías, valores finitos, un aria-current por progreso y cero desbordamientos. Después: cero fallos en los 48 contextos. Cero overflow a 320/390 y escritorio; capturas antes/después de ambos componentes en los seis contextos de tema/ancho, con inspección visual de progreso a 320 claro y oscuro. Nunito/Sora son fuentes del Studio; las familias mono conservan los fallbacks originales de la aplicación.

Evidencia externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0686-noticias-indicadores/`: `indicators.cjs`, `indicators-before.json`, `indicators-after.json`, `sources-before.json`, `sources-after.json`, `corrida.log`, PNG `before/after-{theme}-{width}-progress/score.png`; recibo `receipt-head.json` vincula SHA final, fuente probada y hashes de evidencia. La primera corrida ya pasó; la segunda agrega capturas, hashes de fuente y aserciones de integridad. El helper de esa ampliación se ubicó inicialmente en el padre; se ejecutó por ruta correcta y se retiró, sin cambio al árbol de producto aprobado.

PASÓ `git diff --check`, governance:check, docs:check (697 specs), compilación de los consumidores con esbuild e hidratación. Revisión React focal aplicada: sin hooks nuevos, side effects o estado añadido; condición booleana de completado, claves y aria-current conservados. UI-check focal: tokens existentes, etiquetas visibles, sin acciones nuevas; captura revisada sin cortes. NO EJECUTADO: verify general, build/CI, lint/tsc generales y pruebas de servicios, conforme al alcance y restricciones heredadas de procesos locales. No se declara aceptación global de módulo ni fase.

## COMMITS
Commit local final comunicado al coordinador y registrado en recibo externo. Base de Publicar preservada.

## PR / BRANCH
Solo hijo local. Sin push, PR, merge ni producción. La rama padre `SoftAgentes/rebrand-0688-noticias-controles-editoriales` permanece limpia y en `059a0570571876741113f4bdffe59227668b06eb`.

## PENDIENTES DE ESTA TAREA
Revisión independiente del nuevo SHA y verificaciones generales cuando el Director asigne turno. No hay pendiente funcional conocido en los indicadores medidos.

## FUERA DE ALCANCE DETECTADO
No se migran encabezados ni otros consumidores, componentes globales, acciones o servicios. No se evalúa la exactitud del clasificador: las puntuaciones son fixtures locales para probar visualización. Otros hallazgos y módulos previos conservan sus propios pendientes.

## HANDOFF AL DIRECTOR
Revisar acumulado de este hijo contra la base exacta, con recibo antes/después. Impacto documental: SDD-0686 y handoff propios; no se agregan políticas. BTN no aplica a indicadores sin interacción; VIS/A11Y cumplimiento focal demostrado, sin excepción de marca. dtd-cerebro pull --ff-only volvió a fallar por divergencia preexistente; no se alteró su historia. Claim se libera al cerrar; no se elimina worktree ni rama.
