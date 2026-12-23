/**
 * SDD-0749 · Acceso y validación de las páginas de ventas y gastos (Fase 2B):
 *  - exigen el módulo `reports` y SinPermisoReportes si el rol no lee dinero;
 *  - con filtros inválidos muestran el error y no consultan;
 *  - con acceso y filtros válidos consultan con los filtros normalizados;
 *  - los detalles fijan cliente/proveedor/cuenta;
 *  - Aging acepta `lado` sin cambiar su URL base.
 */
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as { fn: string; filtros: unknown }[],
  requiredModules: [] as string[],
  agingLado: "no-montado",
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
  consultarVentasPorCliente: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "ventas-cliente", filtros });
    return { resultado: { filtros }, opciones: { clientes: [], contenedores: [] } };
  },
  consultarIngresosPorCliente: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "ingresos-cliente", filtros });
    return { resultado: { filtros }, opciones: { clientes: [], contenedores: [] } };
  },
  consultarVentasPorProducto: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "ventas-producto", filtros });
    return { resultado: { filtros }, opciones: { clientes: [], contenedores: [] } };
  },
  consultarGastosPorProveedor: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "gastos-proveedor", filtros });
    return { resultado: { filtros }, opciones: { proveedores: [], cuentas: [], contenedores: [] } };
  },
  consultarGastosPorCuenta: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "gastos-cuenta", filtros });
    return { resultado: { filtros }, opciones: { proveedores: [], cuentas: [], contenedores: [] } };
  },
  consultarAging: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "aging", filtros });
    return { resultado: { filtros }, opciones: { clientes: [], contenedores: [] } };
  },
}));

vi.mock("../ventas-cliente/_components/VentasClienteView", () => ({
  VentasClienteView: ({ modo }: { modo?: string }) => <div>Vista ventas cliente {modo ?? "resumen"}</div>,
}));
vi.mock("../ingresos-cliente/_components/IngresosClienteView", () => ({
  IngresosClienteView: () => <div>Vista ingresos cliente</div>,
}));
vi.mock("../ventas-producto/_components/VentasProductoView", () => ({
  VentasProductoView: ({ modo, grupoKey }: { modo?: string; grupoKey?: string }) => (
    <div>Vista ventas producto {modo ?? "resumen"} {grupoKey}</div>
  ),
}));
vi.mock("../_components/GastosReporteView", () => ({
  GastosReporteView: ({ modo }: { modo?: string }) => <div>Vista gastos {modo ?? "resumen"}</div>,
}));
vi.mock("../aging/_components/AgingView", () => ({
  AgingView: ({ ladoVisible }: { ladoVisible?: string | null }) => {
    mocks.agingLado = ladoVisible ?? "ambos";
    return <div>Vista aging {ladoVisible ?? "ambos"}</div>;
  },
}));

const { default: VentasClientePage } = await import("../ventas-cliente/page");
const { default: VentasClienteDetallePage } = await import("../ventas-cliente/[cliente]/page");
const { default: IngresosClientePage } = await import("../ingresos-cliente/page");
const { default: VentasProductoPage } = await import("../ventas-producto/page");
const { default: VentasProductoDetallePage } = await import("../ventas-producto/[grupo]/page");
const { default: GastosProveedorPage } = await import("../gastos-proveedor/page");
const { default: GastosProveedorDetallePage } = await import("../gastos-proveedor/[proveedor]/page");
const { default: GastosCuentaPage } = await import("../gastos-cuenta/page");
const { default: GastosCuentaDetallePage } = await import("../gastos-cuenta/[cuenta]/page");
const { default: AgingPage } = await import("../aging/page");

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
  mocks.agingLado = "no-montado";
});
afterEach(() => cleanup());

