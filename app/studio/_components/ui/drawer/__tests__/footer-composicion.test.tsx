import type { FormEvent } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DrawerFooter } from "../DrawerShell";
afterEach(cleanup);
describe("SDD-0688: composición optativa del pie", () => {
  it("conserva el submit HTML, el orden y el bloqueo del consumidor ordinario", () => {
    const close = vi.fn();
    const submit = vi.fn((event: FormEvent) => event.preventDefault());
    const view = (pending: boolean) => <><form id="ordinario" onSubmit={submit}><input aria-label="Nombre" /></form><DrawerFooter formId="ordinario" onClose={close} isPending={pending} canSubmit submitLabel="Guardar" /></>;
    const { rerender } = render(view(false));
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0].parentElement?.children).toHaveLength(2);
    expect(buttons[0].parentElement).not.toHaveAttribute("class");
    expect(buttons[0]).toHaveAccessibleName("Cancelar");
    expect(buttons[1]).toHaveAccessibleName("Guardar");
    expect((buttons[1] as HTMLButtonElement).form?.id).toBe("ordinario");
    fireEvent.click(buttons[1]); expect(submit).toHaveBeenCalledOnce();
    fireEvent.click(buttons[0]); expect(close).toHaveBeenCalledOnce();
    rerender(view(true));
    screen.getAllByRole("button").forEach(b => expect(b).toBeDisabled());
  });
  it("compone una primaria propia sin parámetros ficticios y separa Eliminar", () => {
    const run = vi.fn();
    const { container } = render(<DrawerFooter onClose={() => {}} isPending={false} destructiveAction={<button type="button">Eliminar</button>} primaryAction={<button type="button" onClick={run}>Crear y cerrar</button>} />);
    const footer = container.querySelector("footer")!;
    const buttons = within(footer).getAllByRole("button");
    expect(buttons.map(b => b.textContent)).toEqual(["Eliminar", "Cancelar", "Crear y cerrar"]);
    expect(buttons[0].parentElement).not.toBe(buttons[2].parentElement);
    expect(buttons[1].parentElement).toBe(buttons[2].parentElement);
    expect(container.querySelector('button[type="submit"]')).toBeNull();
    fireEvent.click(buttons[2]); expect(run).toHaveBeenCalledOnce();
  });
});
