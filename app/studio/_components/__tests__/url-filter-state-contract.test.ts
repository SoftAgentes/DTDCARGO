import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FacturacionClient } from "@/app/studio/(app)/facturacion/_components/FacturacionClient";
import { parseInvoiceListSearchParams } from "@/lib/studio/invoice-list-page";

const navigation = vi.hoisted(() => ({ params: new URLSearchParams(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => navigation.params,
  useRouter: () => ({ push: navigation.push }),
}));
vi.mock("@/app/studio/(app)/facturacion/_components/InvoiceDrawer", () => ({ InvoiceDrawer: () => null }));
vi.mock("@/app/studio/_components/ui/useRowHighlight", () => ({ useRowHighlight: () => () => "" }));

afterEach(() => {
  cleanup();
  navigation.push.mockReset();
  vi.useRealTimers();
});

const FILES = [
  "app/studio/(app)/clientes/_components/ClientsClient.tsx",
  "app/studio/(app)/cotizador/_components/CotizadorClient.tsx",
  "app/studio/(app)/facturacion/_components/FacturacionClient.tsx",
  "app/studio/(app)/crm/_components/KommoClient.tsx",
  "app/studio/(app)/crm/_components/RecoveryTab.tsx",
  "app/studio/(app)/seniat/_components/SeniatClient.tsx",
  "app/studio/(app)/tarifas/_components/TarifasClient.tsx",
] as const;

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("filtros URL", () => {
  it.each(FILES)("no copia query desde efectos ni silencia dependencias en %s", (path) => {
    const code = source(path);
    expect(code).not.toContain("eslint-disable");
    expect(code).toContain("useEffectEvent");
  });

  // Facturación ya tiene intención pendiente: su identidad se comprueba abajo
  // en el consumidor real, no por los nombres locales de la versión anterior.
  it.each(FILES.filter((path) => !path.endsWith("RecoveryTab.tsx") && !path.endsWith("FacturacionClient.tsx")))(
    "absorbe navegación por identidad de query en %s",
    (path) => {
      expect(source(path)).toContain("filtersKey !== paramsKey");
    },
  );

  it("Facturación absorbe Volver/Adelante sin reenviar búsqueda y conserva query ajena", () => {
    vi.useFakeTimers();
    const view = () => createElement(FacturacionClient, {
      invoices: [],
      filters: parseInvoiceListSearchParams(navigation.params),
      counts: { all: 0, pending: 0, overdue: 0, paid: 0 },
      kpis: { billedYtd: 0, outstanding: 0, overdue: 0 },
      ivaOn: false,
    });
    navigation.params = new URLSearchParams("q=ORIGINAL&tab=pending&origen=ficticio");
    const mounted = render(view());
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "BORRADOR" } });
    navigation.params = new URLSearchParams("q=EXTERNA&tab=paid&origen=ficticio");
    mounted.rerender(view());
    expect(screen.getByRole("searchbox")).toHaveValue("EXTERNA");
    act(() => vi.advanceTimersByTime(350));
    expect(navigation.push).not.toHaveBeenCalled();
    navigation.params = new URLSearchParams("q=ORIGINAL&tab=pending&origen=ficticio");
    mounted.rerender(view());
    expect(screen.getByRole("searchbox")).toHaveValue("ORIGINAL");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "NUEVA" } });
    act(() => vi.advanceTimersByTime(350));
    expect(navigation.push).toHaveBeenCalledTimes(1);
    const query = new URL(navigation.push.mock.calls[0][0], "http://ficticio.invalid").searchParams;
    expect(query.get("origen")).toBe("ficticio");
    expect(query.get("q")).toBe("NUEVA");
    expect(query.get("tab")).toBe("pending");
  });

  it("fusiona datos convertidos del servidor sin perder optimismo", () => {
    const code = source(
      "app/studio/(app)/crm/_components/KommoClient.tsx",
    );
    expect(code).toContain("{ ...convertedLeads, ...prev }");
  });
});
