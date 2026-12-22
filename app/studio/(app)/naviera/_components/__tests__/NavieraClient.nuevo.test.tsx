/**
 * SDD-0735 · deep link ?nuevo=1 en Naviera: abre «Nuevo contenedor» al entrar,
 * se sincroniza con navegación cliente/atrás-adelante y limpia la query al cerrar.
 */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), show: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push, refresh: nav.refresh }),
  useSearchParams: () => nav.params,
}));
vi.mock("../../actions", () => ({
  changeConsolidationStatus: vi.fn(),
  closeConsolidation: vi.fn(),
  setConsolidationContainerNo: vi.fn(),
  refreshTracking: vi.fn(),
  authorizeConsolidation: vi.fn(),
  rejectConsolidation: vi.fn(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => nav.toast,
}));
vi.mock("../ContainerIsoView", () => ({ ContainerIsoView: () => null }));
vi.mock("../PlanCargaCard", () => ({ PlanCargaCard: () => null }));
vi.mock("../ConsolidationDrawer", () => ({
  ConsolidationDrawer: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="consolidation-drawer">
      <button type="button" onClick={onClose}>
        cerrar-consolidado
      </button>
    </div>
  ),
}));

import { NavieraClient } from "../NavieraClient";

const vista = () => (
  <NavieraClient
    sailings={[]}
    bookings={[]}
    consolidations={[]}
    looseCargo={[]}
    carriers={[]}
    ports={[]}
    containerTypes={[]}
    kpis={{ consolidating: 0, looseCbm: 0, looseCount: 0, openSailings: 0 }}
  />
);

beforeEach(() => {
  nav.params = new URLSearchParams();
  nav.replace.mockClear();
  nav.push.mockClear();
  nav.refresh.mockClear();
});
afterEach(cleanup);

describe("NavieraClient · deep link ?nuevo=1", () => {
  it("abre con ?nuevo=1 y sincroniza al quitarlo/ponerlo por navegación cliente", () => {
    nav.params = new URLSearchParams("nuevo=1");
    const { rerender } = render(vista());
    expect(screen.getByTestId("consolidation-drawer")).toBeInTheDocument();

    nav.params = new URLSearchParams("");
    rerender(vista());
    expect(screen.queryByTestId("consolidation-drawer")).toBeNull();

    nav.params = new URLSearchParams("nuevo=1");
    rerender(vista());
    expect(screen.getByTestId("consolidation-drawer")).toBeInTheDocument();
  });

  it("al cerrar el drawer limpia ?nuevo y conserva los demás parámetros", async () => {
    nav.params = new URLSearchParams("nuevo=1&foo=bar");
    const user = userEvent.setup();
    render(vista());
    await user.click(screen.getByRole("button", { name: "cerrar-consolidado" }));
    expect(screen.queryByTestId("consolidation-drawer")).toBeNull();
    expect(nav.replace).toHaveBeenCalledWith("/studio/naviera?foo=bar");
  });
});
