# Fase 3: Academia, corte local 2026-11-28

Base: 89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e. Fuente: 91961ec4d0f851c818d0672bd3c9f2d6ac668ca4. Task: task_0247a30f054b.

Allowlist exacta de producto:
- `app/studio/(app)/academia/_components/CohortDrawer.tsx`
- `app/studio/(app)/academia/_components/CourseDrawer.tsx`
- `app/studio/(app)/academia/_components/CourseEditorDrawer.tsx`
- `app/studio/(app)/academia/_components/EnrollmentDrawer.tsx`
- `app/studio/(app)/academia/_components/LessonDrawer.tsx`
- `app/studio/(app)/academia/_components/ModuleDrawer.tsx`
- `app/studio/_components/ui/drawer/DrawerShell.tsx`
- `app/studio/studio.css`
- `app/studio/tokens.css`

Prueba: app/studio/_components/ui/drawer/__tests__/tamano-academia.test.tsx. Fixtures: scripts/academia-paneles-fixture.mjs, scripts/academia-paneles-banco.mjs, scripts/fixtures/academia-paneles.tsx, scripts/fixtures/academia-paneles-browser.tsx. Handoff: .agents/handoffs/task_0247a30f054b.md. Esta adenda es propia y no modifica la spec ni otras fases.

Aceptación: seis adopciones (Cohort/Course/Lesson md, Module/Enrollment sm, CourseEditor lg), sm/md/lg 520/640/760 px con tope 96vw; tamano prevalece sobre width y omitirlo conserva 620 px o width explícito. Cinco pies existentes, CourseEditor sin pie artificial. Asociación HTML, pendiente, Escape y foco conservados. Censo fuente: 119 apariciones; este corte no migra otras.

Gobernanza focal: A11Y-01 v1.1: cumplimiento focal de Escape/pendiente y no conformidad previa del regreso de foco en cinco consumidores; FRM-01 v1.1: asociación HTML y bloqueo pendiente verificados en el banco; VIS-01 hereda colores y adopta tokens autorizados. No aplica permisos, servicios, DB ni componentes nuevos. No equivale a cierre global de SDD-0688.

Instrumentación adicional de la misma allowlist: scripts/fixtures/academia-paneles-medir.js y scripts/fixtures/academia-paneles-interactuar.js. El banco genera HTML SSR y usa hydrateRoot; sustituye exclusivamente navegación, toasts y acciones de servidor. Conserva i18n, primitivas y consumidores reales; fuentes Nunito Sans y Sora locales.
Validación de layout: 48 muestras (base/candidato × 6 × 320/375/768/1400), sin desbordamiento horizontal ni controles recortados; tolerancia geométrica de 1 px. Cinco pies visibles; CourseEditor sin pie. Árbol de CourseEditor ficticio vacío; no cubre una lección cargada ni escenarios de producción.
Interacción: ambos cortes conservan envío HTML, Cancelar, pendiente y Escape. No conformidad previa verificada en base y candidato: los cinco formularios con autoFocus no restauran el foco del disparador; CourseEditor sí. La prueba de la primitiva aislada sí restaura foco. No se modifica useDialogA11y ni se afirma cierre A11Y global.
Hashes: nueve archivos de producto idénticos a la base original antes de recuperar y al commit fuente después; 107 archivos consumidores externos a Academia idénticos a la base asignada. Los 119 del informe fuente son apariciones, no archivos migrados.
