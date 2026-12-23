/**
 * SDD-0748 · Acceso de las páginas de estados financieros:
 *  - exigen el módulo `reports`;
 *  - con grant de Reportes pero sin rol contable muestran SinPermisoReportes y
 *    no consultan datos;
 *  - con filtros inválidos muestran el error y no calculan;
 *  - con acceso y filtros válidos consultan con los filtros normalizados.
 */
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as { fn: string; filtros: unknown }[],
  requiredModules: [] as string[],
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  requireModuleView: async (modulo: string) => {
    mocks.requiredModules.push(modulo);
  },
}));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => mocks.denial,
}));
vi.mock("@/lib/studio/reports/contables/queries", () => ({
  consultarEstadoResultados: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "pl", filtros });
    return { ok: true };
  },
  consultarBalanceGeneral: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "balance", filtros });
    return { ok: true };
  },
  consultarBalanceComprobacion: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "comprobacion", filtros });
    return { ok: true };
  },
  consultarCuentaReporte: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "cuenta", filtros });
    return {
      cuenta: { id: "a1", code: "1.1.1", name: "Caja chica", type: "A", isPostable: true },
      desde: null,
      hasta: "2026-03-31",
      movimientos: [
        {
          lineId: "l1",
          entryId: "e1",
          entryCode: "AS-1",
          entryDate: "2026-03-10",
          memo: null,
          source: "manual",
          lineMemo: null,
          debit: 100,
          credit: 0,
          saldoCorrienteUsd: 100,
          origenes: [],
        },
      ],
      totalDebe: 100,
      totalHaber: 0,
      saldoNeto: 100,
      saldoNatural: 100,
      enlacesOrigenDisponibles: true,
    };
  },
}));
vi.mock("../estado-resultados/_components/EstadoResultadosView", () => ({
  EstadoResultadosView: () => <div>Vista estado de resultados</div>,
}));
vi.mock("../balance-general/_components/BalanceGeneralView", () => ({
  BalanceGeneralView: () => <div>Vista balance general</div>,
}));
vi.mock("../balance-comprobacion/_components/BalanceComprobacionView", () => ({
  BalanceComprobacionView: () => <div>Vista balance de comprobación</div>,
}));

const { default: EstadoResultadosPage } = await import("../estado-resultados/page");
const { default: BalanceGeneralPage } = await import("../balance-general/page");
const { default: BalanceComprobacionPage } = await import("../balance-comprobacion/page");
const { default: CuentaReportePage } = await import("../cuenta/[id]/page");

type Page = (props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => Promise<ReactNode>;

async function pintar(PageComp: Page, raw: Record<string, string> = {}) {
  render(await PageComp({ searchParams: Promise.resolve(raw) }));
}

beforeEach(() => {
  mocks.denial = null;
  mocks.consulted = [];
  mocks.requiredModules = [];
});
afterEach(() => cleanup());

describe("SDD-0748 · acceso y validación de páginas de estados financieros", () => {
  it.each([
    ["estado de resultados", EstadoResultadosPage],
    ["balance general", BalanceGeneralPage],
    ["balance de comprobación", BalanceComprobacionPage],
  ] as [string, Page][])(
    "%s exige reports y muestra SinPermisoReportes si el rol no lee dinero",
    async (_nombre, PageComp) => {
      mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
      await pintar(PageComp);
      expect(mocks.requiredModules).toEqual(["reports"]);
      expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
      expect(screen.getByText(mocks.denial)).toBeInTheDocument();
      expect(mocks.consulted).toEqual([]);
    },
  );

  it("con filtros inválidos muestra errores y no calcula el P&L", async () => {
    await pintar(EstadoResultadosPage, { desde: "2026-03-31", hasta: "2026-03-01" });
    expect(mocks.consulted).toEqual([]);
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(screen.getByText(/no puede ser posterior/)).toBeInTheDocument();
  });

  it("rechaza un comparativo no anterior al corte en balance y comprobación", async () => {
    await pintar(BalanceGeneralPage, { corte: "2026-02-28", comparar: "2026-03-31" });
    expect(mocks.consulted).toEqual([]);
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);

    cleanup();
    await pintar(BalanceComprobacionPage, { corte: "2026-02-28", comparar: "2026-03-31" });
    expect(mocks.consulted).toEqual([]);
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
  });

  it("con acceso y filtros válidos consulta con la moneda y tasa normalizadas", async () => {
    await pintar(EstadoResultadosPage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "pl",
        filtros: { desde: "2026-03-01", hasta: "2026-03-31", moneda: "VES", tasa: 36.5 },
      },
    ]);
    expect(screen.getByText("Vista estado de resultados")).toBeInTheDocument();
  });

  it("en acceso directo a la cuenta vuelve al módulo y el asiento vuelve a la página de cuenta", async () => {
    render(
      await CuentaReportePage({
        params: Promise.resolve({ id: "a1" }),
        searchParams: Promise.resolve({ hasta: "2026-03-31" }),
      }),
    );
    expect(mocks.requiredModules).toEqual(["reports"]);
    expect(screen.getByRole("link", { name: "← Volver al reporte" })).toHaveAttribute(
      "href",
      "/studio/reportes?cat=mod&rep=estado-resultados",
    );
    const asiento = screen.getByRole("link", { name: "AS-1" });
    const href = asiento.getAttribute("href") ?? "";
    expect(href.startsWith("/studio/reportes/asiento/e1?volver=")).toBe(true);
    expect(decodeURIComponent(href.slice(href.indexOf("volver=") + "volver=".length))).toBe(
      "/studio/reportes/cuenta/a1?hasta=2026-03-31",
    );
  });

  it("desde un reporte, «Volver al reporte» conserva el origen y el asiento regresa a la cuenta", async () => {
    const origen = "/studio/reportes/balance-general?corte=2026-03-31&comparar=2026-02-28";
    render(
      await CuentaReportePage({
        params: Promise.resolve({ id: "a1" }),
        searchParams: Promise.resolve({ hasta: "2026-03-31", volver: origen }),
      }),
    );
    expect(screen.getByRole("link", { name: "← Volver al reporte" })).toHaveAttribute(
      "href",
      origen,
    );
    const asiento = screen.getByRole("link", { name: "AS-1" });
    const href = asiento.getAttribute("href") ?? "";
    expect(decodeURIComponent(href.slice(href.indexOf("volver=") + "volver=".length))).toBe(
      "/studio/reportes/cuenta/a1?hasta=2026-03-31",
    );
  });

  it("ignora un volver externo o inválido y usa el fallback del módulo", async () => {
    render(
      await CuentaReportePage({
        params: Promise.resolve({ id: "a1" }),
        searchParams: Promise.resolve({ hasta: "2026-03-31", volver: "https://ejemplo.test/x" }),
      }),
    );
    expect(screen.getByRole("link", { name: "← Volver al reporte" })).toHaveAttribute(
      "href",
      "/studio/reportes?cat=mod&rep=estado-resultados",
    );
  });
});
