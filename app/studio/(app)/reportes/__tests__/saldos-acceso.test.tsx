import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as { fn: string; filtros: unknown }[],
  requiredModules: [] as string[],
  viewed: [] as {
    modo?: string;
    grupoKey?: string;
    lado?: string;
  }[],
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
  consultarSaldosPorCliente: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "saldos-cliente", filtros });
    return {
      resultado: { lado: "cliente", filtros },
      opciones: { clientes: [], proveedores: [], contenedores: [] },
    };
  },
  consultarSaldosPorProveedor: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "saldos-proveedor", filtros });
    return {
      resultado: { lado: "proveedor", filtros },
      opciones: { clientes: [], proveedores: [], contenedores: [] },
    };
  },
}));
vi.mock("../_components/SaldosReporteView", () => ({
  SaldosReporteView: ({
    resultado,
    modo,
    grupoKey,
  }: {
    resultado: { lado?: string };
    modo?: string;
    grupoKey?: string;
  }) => {
    mocks.viewed.push({ modo, grupoKey, lado: resultado?.lado });
    return <div>Vista saldos {resultado?.lado ?? ""} {modo ?? "resumen"} {grupoKey ?? ""}</div>;
  },
}));

const { default: SaldosClientePage } = await import("../saldos-cliente/page");
const { default: SaldosClienteDetallePage } = await import("../saldos-cliente/[cliente]/page");
const { default: SaldosProveedorPage } = await import("../saldos-proveedor/page");
const { default: SaldosProveedorDetallePage } = await import(
  "../saldos-proveedor/[proveedor]/page"
);

type Page = (props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => Promise<ReactNode>;
type DetailPage = (props: {
  params: Promise<Record<string, string>>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => Promise<ReactNode>;

async function pintar(PageComp: Page, raw: Record<string, string> = {}) {
  render(await PageComp({ searchParams: Promise.resolve(raw) }));
}

async function pintarDetalle(
  PageComp: DetailPage,
  param: string,
  clave: string,
  raw: Record<string, string> = {},
) {
  render(
    await PageComp({
      params: Promise.resolve({ [param]: clave }),
      searchParams: Promise.resolve(raw),
    }),
  );
}

beforeEach(() => {
  mocks.denial = null;
  mocks.consulted = [];
  mocks.requiredModules = [];
  mocks.viewed = [];
});
afterEach(() => cleanup());

describe("SDD-0756 · acceso y validación de páginas de Saldos", () => {
  it.each([
    ["saldos por cliente", SaldosClientePage],
    ["saldos por proveedor", SaldosProveedorPage],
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

  it("los detalles exigen reports y muestran SinPermisoReportes sin consultar", async () => {
    mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    await pintarDetalle(SaldosClienteDetallePage as unknown as DetailPage, "cliente", "DTD-0001");
    expect(mocks.requiredModules).toEqual(["reports"]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(mocks.consulted).toEqual([]);
    cleanup();

    mocks.requiredModules = [];
    await pintarDetalle(SaldosProveedorDetallePage as unknown as DetailPage, "proveedor", "SUP1");
    expect(mocks.requiredModules).toEqual(["reports"]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(mocks.consulted).toEqual([]);
  });

  it("con fechas inválidas o comparativo no anterior muestra errores y no consulta", async () => {
    for (const PageComp of [SaldosClientePage, SaldosProveedorPage] as Page[]) {
      cleanup();
      await pintar(PageComp, { corte: "2026-02-28", comparar: "2026-03-31" });
      expect(mocks.consulted).toEqual([]);
      expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    }
    cleanup();
    await pintar(SaldosClientePage, { corte: "2026-02-30" });
    expect(mocks.consulted).toEqual([]);
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
  });

  it("rechaza moneda sin tasa explícita y no consulta", async () => {
    await pintar(SaldosClientePage, {
      corte: "2026-03-31",
      comparar: "2026-02-28",
      moneda: "VES",
    });
    expect(mocks.consulted).toEqual([]);
    cleanup();
    await pintar(SaldosProveedorPage, {
      corte: "2026-03-31",
      comparar: "2026-02-28",
      moneda: "CNY",
    });
    expect(mocks.consulted).toEqual([]);
  });

  it("con filtros válidos consulta con corte, comparativo, cliente, contenedor, moneda y tasa normalizados", async () => {
    await pintar(SaldosClientePage, {
      corte: "2026-03-31",
      comparar: "2026-02-28",
      cliente: "dtd-0002",
      contenedor: "C1",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "saldos-cliente",
        filtros: {
          corte: "2026-03-31",
          corteAnterior: "2026-02-28",
          cliente: "DTD-0002",
          proveedor: null,
          contenedor: "C1",
          moneda: "VES",
          tasa: 36.5,
        },
      },
    ]);
    expect(mocks.viewed).toEqual([{ modo: undefined, grupoKey: undefined, lado: "cliente" }]);
  });

  it("saldos por proveedor envía proveedor y contenedor normalizados", async () => {
    await pintar(SaldosProveedorPage, {
      corte: "2026-03-31",
      comparar: "2026-02-28",
      proveedor: "SUP1",
      contenedor: "C1",
      moneda: "USD",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "saldos-proveedor",
        filtros: {
          corte: "2026-03-31",
          corteAnterior: "2026-02-28",
          cliente: null,
          proveedor: "SUP1",
          contenedor: "C1",
          moneda: "USD",
          tasa: null,
        },
      },
    ]);
    expect(mocks.viewed).toEqual([{ modo: undefined, grupoKey: undefined, lado: "proveedor" }]);
  });

  it("los detalles fijan cliente o proveedor y abren la vista en modo detalle", async () => {
    await pintarDetalle(SaldosClienteDetallePage as unknown as DetailPage, "cliente", "DTD-0002", {
      corte: "2026-03-31",
      comparar: "2026-02-28",
      contenedor: "C1",
    });
    expect(mocks.consulted[0]).toEqual({
      fn: "saldos-cliente",
      filtros: {
        corte: "2026-03-31",
        corteAnterior: "2026-02-28",
        cliente: "DTD-0002",
        proveedor: null,
        contenedor: "C1",
        moneda: "USD",
        tasa: null,
      },
    });
    expect(mocks.viewed[0]).toMatchObject({ modo: "detalle", grupoKey: "DTD-0002" });
    cleanup();

    await pintarDetalle(
      SaldosProveedorDetallePage as unknown as DetailPage,
      "proveedor",
      "SUP1",
      { corte: "2026-03-31", comparar: "2026-02-28", moneda: "USD" },
    );
    expect(mocks.consulted[1]).toEqual({
      fn: "saldos-proveedor",
      filtros: {
        corte: "2026-03-31",
        corteAnterior: "2026-02-28",
        cliente: null,
        proveedor: "SUP1",
        contenedor: null,
        moneda: "USD",
        tasa: null,
      },
    });
    expect(mocks.viewed[1]).toMatchObject({ modo: "detalle", grupoKey: "SUP1" });
  });
});
