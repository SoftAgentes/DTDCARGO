import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { agruparActualizaciones } from "@/lib/studio/actualizaciones/agrupar";
import { leerActualizaciones } from "@/lib/studio/actualizaciones/registro";
import type { DiaActualizaciones } from "@/lib/studio/actualizaciones/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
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

import { ProfileModal } from "../ProfileModal";
import { UltimasActualizaciones } from "../UltimasActualizaciones";

afterEach(cleanup);

const PR_URL = "https://github.com/SoftAgentes/DTDCARGO/pull/930";

function diasDeEjemplo(): ReturnType<typeof agruparActualizaciones> {
  const dias: DiaActualizaciones[] = [
    {
      fecha: "2026-12-22",
      versiones: [
        {
          version: "2026.12.22.1",
          fecha: "2026-12-22",
          cambios: [
            {
              titulo: "Últimas actualizaciones en tu perfil",
              descripcion: "Ves los cambios agrupados por día y por tipo.",
              tipo: "nueva-funcionalidad",
              modulo: "Mi perfil",
              enlace: "/studio/dashboard",
              pr: PR_URL,
            },
          ],
        },
      ],
    },
  ];
  return agruparActualizaciones(dias);
}

describe("vista Últimas actualizaciones", () => {
  it("muestra día, versión, tipo, módulo y enlaces a pantalla y PR", () => {
    render(<UltimasActualizaciones dias={diasDeEjemplo()} />);

    expect(
      screen.getByRole("heading", { level: 3, name: /22 de diciembre de 2026/i }),
    ).toBeTruthy();
    expect(screen.getByText("v2026.12.22.1")).toBeTruthy();
    expect(screen.getByText("Nueva funcionalidad")).toBeTruthy();
    expect(
      screen.getByText("Últimas actualizaciones en tu perfil"),
    ).toBeTruthy();
    expect(
      screen.getByText("Ves los cambios agrupados por día y por tipo."),
    ).toBeTruthy();
    expect(screen.getByText("Mi perfil")).toBeTruthy();

    const enlacePantalla = screen.getByRole("link", {
      name: "Abrir en el Studio: Mi perfil",
    });
    expect(enlacePantalla.getAttribute("href")).toBe("/studio/dashboard");

    const enlacePr = screen.getByRole("link", { name: "Ver PR #930" });
    expect(enlacePr.getAttribute("href")).toBe(PR_URL);
    expect(enlacePr.getAttribute("target")).toBe("_blank");
    expect(enlacePr.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("agrupa varios tipos y omite enlaces ausentes", () => {
    const [dia] = agruparActualizaciones([
      {
        fecha: "2026-12-22",
        versiones: [
          {
            version: "2026.12.22.2",
            fecha: "2026-12-22",
            cambios: [
              {
                titulo: "Corrige un cálculo",
                descripcion: "El total vuelve a cuadrar.",
                tipo: "correccion",
                modulo: "Reportes",
                enlace: null,
                pr: null,
              },
            ],
          },
          {
            version: "2026.12.22.1",
            fecha: "2026-12-22",
            cambios: [
              {
                titulo: "Mejora la búsqueda",
                descripcion: "Encuentra por Shipping Mark.",
                tipo: "mejora",
                modulo: "Clientes",
                enlace: null,
                pr: null,
              },
            ],
          },
        ],
      },
    ]);
    render(<UltimasActualizaciones dias={[dia]} />);
    expect(screen.getByText("Mejora")).toBeTruthy();
    expect(screen.getByText("Corrección")).toBeTruthy();
    expect(screen.getAllByText("v2026.12.22.2").length).toBeGreaterThan(0);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("muestra un mensaje claro cuando no hay actualizaciones", () => {
    render(<UltimasActualizaciones dias={[]} />);
    expect(screen.getByText("Todavía no hay actualizaciones registradas.")).toBeTruthy();
  });
});

describe("sección en Mi perfil", () => {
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

  it("abre la pestaña Últimas actualizaciones con los datos reales del repo", () => {
    render(
      <ProfileModal
        initialTab="profile"
        initialData={{ ...initialData, actualizaciones: leerActualizaciones() }}
        onClose={vi.fn()}
      />,
    );

    const pestana = screen.getByRole("tab", { name: "Últimas actualizaciones" });
    expect(pestana.getAttribute("aria-selected")).toBe("false");
    expect(pestana.getAttribute("aria-controls")).toBeTruthy();
    fireEvent.click(pestana);
    expect(pestana.getAttribute("aria-selected")).toBe("true");
    const panel = screen.getByRole("tabpanel", {
      name: "Últimas actualizaciones",
    });
    expect(panel.getAttribute("aria-labelledby")).toBe(pestana.getAttribute("id"));
    const cambioPerfil = within(panel)
      .getByText("Últimas actualizaciones en tu perfil")
      .closest("li");
    expect(cambioPerfil).not.toBeNull();
    expect(within(cambioPerfil!).getByText("v2026.12.22.1")).toBeTruthy();
    const cambioTracking = within(panel)
      .getByText("Rótulo del contenedor en Tracking")
      .closest("li");
    expect(cambioTracking).not.toBeNull();
    expect(within(cambioTracking!).getByText("v2026.12.22.2")).toBeTruthy();
    const cambioReportes = within(panel)
      .getByText("Módulo Reportes Fase 1: P&L por contenedor y Aging CxC/CxP")
      .closest("li");
    expect(cambioReportes).not.toBeNull();
    expect(within(cambioReportes!).getByText("v2026.12.22.3")).toBeTruthy();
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
    const cambioStudio = within(panel)
      .getByText("Sistema visual compartido de Studio")
      .closest("li");
    expect(cambioStudio).not.toBeNull();
    expect(within(cambioStudio!).getByText("v2026.12.23.1")).toBeTruthy();
    const cambioPublica = within(panel)
      .getByText("Auditoría visual de web pública y móvil")
      .closest("li");
    expect(cambioPublica).not.toBeNull();
    expect(within(cambioPublica!).getByText("v2026.12.23.2")).toBeTruthy();
    const cambioOperaciones = within(panel)
      .getByText("Auditoría visual de operaciones de Studio")
      .closest("li");
    expect(cambioOperaciones).not.toBeNull();
    expect(within(cambioOperaciones!).getByText("v2026.12.23.3")).toBeTruthy();
    const cambioFinanzas = within(panel)
      .getByText("Auditoría visual y de accesibilidad de finanzas en Studio")
      .closest("li");
    expect(cambioFinanzas).not.toBeNull();
    expect(within(cambioFinanzas!).getByText("v2026.12.23.4")).toBeTruthy();
    const cambioPortal = within(panel)
      .getByText("Portal del cliente con mejor accesibilidad visual")
      .closest("li");
    expect(cambioPortal).not.toBeNull();
    expect(within(cambioPortal!).getByText("v2026.12.23.5")).toBeTruthy();

    const diaHoy = within(panel)
      .getByRole("heading", { level: 3, name: /23 de diciembre de 2026/i })
      .closest("section");
    expect(diaHoy).not.toBeNull();
    const cabeceraHoy = diaHoy!.querySelector("header");
    expect(cabeceraHoy).not.toBeNull();
    expect(within(cabeceraHoy!).getByText("v2026.12.23.1")).toBeTruthy();
    expect(within(cabeceraHoy!).getByText("v2026.12.23.2")).toBeTruthy();
    expect(within(cabeceraHoy!).getByText("v2026.12.23.3")).toBeTruthy();
    expect(within(cabeceraHoy!).getByText("v2026.12.23.4")).toBeTruthy();
    expect(within(cabeceraHoy!).getByText("v2026.12.23.5")).toBeTruthy();
    const filasHoy: Array<[string, string, string | null, string]> = [
      ["Sistema visual compartido de Studio", "v2026.12.23.1", null, "#940"],
      ["Mi perfil y atajos más cómodos en móvil", "v2026.12.23.1", null, "#940"],
      ["Administración y Ajustes con la cabecera compartida", "v2026.12.23.1", "/studio/admin", "#940"],
      ["CRM sin desborde horizontal en móvil", "v2026.12.23.1", "/studio/crm", "#940"],
      ["Almacén VE con tabla y KPIs adaptables", "v2026.12.23.1", "/studio/ve", "#940"],
      ["Campanita de notificaciones completa en móvil", "v2026.12.23.1", null, "#940"],
      ["Bandeja sin desborde horizontal en móvil", "v2026.12.23.1", "/studio/bandeja", "#940"],
      ["Auditoría visual de web pública y móvil", "v2026.12.23.2", null, "#939"],
      ["Auditoría visual de operaciones de Studio", "v2026.12.23.3", null, "#941"],
      ["Auditoría visual y de accesibilidad de finanzas en Studio", "v2026.12.23.4", null, "#942"],
      ["Portal del cliente con mejor accesibilidad visual", "v2026.12.23.5", null, "#943"],
    ];
    for (const [titulo, version, enlace, prEsperada] of filasHoy) {
      const fila = within(diaHoy!).getByText(titulo).closest("li");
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

  it("arranca directo en la pestaña cuando se abre desde el menú", () => {
    render(
      <ProfileModal
        initialTab="updates"
        initialData={{ ...initialData, actualizaciones: diasDeEjemplo() }}
        onClose={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("tab", { name: "Últimas actualizaciones" }).getAttribute(
        "aria-selected",
      ),
    ).toBe("true");
    expect(screen.getByText("Últimas actualizaciones en tu perfil")).toBeTruthy();
  });
});
