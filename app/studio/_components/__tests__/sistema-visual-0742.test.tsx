import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * SDD-0742 · regresiones del sistema visual compartido de Studio.
 *
 * Los contratos de CSS leen la hoja real; las pruebas DOM cubren las
 * correcciones de desborde, asociación accesible y variantes del componente.
 */

vi.mock("next/navigation", () => ({
  usePathname: () => "/studio/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/app/studio/(app)/usuarios/actions", () => ({
  getMyDiscordUserIdAction: vi.fn(async () => ({ disponible: false, discordUserId: null })),
  saveMyDiscordUserIdAction: vi.fn(async () => ({ ok: true, discordUserId: null })),
  linkTelegramAccountAction: vi.fn(async () => ({ ok: false })),
  unlinkTelegramAccountAction: vi.fn(async () => ({ ok: false })),
  updateMyPreferencesAction: vi.fn(async () => ({})),
  updateMyProfileAction: vi.fn(async () => ({})),
}));
vi.mock("@/lib/db/client", () => ({
  createClient: vi.fn(() => {
    throw new Error("no se usa en esta prueba");
  }),
}));
vi.mock("@/app/studio/(app)/_actions/apariencia-actions", () => ({
  guardarAparienciaAction: vi.fn(async () => ({ ok: true })),
}));

import AjustesPage from "@/app/studio/(app)/ajustes/page";
import { AppearanceSection } from "@/app/studio/(app)/admin/_components/AppearanceSection";
import { ProfileModal } from "@/app/studio/_components/wiring/ProfileModal";
import { ShortcutsModal } from "@/app/studio/_components/wiring/ShortcutsModal";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { SegmentedControl } from "@/app/studio/_components/ui/SegmentedControl";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("tipografía monoespaciada y contenedor de Studio", () => {
  it("monta JetBrains Mono en el wrapper y enlaza --f-mono a su variable", () => {
    const layout = leer("app/studio/layout.tsx");
    expect(layout).toContain('import { jetbrainsMonoUi } from "@/lib/fonts";');
    expect(layout).toContain("${sora.variable} ${nunitoSans.variable} studio-sys ${jetbrainsMonoUi.variable}");
    const tokens = leer("app/studio/tokens.css");
    expect(tokens).toMatch(/\.studio-sys\s*\{[^}]*--f-mono:\s*var\(--font-jetbrains-mono\)/);
  });

  it("el contenido baja el padding horizontal en móvil sin perder el margen inferior del FAB", () => {
    const css = leer("app/studio/studio.css");
    const bloque = css.match(/\.studio-content\s*\{([\s\S]*?)\}/)?.[1] ?? "";
    expect(bloque).toContain("padding: var(--s-6) var(--s-8) calc(var(--s-6) + 68px)");
    expect(css).toMatch(/@media \(max-width: 767px\) \{\s*\.studio-content\s*\{[^}]*padding: var\(--s-4\) var\(--s-3\) calc\(var\(--s-4\) \+ 68px\)/);
  });

  it("la migaja reinicia el margin y padding nativos de la lista", () => {
    const css = leer("app/studio/_components/ui/Migas.module.css");
    const bloque = css.match(/\.lista\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(bloque).toContain("margin: 0");
    expect(bloque).toContain("padding: 0");
    const enlace = css.match(/\.enlace\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(enlace).toContain("min-height: 44px");
    expect(enlace).toContain("min-width: 44px");
  });
});

describe("administración, ajustes y CRM", () => {
  it("el menú de Administración se pega debajo del topbar", () => {
    const css = leer("app/studio/(app)/admin/AdminFrame.module.css");
    expect(css).toMatch(/\.menu\s*\{[^}]*top:\s*calc\(var\(--topbar-h\) \+ var\(--s-4\)\)/);
  });

  it("Apariencia usa tarjetas apilables y paleta auto-fit", () => {
    const { container } = render(
      <ToastProvider>
        <AppearanceSection />
      </ToastProvider>,
    );
    const cards = container.querySelectorAll(".studio-segmentado-cards");
    expect(cards.length).toBeGreaterThanOrEqual(2);
    const paleta = Array.from(container.querySelectorAll("div")).find((el) =>
      (el.getAttribute("style") ?? "").includes("auto-fit"),
    );
    expect(paleta).toBeTruthy();
  });

  it("Ajustes usa el encabezado y el botón compartidos", () => {
    render(<AjustesPage />);
    const h1 = screen.getByRole("heading", { level: 1, name: "Ajustes." });
    expect(h1.className).toContain("t-pantalla");
    const enlace = screen.getByRole("link", { name: /Ir a Administración/ });
    expect(enlace.className).toContain("studio-btn-primary");
  });

  it("las píldoras de segmentado envuelven en vez de desbordar", () => {
    render(
      <SegmentedControl
        variant="pills"
        ariaLabel="Segmento"
        value="a"
        onChange={() => {}}
        options={[
          { value: "a", label: "Clientes (12)" },
          { value: "b", label: "Leads (34)" },
          { value: "c", label: "Leads con código (5)" },
        ]}
      />,
    );
    const grupo = screen.getByRole("radiogroup", { name: "Segmento" });
    expect(grupo.style.flexWrap).toBe("wrap");
    expect(grupo.style.maxWidth).toBe("100%");
  });
});

describe("Mi perfil y atajos", () => {
  const initialData = {
    email: "ana@example.test",
    firstName: "Ana",
    lastName: "Prueba",
    phone: null,
    locale: "es-VE",
    timezone: "America/Caracas",
    operatingLat: null,
    operatingLng: null,
    telegramChatId: null,
    telegramUsername: null,
    telegramBotUsername: null,
  };

  it("las pestañas no suman margen al 100 % del modal", () => {
    render(<ProfileModal initialTab="profile" initialData={initialData} onClose={vi.fn()} />);
    const tablist = screen.getByRole("tablist", { name: "Secciones del perfil" });
    expect(tablist.style.maxWidth).toBe("calc(100% - 44px)");
  });

  it("el campo de contraseña asocia su error con aria-invalid y aria-describedby", () => {
    render(<ProfileModal initialTab="password" initialData={initialData} onClose={vi.fn()} />);
    const input = screen.getByLabelText("Nueva contraseña");
    fireEvent.change(input, { target: { value: "corta" } });
    expect(input).toHaveAttribute("aria-invalid", "true");
    const error = screen.getByText("Mínimo 12 caracteres.");
    expect(error.id).toBeTruthy();
    expect(input.getAttribute("aria-describedby")).toContain(error.id);
  });

  it("Preferencias asocia el label de Idioma y apila las coordenadas cuando no caben", () => {
    render(<ProfileModal initialTab="prefs" initialData={initialData} onClose={vi.fn()} />);
    expect(screen.getByLabelText("Idioma")).toBeInstanceOf(HTMLSelectElement);
    const lat = document.getElementById("pm-operating_lat");
    expect(lat).not.toBeNull();
    expect(lat?.parentElement?.parentElement?.style.gridTemplateColumns).toContain("auto-fit");
    const tituloGps = screen.getByText("HQ operativa (GPS)");
    expect(tituloGps.parentElement?.parentElement?.style.flexWrap).toBe("wrap");
  });

  it("los atajos usan una grilla auto-fit en vez de dos columnas fijas", () => {
    const { container } = render(<ShortcutsModal onClose={vi.fn()} />);
    expect(container.innerHTML).toContain("repeat(auto-fit, minmax(260px, 1fr))");
  });
});

describe("ConfirmDialog y DateField", () => {
  it("la confirmación usa sombra del sistema y progreso legible con --ink", () => {
    render(
      <ConfirmDialog
        open
        danger
        holdToConfirm
        title="Confirmar entrega"
        message="Acción irreversible."
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog.style.boxShadow).toBe("var(--shadow-pop)");
    const progreso = dialog.querySelector<HTMLElement>('button span[aria-hidden="true"]');
    expect(progreso?.style.background).toContain("color-mix(in srgb, var(--ink) 35%, transparent)");
  });

  it("el calendario se corre hacia adentro si el campo está cerca del borde derecho", () => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute("role") === "dialog") {
        const offset = Number.parseFloat(this.style.left) || 0;
        const left = 900 + offset;
        return { x: left, y: 100, top: 100, left, right: left + 284, bottom: 420, width: 284, height: 320, toJSON: () => ({}) } as DOMRect;
      }
      return original.call(this);
    });
    render(<DateField aria-label="Fecha de pago" defaultValue="2026-11-18" />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendario" }));
    act(() => {
      fireEvent(window, new Event("resize"));
    });
    const dialog = screen.getByRole("dialog");
    expect(parseFloat(dialog.style.left)).toBeLessThan(0);
  });
});

describe("Almacén VE: tabla, KPIs y acciones", () => {
  const leerVe = (archivo: string) => leer(`app/studio/(app)/ve/_components/${archivo}`);

  it("la tabla usa TableFrame con scroll horizontal en vez de recortar", () => {
    const code = leerVe("AlmacenVeClient.tsx");
    expect(code).toContain("<TableFrame");
    expect(code).toContain("minWidth: 1080");
    expect(code).not.toContain('className="studio-tracking-row"');
  });

  it("la lista del CRM ancla su scroll horizontal y no ensancha el documento en móvil", () => {
    const crm = leer("app/studio/(app)/crm/_components/CrmEmbudosLista.tsx");
    expect(crm).toMatch(/overflowX:\s*"auto"[\s\S]*position:\s*"relative"|position:\s*"relative"[\s\S]*overflowX:\s*"auto"/);
    expect(leer("app/studio/_components/ui/DataTable.tsx")).toContain('position: "relative"');
  });

  it("los KPIs se reparten con auto-fit", () => {
    expect(leerVe("VeKpis.tsx")).toContain("repeat(auto-fit, minmax(190px, 1fr))");
  });

  it("el menú de fila usa ActionMenu (portal y teclado) y el modal usa tokens", () => {
    const code = leerVe("VeRowActions.tsx");
    expect(code).toContain("<ActionMenu");
    expect(code).not.toContain('role="menu"');
    expect(code).toContain("var(--scrim)");
    expect(code).toContain("var(--shadow-pop)");
    expect(code).not.toContain("0 24px 64px rgba(0,0,0,0.18)");
  });
});
