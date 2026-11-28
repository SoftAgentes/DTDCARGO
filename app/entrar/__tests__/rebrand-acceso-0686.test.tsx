import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ENTRAR_WHATSAPP } from "@/lib/portal/entrar-resultado";
import { buildWhatsAppLink } from "@/lib/design-tokens";

vi.mock("../actions", () => ({ requestMagicLink: vi.fn(async () => ({})) }));
vi.mock("@/app/portal/actions", () => ({ signOutAction: vi.fn(async () => {}) }));
import { EntrarForm, ResultadoEntrar } from "../EntrarForm";

afterEach(cleanup);

describe("SDD-0686 · acceso público sin alterar su contrato", () => {
  it("conserva el correo precargado, su etiqueta y nombre, sin contraseña", () => {
    const { container } = render(<EntrarForm notice={null} authedNotBound={false} prefillEmail="demo@example.invalid" />);
    const input = container.querySelector<HTMLInputElement>('input[name="email"]')!;
    expect(input.value).toBe("demo@example.invalid");
    expect(screen.getByRole("textbox", { name: "Correo" })).toBe(input);
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(screen.getByRole("link", { name: /crear mi cuenta/i })).toHaveAttribute("href", "/registro");
  });

  it("el reintento ocupado conserva foco y evita otro envío por clic", () => {
    const otroCorreo = vi.fn();
    render(<ResultadoEntrar resultado="enlace" email="demo@example.invalid" requests={2} action={vi.fn()} pending onOtroCorreo={otroCorreo} />);
    const retry = screen.getByRole("button", { name: "Pidiendo…" });
    expect(retry).toHaveAttribute("aria-disabled", "true");
    expect(retry).toHaveAttribute("aria-busy", "true");
    expect(retry).not.toBeDisabled();
    expect(fireEvent.click(retry)).toBe(false);
    expect(screen.getByRole("status")).toHaveTextContent("Te enviamos 2 enlaces. Usa el último que te llegue.");
    fireEvent.click(screen.getByRole("button", { name: "Probar con otro correo" }));
    expect(otroCorreo).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "escríbenos por WhatsApp" })).toHaveAttribute("href", buildWhatsAppLink(ENTRAR_WHATSAPP.enlace));
  });

  it("inventario cerrado: no queda vino funcional y la identidad del marco permanece", () => {
    const form = readFileSync(join(process.cwd(), "app/entrar/EntrarForm.tsx"), "utf8");
    expect(form).not.toMatch(/wine|#7f0f1a|#c2747f/i);
    const page = readFileSync(join(process.cwd(), "app/entrar/[code]/page.tsx"), "utf8");
    expect(page).toContain('color: "var(--color-wine-text)"');
    expect(page).toContain("DTD Cargo · Portal del cliente");
  });
});
