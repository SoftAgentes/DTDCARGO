import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { GlobalSearchResult } from "@/lib/studio/global-search/types";

const { search, push, report } = vi.hoisted(() => ({ search: vi.fn<(term: string) => Promise<GlobalSearchResult>>(), push: vi.fn(), report: vi.fn() }));
vi.mock("@/lib/studio/global-search/search-action", () => ({ searchGlobalAction: search }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("./WiringProvider", () => ({ useDTDWiring: () => ({ openBugReport: report }) }));
import { GlobalSearchModal } from "./GlobalSearchModal";

const originalScroll = Element.prototype.scrollIntoView;
afterEach(() => { cleanup(); localStorage.clear(); vi.resetAllMocks(); vi.useRealTimers(); Element.prototype.scrollIntoView = originalScroll; });

describe("buscador · ayuda de entrada humana", () => {
  it("muestra ayuda ligada al campo y la retira al corregir, sin borrar el término", async () => {
    search.mockImplementation(async (term): Promise<GlobalSearchResult> => ({ term, kind: "amount", groups: [], locked: [],
      ...(term === "1..5" ? { error: { kind: "validation", message: "Escribe el número sin puntos de miles" } } : {}),
    }));
    render(<GlobalSearchModal onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "1..5" } });
    const help = await screen.findByText("Escribe el número sin puntos de miles");
    expect(input).toHaveValue("1..5");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", help.id);
    expect(help.closest("[aria-live], [role=status], [role=alert]")).toBeNull();
    fireEvent.change(input, { target: { value: "12.50" } });
    expect(screen.queryByText("Escribe el número sin puntos de miles")).toBeNull();
    await waitFor(() => expect(search).toHaveBeenLastCalledWith("12.50", undefined));
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).toHaveValue("12.50");
  });
});

function pendingSearch() {
  let resolve!: (result: GlobalSearchResult) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<GlobalSearchResult>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function found(term: string, code = "F-DEMO"): GlobalSearchResult {
  return { term, kind: "amount", locked: [], groups: [{ facet: "invoices", group: "dinero", hits: [{ facet: "invoices", id: code, code, title: "Ficticio", href: "/studio/facturacion/demo" }] }] };
}
function service(term: string): GlobalSearchResult {
  return { term, kind: "amount", groups: [], locked: [], error: { kind: "service", message: "No se pudo completar la búsqueda. Tu consulta se conserva; vuelve a intentarlo." } };
}
async function debounce() { await act(async () => { vi.advanceTimersByTime(250); }); }

describe("buscador · recuperación y respuestas tardías", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    Element.prototype.scrollIntoView = vi.fn();
  });

  it.each([["servicio", "invoices", "Facturas"], ["transporte", "payments", "Pagos"]] as const)("%s conserva campo válido, descriptivo y reintento en %s", async (failure, scope, label) => {
    if (failure === "servicio") search.mockResolvedValueOnce(service("12.50"));
    else search.mockRejectedValueOnce(new Error("detalle privado"));
    search.mockResolvedValueOnce(found("12.50"));
    render(<GlobalSearchModal onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.click(screen.getByRole("button", { name: label }));
    fireEvent.change(input, { target: { value: "12.50" } });
    await debounce();
    const message = screen.getByRole("status");
    expect(message.textContent).toContain(failure === "servicio" ? "No se pudo completar" : "No se pudo conectar");
    expect(input).toHaveValue("12.50");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).toHaveAttribute("aria-describedby", message.id);
    expect(input).toHaveAttribute("aria-busy", "false");
    expect(screen.queryByText(/detalle privado/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar búsqueda" }));
    await act(async () => {});
    expect(search).toHaveBeenCalledTimes(2);
    expect(search).toHaveBeenLastCalledWith("12.50", scope);
    expect(screen.getByText("F-DEMO")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input).toHaveAttribute("aria-busy", "false");
  });

  it("retira hits inmediatamente al editar y descarta rechazo anterior durante debounce", async () => {
    const old = pendingSearch();
    search.mockResolvedValueOnce(found("12.50", "F-ANTERIOR")).mockImplementationOnce(() => old.promise).mockResolvedValueOnce(found("14.50", "F-NUEVO"));
    render(<GlobalSearchModal onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "12.50" } }); await debounce();
    expect(screen.getByText("F-ANTERIOR")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Todo" }));
    expect(screen.getByText("F-ANTERIOR")).toBeTruthy();
    expect(search).toHaveBeenCalledTimes(1);
    fireEvent.change(input, { target: { value: "13.50" } });
    expect(screen.queryByText("F-ANTERIOR")).toBeNull();
    await debounce();
    expect(input).toHaveAttribute("aria-busy", "true");
    fireEvent.change(input, { target: { value: "14.50" } });
    await act(async () => { old.reject(new Error("tardío")); });
    expect(screen.queryByRole("status")).toBeNull();
    expect(input).not.toHaveAttribute("aria-invalid");
    await debounce();
    expect(screen.getByText("F-NUEVO")).toBeTruthy();
  });

  it("un fallo tardío no apaga loading ni marca error a la petición nueva", async () => {
    const old = pendingSearch(); const current = pendingSearch();
    search.mockImplementationOnce(() => old.promise).mockImplementationOnce(() => current.promise);
    render(<GlobalSearchModal onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "12.50" } }); await debounce();
    fireEvent.change(input, { target: { value: "13.50" } }); await debounce();
    await act(async () => { old.resolve(service("12.50")); });
    expect(input).toHaveAttribute("aria-busy", "true");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("status")).toBeNull();
    await act(async () => { current.resolve(found("13.50", "F-NUEVO")); });
    expect(screen.getByText("F-NUEVO")).toBeTruthy();
    expect(input).toHaveAttribute("aria-busy", "false");
  });

  it("limpiar invalida la respuesta en vuelo y no vuelve a pintar hits", async () => {
    const old = pendingSearch(); search.mockImplementationOnce(() => old.promise);
    render(<GlobalSearchModal onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "12.50" } }); await debounce();
    fireEvent.change(input, { target: { value: "" } });
    await act(async () => { old.resolve(found("12.50", "F-OBSOLETO")); });
    await debounce();
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute("aria-busy", "false");
    expect(screen.queryByText("F-OBSOLETO")).toBeNull();
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("cambiar faceta invalida la respuesta del mismo término antes del debounce", async () => {
    const old = pendingSearch(); const current = pendingSearch();
    search.mockImplementationOnce(() => old.promise).mockImplementationOnce(() => current.promise);
    render(<GlobalSearchModal onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "12.50" } }); await debounce();
    fireEvent.click(screen.getByRole("button", { name: "Pagos" }));
    await act(async () => { old.resolve(service("12.50")); });
    expect(screen.queryByRole("status")).toBeNull();
    expect(input).not.toHaveAttribute("aria-invalid");
    await debounce();
    expect(search).toHaveBeenLastCalledWith("12.50", "payments");
    await act(async () => { current.resolve(found("12.50", "F-ACTUAL")); });
    expect(screen.getByText("F-ACTUAL")).toBeTruthy();
    expect(input).toHaveAttribute("aria-busy", "false");
  });
});

