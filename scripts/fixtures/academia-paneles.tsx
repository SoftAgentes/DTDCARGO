import { CourseEditorDrawer } from "../../app/studio/(app)/academia/_components/CourseEditorDrawer";
import { DrawerShell } from "../../app/studio/_components/ui/drawer/DrawerShell";
import { useState } from "react";
import { EnrollmentDrawer } from "../../app/studio/(app)/academia/_components/EnrollmentDrawer";
import { CohortDrawer } from "../../app/studio/(app)/academia/_components/CohortDrawer";
import { CourseDrawer } from "../../app/studio/(app)/academia/_components/CourseDrawer";
import { LessonDrawer } from "../../app/studio/(app)/academia/_components/LessonDrawer";
import { ModuleDrawer } from "../../app/studio/(app)/academia/_components/ModuleDrawer";
/** Los activadores permanecen montados: su identidad se comprueba en Chromium. */
export function AcademiaPanelFixture() {
  const [open, setOpen] = useState<string | null>(null);
  const [courseId, setCourseId] = useState("fixture-curso");
  const [cover, setCover] = useState(false);
  const close = () => setOpen(null);
  return <>
    <button type="button" onClick={() => setCourseId("otro-curso")}>Cambiar curso</button>
    <button type="button" onClick={() => setCover(true)}>Abrir hermano</button>
    {["Enrollment", "Cohort", "Course", "Lesson", "Module", "CourseEditor"].map(name => <button key={name} type="button" onClick={() => setOpen(name)}>Abrir {name}</button>)}
    {open === "CourseEditor" && <CourseEditorDrawer courseId={courseId} onClose={close} />}
    {open === "Enrollment" && <EnrollmentDrawer cohortId="fixture-cohorte" cohortName={"Cohorte de práctica: " + "ContenidoSintético".repeat(12)} onClose={close} />}
    {open === "Cohort" && <CohortDrawer courses={[]} onClose={close} />}
    {open === "Course" && <CourseDrawer onClose={close} />}
    {open === "Module" && <ModuleDrawer courseId="fixture-curso" courseTitle="Curso sintético" onClose={close} />}
    {open === "Lesson" && <LessonDrawer courseId="fixture-curso" modules={[{id:"fixture-modulo",tenant_id:"fixture",course_id:"fixture-curso",title:"Módulo sintético",sort:0}]} onClose={close} />}
    {cover && <DrawerShell title="Hermano superior" pending={false} onClose={() => setCover(false)}><input aria-label="Control temporal" /></DrawerShell>}
  </>;
}
