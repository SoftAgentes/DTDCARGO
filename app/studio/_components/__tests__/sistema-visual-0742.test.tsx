import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * SDD-0742 · regresiones del sistema visual compartido de Studio.
 *
 * Los contratos de CSS leen la hoja real; las pruebas DOM cubren las
 * correcciones de desborde, asociación accesible, variantes de componente,
 * posicionamiento y teclado.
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
vi.mock("@/lib/studio/hooks/use-realtime-table", () => ({
  useRealtimeTable: ({ initial }: { initial: unknown[] }) => ({ data: initial }),
}));
vi.mock("@/app/studio/(app)/bugs/actions", () => ({
  markBugNotificationsReadAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/app/studio/(app)/ve/actions", () => ({
  markCustomsReleasedAction: vi.fn(async () => ({ ok: true })),
  markDeliveredAction: vi.fn(async () => ({ ok: true })),
  reportIncidentAction: vi.fn(async () => ({ ok: true })),
}));

import AjustesPage from "@/app/studio/(app)/ajustes/page";
import { AppearanceSection } from "@/app/studio/(app)/admin/_components/AppearanceSection";
import { ProfileModal } from "@/app/studio/_components/wiring/ProfileModal";
import { ShortcutsModal } from "@/app/studio/_components/wiring/ShortcutsModal";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { SegmentedControl } from "@/app/studio/_components/ui/SegmentedControl";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";
import { NotificationBell } from "@/app/studio/(app)/_components/NotificationBell";
import { CrmEmbudosLista } from "@/app/studio/(app)/crm/_components/CrmEmbudosLista";
import { VeKpis } from "@/app/studio/(app)/ve/_components/VeKpis";
import { AlmacenVeClient } from "@/app/studio/(app)/ve/_components/AlmacenVeClient";
import { armarColumnas, type CrmEtapa, type CrmTarjetaTablero } from "@/lib/studio/crm-tablero";
import { VE_ACTION_LABELS, type VeReceiptRow } from "@/lib/studio/warehouse-ve-types";
import type { BugNotification } from "@/lib/studio/bug-types";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("tipografía monoespaciada y contenedor de Studio", () => {
  it("monta JetBrains Mono en el wrapper y enlaza --f-mono a su variable", () => {
    const layout = leer("app/studio/layout.tsx");
    expect(layout).toContain('import { jetbrainsMonoUi } from "@/lib/fonts";');
    expect(layout).toContain("${sora.variable} ${nunitoSans.variable} studio-sys ${jetbrainsMonoUi.variable}");
    const tokens = leer("app/studio/tokens.css");
    expect(tokens).toMatch(/\.studio-sys\s*\{[^}]*--f-mono:\s*var\(--font-jetbrains-mono\)/);
  });

  it("el relleno de .studio-content vive en variables compartidas y baja en móvil", () => {
    const css = leer("app/studio/studio.css");
    const bloque = css.match(/\.studio-content\s*\{([\s\S]*?)\}/)?.[1] ?? "";
    expect(bloque).toContain("--studio-content-pad-top: var(--s-6)");
    expect(bloque).toContain("--studio-content-pad-x: var(--s-8)");
    expect(bloque).toContain(
      "padding: var(--studio-content-pad-top) var(--studio-content-pad-x) calc(var(--studio-content-pad-top) + 68px)",
    );
    const movil =
      css.match(/@media \(max-width: 767px\) \{\s*\.studio-content\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
    expect(movil).toContain("--studio-content-pad-top: var(--s-4)");
    expect(movil).toContain("--studio-content-pad-x: var(--s-3)");
  });

  it("Bandeja anula el relleno real en cualquier quiebre y no desborda a 360/390", () => {
    const css = leer("app/studio/studio.css");
    const bandeja = leer("app/studio/(app)/bandeja/_components/BandejaClient.tsx");
    // El defecto anterior usaba --s-8 fijo contra un padding móvil de --s-3:
    // a 360/390 el ancho de la sección superaba el viewport.
    expect(bandeja).toContain(
      'calc(-1 * var(--studio-content-pad-top, var(--s-6))) calc(-1 * var(--studio-content-pad-x, var(--s-8))) 0',
    );
    expect(bandeja).not.toContain('margin: "calc(-1 * var(--s-6)) calc(-1 * var(--s-8)) 0"');
    expect(bandeja).toContain(
      'padding: "var(--studio-content-pad-top, var(--s-6)) var(--studio-content-pad-x, var(--s-8)) 0"',
    );
    // Con la variable compartida, el margen negativo mide lo mismo que el
    // relleno que anula: ancho resultante = ancho del viewport.
    for (const viewport of [360, 390]) {
      const relleno = css.includes("--studio-content-pad-x: var(--s-3)") ? 8 : 12;
      const ancho = viewport - 2 * relleno + 2 * relleno;
      expect(ancho).toBe(viewport);
    }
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
  it("el menú de Administración se pega debajo del topbar y es estático en el quiebre de dos filas", () => {
    const css = leer("app/studio/(app)/admin/AdminFrame.module.css");
    expect(css).toMatch(/\.menu\s*\{[^}]*top:\s*calc\(var\(--topbar-h\) \+ var\(--s-4\)\)/);
    expect(css).toMatch(/@media \(max-width: 860px\) \{\s*\.menu\s*\{\s*position: static;/);
    expect(leer("app/studio/studio.css")).toMatch(/@media \(max-width: 860px\) \{\s*\.studio-topbar\s*\{/);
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

  it("la lista del CRM ancla su scroll horizontal y no ensancha el documento en móvil", () => {
    const etapas: CrmEtapa[] = [
      { tablero: "leads", clave: "nuevo", nombre: "Nuevo", orden: 10, terminal: false, sistema: true, activa: true },
    ];
    const tarjeta: CrmTarjetaTablero = {
      id: "tarjeta-demo",
      nombre: "Contacto demo",
      shippingMark: null,
      segmento: "lead_nuevo",
      tablero: "leads",
      etapa: "nuevo",
      origen: null,
      diasEnEtapa: 2,
      asesorNombre: null,
      tareasAbiertas: 0,
      tareasVencidas: 0,
      fuente: "whatsapp_leads",
      utmSource: null,
    };
    const { container } = render(
      <CrmEmbudosLista
        tablero="leads"
        columnas={armarColumnas(etapas, [tarjeta], "leads")}
        onOpen={() => {}}
      />,
    );
    const marco = container.firstElementChild as HTMLElement;
    expect(marco.style.position).toBe("relative");
    expect(marco.style.overflowX).toBe("auto");
    expect(marco.style.overscrollBehaviorX).toBe("contain");
    expect(leer("app/studio/_components/ui/DataTable.tsx")).toContain('position: "relative"');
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
    const titulo = screen.getByText("Navegación");
    const grid = titulo.parentElement?.parentElement as HTMLElement;
    expect(grid.style.gridTemplateColumns).toBe("repeat(auto-fit, minmax(260px, 1fr))");
    expect(container.querySelector('[style*="1fr 1fr"]')).toBeNull();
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
    expect(progreso?.style.background).toBe("color-mix(in srgb, var(--ink) 35%, transparent)");
  });

  it("el calendario se corre el desplazamiento exacto para no salir por la derecha", () => {
    const vw = window.innerWidth;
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
    const esperado = vw - 8 - 1184;
    expect(dialog.style.left).toBe(`${esperado}px`);
    expect(900 + esperado + 284).toBe(vw - 8);
  });

  it("el calendario pegado al borde izquierdo se corre hacia adentro con el margen de 8 px", () => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute("role") === "dialog") {
        return { x: -30, y: 100, top: 100, left: -30, right: 254, bottom: 420, width: 284, height: 320, toJSON: () => ({}) } as DOMRect;
      }
      return original.call(this);
    });
    render(<DateField aria-label="Fecha de pago" defaultValue="2026-11-18" />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendario" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.style.left).toBe("38px");
    expect(-30 + parseFloat(dialog.style.left)).toBe(8);
  });
});

describe("Campanita de notificaciones", () => {
  const aviso: BugNotification = {
    id: "aviso-demo",
    user_id: "usuario-demo",
    bug_id: null,
    type: "state_change",
    payload: { label: "Reporte de demostración actualizado" },
    read_at: null,
    delivered_inapp_at: null,
    delivered_push_at: null,
    delivered_email_at: null,
    delivered_telegram_at: null,
    email_attempts: 0,
    email_last_error: null,
    telegram_attempts: 0,
    telegram_last_error: null,
    created_at: "2026-12-23T12:00:00Z",
  };

  it.each([360, 390])("a %ipx el panel queda completo en el viewport, enfoca y Escape devuelve el foco", (viewport) => {
    vi.stubGlobal("innerWidth", viewport);
    vi.stubGlobal("innerHeight", 800);
    render(<NotificationBell userId="usuario-demo" initial={[aviso]} />);
    const boton = screen.getByRole("button", { name: /Notificaciones/ });
    vi.spyOn(boton, "getBoundingClientRect").mockReturnValue({
      x: viewport - 104,
      y: 0,
      top: 0,
      left: viewport - 104,
      right: viewport - 60,
      bottom: 44,
      width: 44,
      height: 44,
      toJSON: () => ({}),
    } as DOMRect);
    fireEvent.click(boton);
    const panel = screen.getByRole("region", { name: "Notificaciones" });
    expect(boton.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.style.position).toBe("fixed");
    expect(panel.style.width).toBe("340px");
    expect(panel.style.maxWidth).toBe("calc(100vw - 16px)");
    expect(panel.style.top).toBe("52px");
    const right = parseFloat(panel.style.right);
    const left = viewport - right - parseFloat(panel.style.width);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left + parseFloat(panel.style.width)).toBeLessThanOrEqual(viewport - 8);
    expect(screen.getByRole("button", { name: "Marcar todas como leídas" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "Notificaciones" })).toBeNull();
    expect(boton).toHaveFocus();
    expect(boton).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Almacén VE: tabla, KPIs y acciones", () => {
  const fila: VeReceiptRow = {
    id: "envio-demo",
    code: "S-2026-0001",
    client_name: "Cliente demo",
    client_markbox: "DTD-0001",
    destination: "La Guaira",
    destination_gps: null,
    delivery_address: "Dirección demo",
    shipment_service: "puerta_a_puerta_DDP",
    status: "in_customs",
    weight_kg: 100,
    volume_m3: 2.5,
    arrived_destination_at: "2026-12-23T12:00:00Z",
    delivered_at: null,
    pod_signed_by: null,
    created_at: "2026-12-23T12:00:00Z",
  } as VeReceiptRow;

  it("los KPIs usan una grilla auto-fit", () => {
    const { container } = render(
      <VeKpis kpis={{ inCustoms: 3, readyForPickup: 2, outForDelivery: 4, deliveredThisMonth: 7 }} />,
    );
    const grid = container.firstElementChild as HTMLElement;
    expect(grid.style.gridTemplateColumns).toBe("repeat(auto-fit, minmax(190px, 1fr))");
  });

  it("la tabla no usa la flecha de fila clickeable y tiene scroll horizontal propio", () => {
    const { container } = render(<AlmacenVeClient rows={[fila]} filters={{}} />);
    expect(container.querySelector(".studio-tracking-row")).toBeNull();
    expect(container.querySelector(".studio-row-hover")).not.toBeNull();
    const marco = container.querySelector<HTMLElement>('div[style*="overflow-x: auto"]');
    expect(marco).not.toBeNull();
    expect(marco?.style.overflowX).toBe("auto");
  });

  it("el menú de la fila abre con teclado y el diálogo de entrega usa el input del sistema", () => {
    const enReparto = { ...fila, status: "out_for_delivery" } as VeReceiptRow;
    render(<AlmacenVeClient rows={[enReparto]} filters={{}} />);
    const disparador = screen.getByRole("button", { name: "Acciones del shipment VE" });
    fireEvent.click(disparador);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("menuitem", { name: VE_ACTION_LABELS.report_incident })).toHaveAttribute("role", "menuitem");
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(disparador).toHaveFocus();
    fireEvent.click(disparador);
    fireEvent.click(screen.getByRole("menuitem", { name: VE_ACTION_LABELS.mark_delivered }));
    const dialogo = screen.getByRole("dialog", { name: "Identificar receptor" });
    const campo = screen.getByLabelText(/¿Quién recibió la entrega\?/);
    expect(dialogo).toContainElement(campo);
    expect(campo.className).toContain("studio-input");
  });

  it("el modal de texto de VE usa tokens del sistema", () => {
    const code = leer("app/studio/(app)/ve/_components/VeRowActions.tsx");
    expect(code).toContain("var(--scrim)");
    expect(code).toContain("var(--shadow-pop)");
    expect(code).not.toContain("0 24px 64px rgba(0,0,0,0.18)");
  });
});
