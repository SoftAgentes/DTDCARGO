# SDD-0686 · contraste de Noticias, fase 3

## OBJETIVO ORIGINAL
Corregir Artículo y SEO con el componente real, ambos temas y escritorio/móvil; conservar criterios editoriales, copy y gates.

## COMPLETADO
Owner/sesión: 94391034-3d3b-46a6-956d-3a8ea93cdc27. Task task_9703ffc3b030 / dispatch ctx_2523f389ffa6.
Worktree: `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0686-contraste-noticias`.
Rama: `SoftAgentes/rebrand-0686-contraste-noticias`. Base: `fc36b40c58c2094f47f3d22f6b11c84ee67c6c23`.
Guard y claim comprobados antes de escribir. Dependencias existentes mediante junction al checkout principal; sin instalación ni copia de secretos.

Se confirmó que `[data-theme="dark"]` hereda tokens a través de un wrapper `data-theme="light"`: light no tiene regla de restablecimiento. Los tokens claros web ya existen. Artículo ahora asigna alias dentro de su propio alcance. Los resets sin capa `button`/`a` de Studio prevalecen sobre utilidades Tailwind: CSS específico restaura fondo/tinta/borde y sus estados. La transición excluye el contorno para hacer inmediato el foco. Métricas, éxito textual y marcadores usan tinta neutra; el marcador mantiene borde ámbar. El enlace Publicado es acción azul con texto de contraste. Sin cambios de texto, lógica editorial, score ni callbacks.

## VALIDACIÓN
- PASÓ: render SSR real + CSS Tailwind compilado + Studio, Chromium, siete fixtures × dos anchos (390/1200) × ambos temas. Incluye nodos de texto directo junto a iconos, controles hover y foco, publicación habilitada con texto suficiente y bloqueada para corto/vacío/carga/VERIFICAR. Sin servicios ni acciones reales.
- PASÓ: textos activos ≥4,5:1 con fondos alfa compuestos; mínimo observado 4,68:1. Sin desbordamiento horizontal. Disabled se conserva y se excluye de AA según su excepción; opacidad de disabled no representa texto activo.
- PASÓ: Vitest focal `noticias-web-marcas-verificar.test.ts`, 10/10 (2,52 s). Protege rechazo editorial desde servidor con dobles, sin servicios.
- PASÓ: 52 controles activos medidos: hover ≥4,5:1 y foco ≥3:1 contra papel; contorno de 2 px. Inspección visual de capturas móvil con marcador y escritorio con enlace Publicado.
- PASÓ: `git diff --check` y sintaxis del arnés con `node --check`.
- NO EJECUTADO: verify/build generales, por instrucción de turno fuerte. No hay instalación, push, PR ni publicación.

Evidencia externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0686-noticias/`. `antes-worker.json` reproduce la observación original. `antes-v2/resultados.json` amplía el componente base por SHA (MarkdownLite ya llevaba tinta neutra en esa corrida; no usarla como antes del marcador). `despues-final/` contiene JSON versionado, hash y capturas de los 28 escenarios; ejecutar `node scripts/qa-noticias-articulo.cjs` desde un checkout con dependencias genera evidencia en `despues/` por defecto. El script conserva tokens usados inline para evitar poda de Tailwind y compone fondos transparentes. No requiere archivos temporales de producto. Dirección dejó validación independiente en `verificacion-director/`.

Límites: SSR sin hidratación; no prueba portapapeles ni transición temporal Copiado ni callbacks reales. Los estilos de Copiado se revisaron en fuente. No se evaluó contraste de iconos decorativos como texto. Las capturas son del componente real aislado, no del flujo conectado completo.

## COMMITS
Commit local selectivo de esta entrega; consultar `git log -1`. Ningún duplicado temporal de producto incluido.

## PR / BRANCH
Sin push ni PR, según encargo. La rama queda para Dirección.

## PENDIENTES DE ESTA TAREA
Turno fuerte para verify/build y revisión independiente de cabeza exacta por Dirección. Confirmación visual humana del flujo conectado si se exige para integrar.

## FUERA DE ALCANCE DETECTADO
Otros pasos del generador y errores generales ajenos no se auditaron. El orden móvil previo (artículo antes de SEO) se conserva.

## HANDOFF AL DIRECTOR
Allowlist y aceptación focal en la SDD. Impacto documental: spec y este handoff; no cambia política ni estrategia editorial. Revisión ui-check: tokens existentes, semántica neutra para métricas, acción azul, foco explícito, empty/loading/error/disabled cubiertos; sin hallazgos bloqueantes en el alcance. La SDD global permanece abierta. No se crean nuevas reglas de memoria compartida; esta evidencia queda en su handoff canónico.

## Corrección focal de UTF-8 y presencia del gate (2026-11-24)

Task `task_743748386d9c`, dispatch `ctx_10fa6f7b1781`, mismo owner y worktree. Se recuperaron los acentos, separadores y signos ≥ dañados en este handoff y únicamente en la sección nueva de la SDD, con escritura UTF-8 explícita y lectura estricta de bytes; el prefijo anterior de la SDD se conserva byte a byte.

El arnés exige ahora exactamente un botón Publicar deshabilitado en cada fixture bloqueado (corto, verificar, cargando y vacío). Listo conserva exactamente uno habilitado; publicado exige cero. La comprobación ya no acepta una lista vacía de botones por verdad vacua de `every`.

Evidencia: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0686-noticias/correccion-gates/`. `utf8.json` registra UTF-8 estricto, cero signos de interrogación literales y cero caracteres de reemplazo en los textos reparados; ≥ está codificado como bytes `E2 89 A5`. `control/resultados.json` conserva los 28 fixtures de contraste y gates. `mutante-boton-ausente.cjs` es una copia temporal externa del arnés: retira del DOM renderizado real el botón bloqueado y corre el fixture corto a 1200 px en claro; `mutante.log` y `mutante.json` registran el fallo esperado `gate bloqueado corto` con exit 1. No hay mutación del componente ni archivos temporales de producto en Git.

