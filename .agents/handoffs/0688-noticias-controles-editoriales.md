# SDD-0688 · controles editoriales · entrega local para revisión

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

## Cierre de la corrección coordinada del aviso

El coordinador autorizó corregir únicamente el Aviso de error de edición y conservar el acumulado `49a5ce36e521f6cf42a162891c5b23a9751e0d84`. Ese commit no se modifica. Se añadió `className="noticias-edicion-error"` al Aviso de EditarNoticiaForm y una regla de tinta `var(--color-ink)` bajo `.studio-noticias-acciones`. Allowlist exacta documentada en la SDD antes de editar. No cambia Aviso compartido, fondo, rol, mensaje, callbacks, foco, guardas ni transporte del producto.

**PASÓ regresión antes/después:** `recovery.cjs` carga el CSS consumidor del SHA 49a5ce36e para el baseline y el CSS actual para la corrección, con el mismo consumidor hidratado; la clase agregada es inerte en el baseline. Doce contextos: antes/después × claro/oscuro × 320/390/1100 reales. Aviso a 14 px, peso 500, Nunito Sans; rol `alert` y snapshot accesible `- alert: Error simulado` en todos. En claro, tinta rgb(15,30,61), fondo compuesto rgb(242.7,230,228.5), 13,54:1 antes y después. En oscuro, fondo compuesto rgb(247.22,231.66,231.04); tinta previa rgb(242,240,236), 1,05:1, y tinta corregida rgb(15,30,61), 13,84:1. Se mide en reposo tras 300 ms con CSS y fuentes reales, sin red. Captura `alert-after-dark-390.png` inspeccionada visualmente: mensaje legible sobre fondo real.

**PASÓ recuperación:** en los doce contextos, un primer error ficticio, un reintento fallido y un tercero exitoso producen exactamente tres llamadas al doble de guardar. El formulario permanece editable, conserva titular y bajada modificados entre intentos, mantiene el foco del campo al alternar la tinta y conserva el mismo mensaje y rol de alerta. Tras el éxito desaparece la alerta y se registran toast/navegación simulados; no se sigue el enlace ni se escribe en servicios. `recovery.json` incluye estilos/ancestros calculados, alertas accesibles, `focusPreserved`, valores del formulario y eventos. Evidencia PNG antes/después y runner en el directorio externo ya citado.

### Hallazgos de texto para seguimiento separado (sin cambios de código)

`text-findings.cjs` monta RouteIdeaPanel con scores 2, 3 y 5 y StepIndicator con current 0, 1, 2 y 3 en ambos temas, a 1100 px. Registra fuentes, tamaño/peso, estado, tinta, fondo efectivo y contraste por hoja de texto. Usa composición de transparencias y conversión de color(srgb) para el círculo blanco/20; no se trata esa serialización como RGB de 0 a 255. Resultado: `text-findings.json` (14 contextos).

| Consumidor / estado | Texto y estilo efectivo | Tinta / fondo efectivo | Resultado |
|---|---|---|---|
| ScorePill, score < 3, ambos temas | número 22 px/700; «de 5» 10 px/600 | rgb(51,51,51) / rgb(242,240,236) | 11,10:1 |
| ScorePill, score >= 3, claro | número 22 px/700; «de 5» 10 px/600 | rgb(31,138,91) / rgb(229,238.8,231.4) | 3,68:1; número grande en negrita supera 3:1, caption pequeño no supera 4,5:1 |
| ScorePill, score >= 3, oscuro | mismos tamaños/pesos | rgb(91,207,160) / rgb(228.6,243.98,234.82) | 1,70:1; fallan número y caption |
| StepIndicator, etiqueta activa/completada, ambos temas | 12 px/600 | blanco / rgb(31,138,91) | 4,33:1; texto pequeño pendiente |
| StepIndicator, número activo, ambos temas | 11 px/700 | blanco / rgb(75.8,161.4,123.8), mezcla blanco/20 sobre verde | 3,12:1; texto pequeño pendiente; completados llevan icono, no número |
| StepIndicator, etiqueta pendiente, ambos temas | 12 px/600 | rgb(107,107,107) / rgb(242,240,236) | 4,68:1 |
| StepIndicator, número pendiente, ambos temas | 11 px/700 | rgb(107,107,107) / blanco | 5,33:1 |

