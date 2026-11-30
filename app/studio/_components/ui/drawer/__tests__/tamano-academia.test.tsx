import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: vi.fn() }) }));
vi.mock("@/app/studio/(app)/academia/actions", () => ({ createEnrollmentAction: vi.fn(), lookupStudentCiAction: vi.fn() }));
import { DrawerShell, DrawerFooter } from "../DrawerShell";
import { AcademiaPanelFixture } from "../../../../../../scripts/fixtures/academia-paneles";
afterEach(cleanup);
describe("SDD-0688: tamaños y compatibilidad", () => {
  it("restaura el foco del disparador al cerrar con Escape", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();
    const close = vi.fn();
    const { unmount } = render(<DrawerShell title="Panel" pending={false} onClose={close} tamano="md">Contenido</DrawerShell>);
    expect(screen.getByRole("dialog")).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(close).toHaveBeenCalledOnce();
    unmount();
    expect(trigger).toHaveFocus();
    trigger.remove();
  });
  it.each([[undefined, undefined, "620px"], [undefined, 1100, "1100px"], ["sm", 1100, "--panel-sm"], ["md", undefined, "--panel-md"], ["lg", undefined, "--panel-lg"]] as const)("resuelve %s / %s", (tamano, width, expected) => {
    render(<DrawerShell title="Panel" pending={false} onClose={() => {}} tamano={tamano} width={width}>Contenido</DrawerShell>);
    // jsdom descarta min(px, vw) en CSSOM; el HTML conserva la expresión real.
    const html = renderToStaticMarkup(<DrawerShell title="Panel" pending={false} onClose={() => {}} tamano={tamano} width={width}>Contenido</DrawerShell>);
    const measure = expected.startsWith("--") ? `var(${expected})` : expected;
    expect(html.replaceAll(" ", "")).toContain(`width:min(${measure},96vw)`);
  });
  it("conserva formulario HTML, orden, cancelación y bloqueo pendiente", () => {
    const close = vi.fn(); const submit = vi.fn(e => e.preventDefault());
    const content = (pending: boolean) => <DrawerShell title="Panel" pending={pending} onClose={close} tamano="sm"><form id="prueba" onSubmit={submit}><input aria-label="Nombre" /></form><DrawerFooter formId="prueba" onClose={close} isPending={pending} canSubmit submitLabel="Guardar" /></DrawerShell>;
    const { rerender } = render(content(false));
    const buttons = screen.getAllByRole("button");
    expect(buttons.at(-1)).toHaveTextContent("Guardar");
    expect((buttons.at(-1) as HTMLButtonElement).form?.id).toBe("prueba");
    fireEvent.click(buttons.at(-1)!); expect(submit).toHaveBeenCalledOnce();
    fireEvent.click(buttons[1]); expect(close).toHaveBeenCalledOnce();
    rerender(content(true));
    screen.getAllByRole("button").forEach(b => expect(b).toBeDisabled());
    fireEvent.keyDown(document, { key: "Escape" }); expect(close).toHaveBeenCalledOnce();
  });
  it("congela el grupo y conserva los cinco pies, sin pie artificial en CourseEditor", () => {
    const group = { Cohort: "md", Course: "md", CourseEditor: "lg", Enrollment: "sm", Lesson: "md", Module: "sm" };
    for (const [name, size] of Object.entries(group)) {
      const source = readFileSync(`app/studio/(app)/academia/_components/${name}Drawer.tsx`, "utf8");
      expect(source).toContain(`tamano="${size}"`); expect(source).not.toMatch(/width=\{/);
      expect(source.includes("<DrawerFooter")).toBe(name !== "CourseEditor");
    }
    const tokens = readFileSync("app/studio/tokens.css", "utf8");
    for (const [name, value] of [["sm", 520], ["md", 640], ["lg", 760]]) expect(tokens).toContain(`--panel-${name}: ${value}px`);
  });
  it("exporta layout estático del panel real, sin probar interacción", () => {
    const css = readFileSync("app/studio/tokens.css", "utf8") + readFileSync("app/studio/studio.css", "utf8");
    const markup = renderToStaticMarkup(<AcademiaPanelFixture />);
    writeFileSync(join(tmpdir(), "academia-panel-fixture.html"), `<!doctype html><meta charset="utf-8"><style>${css}</style><body class="studio-sys">${markup}</body>`);
    expect(markup).toContain('id="enrollment-form"');
    expect(markup).toContain('form="enrollment-form"');
    expect(markup).toContain('type="submit"');
  });
});
