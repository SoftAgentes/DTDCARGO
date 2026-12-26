/**
 * SDD-0760 · Contrato del catálogo único de reportes (porción de datos pura).
 *
 * Datos 100% ficticios. Verifica:
 *  - inventario completo 24 formales + 11 análisis agrupado en las 9 áreas;
 *  - equivalencia de rutas con el registro contable vigente y las vistas
 *    existentes (no se inventan rutas ni se rompen enlaces);
 *  - permisos fail-closed (nada fuera del permiso vigente);
 *  - búsqueda instantánea sin acentos;
 *  - que moneda, períodos y exportación siguen saliendo del mismo motor
 *    existente (el catálogo no recalcula ni reformatea).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AREAS_REPORTES,
  buscarReportes,
  listarReportes,
  listarReportesVisibles,
  normalizarTextoReporte,
  puedeVerReporte,
  reportePorId,
  type ReporteDef,
} from "./catalogo-reportes";
import { REPORTES_CONTABLES } from "@/lib/studio/reports/contables/registry";
import { parseFiltrosPeriodo } from "@/lib/studio/reports/contables/estados";
import {
  montoEnMoneda,
  parseFiltrosReporte,
  type MonedaReporte,
} from "@/lib/studio/reports/contables/types";
import { buildViewCsv } from "@/lib/studio/reports/export-csv";
import type { RouteRow } from "@/lib/studio/reports/types";
import { TABS_BY_CATEGORY } from "@/app/studio/(app)/reportes/_components/ReportesClient";

const TODOS_VISIBLES = { moduloReports: true, leeDinero: true };

describe("SDD-0760 · inventario del catálogo", () => {
  const reportes = listarReportes();
  const formales = reportes.filter((r) => r.tipo === "formal");
  const analisis = reportes.filter((r) => r.tipo === "analisis");

  it("conserva los 24 reportes formales y los 11 análisis existentes", () => {
    expect(reportes).toHaveLength(35);
    expect(formales).toHaveLength(24);
    expect(analisis).toHaveLength(11);
    expect(REPORTES_CONTABLES.filter((r) => r.estado === "disponible")).toHaveLength(24);
  });

  it("los reparte en las 9 áreas aprobadas del HTML con sus conteos", () => {
    expect(AREAS_REPORTES).toEqual([
      "Estados financieros",
      "Tesorería y bancos",
      "Cobros y pagos",
      "Ventas y clientes",
      "Compras y gastos",
      "Contabilidad y fiscal",
      "Logística y rentabilidad",
      "Analítica operacional",
      "Analítica comercial",
    ]);
    const porArea = Object.fromEntries(
      AREAS_REPORTES.map((a) => [a, reportes.filter((r) => r.area === a).length]),
    );
    expect(porArea).toEqual({
      "Estados financieros": 5,
      "Tesorería y bancos": 2,
      "Cobros y pagos": 6,
      "Ventas y clientes": 3,
      "Compras y gastos": 4,
      "Contabilidad y fiscal": 3,
      "Logística y rentabilidad": 4,
      "Analítica operacional": 4,
      "Analítica comercial": 4,
    });
  });

  it("tiene ids y rutas únicas y metodología en todas las entradas", () => {
    expect(new Set(reportes.map((r) => r.id)).size).toBe(35);
    expect(new Set(reportes.map((r) => r.ruta)).size).toBe(35);
    for (const r of reportes) {
      expect(r.titulo.length).toBeGreaterThan(0);
      expect(r.ruta.startsWith("/studio/reportes")).toBe(true);
      expect(r.metodologia.length).toBeGreaterThan(30);
      expect(r.permisos.length).toBeGreaterThan(0);
    }
  });

  it("devuelve copias defensivas y resuelve por id", () => {
    const copia = listarReportes();
    copia[0].titulo = "Mutado";
    expect(listarReportes()[0].titulo).not.toBe("Mutado");
    expect(reportePorId("posicion-iva")?.ruta).toBe("/studio/reportes/posicion-iva");
    expect(reportePorId("no-existe")).toBeUndefined();
  });
});

describe("SDD-0760 · rutas compatibles y equivalencia con los reportes actuales", () => {
  const reportes = listarReportes();
  const formales = reportes.filter((r) => r.tipo === "formal");

  it("los 24 formales usan exactamente las rutas publicadas en REPORTES_CONTABLES", () => {
    const rutasRegistro = new Set(REPORTES_CONTABLES.map((r) => r.href));
    const rutasCatalogo = new Set(formales.map((r) => r.ruta));
    expect(rutasCatalogo).toEqual(rutasRegistro);
  });

  it("cada ruta formal tiene su página real en app/studio/(app)/reportes", () => {
    for (const r of formales) {
      const slug = r.ruta.replace(/^\/studio\/reportes\//, "").split("?")[0];
      const page = join(process.cwd(), "app", "studio", "(app)", "reportes", slug, "page.tsx");
      expect(existsSync(page), `falta página para ${r.id}: ${page}`).toBe(true);
    }
  });

  it("los 11 análisis abren la central existente con cat/rep válidos", () => {
    const analisis = reportes.filter((r) => r.tipo === "analisis");
    for (const r of analisis) {
      const url = new URL(`http://dtd.local${r.ruta}`);
      expect(url.pathname).toBe("/studio/reportes");
      const cat = url.searchParams.get("cat") as keyof typeof TABS_BY_CATEGORY | null;
      const rep = url.searchParams.get("rep");
      expect(cat && ["op", "com", "mix"].includes(cat)).toBeTruthy();
      expect(rep).toBeTruthy();
      const tabs = TABS_BY_CATEGORY[cat!];
      expect(tabs.some((t) => t.value === rep), `${r.id} no existe en ${cat}`).toBe(true);
    }
  });

  it("no inventa parámetros de moneda ni período en las rutas del catálogo", () => {
    for (const r of reportes) {
      expect(r.ruta).not.toMatch(/moneda=|tasa=|period=/);
    }
  });

  it("moneda, tasa y período siguen normalizándose con el motor vigente", () => {
    const hoy = "2026-03-15";
    const periodo = parseFiltrosPeriodo({ desde: "2026-03-01", hasta: "2026-03-31" }, hoy);
    expect(periodo.errores).toEqual([]);
    expect(periodo.filtros).toEqual({
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "USD",
      tasa: null,
    });

    const conMoneda = parseFiltrosReporte(
      { desde: "2026-03-01", hasta: "2026-03-31", moneda: "VES", tasa: "36,5" },
      hoy,
    );
    expect(conMoneda.errores).toEqual([]);
    expect(conMoneda.filtros.moneda).toBe("VES");
    expect(conMoneda.filtros.tasa).toBe(36.5);
    expect(montoEnMoneda(100, "VES", 36.5)).toBe(3650);
    expect(montoEnMoneda(100, "USD", null)).toBe(100);

    // Sin tasa explícita, el motor rechaza y no inventa conversión.
    const sinTasa = parseFiltrosReporte({ moneda: "VES" }, hoy);
    expect(sinTasa.errores.length).toBeGreaterThan(0);
    expect(sinTasa.filtros.tasa).toBeNull();
    expect(montoEnMoneda(100, "VES" as MonedaReporte, null)).toBeNull();

    // Rango invertido: el motor devuelve error y no calcula.
    const invertido = parseFiltrosPeriodo({ desde: "2026-03-31", hasta: "2026-03-01" }, hoy);
    expect(invertido.errores.length).toBeGreaterThan(0);
  });

  it("la exportación CSV de la vista activa conserva el contrato vigente", () => {
    const ruta: RouteRow = {
      key: "CN||VE",
      origin: "CN",
      destination: "VE",
      label: "CN → VE",
      count: 2,
      cbm: 10,
      avgTransit: 30,
      revenue: 1500,
      rate: 150,
      facturasSinTasa: 1,
    };
    const csv = buildViewCsv({
      category: "op",
      rep: "routes",
      routes: [ruta],
      today: new Date("2026-06-04T12:00:00Z"),
    });
    expect(csv).not.toBeNull();
    const [head, row] = csv!.content.split("\r\n").map((l) => l.split(","));
    expect(head).toContain("Revenue USD (subtotal conocido)");
    expect(row[head.indexOf("Revenue USD (subtotal conocido)")]).toBe("1500");
    expect(row.slice(-2)).toEqual(["Conversión incompleta", "1"]);
  });
});

describe("SDD-0760 · permisos y búsqueda", () => {
  it("fail-closed: sin permiso de módulo o sin lectura de dinero no ve nada", () => {
    const todos = listarReportes();
    for (const r of todos) {
      expect(puedeVerReporte(r, { moduloReports: false, leeDinero: true })).toBe(false);
      expect(puedeVerReporte(r, { moduloReports: true, leeDinero: false })).toBe(false);
      expect(puedeVerReporte(r, { moduloReports: false, leeDinero: false })).toBe(false);
      expect(puedeVerReporte(r, TODOS_VISIBLES)).toBe(true);
    }
    expect(listarReportesVisibles({ moduloReports: true, leeDinero: false })).toEqual([]);
    expect(listarReportesVisibles({ moduloReports: false, leeDinero: true })).toEqual([]);
    expect(listarReportesVisibles(TODOS_VISIBLES)).toHaveLength(35);
  });

  it("un reporte con permisos futuros más laxos se filtra por el permiso que exige", () => {
    const ficticio: ReporteDef = {
      id: "ficticio",
      titulo: "Ficticio",
      area: "Estados financieros",
      ruta: "/studio/reportes/ficticio",
      tipo: "formal",
      permisos: ["reports"],
      metodologia: "Dato ficticio de prueba con suficiente texto para la aserción.",
    };
    expect(puedeVerReporte(ficticio, { moduloReports: true, leeDinero: false })).toBe(true);
    expect(puedeVerReporte(ficticio, { moduloReports: false, leeDinero: true })).toBe(false);
  });

  it("busca sin acentos ni mayúsculas por título, área y palabras clave", () => {
    expect(normalizarTextoReporte("Posición IVA")).toBe("posicion iva");
    expect(buscarReportes("posicion iva").map((r) => r.id)).toEqual(["posicion-iva"]);
    expect(buscarReportes("TESORERIA").map((r) => r.id)).toEqual([
      "flujo-caja",
      "conciliacion-bancaria",
    ]);
    expect(buscarReportes("contenedor").some((r) => r.id === "pl-contenedor")).toBe(true);
    expect(buscarReportes("costo cbm").map((r) => r.id)).toContain("analisis-costo-cbm");
    expect(buscarReportes("xqz-no-existe")).toEqual([]);
    expect(buscarReportes("")).toHaveLength(35);
    // Respeta la lista recibida (ya filtrada por permisos).
    expect(buscarReportes("iva", [reportePorId("estado-resultados")!])).toEqual([]);
  });
});
