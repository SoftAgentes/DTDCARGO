# SDD-0688 · fase 4 · Noticias Web

## OBJETIVO ORIGINAL
Migrar acciones fuera del sistema priorizando Brief → Titulares → Estructura → Artículo; sin servicios externos, push ni PR.

## COMPLETADO
Owner/sesión: bf0fa44d-f1c5-498f-88ba-42699a7fa729. Task task_d8dff235e7c9.
Rama `SoftAgentes/rebrand-0688-botones-noticias`, worktree hijo homónimo.
Base exacta: `7243f20546e651807cd12c74457fe615c5a1bf82` (corrección 0686 revisada).
Guard y claim adquiridos antes de editar. Allowlist en la spec antes de modificar producto.

Nueve acciones HTML migradas a `studio-btn` con variantes oficiales; conserva el ActionButton del Brief (contrato async existente), los SegmentedControl y la tarjeta de selección de estructura. CSS acotado al consumidor fija 32×32 como mínimo y 44×44 con pointer coarse, incluye ActionButton; no altera Studio global. Conserva etiquetas, callbacks, disabled, iconos y guardas. Loading expuesto con aria-busy en acciones con estado externo.

## VALIDACIÓN
PASÓ: recorrido local con componentes reales hidratados (SSR + hydrateRoot), CSS real Studio/tokens/Tailwind y del consumidor; 1100 escritorio y 390 táctil, Studio oscuro con panel claro, ocho montajes. Referencias agregar/quitar, submit Brief con doble, copiar titular/artículo con portapapeles doble, elegir titular, redactar con callback doble, publicación bloqueada por marcador VERIFICAR. Sin acceso a red ni servicios. No se ejecuta publicación real.
Dependencias existentes del checkout principal, usadas por resolución externa del arnés: no instalación, copia ni enlace en el hijo. Un proceso focal, sin verify/build general mientras Portal tiene la PC.
Evidencia reproducible externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-noticias-botones/recorrido.cjs` y `recorrido-local.json`; baseline del Director `inventario.json`, `brief-7243f2054.json`. Primeras ejecuciones del arnés fallaron por resolución de dependencias/proceso de navegador y fixture de categoría inválido, corregidos antes de la corrida final.
NO EJECUTADO: verify general, build, CI, /ui-check completo, revisión humana; no se declara aceptación de fase completa. La ampliación de estados del recorrido se registra abajo; quedan pendientes los restantes del módulo y estados loading/error.

## INVENTARIO Y CLASIFICACIÓN
Baseline AST: 28 botones HTML, 0 sin type, 2 con clases del sistema. Ese conteo excluye componentes compartidos: el ActionButton de Brief medía 40 px en táctil y también queda cubierto por el CSS local. Selección de estructura usa aria-pressed y conserva su contrato. SegmentedControl es control compuesto de opciones, no acción; no se sustituye por ActionButton.
BTN-01 v1.3 / BRAND: cumplimiento en variantes oficiales y jerarquía existente; no aplica danger a quitar referencia del borrador local (reversible, sin eliminación persistente). La acción primaria Brief conserva variante dark ya usada. No conformidades restantes del módulo siguen pendientes; no hay excepción de marca nueva.

| Ruta relativa al módulo | Línea baseline | Clasificación / estado |
|---|---:|---|
| `_components/CategoryDetector.tsx` | 192 | Acción pendiente del siguiente grupo |
| `_components/CategoryDetector.tsx` | 205 | Acción pendiente del siguiente grupo |
| `_components/KeywordPanel.tsx` | 53 | Expansor compuesto; auditar con panel |
| `_components/KeywordPanel.tsx` | 91 | Acción pendiente del siguiente grupo |
| `_components/KeywordPanel.tsx` | 161 | Acción pendiente del siguiente grupo |
| `_components/KeywordPanel.tsx` | 221 | Acción pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 94 | Fondo compuesto de modal; conservar semántica, auditar con su modal |
| `_components/ManualPromptModal.tsx` | 122 | Acción pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 140 | Acción pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 206 | Acción pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 214 | Acción pendiente del siguiente grupo |
| `_components/NoticiasWebClient.tsx` | 958 | Acción pendiente del siguiente grupo |
| `_components/PublishModal.tsx` | 230 | Fondo compuesto de modal; conservar semántica, auditar con su modal |
| `_components/PublishModal.tsx` | 254 | Acción pendiente del siguiente grupo |
| `_components/PublishModal.tsx` | 352 | Acción pendiente del siguiente grupo |
| `_components/PublishModal.tsx` | 490 | Acción pendiente del siguiente grupo |
| `_components/RouteIdeaPanel.tsx` | 331 | Acción con studio-btn existente; conservada, verificación pendiente |
| `_components/Step0Brief.tsx` | 134 | Acción migrada en este grupo |
| `_components/Step0Brief.tsx` | 147 | Acción migrada en este grupo |
| `_components/Step1Headlines.tsx` | 226 | Acción migrada en este grupo |
| `_components/Step1Headlines.tsx` | 290 | Acción migrada en este grupo |
| `_components/Step1Headlines.tsx` | 311 | Acción migrada en este grupo |
| `_components/Step2Outlines.tsx` | 118 | Selector de estructura conservado |
| `_components/Step2Outlines.tsx` | 322 | Acción migrada en este grupo |
| `_components/Step3Article.tsx` | 113 | Acción migrada en este grupo |
| `_components/Step3Article.tsx` | 358 | Acción migrada en este grupo |
| `_components/Step3Article.tsx` | 377 | Acción migrada en este grupo |
| `publicadas/_components/EditarNoticiaForm.tsx` | 59 | Opciones de vista con studio-btn; conservadas, verificación de grupo pendiente |

## COMMITS
Consultar git log de la rama; SHA final comunicado al Director al cerrar.

## PR / BRANCH
Solo commits locales, sin push, PR, merge ni despliegue.

## PENDIENTES DE ESTA TAREA
Ampliar migración y verificación de paneles SEO, detector, cabecera, edición y modales según inventario; contrastes y revisión visual completa. La spec SDD-0688 sigue abierta, no se marca done. Pruebas de opciones y todos los estados loading/error requieren ampliación; esta corrida verifica las interacciones enumeradas, no la totalidad del módulo.

## FUERA DE ALCANCE DETECTADO
No se modifican servicios, mutaciones, modelos reales, publicación, permisos, datos ni Portal.

## HANDOFF AL DIRECTOR
Revisar diff contra baseline y evidencia local; integrar solo mediante proceso del Director. Impacto documental: allowlist y alcance en spec, inventario de adopción en este handoff; sin nuevas reglas ni cambios al registro generado de componentes, porque se consumen clases existentes.

## Corrección de codificación y estados · task_9ea4020cc82a

Continuación desde `8495f265a00478870505e3c03746f0fc6ed70eec`, misma rama y sesión, guard y claim renovados. Se corrigieron sustituciones literales por `?` en este handoff, en la sección nueva de la SDD y en un comentario CSS mediante mapa exacto y escritura UTF-8 desde archivo; no se sustituyeron signos de interrogación globalmente.

PASÓ la lectura UTF-8 estricta, sin U+FFFD. Comparación AST contra `7243f2054`: 60 nodos de texto JSX y atributos de nombre, título y placeholder idénticos en los cuatro pasos, conservando signos legítimos; el prefijo original de la SDD permanece intacto. Evidencia: `bytes.cjs` y `bytes-local.json` en el mismo directorio externo del banco.

Banco ampliado: 48 muestras (nueve acciones HTML, ActionButton del Brief y estado publicado, con copia del artículo repetida en ese estado), en 1100 escritorio / 390 táctil y temas claro / oscuro. SSR + hydrateRoot reales; hojas Studio, tokens, Tailwind, NoticiasActions y Step3Article efectivas, sin red. Por muestra se registra reposo, hover real con ratón, llegada por Tab, indicador de foco y nombre accesible obtenido con ariaSnapshot; «Publicado» conserva semántica de enlace y no se navega.

La cabeza anterior falló contraste en hover de Copiar artículo y Regenerar artículo: azul sobre navy, 2,15:1, por combinar la inversión de studio-btn-ghost con el texto del CSS editorial. Se corrige únicamente el fondo de hover en Step3Article.css; el selector más específico de publicar mantiene su azul y texto blanco. Evidencia baseline conservada en `estados-8495f265a.json`; corredor `estados.cjs` y cálculo WCAG `check-0688-contrast.py`. No cambian copy de producto, callbacks, mutaciones ni guardas.

## Revalidación de opciones y estados · task_af732f49fb06

Base de esta corrección: `53324fe168cddbb1c92de5b6092665ef755d9755`. La revisión independiente encontró una regresión que la medición anterior de acciones no cubría: los alias de superficie del contenedor se heredaban a opciones no seleccionadas, que conservaban la tinta secundaria oscura `#A8B0C4` sobre blanco (2,17:1).

