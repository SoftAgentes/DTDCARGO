# SDD-0688 · controles editoriales · avance pendiente

## OBJETIVO ORIGINAL
Completar acciones pendientes de Noticias Web desde f31a4cbd28c3c5275856c9d42c8157e0acb40036, con componentes hidratados, dobles y sin servicios.

Owner: 8d325852-778d-4ccb-9d48-453b78504246. Task task_5f710ed0768d, dispatch ctx_d55e2033f13a. Rama SoftAgentes/rebrand-0688-noticias-controles-editoriales, worktree homónimo. Guard y claim adquiridos; allowlist registrada en spec antes de editar.

## COMPLETADO
Inventario cotejado contra 0688-noticias-botones: detector 2 acciones; SEO 3 acciones y 1 expansor; manual 4 acciones, enlace externo y fondo; cliente 1 atrás; publicación 3 acciones, ActionButton y fondo; RouteIdeaPanel conserva CTA oficial; edición conserva selección de vista, ActionButton y enlaces. Migradas las acciones pendientes a primary/ghost oficiales, incluido enlace externo manual. Fondos y expansor conservan clases y semántica originales. Piso local del expansor 32/44 px. Edición recibe scope CSS local para sus acciones existentes. Sin cambios de callbacks, copy, activación ni guardas.

## VALIDACIÓN
PASÓ: comparación AST de textos y atributos JSX (salvo className) de seis consumidores modificados contra HEAD base; git diff --check; governance:check; docs:check (697 specs).
NO DISPONIBLE: components:check por ERR_MODULE_NOT_FOUND de ajv, sin instalación autorizada.
NO EJECUTADO: verify general, build, CI, pruebas con servicios, publicación, aceptación humana.

Banco externo: %LOCALAPPDATA%/DTD-rebrand-evidencia/0688-noticias-controles/controls-bank.cjs, controls-static.cjs y measurements.json. Dependencias del checkout principal por resolución externa, sin instalar/copiar/enlazar. SSR + hydrateRoot, Studio/tokens/Tailwind y Nunito/Sora locales. Red abortada; detectCategory/getPublishPreview/publishPost sustituidos por dobles en bundle. 192 registros, seis montajes × dos temas × 320/390/1100; reposo y hover, geometría, una llegada Tab por montaje y callbacks. No constituye aceptación integral de estados.

Montajes detector, SEO, manual, publicación, Step1Headlines y RouteIdeaPanel sin resultado. No se montaron NoticiasWebClient ni EditarNoticiaForm completos. En reposo: primeros cuatro montajes claros superan 4,5:1; cero desbordamientos documentales en los 36 montajes. Los campos y textos directos requieren ampliar medición de fondo efectivo/estados. Hover guarda estilos, pero aún no calcula contraste compuesto ni textos directos. No se midió selección completa, carga diferida ni retorno de foco. Escape manual no quedó acreditado por callback; no declarar cancelación por teclado aprobada. Cancelar publicación sí registró close; publicar invocó únicamente el doble de error, sin red.

El banco detecta 32 px táctiles en opciones directas de categoría y tono, reproducidas con SegmentedControl real. Se coordina antes de tocar compartidos. La corrida además señala contrastes bajos de eyebrow/textos en oscuro; evidencia PROVISIONAL hasta cotejar todas las reglas/scopes del montaje (no asumir defecto compartido por sí sola). Fixture externo contiene texto con codificación dañada por una lectura PowerShell del arnés; el copy de producto sí pasó comparación AST tras normalizar CR. Primeras corridas fallaron por process ausente y nombre de locator mal codificado; la final completa corrige el selector mediante regex. No se ocultan intentos fallidos.

## COMMITS
Commit local de avance; SHA informado al coordinador. Sin push ni PR.

## PR / BRANCH
Solo rama hija local. Sin main ni producción.

## PENDIENTES DE ESTA TAREA
Coordinar defecto geométrico compartido; corregir banco de codificación y cotejar scope oscuro; completar contraste hover/selección/carga, foco/trap/retorno y cancelación; montar cliente y edición con dobles; RouteIdeaPanel con resultado/CTA. Encabezado generador conserva h1 existente (page.tsx:87); adopción EncabezadoPagina no realizada en esta tarea. Completar UI-check visual, verificación focal de tipos/lint y gate componentes cuando haya resolución autorizada. No cerrar fase ni aceptar globalmente este módulo.

## FUERA DE ALCANCE DETECTADO
Otros módulos de fase 4 siguen pendientes; esta cobertura solo se refiere a Noticias Web. Portal conserva turno para procesos generales. No se modifican componentes compartidos, servicios, datos, permisos ni publicación.

## HANDOFF AL DIRECTOR
Revisar avance antes de integrar y responder coordinación de SegmentedControl. BTN-01: cumplimiento parcial en acciones migradas, no conformidad geométrica pendiente en compuestos. A11Y-01: verificación parcial. Danger no aplica a quitar chips locales reversibles. Impacto documental limitado a spec/handoff propios; sin políticas nuevas. dtd-cerebro pull --ff-only falló por divergencia, no se modificó historia ajena.
