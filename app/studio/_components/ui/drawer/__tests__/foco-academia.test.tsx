import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success() {} }) }));
vi.mock("@/app/studio/(app)/academia/actions", () => ({}));
import { CohortDrawer } from "../../../../(app)/academia/_components/CohortDrawer";
import { CourseDrawer } from "../../../../(app)/academia/_components/CourseDrawer";
import { EnrollmentDrawer } from "../../../../(app)/academia/_components/EnrollmentDrawer";
import { LessonDrawer } from "../../../../(app)/academia/_components/LessonDrawer";
import { ModuleDrawer } from "../../../../(app)/academia/_components/ModuleDrawer";
afterEach(cleanup);
const forms = [
  (close: () => void) => <CohortDrawer courses={[]} onClose={close} />,
  (close: () => void) => <CourseDrawer onClose={close} />,
  (close: () => void) => <EnrollmentDrawer cohortId="ficticio" cohortName="Ficticio" onClose={close} />,
  (close: () => void) => <LessonDrawer courseId="ficticio" modules={[]} onClose={close} />,
  (close: () => void) => <ModuleDrawer courseId="ficticio" courseTitle="Ficticio" onClose={close} />,
];
it.each(forms.flatMap((form, i) => ["Cancelar", "Escape"].map(exit => ({ form, i, exit }))))("formulario $i devuelve foco con $exit", ({form, exit}) => {
  function Host() { const [open, setOpen] = useState(false); return <><button onClick={() => setOpen(true)}>Abrir</button>{open && form(() => setOpen(false))}</>; }
  render(<Host />);
  const trigger = screen.getByText("Abrir"); trigger.focus(); fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog");
  expect(dialog.querySelector("input")).toHaveFocus();
  if(exit === "Escape") fireEvent.keyDown(document, {key:"Escape"});
  else fireEvent.click(screen.getByText("Cancelar"));
  expect(screen.queryByRole("dialog")).toBeNull(); expect(trigger).toHaveFocus();
});
