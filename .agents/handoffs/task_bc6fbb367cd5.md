# SDD-0688 · CourseEditor anidado · task_bc6fbb367cd5
Owner: 68b503fc-b665-4998-a912-18a4e22931c7.
Rama: SoftAgentes/rebrand-0688-paneles-academia. Base 106b9c4ee.
Allowlist: spec fase 3; CourseEditorDrawer, fixture/ejecutable existentes, este handoff.
Permisos: commits locales; sin hook global, push, instalación, verify pesado ni servicios reales.
Baseline: nueve recorridos reales hidratados, Course/Module/Lesson con Escape/Cancelar/Guardar. Todos desconectaron el activador durante refresh y quedaron en BODY. Reporte academia-hidratado-xWfdgV/report.json bajo temp.
Estado: corrección en progreso; reload(false) conserva árbol mientras refresca; fallback local al diálogo si el activador desaparece del resultado y se pierde foco.

Primer recorrido corregido: PASÓ 14 casos anidados y error inicial, reporte academia-hidratado-pMUwQK. Se añadió guardia local para no tomar foco si hay un subpanel abierto. Pendiente corrida sobre SHA limpio.

## OBJETIVO ORIGINAL
Reproducir y resolver P2 de foco al cerrar Course/Module/Lesson anidados dentro de CourseEditor, sin cambiar hook global ni servicios reales.

## COMPLETADO
Cambio local: la recarga tras cerrar subpanel usa reload(false) y conserva el árbol visible mientras espera. Mantiene loadCourseEditorTreeAction y router.refresh, también al cancelar, como antes. No altera callbacks de guardado, datos ni permisos.
Si la respuesta elimina el activador o deja el curso en null, un efecto local devuelve el foco al diálogo si quedó en body. No toma el foco si hay un subpanel anidado abierto. Ref del contenido solo localiza el diálogo del editor.
Carga inicial con spinner y estado «No se pudo cargar el curso» conservados. Hook global intacto. Sin copy nuevo ni cambios de tamaños.

## VALIDACIÓN
Baseline antes de editar producto: nueve casos Course/Module/Lesson × Escape/Cancelar/Guardar. Cada uno desconectó el mismo nodo activador durante recarga y dejó BODY después. Reporte: C:/Users/AKXGEN~1/AppData/Local/Temp/academia-hidratado-xWfdgV/report.json.
Comando reproducible: node scripts/academia-paneles-fixture.mjs --nested.
Recorrido corregido: 14 casos anidados (nueve cierres normales, pérdida de módulo/lección activador y pérdida de curso para los tres hijos), más carga inicial sin curso. Abrir con Enter, foco en diálogo hijo, trap desde submit al Cerrar del hijo, pendiente bloquea Escape y Cancelar, guardado exitoso y recarga controlada. Una sola capa queda al cerrar el hijo; Escape final cierra editor.
El adaptador retiene la promesa de recarga para medir el foco durante la espera y después. Devuelve una copia serializable nueva del árbol (como Server Actions), no la misma referencia mutable. Cambia el resumen a «Recarga verificada» para comprobar que se pinta la respuesta actualizada.
Rol simulado: editor commercial con acciones permitidas en adaptador aislado. El componente no recibe rol ni autentica; esto no acredita permisos del servidor. Datos y todos los resultados sintéticos. No hubo servicios ni filas reales.
Sin instalación, verify/build pesado ni push. No se amplía esta evidencia a accesibilidad visual completa, móvil anidado ni backend.

## COMMITS
019d9fdcb: corrección local y arnés. Commit documental posterior: recibo de corrida sobre ese SHA.
## PR / BRANCH
SoftAgentes/rebrand-0688-paneles-academia, sin publicación.
## PENDIENTES DE ESTA TAREA
Revisión del Director sobre el SHA indicado; verify/CI y gates con turno antes de integración.
## FUERA DE ALCANCE DETECTADO
No se tocaron otros módulos, hook global, permisos ni acciones reales. Excepciones lanzadas por Server Action conservan tratamiento anterior; el estado de error cubierto aquí es la respuesta null de carga.
## HANDOFF AL DIRECTOR
Allowlist registrada en spec; evidencia y límites en este handoff. El fallo de foco de la revisión anidada se corrige localmente sin alterar sincronización después de guardar. No se publicaron notas en cerebro por alcance sin publicación.

## Recibo final
PASÓ exit 0 sobre SHA limpio 019d9fdcb561f7cb902b50d936adf76b1cee3d8d: 14 casos anidados y carga inicial sin curso; cero pageerror. Reporte: C:/Users/AKXGEN~1/AppData/Local/Temp/academia-hidratado-p8L04L/report.json. Sin hook global modificado; git diff --check PASÓ. Estado final: lista para revisión.
- scripts/fixtures/academia-paneles.tsx: 4a056d1d403cdddb1f4bc8394ae4dd8f5e01e474743704413ee97f4ed31dea42
- app/studio/(app)/academia/_components/CourseEditorDrawer.tsx: 971edb283b71f35a5b60441dc3c6348c51b703750f0f93e578fb1ded729edda7
- scripts/academia-paneles-fixture.mjs: 58d79711c65cb31c208f3b6562217ebc5cde486ed279102886435380f0d94e59
- app/studio/(app)/academia/_components/CohortDrawer.tsx: e741ceb7bd76bb280b99eefbe199164d729792b67e8f632322f61812955bed30
- app/studio/(app)/academia/_components/CourseDrawer.tsx: 2bc6b9385913e2f9faf9692e300cef40852942996ec0e345f7fe84332b8e88a3
- app/studio/(app)/academia/_components/EnrollmentDrawer.tsx: 2b76440c92c5b2e464e8906384d82aa5fb331206492e4f217205114aa79816c5
- app/studio/(app)/academia/_components/LessonDrawer.tsx: 066d1cd0292e5ac3cdc991b8bd2434241e89155c576079af2519544af629ba93
- app/studio/(app)/academia/_components/ModuleDrawer.tsx: f2be5a9f004281a37cdce3301173c6577c3f3a092b9c8ef80fc09e462a2ba4d0
- app/studio/_components/ui/drawer/useDialogA11y.ts: 42093b1d8a6e58058d6e4d87b4f6fd62c01e24b57eb9105bf49766f866b8104a
- app/studio/_components/ui/drawer/DrawerShell.tsx: b3ca1ca5e8e286f3a61a2823b0c1667e4f5e2b25055ac23335c2e52f15183f9f
- app/studio/tokens.css: c27c9c987ba0bec310e68a848a488d0aafb460a23765af16d50f9a3789f363f7
- app/studio/studio.css: 477c6570532b28afd4d63b3270fd6d806a1714fa4d9c21171134687b4b9ae194
- lib/font-files/nunito-sans-latin-wght.woff2: 29e3890496844a9ea81975c52771c587c872b4eb317026422d1995b88d21b57d
- lib/font-files/sora-latin-wght.woff2: fa26406eeda9a3c6ec3d9ea8813c3045d6dc755e30c716d5c094e8ef43be5a7f