describe("buscador · teclado según el control enfocado", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });
  function keyboard() {
    return userEvent.setup();
  }

  async function searched(count = 1) {
    await waitFor(() => expect(search).toHaveBeenCalledTimes(count));
    await act(async () => {});
  }

  it.each(["{Enter}", " "])("%s sobre Reintentar no activa el comando y devuelve foco al campo", async key => {
    const retry = pendingSearch(); const close = vi.fn(); const user = keyboard();
    search.mockResolvedValueOnce(service("error")).mockImplementationOnce(() => retry.promise);
    render(<GlobalSearchModal onClose={close} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "error" } }); await searched();
    const button = screen.getByRole("button", { name: "Reintentar búsqueda" });
    button.focus();
    await user.keyboard(key);
    expect(search).toHaveBeenCalledTimes(2);
    expect(search).toHaveBeenLastCalledWith("error", undefined);
    expect(report).not.toHaveBeenCalled(); expect(push).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled();
    expect(input).toHaveFocus(); expect(input).toHaveValue("error");
    expect(input).toHaveAttribute("aria-busy", "true");
    await act(async () => { retry.resolve(found("error", "F-REINTENTO")); });
    expect(input).toHaveFocus(); expect(input).toHaveAttribute("aria-busy", "false");
    expect(screen.getByText("F-REINTENTO")).toBeTruthy();
    expect(search).toHaveBeenCalledTimes(2);
  });

  it.each(["{Enter}", " "])("%s sobre chip activa solo el chip y flechas no navegan resultados", async key => {
    const close = vi.fn(); const user = keyboard();
    search.mockImplementation(async term => found(term));
    render(<GlobalSearchModal onClose={close} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "error" } }); await searched();
    const active = input.getAttribute("aria-activedescendant");
    const chip = screen.getByRole("button", { name: "Pagos" }); chip.focus();
    await user.keyboard("{ArrowDown}");
    expect(input.getAttribute("aria-activedescendant")).toBe(active);
    await user.keyboard(key); await searched(2);
    expect(search).toHaveBeenCalledTimes(2);
    expect(search).toHaveBeenLastCalledWith("error", "payments");
    expect(chip).toHaveFocus();
    expect(report).not.toHaveBeenCalled(); expect(push).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled();
  });

  it.each(["comando", "resultado"])("flechas y Enter en entrada activan solo %s", async target => {
    const close = vi.fn(); const user = keyboard();
    search.mockImplementation(async term => found(term));
    render(<GlobalSearchModal onClose={close} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "error" } }); await searched(); input.focus();
    const initial = input.getAttribute("aria-activedescendant");
    await user.keyboard("{ArrowDown}");
    expect(input.getAttribute("aria-activedescendant")).not.toBe(initial);
    if (target === "comando") {
      await user.keyboard("{ArrowUp}");
      expect(input.getAttribute("aria-activedescendant")).toBe(initial);
    }
    await user.keyboard("{Enter}");
    expect(search).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    if (target === "comando") { expect(report).toHaveBeenCalledTimes(1); expect(push).not.toHaveBeenCalled(); }
    else { expect(report).not.toHaveBeenCalled(); expect(push).toHaveBeenCalledTimes(1); expect(push).toHaveBeenCalledWith("/studio/facturacion/demo"); }
  });

  it.each(["entrada", "reintento", "chip"])("Escape desde %s cierra una vez sin activar nada", async target => {
    const close = vi.fn(); const user = keyboard();
    search.mockResolvedValueOnce(service("error"));
    render(<GlobalSearchModal onClose={close} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "error" } }); await searched();
    const focused = target === "entrada" ? input : screen.getByRole("button", { name: target === "reintento" ? "Reintentar búsqueda" : "Pagos" });
    focused.focus(); await user.keyboard("{Escape}");
    expect(close).toHaveBeenCalledTimes(1); expect(search).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled(); expect(push).not.toHaveBeenCalled();
  });
});
