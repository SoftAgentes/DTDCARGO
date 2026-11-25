import { AcademiaClient } from "../../app/studio/(app)/academia/_components/AcademiaClient";
import { DiplomasClient } from "../../app/studio/(app)/academia/diplomas/_components/DiplomasClient";
import type { AcademyDiploma } from "../../lib/studio/academia/types";

const diplomas: AcademyDiploma[] = [1, 2].map(n => ({
  id: `fixture-${n}`, tenant_id: "fixture", enrollment_id: null, client_markbox: null,
  folio: `PRUEBA-${n}`, student_name: `Estudiante ficticio ${n}`, course_title: "Curso sintético",
  hours: 8, place: "Lugar ficticio", issued_at: "2026-11-25", storage_path: null, created_at: "2026-11-25",
}));

/** Sin env, sesiones, servidores Next ni datos reales; ambos consumidores son los de producto. */
export function AcademiaPilaFixture() {
  return <>
    <section id="fixture-academia" data-print-hide>
      <AcademiaClient stats={{ cursos: 0, publicados: 0, proximamente: 0, cohortes: 0, alumnos: 0, enCurso: 0, diplomasListos: 0 }} courses={[]} cohorts={[]} />
    </section>
    <section id="fixture-diplomas">
      <DiplomasClient diplomas={diplomas} qrByFolio={{}} verifyUrl="https://example.invalid/verificar" />
    </section>
  </>;
}
