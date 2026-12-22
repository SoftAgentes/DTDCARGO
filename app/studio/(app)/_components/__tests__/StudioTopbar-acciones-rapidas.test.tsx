/**
 * SDD-0735 · integración del menú + en el topbar del Studio.
 */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ACCIONES_RAPIDAS, PANTALLAS_FAVORITAS } from "@/lib/studio/acciones-rapidas/catalogo";

vi.mock("next/navigation", () => ({
  usePathname: () => "/studio/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("../../actions", () => ({ signOut: vi.fn() }));
vi.mock("../../../_components/wiring/WiringProvider", () => ({
  useDTDWiring: () => ({ openProfileModal: vi.fn(), openShortcutsModal: vi.fn(), openBugReport: vi.fn() }),
}));
vi.mock("../../../_components/wiring/GlobalSearchModal", () => ({ GlobalSearchModal: () => null }));
vi.mock("../NotificationBell", () => ({ NotificationBell: () => <button type="button">Notificaciones</button> }));
vi.mock("../../_actions/apariencia-actions", () => ({ guardarAparienciaAction: vi.fn() }));
vi.mock("../../_actions/acciones-rapidas-actions", () => ({
  guardarAccionesRapidasAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/components/BrandMark", () => ({ BrandMark: () => <span aria-hidden="true">DTD</span> }));

import { StudioTopbar } from "../StudioTopbar";
import { ToastProvider } from "../../../_components/ui/ToastProvider";

const CONFIG = {
  acciones: ACCIONES_RAPIDAS.filter((a) => a.id === "cliente-nuevo" || a.id === "recepcion-cn"),
  favoritos: PANTALLAS_FAVORITAS.filter((f) => f.id === "estimados"),
  porDefecto: ["cliente-nuevo", "recepcion-cn"],
  preferenciasIniciales: null,
};

afterEach(cleanup);

describe("StudioTopbar · botón + de acciones rápidas (SDD-0735)", () => {
  it("pinta el botón en el header y abre el menú con lo que el servidor filtró", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <StudioTopbar
          userEmail="ficticio@example.test"
          userId="usuario-ficticio"
          initialNotifications={[]}
          accionesRapidas={CONFIG}
        />
      </ToastProvider>,
    );
    const trigger = screen.getByRole("button", { name: "Acciones rápidas" });
    expect(trigger.closest("header")).not.toBeNull();
    await user.click(trigger);
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    expect(menu).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Cliente nuevo" })).toHaveAttribute(
      "href",
      "/studio/clientes?nuevo=1",
    );
    expect(screen.queryByRole("menuitem", { name: "Nuevo gasto" })).toBeNull();
  });

  it("sin acciones disponibles no pinta el botón (compatibilidad con props limitadas)", () => {
    render(
      <ToastProvider>
        <StudioTopbar
          userEmail="ficticio@example.test"
          userId="usuario-ficticio"
          initialNotifications={[]}
          accionesRapidas={{ acciones: [], favoritos: [], porDefecto: [], preferenciasIniciales: null }}
        />
      </ToastProvider>,
    );
    expect(screen.queryByRole("button", { name: "Acciones rápidas" })).toBeNull();
  });
});
