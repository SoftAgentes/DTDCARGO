/**
 * SDD-0743 · TMS: regresión de reflujo y acceso a la tabla completa.
 *
 * En pantallas angostas los KPIs pasan a 2 columnas, las tablas densas tienen
 * su propio scroll horizontal (no se recortan columnas como Km, Estado o
 * Acción) y las tarjetas de alertas se apilan sin desbordar la página.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  TmsIncidentRow,
  TmsRouteRow,
  TmsTruckRow,
} from "@/lib/studio/tms-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("../../actions", () => ({
  markRouteCompletedAction: vi.fn(),
  createTruckAction: vi.fn(),
  createDriverAction: vi.fn(),
  createRouteAction: vi.fn(),
}));

import { TmsKpis } from "../TmsKpis";
import { FleetTab } from "../FleetTab";
import { RoutesTab } from "../RoutesTab";
import { IncidentsTab } from "../IncidentsTab";
import { GpsLiveTab } from "../GpsLiveTab";

const RAIZ = process.cwd();
const fuente = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

const truck: TmsTruckRow = {
  id: "t-1", tenant_id: "t", plate: "A12BC3D", brand: "Volvo FH", vehicle_type: "Semi 40'HC",
  hub_code: "LGU", owned: true, capacity_cbm: 76, capacity_kg: 30000, driver_id: "d-1",
  km: 210000, fuel_type: "Diesel", consumption_km_l: 3.4, next_service_at: null,
  status: "mantenimiento", notes: null, deleted_at: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  driver: { id: "d-1", name: "Chofer Ficticio" },
};
const route: TmsRouteRow = {
  id: "r-1", tenant_id: "t", route_code: "R-2026-0041", shipment_id: "s-1", truck_id: "t-1",
  driver_id: "d-1", stops: ["Origen ficticio", "Destino ficticio"], distance_km: 100,
  progress_pct: 45, eta_at: null, status: "en_ruta", started_at: null, completed_at: null,
  cancellation_reason: null, notes: null, deleted_at: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  truck: { id: "t-1", plate: "A12BC3D", brand: "Volvo FH" },
  driver: { id: "d-1", name: "Chofer Ficticio", rating: 4.5 },
  shipment: { id: "s-1", code: "S-2026-0001", client_name: "Cliente Ficticio", destination: "Destino ficticio" },
};
const incident: TmsIncidentRow = {
  id: "i-1", tenant_id: "t", incident_code: "INC-2026-0001", truck_id: "t-1", route_id: null,
  incident_type: "multa", occurred_at: "2026-12-01T10:00:00Z", description: "Multa ficticia",
  cost_usd: 45, status: "registrado", created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z", truck: { id: "t-1", plate: "A12BC3D" },
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SDD-0743 · TMS con reflujo", () => {
  it("los KPIs usan la grilla que pasa a 2 columnas en móvil", () => {
    const { container } = render(
      <TmsKpis kpis={{ fleetTotal: 3, fleetOwned: 2, fleetContracted: 1, inRoute: 1, driversInRoute: 1, available: 1, maintenance: 1 }} />,
    );
    expect(container.firstElementChild).toHaveClass("tms-kpis-grid");
    const css = fuente("app/studio/(app)/tms/_components/tms-paneles.css");
    expect(css).toContain(".tms-kpis-grid");
    expect(css).toMatch(/@media \(max-width: 767px\)[\s\S]*repeat\(2, minmax\(0, 1fr\)\)/);
  });

  it("Flota tiene scroll horizontal propio y conserva las columnas de Km y Estado", () => {
    render(<FleetTab rows={[truck]} />);
    const region = screen.getByRole("region", { name: "Flota de camiones" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region.querySelector("[style*='min-width: 1070px']")).not.toBeNull();
    expect(screen.getByText("Km")).toBeInTheDocument();
    expect(screen.getByText("Estado")).toBeInTheDocument();
    expect(screen.getByText("Mantenimiento")).toBeInTheDocument();
  });

  it("Rutas deja el botón Completar dentro del área desplazable", () => {
    render(<RoutesTab rows={[route]} />);
    const region = screen.getByRole("region", { name: "Rutas de entrega" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("button", { name: "Completar ruta R-2026-0041" })).toBeInTheDocument();
    expect(screen.getByText("Acción")).toBeInTheDocument();
  });

  it("Incidencias tiene encabezados, scroll propio y costo en tinta", () => {
    render(
      <IncidentsTab
        rows={[incident]}
        kpis={{ totalCost: 45, totalCount: 1, fuelCost: 0, maintenanceCount: 0, finesCount: 1, finesCost: 45 }}
      />,
    );
    const region = screen.getByRole("region", { name: "Incidencias de los últimos 30 días" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(screen.getByText("Costo")).toBeInTheDocument();
    expect(screen.getByText("Estado")).toBeInTheDocument();
    const costo = screen.getAllByText("$45").find((el) => el.tagName === "SPAN");
    expect(costo).toBeDefined();
    expect(costo).toHaveStyle({ color: "var(--ink)" });
  });

  it("GPS Live apila sus dos columnas y deja las alertas en una grilla adaptable", () => {
    const { container } = render(<GpsLiveTab activeRoutes={[route]} trucks={[truck]} />);
    expect(container.firstElementChild).toHaveClass("tms-ops-grid");
    expect(screen.getByText("Alertas de flota")).toBeInTheDocument();
    const css = fuente("app/studio/(app)/tms/_components/tms-paneles.css");
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  });

  it("los drawers apilan las grillas de campos en pantallas angostas", () => {
    const truckDrawer = fuente("app/studio/(app)/tms/_components/TruckDrawer.tsx");
    const routeDrawer = fuente("app/studio/(app)/tms/_components/RouteDrawer.tsx");
    expect(truckDrawer).toContain('className="tms-form-grid-3"');
    expect(routeDrawer).toContain('className="tms-form-grid-2"');
    const css = fuente("app/studio/(app)/tms/_components/tms-paneles.css");
    expect(css).toMatch(/@media \(max-width: 430px\)[\s\S]*\.tms-form-grid-3,\s*\.tms-form-grid-2[\s\S]*minmax\(0, 1fr\)/);
  });
});