El banco con componentes hidratados, CSS real y fuentes Nunito/Sora locales reproduce la causa. Al retirar los alias del contenedor, las opciones inactivas vuelven a `#16264A`, con su tinta `#A8B0C4` y 6,86:1. Las selecciones con papel ya presentes requerían además su paleta completa local; sin ello persistían fallos previos en oscuro, tanto en la descripción seleccionada de tipo como en la arquitectura seleccionada.

Delta acotado: `NoticiasActions.css` asigna paleta clara completa a `.studio-btn`, arquitectura seleccionada y tarjetas de tipo seleccionadas; `Step1Headlines.tsx` aporta únicamente la clase de alcance `studio-noticias-tipos`; `Step2Outlines.tsx` usa tinta secundaria temática en el número de sección y el CSS conserva tinta temática en el contenido de la arquitectura inactiva. Los selectores inactivos conservan su tema. Los botones incorporan `--ink-soft` y `--studio-paper-2` locales para que carga y deshabilitado no mezclen tinta/superficie de temas distintos. Sin cambios al componente compartido SegmentedControl, copy, callbacks, mutaciones o reglas de publicación.

Allowlist: las mismas rutas de los cuatro pasos y NoticiasActions ya enumeradas en la SDD; esta corrección de producto sólo toca NoticiasActions, Step1Headlines y Step2Outlines, más este handoff y la sección de fase 4 de la SDD. Banco externo en el directorio de evidencia ya citado: `options-scope.json` conserva reproducción y ensayo de alcance simple; `options-final.cjs` amplía el contraste a todas las hojas de texto de estas opciones con composición de transparencia; `disabled.cjs` usa orígenes de Brief/modelo diferidos en memoria, sin servicios. `VERIFICAR` se prueba con el mismo artículo ficticio de 440 palabras, con y sin marcador, para que el mínimo de 400 no contamine el resultado.

