/**
 * SDD-0735 · deep link ?nuevo=1 en Gastos: abre el alta existente al entrar,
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
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push, refresh: nav.refresh }),
  usePathname: () => "/studio/gastos",
  useSearchParams: () => nav.params,
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }),
}));
vi.mock("@/lib/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/i18n")>()),
  useT: () => (key: string) => key,
  useLocale: () => "es",
}));
vi.mock("../actions", () => ({
  resolveExpenseAlertAction: vi.fn(),
  exportExpensesCsvAction: vi.fn(),
}));
vi.mock("./ExpenseDrawer", () => ({
  ExpenseDrawer: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="expense-drawer">
      <button type="button" onClick={onClose}>
        cerrar-gasto
      </button>
    </div>
  ),
}));
vi.mock("./ExpenseRowActions", () => ({ ExpenseRowActions: () => null }));

import { GastosClient } from "./GastosClient";

const vista = () => (
  <GastosClient
    expenses={[]}
    shipments={[]}
    scope="external"
    fxPrefill={{}}
    activeAlerts={[]}
    attachmentsPilotEnabled={false}
    canVoidExpense={false}
  />
);

beforeEach(() => {
  nav.params = new URLSearchParams();
  nav.replace.mockClear();
  nav.push.mockClear();
  nav.refresh.mockClear();
});
afterEach(cleanup);

describe("GastosClient · deep link ?nuevo=1", () => {
  it("abre con ?nuevo=1 y sincroniza al quitarlo/ponerlo por navegación cliente", () => {
    nav.params = new URLSearchParams("nuevo=1");
    const { rerender } = render(vista());
    expect(screen.getByTestId("expense-drawer")).toBeInTheDocument();

    nav.params = new URLSearchParams("");
    rerender(vista());
    expect(screen.queryByTestId("expense-drawer")).toBeNull();

    nav.params = new URLSearchParams("nuevo=1");
    rerender(vista());
    expect(screen.getByTestId("expense-drawer")).toBeInTheDocument();
  });

  it("al cerrar el drawer limpia ?nuevo y conserva los demás parámetros", async () => {
    nav.params = new URLSearchParams("month=2026-10&nuevo=1");
    const user = userEvent.setup();
    render(vista());
    await user.click(screen.getByRole("button", { name: "cerrar-gasto" }));
    expect(screen.queryByTestId("expense-drawer")).toBeNull();
    expect(nav.replace).toHaveBeenCalledWith("/studio/gastos?month=2026-10", { scroll: false });
  });
});
