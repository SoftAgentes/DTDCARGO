/**
 * SDD-0738 · clic en «Últimas actualizaciones» del menú del usuario:
 * abre el ProfileModal directamente en esa pestaña, con su panel ARIA.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { leerActualizaciones } from "@/lib/studio/actualizaciones/registro";

vi.mock("next/navigation", () => ({
  usePathname: () => "/studio/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/app/studio/(app)/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/app/studio/(app)/_actions/apariencia-actions", () => ({
  guardarAparienciaAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/app/studio/(app)/_actions/acciones-rapidas-actions", () => ({
  guardarAccionesRapidasAction: vi.fn(async () => ({ ok: true })),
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
vi.mock("@/app/studio/_components/wiring/GlobalSearchModal", () => ({
  GlobalSearchModal: () => null,
}));
vi.mock("@/app/studio/(app)/_components/NotificationBell", () => ({
  NotificationBell: () => null,
}));
vi.mock("@/app/studio/_components/acciones-rapidas/AccionesRapidasMenu", () => ({
  AccionesRapidasMenu: () => null,
}));
vi.mock("../ShortcutsModal", () => ({ ShortcutsModal: () => null }));
vi.mock("../GenerateBLModal", () => ({ GenerateBLModal: () => null }));
vi.mock("../OAuthFlowModal", () => ({ OAuthFlowModal: () => null }));
vi.mock("../../bug-reporter/BugReportModal", () => ({ BugReportModal: () => null }));

import { StudioTopbar } from "@/app/studio/(app)/_components/StudioTopbar";
import { ToastProvider } from "../../ui/ToastProvider";
import { WiringProvider } from "../WiringProvider";

afterEach(cleanup);

const profileInitial = {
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
  actualizaciones: leerActualizaciones(),
};

function pintar() {
  return render(
    <ToastProvider>
      <WiringProvider profileInitial={profileInitial} buildSha={null}>
        <StudioTopbar
          userEmail="ana@example.test"
          displayName="Ana Prueba"
          roleLabel="Administrador"
          userId="u-ficticio"
          initialNotifications={[]}
        />
      </WiringProvider>
    </ToastProvider>,
  );
}

describe("menú del usuario · Últimas actualizaciones", () => {
  it("al hacer clic abre Mi perfil en la pestaña correcta con su tabpanel", () => {
    pintar();
    fireEvent.click(screen.getByRole("button", { name: "Menú de usuario" }));
    const menu = screen.getByRole("dialog", { name: "Menú de usuario" });
    fireEvent.click(
      within(menu).getByRole("button", { name: "Últimas actualizaciones" }),
    );

    const perfil = screen.getByRole("dialog", { name: "Mi perfil" });
    const pestana = within(perfil).getByRole("tab", {
      name: "Últimas actualizaciones",
    });
    expect(pestana.getAttribute("aria-selected")).toBe("true");
    expect(pestana.getAttribute("aria-controls")).toBeTruthy();

    const panel = within(perfil).getByRole("tabpanel", {
      name: "Últimas actualizaciones",
    });
    expect(panel.getAttribute("id")).toBe(pestana.getAttribute("aria-controls"));
    expect(panel.getAttribute("aria-labelledby")).toBe(pestana.getAttribute("id"));
    // Con más de una versión en el día la UI muestra la versión en la cabecera
    // del día y en cada cambio: se comprueba la versión dentro de la fila real
    // de cada cambio, no un texto global ambiguo.
    const cambioReportes = within(panel)
      .getByText("Módulo Reportes Fase 1: P&L por contenedor y Aging CxC/CxP")
      .closest("li");
    expect(cambioReportes).not.toBeNull();
    expect(within(cambioReportes!).getByText("v2026.12.22.3")).toBeTruthy();
    const cambioTracking = within(panel)
      .getByText("Rótulo del contenedor en Tracking")
      .closest("li");
    expect(cambioTracking).not.toBeNull();
    expect(within(cambioTracking!).getByText("v2026.12.22.2")).toBeTruthy();
    const cambioPerfil = within(panel)
      .getByText("Últimas actualizaciones en tu perfil")
      .closest("li");
    expect(cambioPerfil).not.toBeNull();
    expect(within(cambioPerfil!).getByText("v2026.12.22.1")).toBeTruthy();
    const cambioPrecio = within(panel)
      .getByText("Precio ajustado siempre visible")
      .closest("li");
    expect(cambioPrecio).not.toBeNull();
    expect(within(cambioPrecio!).getByText("v2026.12.22.4")).toBeTruthy();
    const cambioGastos = within(panel)
      .getByText("Gastos con CxP y cuentas de salida")
      .closest("li");
    expect(cambioGastos).not.toBeNull();
    expect(within(cambioGastos!).getByText("v2026.12.22.5")).toBeTruthy();
    const filasHoy: Array<[string, string, string, string | null]> = [
      ["Sistema visual compartido de Studio", "v2026.12.23.1", "#940", null],
      ["Mi perfil y atajos más cómodos en móvil", "v2026.12.23.1", "#940", null],
      ["Administración y Ajustes con la cabecera compartida", "v2026.12.23.1", "#940", "/studio/admin"],
      ["CRM sin desborde horizontal en móvil", "v2026.12.23.1", "#940", "/studio/crm"],
      ["Almacén VE con tabla y KPIs adaptables", "v2026.12.23.1", "#940", "/studio/ve"],
      ["Campanita de notificaciones completa en móvil", "v2026.12.23.1", "#940", null],
      ["Bandeja sin desborde horizontal en móvil", "v2026.12.23.1", "#940", "/studio/bandeja"],
      ["Auditoría visual de web pública y móvil", "v2026.12.23.2", "#939", null],
      ["Auditoría visual de operaciones de Studio", "v2026.12.23.3", "#941", null],
      ["Auditoría visual y de accesibilidad de finanzas en Studio", "v2026.12.23.4", "#942", null],
      ["Portal del cliente con mejor accesibilidad visual", "v2026.12.23.5", "#943", null],
      ["Accesibilidad visual y resiliencia de la app móvil", "v2026.12.23.6", "#944", null],
      ["Aviso compartido sin desborde en pantallas estrechas", "v2026.12.23.7", "#945", null],
      ["Estados financieros base estilo QuickBooks en Reportes", "v2026.12.23.8", "#946", "/studio/reportes?cat=mod&rep=estado-resultados"],
      ["Compras por proveedor y por producto en Reportes", "v2026.12.23.13", "#951", "/studio/reportes?cat=mod&rep=compras-proveedor"],
      ["Saldos por cliente y por proveedor en Reportes", "v2026.12.23.14", "#953", "/studio/reportes?cat=mod&rep=saldos-cliente"],
      ["Presupuesto vs real por cuenta y mes en Reportes", "v2026.12.23.15", "#952", "/studio/reportes?cat=mod&rep=presupuesto-vs-real"],
      ["Reporte de conciliación bancaria en Reportes", "v2026.12.23.16", "#954", "/studio/reportes?cat=mod&rep=conciliacion-bancaria"],
      ["Unificación de superficies de reportes financieros en el Módulo Reportes", "v2026.12.23.17", "#956", "/studio/reportes?cat=mod&rep=estado-resultados"],
    ];
    for (const [titulo, version, prEsperada, enlace] of filasHoy) {
      const fila = within(panel).getByText(titulo).closest("li");
      expect(fila, titulo).not.toBeNull();
      expect(within(fila!).getByText(version)).toBeTruthy();
      expect(
        within(fila!).getByRole("link", { name: `Ver PR ${prEsperada}` }).getAttribute("href"),
        titulo,
      ).toBe(`https://github.com/SoftAgentes/DTDCARGO/pull/${prEsperada.slice(1)}`);
      if (enlace) {
        const enlaceStudio = within(fila!).getByRole("link", {
          name: /Abrir en el Studio:/,
        });
        expect(enlaceStudio.getAttribute("href"), titulo).toBe(enlace);
      } else {
        expect(
          within(fila!).queryByRole("link", { name: /Abrir en el Studio:/ }),
          titulo,
        ).toBeNull();
      }
    }
  });

  it("cada pestaña declara su panel y solo la activa queda en el orden de tabulación", () => {
    pintar();
    fireEvent.click(screen.getByRole("button", { name: "Menú de usuario" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Menú de usuario" })).getByRole(
        "button",
        { name: "Últimas actualizaciones" },
      ),
    );

    const perfil = screen.getByRole("dialog", { name: "Mi perfil" });
    const pestanas = within(perfil).getAllByRole("tab");
    expect(pestanas.map((p) => p.textContent)).toEqual([
      "Datos personales",
      "Contraseña",
      "Preferencias",
      "Últimas actualizaciones",
    ]);
    for (const p of pestanas) {
      expect(p.getAttribute("aria-controls")).toBeTruthy();
      expect(p.getAttribute("tabindex")).toBe(p.getAttribute("aria-selected") === "true" ? "0" : "-1");
    }
  });
});
