/**
 * SDD-0745 · D1 — cajón móvil del Portal.
 *
 * Cerrado no puede recibir foco ni anunciarse (`inert` + `aria-hidden`); al
 * abrir el botón de menú anuncia `aria-expanded`/`aria-controls`, el foco entra
 * en la navegación, el cajón se declara diálogo modal, Tab cicla dentro y
 * Escape lo cierra devolviendo el foco al botón que lo abrió. En escritorio la
 * barra siempre está disponible y nunca queda inerte.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/portal",
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("../actions", () => ({
  signOutAction: vi.fn(),
  markPortalAvisosSeenAction: vi.fn(async () => ({ ok: true })),
  setPortalVistaAction: vi.fn(async () => ({ ok: true })),
  markPortalGuiaVistaAction: vi.fn(async () => ({ ok: true })),
}));

const { PortalShell } = await import("./PortalShell");

/** Simula el breakpoint lg (1024px) que usa el CSS para mostrar el cajón. */
function setDesktop(desktop: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: desktop,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

const base = {
  name: "Cliente Demo",
  markbox: "DTD-9999",
  themed: true,
  theme: "light" as const,
  showClub: false,
  soporteLastReplyAt: null,
  profileComplete: true,
  sailing: null,
  sailingDaysToCutoff: null,
  avisos: [],
};

function visibleFocusables(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
  ).filter(
    (el) => !el.closest("[inert]") && !el.closest('[aria-hidden="true"]'),
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("SDD-0745 · cajón móvil del Portal", () => {
  beforeEach(() => setDesktop(false));

  it("cerrado en teléfono: inerte, oculto al lector y botón de menú lo anuncia", () => {
    render(<PortalShell {...base}>contenido</PortalShell>);
    const sidebar = document.getElementById("portal-sidebar");
    expect(sidebar).not.toBeNull();
    expect(sidebar).toHaveAttribute("inert");
    expect(sidebar).toHaveAttribute("aria-hidden", "true");
    expect(sidebar).not.toHaveAttribute("role");
    expect(sidebar).not.toHaveAttribute("aria-modal");

    const trigger = screen.getByRole("button", { name: "Abrir el menú del portal" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("aria-controls", "portal-sidebar");
    // El contenido del cajón queda fuera del árbol accesible.
    expect(screen.queryByRole("link", { name: "Inicio" })).not.toBeInTheDocument();
  });

  it("al abrir: aria-expanded, diálogo modal, foco en la navegación y Tab atrapado", async () => {
    render(<PortalShell {...base}>contenido</PortalShell>);
    const trigger = screen.getByRole("button", { name: "Abrir el menú del portal" });
    await userEvent.click(trigger);

    const sidebar = screen.getByRole("dialog", { name: "Navegación del portal" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(sidebar).not.toHaveAttribute("inert");
    expect(sidebar).not.toHaveAttribute("aria-hidden");
    expect(sidebar).toHaveAttribute("aria-modal", "true");

    // Foco inicial dentro de la navegación (enlace activo de la ruta).
    const nav = sidebar.querySelector("nav");
    expect(nav).not.toBeNull();
    await waitFor(() => expect(nav!.contains(document.activeElement)).toBe(true));
    expect(document.activeElement).toHaveAttribute("aria-current", "page");

    // Tab desde el último vuelve al primero; Shift+Tab desde el primero va al último.
    const focusables = visibleFocusables(sidebar);
    expect(focusables.length).toBeGreaterThan(2);
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("Escape cierra el cajón, devuelve el foco al menú y lo deja inerte", async () => {
    render(<PortalShell {...base}>contenido</PortalShell>);
    const trigger = screen.getByRole("button", { name: "Abrir el menú del portal" });
    await userEvent.click(trigger);
    const sidebar = document.getElementById("portal-sidebar")!;
    await waitFor(() => expect(sidebar.contains(document.activeElement)).toBe(true));

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(sidebar).toHaveAttribute("inert"));
    expect(sidebar).toHaveAttribute("aria-hidden", "true");
    expect(sidebar).not.toHaveAttribute("role");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

describe("SDD-0745 · barra lateral en escritorio", () => {
  beforeEach(() => setDesktop(true));

  it("siempre accesible: sin inert, sin aria-hidden y sin role dialog", () => {
    render(<PortalShell {...base}>contenido</PortalShell>);
    const sidebar = document.getElementById("portal-sidebar");
    expect(sidebar).not.toBeNull();
    expect(sidebar).not.toHaveAttribute("inert");
    expect(sidebar).not.toHaveAttribute("aria-hidden");
    expect(sidebar).not.toHaveAttribute("role");
    const trigger = screen.getByRole("button", { name: "Abrir el menú del portal" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    // Los controles que solo existen en teléfono quedan inertes en escritorio.
    const closeMobile = sidebar!.querySelector<HTMLButtonElement>('button[aria-label="Cerrar el menú"]');
    expect(closeMobile).toHaveAttribute("inert");
    expect(sidebar!.querySelector<HTMLButtonElement>('button[title="Colapsar la barra"]')).not.toHaveAttribute("inert");
  });
});
