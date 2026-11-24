# SDD-0688 · controles editoriales · avance pendiente

**Estado actual:** ver continuación final al pie; el avance inicial siguiente se conserva como evidencia histórica y sus pendientes ya resueltos no describen la cabeza actual.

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

## Continuación coordinada · entrega local para revisión

El coordinador autorizó el piso táctil local de categoría/tono, conservando escritorio y otros consumidores. Se añadieron clases únicamente a esos dos grupos en Step1Headlines y CSS coarse acotado; también se cubre el selector de modo ya existente dentro del cliente Noticias. Ningún componente compartido cambia. Hallazgo de SegmentedControl: pendiente inventariar por consumidor; no propagamos un override global sin medirlos.

Se corrigieron dos defectos locales reproducidos: ManualPromptModal pasaba al hook un panel distinto del nodo role=dialog (Escape y trap ignorados); ahora los atributos están en el panel referenciado y el fondo sigue separado. PublishModal actualizaba publishing dentro de la transición async de ActionButton y Escape podía cerrar durante la espera; flushSync adelanta esa guarda local. El popover de firma se limita al viewport estrecho. Copiado conserva icono, texto y borde de éxito, y usa la tinta oficial del botón también en hover.

El cotejo de ancestros confirmó main claro sobre chrome oscuro con --color-ink fijo, pero --ink/--ink-soft heredados oscuros. El CSS local corrige eyebrow y campos editoriales sobre papel; no se extiende la paleta clara a las opciones inactivas. En edición se corrigió el banco para reproducir el color explícito de NoticiasShell: no se cambió producto por un ancestro ausente del arnés.

### Validación final vigente

PASÓ: 336 registros de matriz ampliada con 48 montajes (ocho componentes/escenarios × dos temas × 320/390/1100), viewport real confirmado por innerWidth y meta viewport. Cero desbordamientos documentales; blancos medidos de acciones y opciones >=44 px táctil / >=32 px ratón. Categoría/tono: todos los toques y flechas registran la opción esperada, todos los centros golpean su propio radio, cero intersecciones entre rectángulos adyacentes. Medidas de escritorio conservadas.

PASÓ: 234 registros focales posteriores esperan 300 ms tras selección; mínimo de texto directo de categoría/tono estable 5,11:1 y Copiado/reposo/hover 4,68:1. Las muestras previas tomadas durante transición NO son fallos estables ni aceptación. Reposo y hover de edición, con ancestro real del shell, mínimo 4,68:1 (54 registros adicionales). Se conserva la captura de colores, fondos efectivos, CSS/fonts y ancestros en cada banco. Los contrastes de deshabilitados se registran descriptivamente: no se les atribuye cumplimiento AA por un umbral de texto activo.

PASÓ: focus-return.cjs (132 registros) elimina la ayuda de restauración del fixture y enfoca el disparador antes de cada montaje; los 12 retornos usan el hook real. Tab permanece en cada diálogo; Escape cierra manual, se bloquea con loading y se bloquea durante publicación diferida. Escape primero cierra la capa de firma. Cada doble clic de publicar y guardar invoca una sola acción doble; no hay publicación ni persistencia. Cancelar cierra publicación; el fondo y cierre manual conservan sus guardas. Clipboard es doble local. Detector acepta y descarta; SEO sugiere y elimina chip; cliente clasifica con doble, abre wizard y vuelve al banco; RouteIdeaPanel incluye resultado/CTA. Edición alterna editar/previa, intenta guardar con doble de error y bloquea sin cambios, cuerpo corto y VERIFICAR (12 guardas adicionales).

PASÓ: comparación AST de textos/atributos JSX en siete consumidores (orden normalizado, excluyendo className y style intencionales), diff --check, governance:check, docs:check. components:check pasó al usar registerHooks para resolver dependencias existentes del checkout principal, sin instalar/copiar/enlazar. NO EJECUTADO: verify general, build, CI, lint/tsc generales por turno de Portal, servicios ni producción. Compilación de consumidores hidratados vía esbuild sí ejecutada; no equivale a typecheck.

Banco externo en el directorio ya citado: controls-bank.cjs/measurements-final.json, focused.cjs/measurements-focused.json, focus-return.cjs/focus-return.json, edit-shell.cjs/edit-shell.json, edit-error.cjs/edit-error.json y PNG focused-*. UI-check inline sobre diff y capturas: sistema de botones, reflujo y foco visibles correctos; no se introducen colores, fuentes ni componentes globales. Se inspeccionaron visualmente categoría/tono oscuro a 390 y edición oscuro a 390.

### Pendientes actuales y límites

**Coordinar antes de ampliar:** Aviso de error real de edición sobre NoticiasShell claro dentro de tema oscuro: texto «Error simulado» 1,05:1 tras resolver el doble y esperar 300 ms (edit-error.json, oscuro/390 y PNG). La primera medición solo de reposo no lo cubría; se agrega reproducción explícita. No se modifica Aviso compartido. Pedir al coordinador separación en seguimiento o alcance consumidor antes de corregir.

**Otros hallazgos previos del módulo, fuera de la migración de acciones:** ScorePill de RouteIdeaPanel muestra 3,68:1; StepIndicator del wizard 4,33:1. Se reportan para priorizar, sin alterar semántica editorial ni absorber componentes adicionales. Los encabezados existentes conservan h1; no se afirma adopción nueva de EncabezadoPagina. Ninguna evidencia de este banco cierra los demás módulos ni toda la fase 4.

Revisión independiente de la cabeza local pendiente. Nota de aprendizaje creada en buzón privado, sin commit/push por el límite del encargo y la divergencia preexistente; Director puede publicarla en su rutina. No hay push, PR, main, producción ni datos reales. Los fallos/correcciones del arnés anteriores (origen sin localStorage, opener incluido en hover, viewport ausente y transición sin esperar) quedan distinguidos de defectos del producto.
