import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AlmacenCnClient, buildReceiptFiltersUrl } from "./AlmacenCnClient";

const navigation = vi.hoisted(() => ({ query: "", replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigation.query),
  usePathname: () => "/studio/cn",
  useRouter: () => ({ replace: navigation.replace, refresh: navigation.refresh }),
}));
vi.mock("../actions", () => ({
  bulkChangeReceiptPaymentStatusAction: vi.fn(),
  bulkChangeReceiptStatusAction: vi.fn(),
  deleteReceiptsAction: vi.fn(),
  changeReceiptPaymentStatusAction: vi.fn(),
  changeReceiptStatusAction: vi.fn(),
  markReceiptVerifiedAction: vi.fn(),
  createReceiptAction: vi.fn(),
}));
vi.mock("../rate-snapshot-actions", () => ({ freezePendingRatesAction: vi.fn() }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  navigation.replace.mockReset();
  navigation.refresh.mockReset();
});

describe("AlmacenCnClient — filtros URL como fuente de verdad", () => {
  it("preserva parámetros ajenos y normaliza los filtros gobernados", () => {
    const params = new URLSearchParams(
      "lang=cn&view=create&q=anterior&hub=yiwu&status=received",
    );

    expect(
      buildReceiptFiltersUrl("/studio/cn", params, {
        q: "  DTD-0042  ",
        hub: "guangzhou",
        status: "",
      }),
    ).toBe("/studio/cn?lang=cn&view=create&q=DTD-0042&hub=guangzhou");
  });

  it("no copia query ni selección desde efectos ni silencia dependencias", () => {
    const source = readFileSync(resolve(__dirname, "AlmacenCnClient.tsx"), "utf8");

    // La vista se remonta por query; la selección vive afuera, atada al mismo alcance.
    expect(source).toContain("const scope = params.toString();");
    expect(source).toContain("<AlmacenCnView key={scope}");
    expect(source).not.toMatch(/useEffect\(\(\) => \{\s*setSelected/);
    expect(source).not.toMatch(/useEffect\(\(\) => \{\s*setQ/);
    expect(source).not.toContain("eslint-disable-next-line react-hooks/exhaustive-deps");
  });

  it("restaura búsqueda al navegar por query y preserva parámetros ajenos al editar", () => {
    vi.useFakeTimers();
    const view = () => createElement(AlmacenCnClient, {
      receipts: [],
      warehouses: [],
      clients: [],
      cities: [],
      filters: {},
    });
    navigation.query = "q=ORIGINAL&lang=cn&hub=YIW&contexto=ficticio";
    const mounted = render(view());
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "BORRADOR" } });
    navigation.query = "q=EXTERNA&lang=cn&hub=CAN&contexto=ficticio";
    mounted.rerender(view());
    expect(screen.getByRole("searchbox")).toHaveValue("EXTERNA");
    act(() => vi.advanceTimersByTime(300));
    expect(navigation.replace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " NUEVA " } });
    act(() => vi.advanceTimersByTime(300));
    expect(navigation.replace).toHaveBeenCalledTimes(1);
    const query = new URL(navigation.replace.mock.calls[0][0], "http://ficticio.invalid").searchParams;
    expect(query.get("contexto")).toBe("ficticio");
    expect(query.get("lang")).toBe("cn");
    expect(query.get("hub")).toBe("CAN");
    expect(query.get("q")).toBe("NUEVA");
  });
});
