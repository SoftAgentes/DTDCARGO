// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  denial: null as string | null,
  consultas: [] as unknown[],
  renderizados: [] as unknown[],
  cuentaFiltradaNoEncontrada: false,
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => state.denial,
}));
vi.mock("@/lib/studio/reports/contables/queries", () => ({
  consultarPresupuestoVsReal: async (_s: unknown, filtros: unknown) => {
    state.consultas.push(filtros);
    return {
      filtros,
      advertencias: [],
      cuentaFiltradaNoEncontrada: state.cuentaFiltradaNoEncontrada,
      sinPresupuesto: false,
    };
  },
}));
vi.mock("@/lib/studio/reports/contables/export", () => ({
  buildPresupuestoPdf: (resultado: { filtros: unknown }) => ({
    titulo: "Presupuesto vs real",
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
    state.renderizados.push(doc);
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
  "http://x/studio/reportes/presupuesto-vs-real/pdf?desde=2026-03-01&hasta=2026-03-31";

beforeEach(() => {
  state.denial = null;
  state.consultas = [];
  state.renderizados = [];
  state.cuentaFiltradaNoEncontrada = false;
});

describe("SDD-0753 · PDF de Presupuesto vs real", () => {
  it("un rol granted no-accounting recibe 403 explícito y no consulta datos", async () => {
    state.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(403);
    expect(state.consultas).toEqual([]);
    expect(state.renderizados).toEqual([]);
  });

  it("rechaza filtros inválidos con 400 y no consulta", async () => {
    const res = await GET(
      new Request(
        "http://x/studio/reportes/presupuesto-vs-real/pdf?desde=2026-03-31&hasta=2026-03-01",
      ),
    );
    expect(res.status).toBe(400);
    expect(state.consultas).toEqual([]);
  });

  it("rechaza cuenta filtrada inexistente con 400 y no renderiza", async () => {
    state.cuentaFiltradaNoEncontrada = true;
    const res = await GET(new Request(`${URL_VALIDA}&cuenta=no-existe`));
    expect(res.status).toBe(400);
    expect(state.consultas).toHaveLength(1);
    expect(state.renderizados).toEqual([]);
  });

  it("accounting/admin con acceso obtiene el PDF con los filtros aplicados", async () => {
    const res = await GET(new Request(`${URL_VALIDA}&moneda=VES&tasa=36,5&version=2026-v1`));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("dtd-cargo-presupuesto-vs-real-");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(state.consultas).toEqual([
      {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        cuenta: null,
        version: "2026-v1",
        moneda: "VES",
        tasa: 36.5,
      },
    ]);
    expect(state.renderizados).toHaveLength(1);
  });

  it("permite exportar el estado vacío honesto (sin presupuesto) con 200", async () => {
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(200);
    expect(state.renderizados).toHaveLength(1);
  });
});
