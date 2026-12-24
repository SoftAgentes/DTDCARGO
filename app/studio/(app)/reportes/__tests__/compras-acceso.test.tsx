/**
 * SDD-0754 · Acceso y validación de las páginas de compras (Fase 4):
 *  - exigen el módulo `reports` y SinPermisoReportes si el rol no lee dinero;
 *  - con filtros inválidos muestran el error y no consultan;
 *  - con acceso y filtros válidos consultan con los filtros normalizados;
 *  - los detalles fijan proveedor/producto.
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
  consultarComprasPorProveedor: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "compras-proveedor", filtros });
    return { resultado: { filtros, dimension: "proveedor" }, opciones: { proveedores: [], productos: [], contenedores: [] } };
  },
  consultarComprasPorProducto: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "compras-producto", filtros });
    return { resultado: { filtros, dimension: "producto" }, opciones: { proveedores: [], productos: [], contenedores: [] } };
  },
}));

vi.mock("../_components/ComprasReporteView", () => ({
  ComprasReporteView: ({ modo, resultado }: { modo?: string; resultado?: { dimension?: string } }) => (
    <div>Vista compras {modo ?? "resumen"} {resultado?.dimension}</div>
  ),
}));

const { default: ComprasProveedorPage } = await import("../compras-proveedor/page");
const { default: ComprasProveedorDetallePage } = await import("../compras-proveedor/[proveedor]/page");
const { default: ComprasProductoPage } = await import("../compras-producto/page");
const { default: ComprasProductoDetallePage } = await import("../compras-producto/[producto]/page");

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
});
afterEach(() => cleanup());

describe("SDD-0754 · acceso y validación de páginas de compras", () => {
  it.each([
    ["compras por proveedor", ComprasProveedorPage],
    ["compras por producto", ComprasProductoPage],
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

  it("el detalle de compras también exige reports y respeta la denegación", async () => {
    mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    await pintarDetalle(ComprasProveedorDetallePage as unknown as DetailPage, "proveedor", "p:p1");
    expect(mocks.requiredModules).toEqual(["reports"]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(mocks.consulted).toEqual([]);
    cleanup();
    await pintarDetalle(ComprasProductoDetallePage as unknown as DetailPage, "producto", "desc:FLETE");
    expect(mocks.requiredModules).toEqual(["reports", "reports"]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(mocks.consulted).toEqual([]);
  });

  it("con fechas inválidas o invertidas muestra errores y no consulta", async () => {
    for (const PageComp of [ComprasProveedorPage, ComprasProductoPage] as Page[]) {
      cleanup();
      await pintar(PageComp, { desde: "2026-03-31", hasta: "2026-03-01" });
      expect(mocks.consulted).toEqual([]);
      expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    }
  });

  it("rechaza moneda sin tasa explícita y no consulta", async () => {
    await pintar(ComprasProveedorPage, { moneda: "VES" });
    expect(mocks.consulted).toEqual([]);
    cleanup();
    await pintar(ComprasProductoPage, { moneda: "CNY" });
    expect(mocks.consulted).toEqual([]);
  });

  it("con filtros válidos consulta con proveedor, producto, contenedor, moneda y tasa", async () => {
    await pintar(ComprasProveedorPage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      proveedor: "cn:cn1",
      producto: "desc:FLETE",
      contenedor: "con1",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "compras-proveedor",
        filtros: {
          desde: "2026-03-01",
          hasta: "2026-03-31",
          proveedor: "cn:cn1",
          producto: "desc:FLETE",
          contenedor: "con1",
          moneda: "VES",
          tasa: 36.5,
        },
      },
    ]);
  });

  it("los detalles fijan proveedor o producto sin perder los demás filtros", async () => {
    await pintarDetalle(ComprasProveedorDetallePage as unknown as DetailPage, "proveedor", "p:p1", {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      producto: "desc:FLETE",
    });
    expect(mocks.consulted[0]).toEqual({
      fn: "compras-proveedor",
      filtros: {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        proveedor: "p:p1",
        producto: "desc:FLETE",
        contenedor: null,
        moneda: "USD",
        tasa: null,
      },
    });
    cleanup();

    await pintarDetalle(ComprasProductoDetallePage as unknown as DetailPage, "producto", "desc:FLETE", {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      proveedor: "cn:cn1",
    });
    expect(mocks.consulted[1]).toEqual({
      fn: "compras-producto",
      filtros: {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        proveedor: "cn:cn1",
        producto: "desc:FLETE",
        contenedor: null,
        moneda: "USD",
        tasa: null,
      },
    });
    expect(screen.getByText(/Vista compras detalle/)).toBeInTheDocument();
  });
});
