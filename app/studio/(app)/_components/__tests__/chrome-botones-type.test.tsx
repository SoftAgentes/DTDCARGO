import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BugNotification } from "@/lib/studio/bug-types";
import type { GlobalSearchResult } from "@/lib/studio/global-search/types";

const dobles = vi.hoisted(() => ({
  leidas: vi.fn(async (ids: string[]) => ({ ok: true, ids })),
  search: vi.fn<(term: string) => Promise<GlobalSearchResult>>(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/studio/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/studio/hooks/use-realtime-table", () => ({
  useRealtimeTable: ({ initial }: { initial: unknown[] }) => ({ data: initial }),
}));
vi.mock("../../bugs/actions", () => ({ markBugNotificationsReadAction: dobles.leidas }));
vi.mock("../../actions", () => ({ signOut: vi.fn() }));
vi.mock("../BandejaBadge", () => ({ BandejaBadge: () => null }));
vi.mock("@/lib/studio/global-search/search-action", () => ({ searchGlobalAction: dobles.search }));
vi.mock("@/app/studio/_components/wiring/WiringProvider", () => ({
  useDTDWiring: () => ({ openProfileModal: vi.fn(), openShortcutsModal: vi.fn(), openBugReport: vi.fn() }),
}));
vi.mock("@/app/studio/(app)/_actions/apariencia-actions", () => ({ guardarAparienciaAction: vi.fn() }));

import { StudioSidebar } from "../StudioSidebar";
import { NotificationBell } from "../NotificationBell";
import { StudioTopbar } from "../StudioTopbar";
import { ToastProvider } from "../../../_components/ui/ToastProvider";
import { FEATURE_FLAG_DEFAULTS } from "@/lib/studio/feature-flags-types";

const aviso: BugNotification = {
  id: "aviso-local", user_id: "usuario-ficticio", bug_id: null,
  type: "state_change", payload: {}, read_at: null,
  delivered_inapp_at: null, delivered_push_at: null, delivered_email_at: null,
  delivered_telegram_at: null, email_attempts: 0, email_last_error: null,
  telegram_attempts: 0, telegram_last_error: null, created_at: "2026-11-25T12:00:00Z",
};
const accionSinFormulario = (button: HTMLElement) => {
  expect(button).toHaveAttribute("type", "button");
  expect(button.closest("form")).toBeNull();
};
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  dobles.search.mockImplementation(async (term) => ({ term, kind: "amount", groups: [], locked: [] }));
});
afterEach(() => { cleanup(); localStorage.clear(); });

describe("SDD-0688 · siete sitios del chrome sin submit implícito", () => {
  it("campana y marcar todas: ancestro real, Enter y espacio ejecutan cada acción", async () => {
    const user = userEvent.setup();
    render(<NotificationBell userId="usuario-ficticio" initial={[aviso]} />);
    const campana = screen.getByRole("button", { name: /Notificaciones/ });
    accionSinFormulario(campana);
    campana.focus();
    expect(campana).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(campana).toHaveAttribute("aria-expanded", "true");
    expect(dobles.leidas).not.toHaveBeenCalled();
    const marcar = screen.getByRole("button", { name: "Marcar todas como leídas" });
    accionSinFormulario(marcar);
    marcar.focus();
    await user.keyboard(" ");
    expect(dobles.leidas).toHaveBeenCalledExactlyOnceWith(["aviso-local"]);
  });

  it("los dos controles de sidebar alternan por teclado y conservan enlaces/grupos", async () => {
    const user = userEvent.setup();
    render(<StudioSidebar role="admin" featureFlags={FEATURE_FLAG_DEFAULTS} />);
    const controles = await screen.findAllByRole("button", { name: "Colapsar sidebar" });
    expect(controles).toHaveLength(2);
    controles.forEach(accionSinFormulario);
    expect(screen.getByRole("link", { name: /Dashboard/ })).toHaveAttribute("href", "/studio/dashboard");
    controles[0].focus();
    await user.keyboard("{Enter}");
    const expandir = screen.getByRole("button", { name: "Expandir sidebar" });
    accionSinFormulario(expandir);
    expect(document.querySelectorAll(".studio-sb-grupo-btn")).toHaveLength(5);
    expandir.focus();
    await user.keyboard(" ");
    expect(screen.getAllByRole("button", { name: "Colapsar sidebar" })).toHaveLength(2);
    expect(localStorage.getItem("studio_sidebar_collapsed")).toBe("0");
  });

  it("Topbar, chips y recientes: ancestros reales, tipo explícito y acción nativa", async () => {
    const user = userEvent.setup();
    localStorage.setItem("dtd.studio.search.recents", JSON.stringify(["termino-local"]));
    render(<ToastProvider><StudioTopbar userEmail="ficticio@example.test" userId="usuario-ficticio" initialNotifications={[]} conversationsTenantId={null} initialUnreadConversations={[]} showConversations={false} /></ToastProvider>);
    const buscar = screen.getByRole("button", { name: /Buscar en el Studio/ });
    accionSinFormulario(buscar);
    expect(buscar.closest("header")).not.toBeNull();
    buscar.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "Buscador global del Studio" })).toBeInTheDocument();
    const facturas = screen.getByRole("button", { name: /^Facturas$/ });
    accionSinFormulario(facturas);
    facturas.focus();
    await user.keyboard(" ");
    expect(facturas).toHaveAttribute("aria-pressed", "true");
    const reciente = screen.getByRole("button", { name: /^termino-local$/ });
    accionSinFormulario(reciente);
    reciente.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("combobox")).toHaveValue("termino-local");
    await waitFor(() => expect(dobles.search).toHaveBeenLastCalledWith("termino-local", "invoices"));
  });
});