No se ejecutan cargas generales, instalaciones, push ni publicación. Los pendientes y límites SSR de la entrega anterior se conservan.

Validación de esta corrección: PASÓ el control de los 28 escenarios con contraste mínimo de 4,68:1; PASÓ la presencia de exactamente un Publicar deshabilitado en los 16 escenarios bloqueados y su ausencia en los cuatro publicados. El mutante FALLÓ como se esperaba, con exit 1 y `gate bloqueado corto`, por cero botones presentes. PASARON la decodificación UTF-8 estricta, los bytes de Artículo y ≥, la preservación del prefijo canónico de la SDD, `node --check` y `git diff --check`; el resumen verificable está en `correccion-gates/resumen.json`.

## Revisión independiente: hover de Publicado y marcador compartido

Task `task_3fc9e3cdbfe5`, dispatch `ctx_53f2377b40ff`, mismo owner y worktree. Base exacta revisada: `68e7ae4120d6ec46338e130a485c87deb79467b5`.

Se retiró únicamente el fondo inline de Publicado: el CSS existente define ahora tanto reposo como hover. El arnés compara el fondo computado contra el token real de hover, exige que cambie respecto al reposo y mide AA en ambos estados. El enlace recibe foco mediante Tab desde Copiar artículo y se comprueban elemento activo y `:focus-visible`, sin activarlo.

La evidencia de regresión antes/después está en `%LOCALAPPDATA%/DTD-rebrand-evidencia/0686-noticias/revision-hover/`. `antes/resultados.json` corresponde al componente de la base exacta: los cuatro escenarios de Publicado mantienen el mismo fondo en reposo y hover; la nueva aserción falla con `Publicado hover distinto de reposo`. `despues/resultados.json` registra Publicado y preview, ambos temas y anchos 390/1200.

Alcance de la vista previa: el fixture utiliza MarkdownLite real, el estilo del artículo extraído directamente de EditarNoticiaForm y el CSS real compilado. No recibe los alias claros propios de Step3Article; así verifica el efecto compartido de la tinta neutra del marcador sobre la vista previa blanca, incluido Studio oscuro. No monta hooks ni controles del formulario completo y no ejecuta guardar ni servicios. No se cambia MarkdownLite adicionalmente ni lógica editorial.

Se conservan las restricciones de serie y comprobaciones focales, sin instalación, carga general, push, envío ni publicación. La entrega queda en un nuevo commit local para revisión sobre su SHA exacto.

Validación de esta revisión: antes FALLÓ como se esperaba en `68e7ae4120d6ec46338e130a485c87deb79467b5`; después PASARON los ocho escenarios focales. Publicado cambia de `rgb(31,79,168)` a `rgb(24,62,134)` (token hover), con texto blanco a 7,66:1 en reposo y 10,13:1 en hover en ambos temas. Tab alcanza el enlace con `:focus-visible` en los cuatro escenarios. El marcador compartido mide 14,65:1 en claro y 15,01:1 en oscuro, en ambos anchos; no apareció regresión que requiera modificar MarkdownLite o EditarNoticiaForm. `revision-hover/resumen.json` registra la comparación y se comprobó que el hash del componente antes corresponde a la base exacta y el de después a la fuente corregida. PASARON `node --check`, `git diff --check` e inspección de la captura móvil de preview oscuro. El SHA exacto de la entrega se comunica al Director tras el commit selectivo.
