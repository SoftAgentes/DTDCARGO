/**
 * SDD-0760 · /studio/reportes: el Centro de Reportes solo se muestra con
 * permiso vigente (sin sesión/rol de dinero no se filtra nada), y las rutas
 * heredadas de la central (?cat=..., ?period=...) siguen funcionando igual.
 */
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  denial: null as string | null,
  required: [] as string[],
  redirected: [] as string[],
  plataforma: false,
  access: {
    role: "accounting" as string | null,
    tenantId: "t-ficticio",
    userId: "u-ficticio",
    warehouseScope: "all",
    overrides: {},
    grants: {},
  },
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    mocks.redirected.push(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/studio/reportes",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/rbac", () => ({
  canAccessModule: (
    role: string | null,
    mod: string,
    _overrides?: unknown,
    grants?: Record<string, { view?: boolean; edit?: boolean }>,
  ) => {
    if (role === "admin") return true;
    if (mod === "reports") return Boolean(role) || Boolean(grants?.reports?.view);
    if (mod === "renditions") return Boolean(grants?.renditions?.view);
    return false;
  },
}));
vi.mock("@/lib/studio/platform-admin", () => ({
  isPlatformAdmin: async () => mocks.plataforma,
}));
vi.mock("@/lib/studio/rbac-guard", () => ({
  requireModuleView: async (modulo: string) => {
    mocks.required.push(modulo);
  },
  getStudioAccess: async () => mocks.access,
}));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => mocks.denial,
}));
vi.mock("@/lib/studio/reports/queries", () => ({
  operationalOverview: async () => ({
    shipments: 0,
    cbm: 0,
    revenueUsd: 0,
    active: 0,
    unassigned: { count: 0, cbm: 0 },
    orphanRevenueUsd: 0,
    monthly: [],
    portSplit: [],
    transitByPort: [],
    facturasSinTasa: 0,
  }),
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
vi.mock("../_components/ReportesClient", () => ({
  ReportesClient: ({ category, rep }: { category: string; rep?: string }) => (
    <div>
      Central heredada {category} {rep ?? ""}
    </div>
  ),
}));

const { default: ReportesPage, generateMetadata } = await import("../page");

type Page = (props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => Promise<ReactNode>;

async function pintar(raw: Record<string, string> = {}) {
  render(await (ReportesPage as Page)({ searchParams: Promise.resolve(raw) }));
}

beforeEach(() => {
  mocks.denial = null;
  mocks.required = [];
  mocks.redirected = [];
  mocks.plataforma = false;
  mocks.access = {
    role: "accounting",
    tenantId: "t-ficticio",
    userId: "u-ficticio",
    warehouseScope: "all",
    overrides: {},
    grants: {},
  };
});
afterEach(() => cleanup());

describe("SDD-0760 · portada /studio/reportes", () => {
  it("sin permiso de lectura de dinero muestra el aviso y no pinta el catálogo", async () => {
    mocks.denial =
      "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    await pintar();
    expect(mocks.required).toEqual(["reports"]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Centro de reportes" })).not.toBeInTheDocument();
  });

  it("con acceso vigente pinta el Centro con las 35 entradas", async () => {
    await pintar();
    expect(mocks.required).toEqual(["reports"]);
    expect(screen.getByRole("heading", { name: "Centro de reportes" })).toBeInTheDocument();
    expect(await screen.findByText(/24 reportes formales \+ 11 análisis existentes/)).toBeInTheDocument();
  });

  it("aunque el módulo esté concedido, sin rol contable no muestra ningún reporte", async () => {
    // Defensa en profundidad del catálogo: si la puerta superior cambiara, el
    // filtro por permiso del catálogo sigue cerrado sin lectura de dinero.
    mocks.denial = null;
    mocks.access = {
      role: "viewer",
      tenantId: "t-ficticio",
      userId: "u-viewer",
      warehouseScope: "all",
      overrides: {},
      grants: {},
    };
    await pintar();
    expect(await screen.findByText(/0 resultados/)).toBeInTheDocument();
    expect(document.querySelectorAll("[data-reporte-id]")).toHaveLength(0);
  });

  it("conserva la central heredada cuando viene ?cat=op&rep=routes", async () => {
    await pintar({ cat: "op", rep: "routes" });
    expect(screen.getByText(/Central heredada op routes/)).toBeInTheDocument();
  });

  it("conserva la central heredada cuando viene ?period= sin cat", async () => {
    await pintar({ period: "1A" });
    expect(screen.getByText(/Central heredada op/)).toBeInTheDocument();
  });

  it("cat=con sigue redirigiendo al Módulo Reportes", async () => {
    await expect(
      (ReportesPage as Page)({ searchParams: Promise.resolve({ cat: "con", rep: "iva" }) }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
    expect(mocks.redirected[0]).toMatch(/^\/studio\/reportes\/posicion-iva\?/);
  });

  it("DTD-AGT-038: Rendiciones aparece solo para admin con permiso de plataforma", async () => {
    mocks.plataforma = true;
    mocks.access = {
      role: "admin",
      tenantId: "t-ficticio",
      userId: "u-admin",
      warehouseScope: "all",
      overrides: {},
      grants: {},
    };
    await pintar();
    const enlace = screen.getByRole("link", { name: /Rendiciones/ });
    expect(enlace).toHaveAttribute("href", "/studio/rendiciones");
    cleanup();

    mocks.plataforma = false;
    await pintar();
    expect(screen.queryByRole("link", { name: /Rendiciones/ })).toBeNull();
    cleanup();

    mocks.plataforma = true;
    mocks.access = {
      role: "accounting",
      tenantId: "t-ficticio",
      userId: "u-contable",
      warehouseScope: "all",
      overrides: {},
      grants: {},
    };
    await pintar();
    expect(screen.queryByRole("link", { name: /Rendiciones/ })).toBeNull();
  });

  it("DTD-AGT-038: un no-admin platform-admin con grant de renditions ve su tarjeta sin abrir el catálogo de dinero", async () => {
    const DENEGACION = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const accesoBase = {
      role: "commercial",
      tenantId: "t-ficticio",
      warehouseScope: "all",
      overrides: {},
    };
    mocks.denial = DENEGACION;
    mocks.plataforma = true;
    mocks.access = {
      ...accesoBase,
      userId: "u-commercial",
      grants: {
        reports: { view: true, edit: false },
        renditions: { view: true, edit: false },
      },
    };
    await pintar();
    expect(screen.getByRole("heading", { name: "Centro de reportes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Rendiciones/ })).toHaveAttribute("href", "/studio/rendiciones");
    expect(screen.getByText(/0 resultados/)).toBeInTheDocument();
    expect(document.querySelectorAll("[data-reporte-id]")).toHaveLength(0);
    cleanup();

    // Sin grant de renditions, la denegación por rol no contable se mantiene.
    mocks.access = {
      ...accesoBase,
      userId: "u-solo-reports",
      grants: { reports: { view: true, edit: false } },
    };
    await pintar();
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Rendiciones/ })).toBeNull();
    cleanup();

    // Con grant de renditions pero sin ser platform admin, también se mantiene.
    mocks.plataforma = false;
    mocks.access = {
      ...accesoBase,
      userId: "u-no-plataforma",
      grants: {
        reports: { view: true, edit: false },
        renditions: { view: true, edit: false },
      },
    };
    await pintar();
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    cleanup();

    // Las rutas heredadas con parámetros siguen denegadas para roles no contables.
    mocks.plataforma = true;
    mocks.access = {
      ...accesoBase,
      userId: "u-commercial",
      grants: {
        reports: { view: true, edit: false },
        renditions: { view: true, edit: false },
      },
    };
    await pintar({ cat: "op", rep: "routes" });
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
  });

  it("solo la portada limpia usa el título Centro de reportes; la central heredada conserva el previo", async () => {
    expect(await generateMetadata({ searchParams: Promise.resolve({}) })).toEqual({
      title: "Centro de reportes",
    });
    expect(
      await generateMetadata({ searchParams: Promise.resolve({ cat: "op", rep: "routes" }) }),
    ).toEqual({ title: "Reportes & Analytics" });
    expect(
      await generateMetadata({ searchParams: Promise.resolve({ period: "1A" }) }),
    ).toEqual({ title: "Reportes & Analytics" });
    expect(
      await generateMetadata({ searchParams: Promise.resolve({ cat: "con", rep: "iva" }) }),
    ).toEqual({ title: "Reportes & Analytics" });
    expect(await generateMetadata({})).toEqual({ title: "Centro de reportes" });
  });
});
