# SDD-0688 — adenda retorno del foco Academia

Base 28f2121ec3fccce9d351c7e2a6eb5630649e0de8. Task task_29a394591861.
Allowlist exacta: app/studio/(app)/academia/_components/{Cohort,Course,Enrollment,Lesson,Module}Drawer.tsx (cinco archivos), app/studio/_components/ui/drawer/DrawerShell.tsx; prueba app/studio/_components/ui/drawer/__tests__/foco-academia.test.tsx; scripts/academia-paneles-banco.mjs; scripts/fixtures/academia-paneles-foco.js; esta adenda y .agents/handoffs/task_29a394591861.md.

Aceptación: primer campo por ref explícita después de capturar disparador, Cancelar/Escape regresan al disparador de cada formulario, CourseEditor control; no cambiar pending, edición, acciones, pies ni anchos. Hook compartido intacto. A11Y-01 v1.1 y FRM-01: cumplimiento focal sujeto a evidencia; sin afirmación transversal. R2, revisión independiente antes de integrar según carril. Sin permisos, DB, datos reales o servicios.

Allowlist de los cinco consumidores, expandida:
- `app/studio/(app)/academia/_components/CohortDrawer.tsx`
- `app/studio/(app)/academia/_components/CourseDrawer.tsx`
- `app/studio/(app)/academia/_components/EnrollmentDrawer.tsx`
- `app/studio/(app)/academia/_components/LessonDrawer.tsx`
- `app/studio/(app)/academia/_components/ModuleDrawer.tsx`

Resultado focal: 45/45 pruebas de componentes y contraste navegador base/candidata aprobado; en base el panel era receptor final, candidata respeta el campo previsto por el autoFocus original. CourseEditor conserva receptor panel. Foco exterior legítimo respetado mientras abierto. Gate completo INCOMPLETO, detalle y omisiones en handoff propio; no cambia status de la spec maestra.
