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
