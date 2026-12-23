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
  consultarBalanceGeneral: async (_s: unknown, filtros: unknown) => {
    state.consulted.push(filtros);
    return { filtros, advertencias: [] };
  },
}));
vi.mock("@/lib/studio/reports/contables/export", () => ({
  buildBalanceGeneralPdf: (resultado: { filtros: unknown }) => ({
    titulo: "Balance general a una fecha",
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
      headers: { "Content-Disposition": `attachment; filename="${opciones.nombreArchivo}"`, "Cache-Control": "private, no-store" },
    });
  },
}));

const { GET } = await import("../route");

const URL_VALIDA =
  "http://x/studio/reportes/balance-general/pdf?corte=2026-03-31&comparar=2026-02-28";

beforeEach(() => {
  state.denial = null;
  state.consulted = [];
  state.rendered = [];
});

describe("SDD-0748 · PDF del balance general", () => {
  it("un rol granted no-accounting recibe 403 explícito y no consulta datos", async () => {
    state.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(403);
    expect(state.consulted).toEqual([]);
    expect(state.rendered).toEqual([]);
  });

  it("rechaza un corte comparativo posterior al corte con 400", async () => {
    const res = await GET(
      new Request(
        "http://x/studio/reportes/balance-general/pdf?corte=2026-02-28&comparar=2026-03-31",
      ),
    );
    expect(res.status).toBe(400);
    expect(state.consulted).toEqual([]);
  });

  it("accounting/admin con acceso obtiene el PDF con los filtros aplicados", async () => {
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("dtd-cargo-balance-general-");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(state.consulted).toHaveLength(1);
    expect(state.rendered).toHaveLength(1);
  });
});
