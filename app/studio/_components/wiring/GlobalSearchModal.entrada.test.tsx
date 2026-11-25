import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GlobalSearchResult } from "@/lib/studio/global-search/types";

const { search } = vi.hoisted(() => ({ search: vi.fn<(term: string) => Promise<GlobalSearchResult>>() }));
vi.mock("@/lib/studio/global-search/search-action", () => ({ searchGlobalAction: search }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./WiringProvider", () => ({ useDTDWiring: () => ({ openBugReport: vi.fn() }) }));
import { GlobalSearchModal } from "./GlobalSearchModal";

afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

describe("buscador · ayuda de entrada humana", () => {
  it("muestra ayuda ligada al campo y la retira al corregir, sin borrar el término", async () => {
    search.mockImplementation(async term => ({ term, kind: "amount", groups: [], locked: [],
      ...(term === "1..5" ? { error: "Escribe el número sin puntos de miles" } : {}),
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
