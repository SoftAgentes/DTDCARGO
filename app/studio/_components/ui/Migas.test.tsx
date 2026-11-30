import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { Migas } from "./Migas";

// Casos ficticios en línea: el corte desde main no trae el fixture de la cadena,
// que montaba pantallas de Tracking fuera de alcance.
const casosMigas = [
  { padre: { etiqueta: "Facturación", href: "/studio/facturacion" }, actual: "F-2026-FICTICIA-001" },
  { padre: { etiqueta: "Cotizador", href: "/studio/cotizador" }, actual: "Q-2026-FICTICIA-001" },
  { padre: { etiqueta: "Tracking", href: "/studio/tracking" }, actual: "S-2026-FICTICIO-001" },
  { padre: { etiqueta: "Catálogo de Agentes", href: "/studio/admin/agentes?tab=catalog" }, actual: "Agente ficticio de operaciones" },
] as const;

afterEach(cleanup);
describe("Migas proposed", () => {
  it.each(casosMigas)("padre exacto $padre.etiqueta, actual sin enlace", caso => {
    const { container } = render(<Migas {...caso} />);
    const nav = screen.getByRole("navigation", { name: "Ruta de navegación" });
    expect(within(nav).getAllByRole("listitem")).toHaveLength(2);
    expect(within(nav).getAllByRole("link")).toHaveLength(1);
    expect(within(nav).getByRole("link", { name: caso.padre.etiqueta })).toHaveAttribute("href", caso.padre.href);
    expect(within(nav).getByText(caso.actual)).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByText(caso.actual).closest("a")).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent("/");
    expect(container.querySelector("button, input, [tabindex]")).toBeNull();
  });
  it("Tab solo visita el padre y sigue al próximo control; el enlace conserva navegación modificada", async () => {
    render(<><Migas {...casosMigas[0]} /><button>Siguiente</button></>);
    const user = userEvent.setup();
    await user.tab(); expect(screen.getByRole("link")).toHaveFocus();
    const link = screen.getByRole("link");
    let prevented: boolean | undefined;
    const listener = (event: MouseEvent) => { prevented = event.defaultPrevented; event.preventDefault(); };
    link.addEventListener("click", listener);
    await user.keyboard("{Enter}"); expect(prevented).toBe(false);
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(prevented).toBe(false);
    link.removeEventListener("click", listener);
    await user.tab(); expect(screen.getByRole("button", { name: "Siguiente" })).toHaveFocus();
    await user.tab({ shift: true }); expect(link).toHaveFocus();
  });
  it("conserva texto largo literal y escapa HTML; no interpreta IDs ni query del actual", () => {
    const actual = '<script>FICTICIO</script>/?privado=solo-texto'.repeat(8);
    const { container } = render(<Migas padre={casosMigas[2].padre} actual={actual} />);
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe(actual);
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/studio/tracking");
  });
});
