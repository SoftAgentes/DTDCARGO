/**
 * SDD-0746 · D3 + D9 — `/m/cn/recibir`: escáner en piel oscura, objetivos
 * táctiles de 44px y operación por teclado del selector de idioma.
 */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

vi.mock("@/app/m/_components/QrScanner", () => ({
  QrScanner: ({ surface, hint }: { surface?: string; hint?: string }) => (
    <div>
      <span data-testid="qr-surface">{surface ?? "light"}</span>
      <span>{hint}</span>
    </div>
  ),
}));

vi.mock("../actions", () => ({
  lookupForReceptionAction: vi.fn(),
  receivePrealertaAction: vi.fn(),
}));

import { RecibirClient } from "./RecibirClient";

afterEach(cleanup);

describe("SDD-0746 · RecibirClient · accesibilidad y táctil", () => {
  it("pasa surface=dark al escáner para que el texto se lea sobre navy", () => {
    render(<RecibirClient initialLang="es" />);
    expect(screen.getByTestId("qr-surface")).toHaveTextContent("dark");
  });

  it("el enlace 'Mi día' y los botones de idioma tienen objetivo de 44px", () => {
    render(<RecibirClient initialLang="es" />);

    const link = screen.getByRole("link", { name: /Mi día/ });
    expect(link.style.minHeight).toBe("44px");
    expect(link.style.minWidth).toBe("44px");

    const es = screen.getByRole("button", { name: "ES" });
    const cn = screen.getByRole("button", { name: "中文" });
    for (const boton of [es, cn]) {
      expect(boton.style.minWidth).toBe("44px");
      expect(boton.style.minHeight).toBe("44px");
    }
    expect(es).toHaveAttribute("aria-pressed", "true");
    expect(cn).toHaveAttribute("aria-pressed", "false");
  });

  it("se puede recorrer con Tab y cambiar el idioma con Enter", async () => {
    const user = userEvent.setup();
    render(<RecibirClient initialLang="es" />);

    const link = screen.getByRole("link", { name: /Mi día/ });
    const es = screen.getByRole("button", { name: "ES" });
    const cn = screen.getByRole("button", { name: "中文" });

    await user.tab();
    expect(link).toHaveFocus();
    await user.tab();
    expect(es).toHaveFocus();
    await user.tab();
    expect(cn).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(cn).toHaveAttribute("aria-pressed", "true");
    expect(es).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("group", { name: "语言" })).toBeInTheDocument();
  });
});
