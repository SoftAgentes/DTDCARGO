import { useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { CohortDrawer } from '../../app/studio/(app)/academia/_components/CohortDrawer';
import { CourseDrawer } from '../../app/studio/(app)/academia/_components/CourseDrawer';
import { CourseEditorDrawer } from '../../app/studio/(app)/academia/_components/CourseEditorDrawer';
import { EnrollmentDrawer } from '../../app/studio/(app)/academia/_components/EnrollmentDrawer';
import { LessonDrawer } from '../../app/studio/(app)/academia/_components/LessonDrawer';
import { ModuleDrawer } from '../../app/studio/(app)/academia/_components/ModuleDrawer';
export function Banco() {
  const [panel, setPanel] = useState('');
  const onClose = () => setPanel('');
  return <><nav>{['Cohort','Course','CourseEditor','Enrollment','Lesson','Module'].map(name => <button key={name} onClick={() => setPanel(name)}>{name}</button>)}</nav>
    {panel === 'Cohort' && <CohortDrawer courses={[]} onClose={onClose} />}
    {panel === 'Course' && <CourseDrawer onClose={onClose} />}
    {panel === 'CourseEditor' && <CourseEditorDrawer courseId="ficticio" onClose={onClose} />}
    {panel === 'Enrollment' && <EnrollmentDrawer cohortId="ficticio" cohortName="Cohorte ficticia de práctica con título extenso" onClose={onClose} />}
    {panel === 'Lesson' && <LessonDrawer courseId="ficticio" modules={[{id:'modulo', title:'Módulo ficticio'} as never]} onClose={onClose} />}
    {panel === 'Module' && <ModuleDrawer courseId="ficticio" courseTitle="Curso ficticio de práctica" onClose={onClose} />}
  </>;
}
if (typeof document !== 'undefined') hydrateRoot(document.getElementById('root')!, <Banco />);
