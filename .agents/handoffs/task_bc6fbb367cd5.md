# SDD-0688 · CourseEditor anidado · task_bc6fbb367cd5
Owner: 68b503fc-b665-4998-a912-18a4e22931c7.
Rama: SoftAgentes/rebrand-0688-paneles-academia. Base 106b9c4ee.
Allowlist: spec fase 3; CourseEditorDrawer, fixture/ejecutable existentes, este handoff.
Permisos: commits locales; sin hook global, push, instalación, verify pesado ni servicios reales.
Baseline: nueve recorridos reales hidratados, Course/Module/Lesson con Escape/Cancelar/Guardar. Todos desconectaron el activador durante refresh y quedaron en BODY. Reporte academia-hidratado-xWfdgV/report.json bajo temp.
Estado: corrección en progreso; reload(false) conserva árbol mientras refresca; fallback local al diálogo si el activador desaparece del resultado y se pierde foco.

Primer recorrido corregido: PASÓ 14 casos anidados y error inicial, reporte academia-hidratado-pMUwQK. Se añadió guardia local para no tomar foco si hay un subpanel abierto. Pendiente corrida sobre SHA limpio.