describe("SDD-0749 · acceso y validación de páginas de ventas y gastos", () => {
  it.each([
    ["ventas por cliente", VentasClientePage],
    ["ingresos por cliente", IngresosClientePage],
    ["ventas por producto", VentasProductoPage],
    ["gastos por proveedor", GastosProveedorPage],
    ["gastos por cuenta", GastosCuentaPage],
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

  it("con fechas inválidas o invertidas muestra errores y no consulta en ningún reporte", async () => {
    for (const PageComp of [
      VentasClientePage,
      IngresosClientePage,
      VentasProductoPage,
      GastosProveedorPage,
      GastosCuentaPage,
    ] as Page[]) {
      cleanup();
      await pintar(PageComp, { desde: "2026-03-31", hasta: "2026-03-01" });
      expect(mocks.consulted).toEqual([]);
      expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    }
  });

  it("rechaza moneda sin tasa explícita y no consulta", async () => {
    await pintar(VentasClientePage, { moneda: "VES" });
    expect(mocks.consulted).toEqual([]);
    cleanup();
    await pintar(GastosProveedorPage, { moneda: "CNY" });
    expect(mocks.consulted).toEqual([]);
  });

  it("con filtros válidos consulta con cliente, contenedor, moneda y tasa normalizadas", async () => {
    await pintar(VentasClientePage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      cliente: "dtd-001",
      contenedor: "con1",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "ventas-cliente",
        filtros: {
          desde: "2026-03-01",
          hasta: "2026-03-31",
          cliente: "DTD-001",
          contenedor: "con1",
          moneda: "VES",
          tasa: 36.5,
        },
      },
    ]);
  });

  it("los gastos envían proveedor, cuenta, contenedor y moneda normalizados", async () => {
    await pintar(GastosCuentaPage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      proveedor: "p1",
      cuenta: "g61",
      contenedor: "con1",
      moneda: "USD",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "gastos-cuenta",
        filtros: {
          desde: "2026-03-01",
          hasta: "2026-03-31",
          proveedor: "p1",
          cuenta: "g61",
          contenedor: "con1",
          moneda: "USD",
          tasa: null,
        },
      },
    ]);
  });

  it("los detalles fijan cliente, proveedor y cuenta sin perder los demás filtros", async () => {
    await pintarDetalle(VentasClienteDetallePage as unknown as DetailPage, "cliente", "DTD-001", {
      desde: "2026-03-01",
      hasta: "2026-03-31",
    });
    expect(mocks.consulted[0]).toEqual({
      fn: "ventas-cliente",
      filtros: {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        cliente: "DTD-001",
        contenedor: null,
        moneda: "USD",
        tasa: null,
      },
    });
    cleanup();

    await pintarDetalle(GastosProveedorDetallePage as unknown as DetailPage, "proveedor", "p1", {
      desde: "2026-03-01",
      hasta: "2026-03-31",
    });
    expect(mocks.consulted[1].filtros).toMatchObject({ proveedor: "p1", cuenta: null });
    cleanup();

    await pintarDetalle(GastosCuentaDetallePage as unknown as DetailPage, "cuenta", "g61", {
      desde: "2026-03-01",
      hasta: "2026-03-31",
    });
    expect(mocks.consulted[2].filtros).toMatchObject({ proveedor: null, cuenta: "g61" });
    cleanup();

    await pintarDetalle(VentasProductoDetallePage as unknown as DetailPage, "grupo", "item:i1", {
      desde: "2026-03-01",
      hasta: "2026-03-31",
    });
    expect(mocks.consulted[3]).toEqual({
      fn: "ventas-producto",
      filtros: {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        cliente: null,
        contenedor: null,
        moneda: "USD",
        tasa: null,
      },
    });
    expect(screen.getByText(/item:i1/)).toBeInTheDocument();
  });

  it("Aging conserva /studio/reportes/aging y acepta lado=cxc o lado=cxp", async () => {
    await pintar(AgingPage, { desde: "2026-03-01", hasta: "2026-03-31" });
    expect(mocks.agingLado).toBe("ambos");
    cleanup();
    await pintar(AgingPage, { desde: "2026-03-01", hasta: "2026-03-31", lado: "cxc" });
    expect(mocks.agingLado).toBe("cxc");
    cleanup();
    await pintar(AgingPage, { desde: "2026-03-01", hasta: "2026-03-31", lado: "cxp" });
    expect(mocks.agingLado).toBe("cxp");
  });
});
