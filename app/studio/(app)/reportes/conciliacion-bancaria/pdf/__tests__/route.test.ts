// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as unknown[],
  rendered: [] as unknown[],
  reporte: "presente" as
    | "presente"
    | "cuenta-invalida"
    | "sin-extractos"
    | "modulo-no-disponible",
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => state.denial,
}));
vi.mock("@/lib/studio/reports/contables/queries-conciliacion", () => ({
  consultarConciliacionBancaria: async (_s: unknown, filtros: unknown) => {
    state.consulted.push(filtros);
    return {
      reporte: {
        filtros,
        advertencias: [],
        moduloNoDisponible: state.reporte === "modulo-no-disponible",
        cuentaFiltradaNoEncontrada: state.reporte === "cuenta-invalida",
        sinExtractos: state.reporte === "sin-extractos",
      },
      opciones: { cuentas: [] },
    };
  },
}));
vi.mock("@/lib/studio/reports/contables/export-conciliacion", () => ({
  buildConciliacionPdf: (resultado: { filtros: unknown }) => ({
    titulo: "Reporte de conciliación bancaria",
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
  "http://x/studio/reportes/conciliacion-bancaria/pdf?desde=2026-03-01&hasta=2026-03-31&cuenta=a1&moneda=USD";

beforeEach(() => {
  state.denial = null;
  state.consulted = [];
  state.rendered = [];
  state.reporte = "presente";
});

describe("SDD-0755 · PDF del reporte de conciliación bancaria", () => {
  it("un rol granted no-accounting recibe 403 explícito y no consulta datos", async () => {
    state.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    const res = await GET(new Request(URL_VALIDA));
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(state.consulted).toEqual([]);
    expect(state.rendered).toEqual([]);
  });

  it("rechaza fechas inválidas, rango invertido o moneda sin tasa con 400", async () => {
    for (const url of [
      "http://x/studio/reportes/conciliacion-bancaria/pdf?desde=2026-03-31&hasta=2026-03-01",
      "http://x/studio/reportes/conciliacion-bancaria/pdf?desde=2026-02-31&hasta=2026-03-10",
      "http://x/studio/reportes/conciliacion-bancaria/pdf?moneda=VES",
    ]) {
      const res = await GET(new Request(url));
      expect(res.status).toBe(400);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    }
    expect(state.consulted).toEqual([]);
  });

  it("responde 400 si la cuenta filtrada no tiene extractos, no hay extractos o el módulo no está disponible", async () => {
    for (const caso of ["cuenta-invalida", "sin-extractos", "modulo-no-disponible"] as const) {
      state.reporte = caso;
      const res = await GET(new Request(URL_VALIDA));
      expect(res.status).toBe(400);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
      expect(state.rendered).toEqual([]);
    }
  });

  it("accounting/admin con acceso obtiene el PDF con los filtros aplicados", async () => {
    const res = await GET(
      new Request(
        "http://x/studio/reportes/conciliacion-bancaria/pdf?desde=2026-03-01&hasta=2026-03-31&cuenta=1.1.1.1&moneda=VES&tasa=36,5",
      ),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain(
      "dtd-cargo-conciliacion-bancaria-",
    );
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(state.consulted).toEqual([
      {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        cuenta: "1.1.1.1",
        moneda: "VES",
        tasa: 36.5,
      },
    ]);
    expect(state.rendered).toHaveLength(1);
  });
});
