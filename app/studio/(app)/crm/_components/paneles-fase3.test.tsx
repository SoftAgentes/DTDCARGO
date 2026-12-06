import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (name: string) => readFileSync(name === "DashboardEditorDrawer"
  ? "app/studio/(app)/dashboard/_components/DashboardEditorDrawer.tsx"
  : `app/studio/(app)/crm/_components/${name}.tsx`, "utf8");

describe("SDD-0688 · propósito de los paneles Dashboard/CRM", () => {
  it("adopta tamaños por contenido sin anchos arbitrarios", () => {
    for (const [name, size] of [["DashboardEditorDrawer", "sm"], ["LeadDrawer", "sm"], ["ConvertLeadDrawer", "sm"], ["TarjetaFichaDrawer", "md"]]) {
      expect(source(name)).toContain(`tamano="${size}"`);
      expect(source(name)).not.toMatch(/width=\{\d+\}/);
    }
  });
  it("conserva autosave y Listo, sin simular envío del Dashboard", () => {
    const s = source("DashboardEditorDrawer");
    expect(s).toContain('onClick={onClose}>');
    expect(s).toContain("Listo");
    expect(s).toContain("onReset();");
    expect(s).not.toContain("<form");
    expect(s).not.toContain("<DrawerFooter");
  });
  it("Lead conserva asociación HTML y sus cuatro verbos", () => {
    const s = source("LeadDrawer");
    expect(s).toContain("id={FORM_ID}");
    expect(s).toContain("formId={FORM_ID}");
    expect(s).toContain("<DrawerFooter");
    for (const name of ["addLeadNoteAction", "addLeadTaskAction", "reassignLeadOwnerAction", "setLeadTagsAction"]) expect(s).toContain(name);
  });
  it("conversión conserva modos con/sin contacto y foco canónico del shell", () => {
    const s = source("ConvertLeadDrawer");
    expect(s).toContain("onAction={() => doConvert(!!selected)}");
    expect(s).toContain("disabled={converting}");
    expect(s).not.toContain("autoFocus");
  });
  it("ficha compuesta conserva permisos, acciones locales y cierre sin backdrop", () => {
    const s = source("TarjetaFichaDrawer");
    expect(s).toContain("closeOnBackdrop={false}");
    expect(s).toContain("canEdit && <NuevaTarea");
    expect(s).toContain("canEdit && <NuevaNota");
    expect(s).not.toContain("<DrawerFooter");
  });
});
