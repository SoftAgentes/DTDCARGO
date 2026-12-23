// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as unknown[],
  rendered: [] as unknown[],
  reporte: null as unknown,
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => state.denial,
}));
vi.mock("@/lib/studio/reports/contables/queries", () => ({
  consultarLibroMayor: async (_s: unknown, filtros: unknown) => {
    state.consulted.push(filtros);
    return {
      reporte: state.reporte === "presente" ? { filtros, advertencias: [] } : null,
      opciones: { cuentas: [] },
    };
  },
}));
vi.mock("@/lib/studio/reports/contables/export", () => ({
  buildLibroMayorPdf: (resultado: { filtros: unknown }) => ({
    titulo: "Libro mayor por cuenta",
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
  "http://x/studio/reportes/libro-mayor/pdf?cuenta=a111&desde=2026-03-01&hasta=2026-03-31";

beforeEach(() => {
  state.denial = null;
  state.consulted = [];
  state.rendered = [];
  state.reporte = "presente";
});

describe("SDD-0750 · PDF del libro mayor por cuenta", () => {
  it("un rol granted no-accounting recibe 403 explícito y no consulta datos", async () => {
    state.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(403);
    expect(state.consulted).toEqual([]);
    expect(state.rendered).toEqual([]);
  });

  it("rechaza fechas inválidas o invertidas con 400", async () => {
    const res = await GET(
      new Request("http://x/studio/reportes/libro-mayor/pdf?cuenta=a111&desde=2026-03-31&hasta=2026-03-01"),
    );
    expect(res.status).toBe(400);
    expect(state.consulted).toEqual([]);
  });

  it("exige una cuenta en el PDF (400 si falta o no existe)", async () => {
    const sinCuenta = await GET(
      new Request("http://x/studio/reportes/libro-mayor/pdf?desde=2026-03-01&hasta=2026-03-31"),
    );
    expect(sinCuenta.status).toBe(400);
    expect(state.consulted).toEqual([]);

    state.reporte = null;
    const inexistente = await GET(new Request(URL_VALIDA));
    expect(inexistente.status).toBe(400);
    expect(state.rendered).toEqual([]);
  });

  it("accounting/admin con acceso obtiene el PDF con los filtros aplicados", async () => {
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("dtd-cargo-libro-mayor-");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(state.consulted).toEqual([
      {
        cuentaId: "a111",
        desde: "2026-03-01",
        hasta: "2026-03-31",
        moneda: "USD",
        tasa: null,
      },
    ]);
    expect(state.rendered).toHaveLength(1);
  });
});
