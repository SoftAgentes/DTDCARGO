// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as unknown[],
  rendered: [] as unknown[],
  built: [] as unknown[],
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => state.denial,
}));
vi.mock("@/lib/studio/reports/contables/queries", () => ({
  consultarComprasPorProveedor: async (_s: unknown, filtros: unknown) => {
    state.consulted.push(filtros);
    return {
      resultado: { filtros, advertencias: [], dimension: "proveedor" },
      opciones: { proveedores: [], productos: [], contenedores: [] },
    };
  },
}));
vi.mock("@/lib/studio/reports/contables/export", () => ({
  buildComprasProveedorPdf: (...args: unknown[]) => {
    state.built.push(args);
    return {
      titulo: "Reporte",
      generadoEl: "2026-03-31",
      filtros: [],
      secciones: [],
    };
  },
}));
vi.mock("@/lib/studio/pdf/reporte-contable-pdf", () => ({
  ReporteContableDocument: () => null,
}));
vi.mock("@/lib/studio/pdf/pdf-response", () => ({
  respuestaPdf: async (doc: unknown, opciones: { nombreArchivo: string }) => {
    state.rendered.push(doc);
    return new Response("%PDF", {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="${opciones.nombreArchivo}"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
}));

const { GET } = await import("../route");

beforeEach(() => {
  state.denial = null;
  state.consulted = [];
  state.rendered = [];
  state.built = [];
});

describe("SDD-0754 · PDF de compras-proveedor", () => {
  it("un rol granted no-accounting recibe 403 explícito y no consulta datos", async () => {
    state.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const res = await GET(new Request("http://x/studio/reportes/compras-proveedor/pdf?desde=2026-03-01&hasta=2026-03-31"));
    expect(res.status).toBe(403);
    expect(state.consulted).toEqual([]);
    expect(state.rendered).toEqual([]);
  });

  it("rechaza filtros inválidos con 400 y no consulta", async () => {
    const res = await GET(new Request("http://x/studio/reportes/compras-proveedor/pdf?desde=2026-03-31&hasta=2026-03-01"));
    expect(res.status).toBe(400);
    expect(state.consulted).toEqual([]);
  });

  it("rechaza moneda sin tasa explícita con 400", async () => {
    const res = await GET(new Request("http://x/studio/reportes/compras-proveedor/pdf?moneda=VES"));
    expect(res.status).toBe(400);
    expect(state.consulted).toEqual([]);
  });

  it("accounting/admin con acceso obtiene el PDF con los filtros aplicados", async () => {
    const res = await GET(
      new Request(
        "http://x/studio/reportes/compras-proveedor/pdf?desde=2026-03-01&hasta=2026-03-31&proveedor=cn:cn1&producto=desc:FLETE&contenedor=con1",
      ),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("dtd-cargo-compras-por-proveedor-");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(state.consulted).toHaveLength(1);
    expect(state.consulted[0]).toMatchObject({
      proveedor: "cn:cn1",
      producto: "desc:FLETE",
      contenedor: "con1",
    });
    expect(state.rendered).toHaveLength(1);
    expect(state.built).toHaveLength(1);
  });
});
