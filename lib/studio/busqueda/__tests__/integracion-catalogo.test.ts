/**
 * Integración SDD-0760 + SDD-0761 (task_7416619b60ef).
 *
 * El buscador universal y los memorizados consumen el catálogo REAL
 * (`listarReportes`/`puedeVerReporte` de `lib/studio/reportes/catalogo-reportes.ts`).
 * Un rol con vista a `reports` por grant/override pero SIN lectura de dinero
 * (no Contabilidad/Administración) no ve reportes, ni el acceso de navegación
 * a Reportes memorizados, ni memorizados de dinero. Datos ficticios.
 */
import { describe, expect, it } from "vitest";
import { FEATURE_FLAG_DEFAULTS } from "@/lib/studio/feature-flags-types";
import {
  listarReportes,
  puedeVerReporte,
} from "@/lib/studio/reportes/catalogo-reportes";
import { crearMemoria } from "@/lib/studio/reportes-memorizados/almacen";
import {
  GRUPO_MEMORIZADOS,
  GRUPO_NAVEGACION,
  GRUPO_REPORTES,
  actorDe,
  construirIndice,
  type ContextoIndice,
} from "../indice";

function memoriaCompartida() {
  const r = crearMemoria(
    { memorias: [], carpetas: [] },
    {
      nombre: "Resultados compartido",
      reporteId: "estado-resultados",
      rutaBase: "/studio/reportes/estado-resultados",
      periodo: { tipo: "relativo", preset: "mes-anterior" },
      visibilidad: "compartida",
    },
    { usuarioId: "u-otro", tenantId: "t-1", puedeVerReportes: true, puedeEditar: true },
    { id: "mem-integracion", ahora: "2026-12-26T10:00:00.000Z" },
  );
  if (!r.ok) throw new Error("no se pudo crear la memoria de prueba");
  return r.estado.memorias[0];
}

const CATALOGO_REAL = { listarReportes };

function contexto(
  overrides: Partial<ContextoIndice> & Pick<ContextoIndice, "role">,
): ContextoIndice {
  return {
    usuarioId: "u-integracion",
    tenantId: "t-1",
    warehouseScope: "all",
    flags: FEATURE_FLAG_DEFAULTS,
    catalogo: CATALOGO_REAL,
    memorizados: [memoriaCompartida()],
    hoy: "2026-12-26",
    ...overrides,
  };
}

describe("SDD-0760 + SDD-0761 · catálogo real en buscador y memorizados", () => {
  it("el catálogo real tiene 35 reportes y la regla de dinero es fail-closed", () => {
    const reportes = listarReportes();
    expect(reportes).toHaveLength(35);
    for (const r of reportes) {
      expect(
        puedeVerReporte(r, {
          moduloReports: true,
          leeDinero: false,
        }),
      ).toBe(false);
      expect(
        puedeVerReporte(r, {
          moduloReports: true,
          leeDinero: true,
        }),
      ).toBe(true);
    }
    expect(
      puedeVerReporte(reportes[0], { moduloReports: false, leeDinero: true }),
    ).toBe(false);
  });

  it("rol con vista a reports sin lectura de dinero no ve reportes, ni navegación ni memorizados de dinero", () => {
    const ctx = contexto({
      role: "commercial",
      grants: { reports: { view: true, edit: false } },
    });
    const idx = construirIndice(ctx);
    const grupos = Object.fromEntries(idx.grupos.map((g) => [g.id, g]));
    expect(grupos[GRUPO_REPORTES]).toBeUndefined();
    expect(grupos[GRUPO_MEMORIZADOS]).toBeUndefined();
    const nav = grupos[GRUPO_NAVEGACION]?.elementos ?? [];
    expect(
      nav.some((e) => e.ruta === "/studio/reportes-memorizados" || e.titulo === "Reportes memorizados"),
    ).toBe(false);
    expect(actorDe(ctx).puedeVerReportes).toBe(false);
  });

  it("Contabilidad y Administración ven los 35 reportes reales, la navegación de memorizados y el memorizado", () => {
    for (const role of ["accounting", "admin"] as const) {
      const ctx = contexto({ role });
      const idx = construirIndice(ctx);
      const grupos = Object.fromEntries(idx.grupos.map((g) => [g.id, g]));
      expect(grupos[GRUPO_REPORTES]?.elementos).toHaveLength(35);
      expect(
        grupos[GRUPO_REPORTES]?.elementos.map((e) => e.titulo),
      ).toContain("Estado de resultados");
      expect(
        grupos[GRUPO_NAVEGACION]?.elementos.some(
          (e) => e.ruta === "/studio/reportes-memorizados",
        ),
      ).toBe(true);
      expect(
        grupos[GRUPO_MEMORIZADOS]?.elementos.some((e) => e.titulo === "Resultados compartido"),
      ).toBe(true);
      expect(actorDe(ctx).puedeVerReportes).toBe(true);
    }
  });

  it("sin el módulo reports tampoco hay reportes ni memorizados aunque el rol sea contable", () => {
    const ctx = contexto({
      role: "commercial",
      overrides: { "commercial:reports": { view: false, edit: false } },
    });
    const idx = construirIndice(ctx);
    expect(idx.grupos.find((g) => g.id === GRUPO_REPORTES)).toBeUndefined();
    expect(idx.grupos.find((g) => g.id === GRUPO_MEMORIZADOS)).toBeUndefined();
    expect(
      (idx.grupos.find((g) => g.id === GRUPO_NAVEGACION)?.elementos ?? []).some(
        (e) => e.ruta === "/studio/reportes-memorizados",
      ),
    ).toBe(false);
  });
});
