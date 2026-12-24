/**
 * SDD-0753 · Acceso de las páginas de presupuesto:
 *  - reporte: exige reports, muestra SinPermisoReportes sin rol contable,
 *    valida filtros sin calcular y consulta con filtros normalizados.
 *  - captura: exige reports y edición de Contabilidad (accounting/admin),
 *    no consulta datos si falta permiso y pasa versión/mes normalizados.
 */
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  denial: null as string | null,
  edicionDenial: null as string | null,
  consultas: [] as { fn: string; filtros?: unknown }[],
  modulos: [] as string[],
  propsCaptura: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  requireModuleView: async (modulo: string) => {
    mocks.modulos.push(modulo);
  },
  moduleEditDenial: async () => mocks.edicionDenial,
}));
vi.mock("@/lib/studio/reports/contables/access", () => ({
  denegacionLecturaReportesContables: async () => mocks.denial,
}));
vi.mock("@/lib/studio/reports/contables/queries", () => ({
  consultarPresupuestoVsReal: async (_s: unknown, filtros: unknown) => {
    mocks.consultas.push({ fn: "reporte", filtros });
    return { ok: true };
  },
  consultarPresupuestoCaptura: async () => {
    mocks.consultas.push({ fn: "captura" });
    return {
      cuentas: [{ id: "g61", code: "6.1", name: "Sueldos", type: "G" }],
      lineas: [],
      versiones: [{ version: "2026-v1", responsable: "Ana", actualizadoEl: null, lineas: 0 }],
      migracionPendiente: false,
    };
  },
}));
vi.mock("../presupuesto-vs-real/_components/PresupuestoVsRealView", () => ({
  PresupuestoVsRealView: () => <div>Vista presupuesto vs real</div>,
}));
vi.mock("../presupuesto/_components/PresupuestoCapturaClient", () => ({
  PresupuestoCapturaClient: (props: Record<string, unknown>) => {
    mocks.propsCaptura.push(props);
    return <div>Vista captura de presupuesto</div>;
  },
}));

const { default: ReportePage } = await import("../presupuesto-vs-real/page");
const { default: CapturaPage } = await import("../presupuesto/page");

type Page = (props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => Promise<ReactNode>;

async function pintar(PageComp: Page, raw: Record<string, string> = {}) {
  render(await PageComp({ searchParams: Promise.resolve(raw) }));
}

beforeEach(() => {
  mocks.denial = null;
  mocks.edicionDenial = null;
  mocks.consultas = [];
  mocks.modulos = [];
  mocks.propsCaptura = [];
});
afterEach(() => cleanup());

describe("SDD-0753 · acceso y validación de páginas de presupuesto", () => {
  it("el reporte exige reports y muestra SinPermisoReportes sin rol contable", async () => {
    mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    await pintar(ReportePage);
    expect(mocks.modulos).toEqual(["reports"]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(screen.getByText(mocks.denial)).toBeInTheDocument();
    expect(mocks.consultas).toEqual([]);
  });

  it("el reporte con filtros inválidos muestra errores y no calcula", async () => {
    await pintar(ReportePage, { desde: "2026-03-31", hasta: "2026-03-01" });
    expect(mocks.consultas).toEqual([]);
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(screen.getByText(/no puede ser posterior/)).toBeInTheDocument();
  });

  it("el reporte con acceso y filtros válidos consulta normalizado cuenta, versión, moneda y tasa", async () => {
    await pintar(ReportePage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      cuenta: "g6",
      version: "2026-v1",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consultas).toEqual([
      {
        fn: "reporte",
        filtros: {
          desde: "2026-03-01",
          hasta: "2026-03-31",
          cuenta: "g6",
          version: "2026-v1",
          moneda: "VES",
          tasa: 36.5,
        },
      },
    ]);
    expect(screen.getByText("Vista presupuesto vs real")).toBeInTheDocument();
  });

  it("la captura muestra SinPermisoReportes sin lectura de dinero", async () => {
    mocks.denial = "Sin lectura de dinero.";
    await pintar(CapturaPage);
    expect(mocks.modulos).toEqual(["reports"]);
    expect(mocks.consultas).toEqual([]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
  });

  it("la captura exige edición de Contabilidad y no consulta datos si falta", async () => {
    mocks.edicionDenial = "No tienes permiso para realizar esta acción.";
    await pintar(CapturaPage);
    expect(mocks.consultas).toEqual([]);
    expect(screen.getByText("Sin permiso para editar el presupuesto")).toBeInTheDocument();
  });

  it("la captura con permiso consulta insumos y normaliza mes y versión", async () => {
    await pintar(CapturaPage, { version: " 2026-v2 ", mes: "2026-04" });
    expect(mocks.consultas).toEqual([{ fn: "captura" }]);
    expect(screen.getByText("Vista captura de presupuesto")).toBeInTheDocument();
    expect(mocks.propsCaptura[0]).toMatchObject({
      migracionPendiente: false,
      versionInicial: "2026-v2",
      mesInicial: "2026-04",
    });
  });
});
