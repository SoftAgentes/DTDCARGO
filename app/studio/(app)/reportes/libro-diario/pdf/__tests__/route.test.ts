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
  consultarLibroDiario: async (_s: unknown, filtros: unknown) => {
    state.consulted.push(filtros);
    return {
      reporte: { filtros, lineas: [], advertencias: [] },
      opciones: { cuentas: [], origenes: [] },
    };
  },
}));
vi.mock("@/lib/studio/reports/contables/export", () => ({
  buildLibroDiarioPdf: (resultado: { filtros: unknown }) => ({
    titulo: "Libro diario / lista de transacciones",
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
      headers: {
        "Content-Disposition": `attachment; filename="${opciones.nombreArchivo}"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
}));

const { GET } = await import("../route");

const URL_VALIDA =
  "http://x/studio/reportes/libro-diario/pdf?desde=2026-03-01&hasta=2026-03-31&cuenta=a111&origen=invoice";

beforeEach(() => {
  state.denial = null;
  state.consulted = [];
  state.rendered = [];
});

describe("SDD-0750 · PDF del libro diario", () => {
  it("un rol granted no-accounting recibe 403 explícito y no consulta datos", async () => {
    state.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(403);
    expect(state.consulted).toEqual([]);
    expect(state.rendered).toEqual([]);
  });

  it("rechaza fechas inválidas y moneda sin tasa con 400", async () => {
    const fecha = await GET(
      new Request("http://x/studio/reportes/libro-diario/pdf?desde=2026-02-31&hasta=2026-03-31"),
    );
    expect(fecha.status).toBe(400);
    expect(state.consulted).toEqual([]);

    const sinTasa = await GET(
      new Request("http://x/studio/reportes/libro-diario/pdf?desde=2026-03-01&hasta=2026-03-31&moneda=VES"),
    );
    expect(sinTasa.status).toBe(400);
    expect(state.consulted).toEqual([]);
  });

  it("accounting/admin con acceso obtiene el PDF con los filtros aplicados", async () => {
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("dtd-cargo-libro-diario-");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(state.consulted).toEqual([
      {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        cuenta: "a111",
        origen: "invoice",
        moneda: "USD",
        tasa: null,
      },
    ]);
    expect(state.rendered).toHaveLength(1);
  });
});
