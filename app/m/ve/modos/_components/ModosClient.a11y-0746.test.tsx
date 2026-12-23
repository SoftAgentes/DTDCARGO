/**
 * SDD-0746 · D2 + D10 — `/m/ve/modos`: la cabecera usa el gancho que oculta
 * el wordmark en móvil y el pie usa tinta clara con contraste AA.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ alt }: { alt?: string }) => (
    <span role="img" aria-label={alt ?? ""} />
  ),
}));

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

vi.mock("../actions", () => ({
  chooseModeAction: vi.fn(),
}));

import { ModosClient } from "./ModosClient";

afterEach(cleanup);

describe("SDD-0746 · ModosClient", () => {
  it("marca cabecera/marca para el colapso móvil y el pie con --ink-inv-soft", () => {
    const { container } = render(
      <ModosClient
        operario={{
          firstName: "Operario",
          displayName: "Operario Demo",
          roles: ["bodeguero", "camionero"],
        }}
        errorMsg={null}
      />,
    );

    const header = container.querySelector("header.m-modos-header");
    expect(header).not.toBeNull();
    expect(header?.querySelector(".m-modos-brand")).not.toBeNull();
    expect(header?.querySelector(".brandmark-wordmark")).not.toBeNull();
    expect(screen.getByText("Hola, Operario")).toBeInTheDocument();

    const footer = container.querySelector(".m-modos-footer");
    expect(footer).not.toBeNull();
    expect(footer?.getAttribute("style")).toContain("var(--ink-inv-soft)");
  });
});