Estos dos hallazgos no se corrigen ni se convierten en aceptación del módulo. La corrección del aviso queda completada para revisión independiente del acumulado; la revisión, verify/build/CI generales y los restantes módulos de fase 4 continúan separados, con los límites de turno y publicación originales. UI-check focal: usa tokens existentes, no agrega componentes ni copy y el mensaje conserva lectura de alerta; sin nuevas observaciones sobre esta corrección.

## Corrección de revisión · errores de PublishModal · task_2dfba3c0758e

Dispatch `ctx_4df2d2f4f861`, misma sesión y rama, base `fcc5aa015cc033237cf6f63e89d3562d6a2ed5de`. Guard y claim renovados antes de editar. Allowlist previa en SDD: exclusivamente PublishModal.tsx, spec y este handoff. Se conservan los commits parciales anteriores.

La revisión reprodujo dos fallos reales de la entrega anterior: el wrapper async descartaba el resultado y el handler retornaba void con `{ok:false}`, que ActionButton interpreta como éxito; un rechazo saltaba la limpieza de publishing y bloqueaba el diálogo. Las corridas anteriores no observaban la ventana de éxito de 1200 ms ni cubrían promesas rechazadas; no prueban estos dos contratos y quedan sustituidas por el banco siguiente.

**Corrección:** onAction recibe handlePublish directamente. El handler devuelve `{error}` al recibir un fallo, también para slug vacío; captura excepciones con su mensaje útil o uno genérico y limpia publishing en finally. Conserva el inicio urgente de la guarda, payload del transporte, disabled, confirmación, callback onPublished solo para ok:true y flash/anuncio de éxito verdadero. ActionButton compartido y los servicios no cambian.

**PASÓ banco hidratado focal:** `publish-review.cjs` y `publish-review.json`, en el directorio externo de evidencia ya citado. Ocho casos: retorno `{ok:false}` / rechazo Error × claro/oscuro × 390/1100. CSS/fuentes reales, SSR + hydrateRoot y ActionButton real, promesas ficticias diferidas y red abortada. Por caso:

- Doble clic inicial: exactamente una invocación; durante la espera Cancelar está deshabilitado y Escape no cierra.
- Tras el fallo: mensaje específico visible, Cancelar habilitado, ningún callback de publicación y ningún «Publicado» en botón ni región viva. MutationObserver registra toda la transición y una espera de 1300 ms, superior al flash de éxito de 1200 ms.
- Reintento con doble clic en el mismo montaje: una sola invocación adicional; resolución ok:true ficticia produce exactamente un onPublished y «Publicado» tanto en botón como en región viva; Escape cierra después.
- Montaje independiente del mismo fallo: Cancelar cierra sin invocar de nuevo; otro montaje verifica Escape inmediatamente después del fallo, sin necesitar primero un éxito.

Contador total: **32 invocaciones ficticias** = 8 × (2 del escenario fallo/reintento + 1 del escenario Cancelar + 1 del escenario Escape). Ocho callbacks ficticios de éxito verdadero y cero en los montajes fallidos/cancelados. Sin publicación, conexiones ni mutaciones reales.

Recibo de fuente probada: `publish-review-source.json`, completo, ocho casos; SHA-256 de PublishModal.tsx `46affdcfd0714bdc2f3fd817b1f602e252387dc96de4c4751d0f2217afdceaf6`, cotejado con el archivo que se commitea. El recibo final vincula esa fuente y los JSON a la cabeza nueva. El primer intento de ampliar el corredor tuvo un error de sintaxis por un separador omitido; se corrigió antes de la corrida final, sin modificar producto.

PASÓ diff --check, governance:check y docs:check (697 specs). La compilación del consumidor y dependencias reales mediante esbuild pasó como parte del banco. NO EJECUTADO: verify/build/CI y lint/tsc generales; conserva el turno de Portal y las restricciones del encargo. No se invoca el comparador AST anterior de callbacks porque este cambio corrige deliberadamente el contrato onAction.

Pendiente de esta tarea: revisión independiente del nuevo SHA. ScorePill/StepIndicator y otros consumidores/módulos conservan sus seguimientos separados; esta corrección no los toca ni cierra la fase completa. Nota de aprendizaje nueva en buzón privado, sin commit/push conforme al límite del encargo. Sin push, PR, main ni producción; al cerrar se libera el claim.
