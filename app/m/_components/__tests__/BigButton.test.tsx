/**
 * SDD-0746 · D9 — el CTA «+ Nueva recepción» deja de anidar un <button>
 * dentro de un <Link> (objetivo medido de 15px en el enlace). Con `href`,
 * BigButton renderiza un enlace de 56px de alto.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { BigButton } from "../BigButton";

afterEach(cleanup);

describe("SDD-0746 · BigButton con href", () => {
  it("renderiza un enlace de 56px sin botón anidado", () => {
    const { container } = render(
      <BigButton href="/m/cn/nueva" label="+ Nueva recepción" />,
    );

    const link = screen.getByRole("link", { name: "+ Nueva recepción" });
    expect(link).toHaveAttribute("href", "/m/cn/nueva");
    expect(link.style.height).toBe("56px");
    expect(link.style.textDecoration).toBe("none");
    expect(container.querySelector("button")).toBeNull();
  });

  it("sin href sigue siendo un botón", () => {
    render(<BigButton label="Guardar" />);
    expect(screen.getByRole("button", { name: "Guardar" })).toBeInTheDocument();
  });
});
