/**
 * SDD-0757 · Redirecciones heredadas y acceso de las páginas unificadas.
 *
 *  - `/studio/reportes?cat=con&rep=...` redirige al Módulo Reportes conservando
 *    el período traducido a fechas.
 *  - Posición IVA y Facturado contra cobrado exigen `reports`, muestran
 *    SinPermisoReportes si el rol no lee dinero, validan fechas sin calcular y
 *    consultan con filtros normalizados.
 */
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as { fn: string; filtros: unknown }[],
  requiredModules: [] as string[],
  redirected: [] as string[],
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    mocks.redirected.push(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/studio/reportes",
  useSearchParams: () => new URLSearchParams(),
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
vi.mock("@/lib/studio/reports/queries", () => ({
  operationalOverview: async () => ({}),
  reportByRoute: async () => [],
  reportByService: async () => [],
  reportByCarrier: async () => [],
  commercialByClient: async () => ({}),
  commercialByAgent: async () => ({}),
  commercialPipeline: async () => ({}),
  commercialRepurchase: async () => ({}),
  builderRows: async () => [],
  combinedReport: async () => ({}),
}));
vi.mock("@/lib/studio/reports/contables/queries", () => ({
  consultarPosicionIva: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "iva", filtros });
    return { filtros, advertencias: [], salesRows: 0, purchaseRows: 0 };
  },
  consultarFacturadoContraCobrado: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "facturado", filtros });
    return { filtros, advertencias: [], series: [] };
  },
}));
vi.mock("../posicion-iva/_components/PosicionIvaView", () => ({
  PosicionIvaView: () => <div>Vista Posición IVA</div>,
}));
vi.mock("../facturado-contra-cobrado/_components/FacturadoContraCobradoView", () => ({
  FacturadoContraCobradoView: () => <div>Vista Facturado contra cobrado</div>,
}));

const { default: ReportesPage } = await import("../page");
const { default: PosicionIvaPage } = await import("../posicion-iva/page");
const { default: FacturadoContraCobradoPage } = await import("../facturado-contra-cobrado/page");
const { default: ContabilidadPage } = await import("../../contabilidad/page");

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
  mocks.redirected = [];
});
afterEach(() => cleanup());

describe("SDD-0757 · redirección de la central Contables & financieros", () => {
  it.each([
    ["income", "/studio/reportes/estado-resultados"],
    ["aging", "/studio/reportes/aging"],
    ["iva", "/studio/reportes/posicion-iva"],
    ["cashflow", "/studio/reportes/facturado-contra-cobrado"],
  ])("rep=%s redirige a %s conservando el período como fechas", async (rep, destino) => {
    await expect(
      ReportesPage({
        searchParams: Promise.resolve({ cat: "con", rep, period: "MES" }),
      }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
    expect(mocks.redirected).toHaveLength(1);
    expect(mocks.redirected[0]).toMatch(
      new RegExp(`^${destino.replace(/\//g, "\\/")}\\?desde=\\d{4}-\\d{2}-\\d{2}&hasta=\\d{4}-\\d{2}-\\d{2}$`),
    );
  });

  it("cat=con sin rep cae en Estado de resultados y exige reports", async () => {
    await expect(
      ReportesPage({ searchParams: Promise.resolve({ cat: "con" }) }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
    expect(mocks.requiredModules).toEqual(["reports"]);
    expect(mocks.redirected[0]).toMatch(/^\/studio\/reportes\/estado-resultados\?/);
  });

  it("un rol sin lectura de dinero ve el aviso y no se redirige", async () => {
    mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    await pintar(ReportesPage, { cat: "con", rep: "income" });
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(mocks.redirected).toEqual([]);
  });
});

describe("SDD-0757 · redirección de Contabilidad › Reportes", () => {
  it("tab=reportes redirige al Estado de resultados conservando desde/hasta y exige accounting", async () => {
    await expect(
      ContabilidadPage({
        searchParams: Promise.resolve({
          tab: "reportes",
          desde: "2026-03-01",
          hasta: "2026-03-31",
        }),
      }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
    expect(mocks.requiredModules).toEqual(["accounting"]);
    expect(mocks.redirected).toEqual([
      "/studio/reportes/estado-resultados?desde=2026-03-01&hasta=2026-03-31",
    ]);
  });

  it("tab=reportes sin fechas redirige al Estado de resultados con su default", async () => {
    await expect(
      ContabilidadPage({ searchParams: Promise.resolve({ tab: "reportes" }) }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
    expect(mocks.redirected).toEqual(["/studio/reportes/estado-resultados"]);
  });
});

describe("SDD-0757 · acceso de Posición IVA y Facturado contra cobrado", () => {
  it.each([
    ["Posición IVA", PosicionIvaPage],
    ["Facturado contra cobrado", FacturadoContraCobradoPage],
  ] as [string, Page][])(
    "%s exige reports y muestra SinPermisoReportes si el rol no lee dinero",
    async (_nombre, PageComp) => {
      mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
      await pintar(PageComp);
      expect(mocks.requiredModules).toEqual(["reports"]);
      expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
      expect(mocks.consulted).toEqual([]);
    },
  );

  it("con fechas inválidas o invertidas muestra errores y no consulta", async () => {
    for (const PageComp of [PosicionIvaPage, FacturadoContraCobradoPage]) {
      cleanup();
      await pintar(PageComp, { desde: "2026-03-31", hasta: "2026-03-01" });
      expect(mocks.consulted).toEqual([]);
      expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    }
  });

  it("con acceso y filtros válidos consulta con la moneda y tasa normalizadas", async () => {
    await pintar(PosicionIvaPage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "VES",
    });
    expect(mocks.consulted).toEqual([
      { fn: "iva", filtros: { desde: "2026-03-01", hasta: "2026-03-31", moneda: "USD", tasa: null } },
    ]);
    expect(screen.getByText("Vista Posición IVA")).toBeInTheDocument();
    cleanup();
    await pintar(FacturadoContraCobradoPage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consulted[1]).toEqual({
      fn: "facturado",
      filtros: { desde: "2026-03-01", hasta: "2026-03-31", moneda: "VES", tasa: 36.5 },
    });
    expect(screen.getByText("Vista Facturado contra cobrado")).toBeInTheDocument();
  });
});
