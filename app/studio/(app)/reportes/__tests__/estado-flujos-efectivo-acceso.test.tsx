/**
 * SDD-0752 · Acceso y validación de la página de estado de flujos de efectivo
 * (3 secciones):
 *  - exige el módulo `reports` y SinPermisoReportes si el rol no lee dinero;
 *  - con filtros inválidos muestra el error y no consulta;
 *  - con acceso y filtros válidos consulta con los filtros normalizados.
 */
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  denial: null as string | null,
  consulted: [] as unknown[],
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
  consultarEstadoFlujosEfectivo: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push(filtros);
    return { reporte: { filtros }, opciones: { cuentas: [] } };
  },
}));
vi.mock("../estado-flujos-efectivo/_components/EstadoFlujosEfectivoView", () => ({
  EstadoFlujosEfectivoView: () => <div>Vista estado de flujos de efectivo</div>,
}));

const { default: EstadoFlujosEfectivoPage } = await import(
  "../estado-flujos-efectivo/page"
);

type Page = (props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => Promise<ReactNode>;

async function pintar(PageComp: Page, raw: Record<string, string> = {}) {
  render(await PageComp({ searchParams: Promise.resolve(raw) }));
}

beforeEach(() => {
  mocks.denial = null;
  mocks.consulted = [];
  mocks.requiredModules = [];
});
afterEach(() => cleanup());

describe("SDD-0752 · acceso y validación de la página de estado de flujos de efectivo", () => {
  it("exige reports y muestra SinPermisoReportes si el rol no lee dinero", async () => {
    mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
    await pintar(EstadoFlujosEfectivoPage);
    expect(mocks.requiredModules).toEqual(["reports"]);
    expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
    expect(screen.getByText(mocks.denial)).toBeInTheDocument();
    expect(mocks.consulted).toEqual([]);
  });

  it("con fechas inválidas o invertidas muestra errores y no consulta", async () => {
    await pintar(EstadoFlujosEfectivoPage, { desde: "2026-03-31", hasta: "2026-03-01" });
    expect(mocks.consulted).toEqual([]);
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(screen.getByText(/no puede ser posterior/)).toBeInTheDocument();
    cleanup();
    await pintar(EstadoFlujosEfectivoPage, { desde: "2026-02-31" });
    expect(mocks.consulted).toEqual([]);
  });

  it("rechaza moneda sin tasa explícita y no consulta", async () => {
    await pintar(EstadoFlujosEfectivoPage, { moneda: "VES" });
    expect(mocks.consulted).toEqual([]);
    cleanup();
    await pintar(EstadoFlujosEfectivoPage, { moneda: "CNY", tasa: "0" });
    expect(mocks.consulted).toEqual([]);
  });

  it("con filtros válidos consulta con cuenta, rango y moneda normalizados", async () => {
    await pintar(EstadoFlujosEfectivoPage, {
      cuenta: " a1111 ",
      desde: "2026-03-01",
      hasta: "2026-03-10",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consulted).toEqual([
      {
        cuenta: "a1111",
        desde: "2026-03-01",
        hasta: "2026-03-10",
        moneda: "VES",
        tasa: 36.5,
      },
    ]);
    expect(screen.getByText("Vista estado de flujos de efectivo")).toBeInTheDocument();
  });

  it("sin cuenta consulta con cuenta null para ver todas las cuentas de efectivo", async () => {
    await pintar(EstadoFlujosEfectivoPage, { desde: "2026-03-01", hasta: "2026-03-10" });
    expect(mocks.consulted).toEqual([
      {
        cuenta: null,
        desde: "2026-03-01",
        hasta: "2026-03-10",
        moneda: "USD",
        tasa: null,
      },
    ]);
  });
});
