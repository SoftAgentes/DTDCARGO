import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GlobalSearchResult } from "@/lib/studio/global-search/types";

const { search } = vi.hoisted(() => ({ search: vi.fn<(term: string) => Promise<GlobalSearchResult>>() }));
vi.mock("@/lib/studio/global-search/search-action", () => ({ searchGlobalAction: search }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./WiringProvider", () => ({ useDTDWiring: () => ({ openBugReport: vi.fn() }) }));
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

  it("un éxito anterior no sustituye los códigos de la respuesta actual", async () => {
    const old = pendingSearch();
    search.mockImplementationOnce(() => old.promise).mockResolvedValueOnce(found("1250", "F-MILES"));
    render(<GlobalSearchModal onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "12.50" } }); await debounce();
    fireEvent.change(input, { target: { value: "1250" } }); await debounce();
    expect(screen.getByText("F-MILES")).toBeTruthy();
    await act(async () => { old.resolve(found("12.50", "F-DECIMAL")); });
    expect(screen.getByText("F-MILES")).toBeTruthy();
    expect(screen.queryByText("F-DECIMAL")).toBeNull();
    expect(input).toHaveValue("1250");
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
