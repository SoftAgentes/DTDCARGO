// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as unknown[],
  rendered: [] as unknown[],
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => state.denial,
}));
vi.mock("@/lib/studio/reports/contables/queries", () => ({
  consultarPylContenedores: async (_s: unknown, filtros: unknown) => {
    state.consulted.push(filtros);
    return {
      resultado: { filtros, advertencias: [] },
      opciones: { clientes: [], contenedores: [] },
    };
  },
}));
vi.mock("@/lib/studio/reports/contables/export", () => ({
  buildPlContenedorPdf: (resultado: { filtros: unknown }) => ({
    titulo: "P&L por contenedor",
    generadoEl: "2026-03-31",
    filtros: [],
    secciones: [],
    resultado,
  }),
}));
vi.mock("@/lib/studio/pdf/reporte-contable-pdf", () => ({
  ReporteContableDocument: () => null,
}));
vi.mock("@/lib/studio/pdf/pdf-response", () => ({
  respuestaPdf: async (doc: unknown, opciones: { nombreArchivo: string }) => {
    state.rendered.push(doc);
    return new Response("%PDF", {
      status: 200,
      headers: { "Content-Disposition": `attachment; filename="${opciones.nombreArchivo}"` },
    });
  },
}));

const { GET } = await import("../route");

const URL_VALIDA = "http://x/studio/reportes/pl-contenedor/pdf?desde=2026-03-01&hasta=2026-03-31";

beforeEach(() => {
  state.denial = null;
  state.consulted = [];
  state.rendered = [];
});

describe("SDD-0736 · PDF del P&L por contenedor", () => {
  it("un rol granted no-accounting recibe 403 explícito y no consulta datos", async () => {
    state.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(403);
    expect(await res.text()).toContain("Contabilidad o Administración");
    expect(state.consulted).toEqual([]);
    expect(state.rendered).toEqual([]);
  });

  it("accounting/admin con acceso obtiene el PDF con los filtros aplicados", async () => {
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("dtd-cargo-pyl-contenedor-");
    expect(state.consulted).toHaveLength(1);
    expect(state.consulted[0]).toMatchObject({
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "USD",
    });
    expect(state.rendered).toHaveLength(1);
  });
});
