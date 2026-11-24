# SDD-0688 ? fase 4 ? Noticias Web

## OBJETIVO ORIGINAL
Migrar acciones fuera del sistema priorizando Brief ? Titulares ? Estructura ? Art?culo; sin servicios externos, push ni PR.

## COMPLETADO
Owner/sesi?n: bf0fa44d-f1c5-498f-88ba-42699a7fa729. Task task_d8dff235e7c9.
Rama `SoftAgentes/rebrand-0688-botones-noticias`, worktree hijo hom?nimo.
Base exacta: `7243f20546e651807cd12c74457fe615c5a1bf82` (correcci?n 0686 revisada).
Guard y claim adquiridos antes de editar. Allowlist en la spec antes de modificar producto.

Nueve acciones HTML migradas a `studio-btn` con variantes oficiales; conserva el ActionButton del Brief (contrato async existente), los SegmentedControl y la tarjeta de selecci?n de estructura. CSS acotado al consumidor fija 32?32 como m?nimo y 44?44 con pointer coarse, incluye ActionButton; no altera Studio global. Conserva etiquetas, callbacks, disabled, iconos y guardas. Loading expuesto con aria-busy en acciones con estado externo.

## VALIDACI?N
PAS?: recorrido local con componentes reales hidratados (SSR + hydrateRoot), CSS real Studio/tokens/Tailwind y del consumidor; 1100 escritorio y 390 t?ctil, Studio oscuro con panel claro, ocho montajes. Referencias agregar/quitar, submit Brief con doble, copiar titular/art?culo con portapapeles doble, elegir titular, redactar con callback doble, publicaci?n bloqueada por marcador VERIFICAR. Sin acceso a red ni servicios. No se ejecuta publicaci?n real.
Dependencias existentes del checkout principal, usadas por resoluci?n externa del arn?s: no instalaci?n, copia ni enlace en el hijo. Un proceso focal, sin verify/build general mientras Portal tiene la PC.
Evidencia reproducible externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-noticias-botones/recorrido.cjs` y `recorrido-local.json`; baseline del Director `inventario.json`, `brief-7243f2054.json`. Primeras ejecuciones del arn?s fallaron por resoluci?n de dependencias/proceso de navegador y fixture de categor?a inv?lido, corregidos antes de la corrida final.
NO EJECUTADO: verify general, build, CI, /ui-check completo, revisi?n humana; no se declara aceptaci?n de fase completa. Hover/foco del art?culo conservan CSS espec?fico 0686 sin modificar; falta ampliar medici?n de contraste a todas las variantes y estados.

## INVENTARIO Y CLASIFICACI?N
Baseline AST: 28 botones HTML, 0 sin type, 2 con clases del sistema. Ese conteo excluye componentes compartidos: el ActionButton de Brief med?a 40 px en t?ctil y tambi?n queda cubierto por el CSS local. Selecci?n de estructura usa aria-pressed y conserva su contrato. SegmentedControl es control compuesto de opciones, no acci?n; no se sustituye por ActionButton.
BTN-01 v1.3 / BRAND: cumplimiento en variantes oficiales y jerarqu?a existente; no aplica danger a quitar referencia del borrador local (reversible, sin eliminaci?n persistente). La acci?n primaria Brief conserva variante dark ya usada. No conformidades restantes del m?dulo siguen pendientes; no hay excepci?n de marca nueva.

| Ruta relativa al m?dulo | L?nea baseline | Clasificaci?n / estado |
|---|---:|---|
| `_components/CategoryDetector.tsx` | 192 | Acci?n pendiente del siguiente grupo |
| `_components/CategoryDetector.tsx` | 205 | Acci?n pendiente del siguiente grupo |
| `_components/KeywordPanel.tsx` | 53 | Expansor compuesto; auditar con panel |
| `_components/KeywordPanel.tsx` | 91 | Acci?n pendiente del siguiente grupo |
| `_components/KeywordPanel.tsx` | 161 | Acci?n pendiente del siguiente grupo |
| `_components/KeywordPanel.tsx` | 221 | Acci?n pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 94 | Fondo compuesto de modal; conservar sem?ntica, auditar con su modal |
| `_components/ManualPromptModal.tsx` | 122 | Acci?n pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 140 | Acci?n pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 206 | Acci?n pendiente del siguiente grupo |
| `_components/ManualPromptModal.tsx` | 214 | Acci?n pendiente del siguiente grupo |
| `_components/NoticiasWebClient.tsx` | 958 | Acci?n pendiente del siguiente grupo |
| `_components/PublishModal.tsx` | 230 | Fondo compuesto de modal; conservar sem?ntica, auditar con su modal |
| `_components/PublishModal.tsx` | 254 | Acci?n pendiente del siguiente grupo |
| `_components/PublishModal.tsx` | 352 | Acci?n pendiente del siguiente grupo |
| `_components/PublishModal.tsx` | 490 | Acci?n pendiente del siguiente grupo |
| `_components/RouteIdeaPanel.tsx` | 331 | Acci?n con studio-btn existente; conservada, verificaci?n pendiente |
| `_components/Step0Brief.tsx` | 134 | Acci?n migrada en este grupo |
| `_components/Step0Brief.tsx` | 147 | Acci?n migrada en este grupo |
| `_components/Step1Headlines.tsx` | 226 | Acci?n migrada en este grupo |
| `_components/Step1Headlines.tsx` | 290 | Acci?n migrada en este grupo |
| `_components/Step1Headlines.tsx` | 311 | Acci?n migrada en este grupo |
| `_components/Step2Outlines.tsx` | 118 | Selector de estructura conservado |
| `_components/Step2Outlines.tsx` | 322 | Acci?n migrada en este grupo |
| `_components/Step3Article.tsx` | 113 | Acci?n migrada en este grupo |
| `_components/Step3Article.tsx` | 358 | Acci?n migrada en este grupo |
| `_components/Step3Article.tsx` | 377 | Acci?n migrada en este grupo |
| `publicadas/_components/EditarNoticiaForm.tsx` | 59 | Opciones de vista con studio-btn; conservadas, verificaci?n de grupo pendiente |

## COMMITS
Consultar git log de la rama; SHA final comunicado al Director al cerrar.

## PR / BRANCH
Solo commits locales, sin push, PR, merge ni despliegue.

## PENDIENTES DE ESTA TAREA
Ampliar migraci?n y verificaci?n de paneles SEO, detector, cabecera, edici?n y modales seg?n inventario; contrastes y revisi?n visual completa. La spec SDD-0688 sigue abierta, no se marca done. Pruebas de opciones y todos los estados loading/error requieren ampliaci?n; esta corrida verifica las interacciones enumeradas, no la totalidad del m?dulo.

## FUERA DE ALCANCE DETECTADO
No se modifican servicios, mutaciones, modelos reales, publicaci?n, permisos, datos ni Portal.

## HANDOFF AL DIRECTOR
Revisar diff contra baseline y evidencia local; integrar solo mediante proceso del Director. Impacto documental: allowlist y alcance en spec, inventario de adopci?n en este handoff; sin nuevas reglas ni cambios al registro generado de componentes, porque se consumen clases existentes.
