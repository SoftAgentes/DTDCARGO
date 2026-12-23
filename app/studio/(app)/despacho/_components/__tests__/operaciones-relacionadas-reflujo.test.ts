/**
 * SDD-0743 · Rutas operativas relacionadas: Despacho, Cola QR, Inventario,
 * Inspecciones, Reclamos, Etiquetas y Naviera.
 *
 * Contrato de presentación: sus grillas de KPIs/columnas apilan en pantallas
 * angostas, las tablas densas tienen scroll propio y las pantallas nuevas no
 * dependen de un ancho fijo sin reflujo.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const fuente = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

describe("SDD-0743 · rutas operativas relacionadas", () => {
  it("Despacho apila KPIs, columnas y filtros; la cola tiene región desplazable", () => {
    const css = fuente("app/studio/(app)/despacho/_components/despacho-paneles.css");
    expect(css).toMatch(/@media \(max-width: 1100px\)[\s\S]*\.desp-main-grid,\s*\.desp-dashboard-grid[\s\S]*minmax\(0, 1fr\)/);
    expect(css).toMatch(/@media \(max-width: 640px\)[\s\S]*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(fuente("app/studio/(app)/despacho/_components/DispatchKpis.tsx")).toContain('className="desp-kpis-grid"');
    expect(fuente("app/studio/(app)/despacho/_components/DispatchClient.tsx")).toContain('className="desp-main-grid"');
    expect(fuente("app/studio/(app)/despacho/_components/DispatchQueueTable.tsx")).toContain('aria-label="Cola de paquetes para despacho"');
    expect(fuente("app/studio/(app)/despacho/dashboard/_components/DispatchDashboardClient.tsx")).toContain('className="desp-dashboard-grid"');
  });

  it("Cola QR usa KPIs adaptables y una región desplazable accesible con foco visible", () => {
    const css = fuente("app/studio/(app)/cola-qr/_components/cola-qr-paneles.css");
    expect(css).toMatch(/@media \(max-width: 767px\)[\s\S]*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/\.qr-table-scroll:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accion\)/);
    expect(fuente("app/studio/(app)/cola-qr/_components/QrQueueKpis.tsx")).toContain('className="qr-kpis-grid"');
    const tabla = fuente("app/studio/(app)/cola-qr/_components/QrQueueTable.tsx");
    expect(tabla).toContain('aria-label="Órdenes de impresión QR"');
    expect(tabla).toContain('className="qr-table-scroll"');
  });

  it("Inventario apila KPIs y tarjetas, y la tabla de stock scrollea sola", () => {
    const css = fuente("app/studio/(app)/inventario/_components/inventario-paneles.css");
    expect(css).toMatch(/@media \(max-width: 767px\)[\s\S]*repeat\(2, minmax\(150px, 1fr\)\)/);
    expect(css).toMatch(/\.inv-table-scroll\s*\{[^}]*overflow-x:\s*auto/);
    const f = fuente("app/studio/(app)/inventario/_components/InventarioClient.tsx");
    expect(f).toContain('className="inv-kpis-grid"');
    expect(f).toContain('className="inv-split-grid"');
    expect(f).toContain('aria-label="Stock por bodega"');
    expect(f).toContain("minWidth: 900");
  });

  it("Inspecciones y Reclamos pasan sus KPIs a 2 columnas y la tabla de inspecciones scrollea", () => {
    expect(fuente("app/studio/(app)/inspecciones/_components/inspecciones-paneles.css")).toMatch(
      /@media \(max-width: 767px\)[\s\S]*repeat\(2, minmax\(150px, 1fr\)\)/,
    );
    expect(fuente("app/studio/(app)/reclamos/_components/reclamos-paneles.css")).toMatch(
      /@media \(max-width: 767px\)[\s\S]*repeat\(2, minmax\(150px, 1fr\)\)/,
    );
    const insp = fuente("app/studio/(app)/inspecciones/_components/InspeccionesClient.tsx");
    expect(insp).toContain('className="ins-kpis-grid"');
    expect(insp).toContain('aria-label="Reportes de inspección"');
    expect(insp).toContain("minWidth: 900");
    expect(fuente("app/studio/(app)/reclamos/_components/ReclamosClient.tsx")).toContain('className="rec-kpis-grid"');
  });

  it("Etiquetas apila configuración y vista previa en pantallas angostas", () => {
    const css = fuente("app/studio/(app)/etiquetas/_components/etiquetas-paneles.css");
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*\.dtd-labelgen-grid[\s\S]*minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.dtd-labelgen-config\s*\{[^}]*position:\s*static/);
    const f = fuente("app/studio/(app)/etiquetas/_components/LabelGeneratorClient.tsx");
    expect(f).toContain('className="dtd-labelgen-grid"');
    expect(f).toContain('className="dtd-labelgen-config"');
    expect(f).not.toContain('gridTemplateColumns: "360px 1fr"');
  });

  it("Naviera apila su grilla lateral y las tablas densas tienen scroll propio", () => {
    const css = fuente("app/studio/(app)/naviera/_components/naviera-paneles.css");
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*\.nv-split-grid[\s\S]*minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.nv-table-scroll\s*\{[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.nv-table-scroll\s*\{[^}]*max-width:\s*100%/);
    expect(css).toMatch(/\.nv-table-scroll\s*\{[^}]*min-width:\s*0/);
    // El estado vacío y el pie ya no heredan un min-width fijo de 920 px.
    expect(css).not.toMatch(/\.nv-table-inner\s*\{[^}]*min-width:\s*920px/);
    const f = fuente("app/studio/(app)/naviera/_components/NavieraClient.tsx");
    expect(f).toContain('className="nv-split-grid"');
    expect(f).toContain('className="nv-table-scroll"');
    expect(f).toContain('className="nv-metrics-grid"');
    expect(f).toContain(
      "<TableShell minWidth={detail.items.length === 0 ? null : 680}>",
    );
    expect(f).toContain("const scrollable = minWidth != null && minWidth > 0;");
    // El pie de Carga suelta se renderiza fuera de la región con scroll.
    expect(css).toMatch(/\.nv-table-footer\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(f).toContain('className="nv-table-footer"');
    expect(f).toContain("minWidth={620}");
  });
});