Se solicita revalidación independiente del delta antes de integrar. La fase completa continúa abierta; no hay push, PR, instalación, verify ni build general. Nota de aprendizaje en el buzón privado de dtd-cerebro, separada de instrucciones y sin publicación remota.

**Resultado focal de esta corrección:** PASÓ `options-final.cjs`: 6 contextos de estado/tema, 76 hojas de texto medidas con fondo efectivo y opacidad; mínimo de arquitecturas 4,68:1 en reposo y tras elegir la segunda, mínimo de tipo 5,33:1 en claro y 6,86:1 en oscuro. Incluye opciones activas e inactivas; no se limita al botón de generar. PASÓ `disabled.cjs`: 14 casos en ambos temas, cuatro orígenes diferidos (Brief, titulares, redacción y regeneración), acción de origen bloqueada durante carga y una sola solicitud al intentar reactivarla, recuperación al resolver, Brief vacío y artículo de 440 palabras con/sin VERIFICAR. PASÓ `check-disabled.py`: 60 muestras de controles, mínimo estable 4,68:1, sin fallos. Los estados de carga recibidos del padre se simulan en memoria; no es una validación de servicios ni del orquestador real. Portapapeles sustituido por doble local. Estas ampliaciones se hicieron a 1100 px; los mínimos geométricos y la regla táctil no cambian respecto de la revisión previa.

La primera corrida de carga contó todos los callbacks, incluida la elección de titular, como solicitudes de modelo; el corredor se corrigió para contar solamente el origen Brief/modelo, sin cambiar producto. La primera captura de contraste a 100 ms muestreaba la transición de 150 ms; se conserva la distinción y la medición final espera 300 ms. Los snapshots finales incluyen fuentes locales reales y CSS efectivo. PASÓ nuevamente `bytes.cjs`: 60 nodos de copy/atributos conservados frente a 7243f2054 y UTF-8 estricto. PASÓ `git diff --check`. Todos los procesos se ejecutaron en serie, sin corrida general.

Evidencia final adicional: `options-final.json`, `disabled-local.json`, `disabled-contrast.json` y `revalidacion-head.json` (SHA revisable y blobs de producto comprobados contra HEAD). La nota del buzón privado quedó en commit local `1c4b78e`, sin push por el límite de este encargo; el Director puede publicarla en su rutina.
