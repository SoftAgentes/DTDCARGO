import { useState } from "react";
import { EnrollmentDrawer } from "../../app/studio/(app)/academia/_components/EnrollmentDrawer";
/** Datos sintéticos; el arnés sustituye solamente navegación, toast y acciones. */
export function AcademiaPanelFixture() {
  const [open, setOpen] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)}>Abrir panel de prueba</button>
    {open && <EnrollmentDrawer cohortId="fixture-cohorte" cohortName={"Cohorte de práctica con textos largos y un identificador sin espacios: " + "ContenidoSintético".repeat(12)} onClose={() => setOpen(false)} />}</>;
}
