/**
 * SDD-0708 §9 · menú «Secciones» del marco de Administración.
 *
 * jsdom no carga el CSS ni implementa `ResizeObserver`: aquí se mide el
 * contrato accesible del botón (abre, cierra solo y devuelve el foco) y que el
 * menú muestre exactamente el catálogo real de `groupedAdminSections`.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminSectionHref, groupedAdminSections } from "../admin-sections";

let pathname = "/studio/admin";
let search = "";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

const { AdminNav } = await import("../AdminNav");

class ResizeObserverDePrueba {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const original = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");

function quitarResizeObserver() {
  Reflect.deleteProperty(globalThis, "ResizeObserver");
}

beforeEach(() => {
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: ResizeObserverDePrueba,
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  cleanup();
  pathname = "/studio/admin";
  search = "";
});

afterAll(() => {
  if (original) Object.defineProperty(globalThis, "ResizeObserver", original);
  else quitarResizeObserver();
});

function boton() {
  return screen.getByRole("button", { name: "Secciones" });
}

function menu() {
  return screen.getByRole("navigation", { name: "Secciones de Administración" });
}

describe("AdminNav · SDD-0708 §9", () => {
  it("arranca cerrado y aria-controls apunta al nav", () => {
    render(<AdminNav isSuperadmin={false} />);
    expect(boton()).toHaveAttribute("aria-expanded", "false");
    const id = menu().getAttribute("id");
    expect(id).toBeTruthy();
    expect(boton()).toHaveAttribute("aria-controls", id!);
  });

  it("el clic alterna aria-expanded y data-open", () => {
    render(<AdminNav isSuperadmin={false} />);
    const contenedor = boton().parentElement!;
    expect(contenedor).toHaveAttribute("data-open", "false");
    fireEvent.click(boton());
    expect(boton()).toHaveAttribute("aria-expanded", "true");
    expect(contenedor).toHaveAttribute("data-open", "true");
    fireEvent.click(boton());
    expect(boton()).toHaveAttribute("aria-expanded", "false");
    expect(contenedor).toHaveAttribute("data-open", "false");
  });

  it("Escape con el menú abierto lo cierra y devuelve el foco al botón", () => {
    render(<AdminNav isSuperadmin={false} />);
    fireEvent.click(boton());
    const enlace = within(menu()).getAllByRole("link")[0];
    enlace.focus();
    expect(enlace).toHaveFocus();
    fireEvent.keyDown(enlace, { key: "Escape" });
    expect(boton()).toHaveAttribute("aria-expanded", "false");
    expect(boton()).toHaveFocus();
  });

  it("Escape desde el propio botón también cierra", () => {
    render(<AdminNav isSuperadmin={false} />);
    boton().focus();
    fireEvent.click(boton());
    fireEvent.keyDown(boton(), { key: "Escape" });
    expect(boton()).toHaveAttribute("aria-expanded", "false");
    expect(boton()).toHaveFocus();
  });

  it("al cambiar de sección se cierra solo", () => {
    const { rerender } = render(<AdminNav isSuperadmin={false} />);
    fireEvent.click(boton());
    expect(boton()).toHaveAttribute("aria-expanded", "true");
    search = "section=rates";
    rerender(<AdminNav isSuperadmin={false} />);
    expect(boton()).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(boton());
    expect(boton()).toHaveAttribute("aria-expanded", "true");
    pathname = "/studio/admin/rutas";
    search = "";
    rerender(<AdminNav isSuperadmin={false} />);
    expect(boton()).toHaveAttribute("aria-expanded", "false");
  });

  it("abrir en A, ir a B y volver a A no reabre el menú", () => {
    const { rerender } = render(<AdminNav isSuperadmin={false} />);
    fireEvent.click(boton());
    expect(boton()).toHaveAttribute("aria-expanded", "true");
    search = "section=rates";
    rerender(<AdminNav isSuperadmin={false} />);
    expect(boton()).toHaveAttribute("aria-expanded", "false");
    search = "";
    rerender(<AdminNav isSuperadmin={false} />);
    expect(boton()).toHaveAttribute("aria-expanded", "false");
  });

  it("un clic en el enlace de la sección activa cierra el menú", () => {
    render(<AdminNav isSuperadmin={false} />);
    fireEvent.click(boton());
    expect(boton()).toHaveAttribute("aria-expanded", "true");
    const activo = within(menu()).getAllByRole("link").find((a) => a.getAttribute("aria-current") === "page");
    expect(activo).toBeDefined();
    fireEvent.click(activo!);
    expect(boton()).toHaveAttribute("aria-expanded", "false");
  });

  it("un clic fuera del menú lo cierra; uno dentro no", () => {
    render(<AdminNav isSuperadmin={false} />);
    fireEvent.click(boton());
    fireEvent.mouseDown(menu());
    expect(boton()).toHaveAttribute("aria-expanded", "true");
    fireEvent.mouseDown(document.body);
    expect(boton()).toHaveAttribute("aria-expanded", "false");
  });

  it("sin ResizeObserver no lanza", () => {
    quitarResizeObserver();
    expect(typeof globalThis.ResizeObserver).toBe("undefined");
    expect(() => render(<AdminNav isSuperadmin={false} />)).not.toThrow();
    expect(boton()).toHaveAttribute("aria-expanded", "false");
  });

  it.each([true, false])("con isSuperadmin=%s muestra exactamente groupedAdminSections", (superadmin) => {
    render(<AdminNav isSuperadmin={superadmin} />);
    const esperadas = groupedAdminSections(superadmin).flatMap(({ items }) => items);
    const enlaces = within(menu()).getAllByRole("link");
    expect(enlaces.map((a) => a.getAttribute("href"))).toEqual(esperadas.map(adminSectionHref));
    expect(enlaces.map((a) => a.getAttribute("aria-label") ?? a.textContent)).toEqual(
      esperadas.map((s) => (s.external ? `${s.label} (abre otro módulo del Studio)` : s.label)),
    );
    for (const s of esperadas) {
      const nombre = s.external ? `${s.label} (abre otro módulo del Studio)` : s.label;
      expect(within(menu()).getByRole("link", { name: nombre })).toHaveAttribute("href", adminSectionHref(s));
    }
    for (const { group } of groupedAdminSections(superadmin)) {
      expect(within(menu()).getByText(group)).toBeInTheDocument();
    }
  });
});
