/**
 * SDD-0750 · Acceso y validación de las páginas de libros contables:
 *  - exigen el módulo `reports` y SinPermisoReportes si el rol no lee dinero;
 *  - con filtros inválidos muestran el error y no consultan;
 *  - con acceso y filtros válidos consultan con los filtros normalizados.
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
  consultarLibroMayor: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "libro-mayor", filtros });
    return { reporte: null, opciones: { cuentas: [] } };
  },
  consultarLibroDiario: async (_s: unknown, filtros: unknown) => {
    mocks.consulted.push({ fn: "libro-diario", filtros });
    return { reporte: { filtros }, opciones: { cuentas: [], origenes: [] } };
  },
}));
vi.mock("../libro-mayor/_components/LibroMayorView", () => ({
  LibroMayorView: () => <div>Vista libro mayor</div>,
}));
vi.mock("../libro-diario/_components/LibroDiarioView", () => ({
  LibroDiarioView: () => <div>Vista libro diario</div>,
}));

const { default: LibroMayorPage } = await import("../libro-mayor/page");
const { default: LibroDiarioPage } = await import("../libro-diario/page");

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

describe("SDD-0750 · acceso y validación de páginas de libros", () => {
  it.each([
    ["libro mayor", LibroMayorPage],
    ["libro diario", LibroDiarioPage],
  ] as [string, Page][])(
    "%s exige reports y muestra SinPermisoReportes si el rol no lee dinero",
    async (_nombre, PageComp) => {
      mocks.denial = "Los reportes contables requieren un perfil de Contabilidad o Administración.";
      await pintar(PageComp);
      expect(mocks.requiredModules).toEqual(["reports"]);
      expect(screen.getByText("Sin permiso para ver los reportes contables")).toBeInTheDocument();
      expect(screen.getByText(mocks.denial)).toBeInTheDocument();
      expect(mocks.consulted).toEqual([]);
    },
  );

  it("con fechas inválidas o invertidas muestra errores y no consulta en ningún libro", async () => {
    for (const PageComp of [LibroMayorPage, LibroDiarioPage] as Page[]) {
      cleanup();
      await pintar(PageComp, { desde: "2026-03-31", hasta: "2026-03-01" });
      expect(mocks.consulted).toEqual([]);
      expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
      expect(screen.getByText(/no puede ser posterior/)).toBeInTheDocument();
    }
  });

  it("rechaza moneda sin tasa explícita y no consulta", async () => {
    await pintar(LibroMayorPage, { cuenta: "a111", moneda: "VES" });
    expect(mocks.consulted).toEqual([]);
    cleanup();
    await pintar(LibroDiarioPage, { moneda: "CNY" });
    expect(mocks.consulted).toEqual([]);
  });

  it("con filtros válidos consulta el libro mayor con cuenta, rango y moneda normalizados", async () => {
    await pintar(LibroMayorPage, {
      cuenta: " a111 ",
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "VES",
      tasa: "36,5",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "libro-mayor",
        filtros: {
          cuentaId: "a111",
          desde: "2026-03-01",
          hasta: "2026-03-31",
          moneda: "VES",
          tasa: 36.5,
        },
      },
    ]);
    expect(screen.getByText("Vista libro mayor")).toBeInTheDocument();
  });

  it("sin cuenta el libro mayor consulta con cuentaId null para mostrar la elección honesta", async () => {
    await pintar(LibroMayorPage, { desde: "2026-03-01", hasta: "2026-03-31" });
    expect(mocks.consulted).toEqual([
      {
        fn: "libro-mayor",
        filtros: {
          cuentaId: null,
          desde: "2026-03-01",
          hasta: "2026-03-31",
          moneda: "USD",
          tasa: null,
        },
      },
    ]);
  });

  it("con filtros válidos consulta el libro diario con cuenta y origen normalizados", async () => {
    await pintar(LibroDiarioPage, {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      cuenta: "i45",
      origen: " invoice ",
      moneda: "USD",
    });
    expect(mocks.consulted).toEqual([
      {
        fn: "libro-diario",
        filtros: {
          desde: "2026-03-01",
          hasta: "2026-03-31",
          cuenta: "i45",
          origen: "invoice",
          moneda: "USD",
          tasa: null,
        },
      },
    ]);
    expect(screen.getByText("Vista libro diario")).toBeInTheDocument();
  });
});
