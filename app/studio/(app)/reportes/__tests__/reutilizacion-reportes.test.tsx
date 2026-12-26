/**
 * SDD-0760 · El Centro reutiliza el visor existente sin duplicar filtros,
 * tablas, gráficos ni exportación: los análisis de la central conservan su
 * filtro compacto de período, su tabla, su gráfico y su exportación CSV.
 * Datos ficticios.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(),
}));

import { ReportesClient } from "../_components/ReportesClient";
import type { RouteRow, ServiceRow } from "@/lib/studio/reports/types";

const RUTA: RouteRow = {
  key: "CN||VE",
  origin: "CN",
  destination: "VE",
  label: "CN → VE",
  count: 2,
  cbm: 10,
  avgTransit: 30,
  revenue: 1500,
  rate: 150,
};

const SERVICIO: ServiceRow = {
  service: "consolidado_lcl" as ServiceRow["service"],
  label: "Consolidado LCL",
  count: 2,
  cbm: 10,
  avgTransit: 30,
  revenue: 1500,
  rate: 150,
};

afterEach(cleanup);

describe("SDD-0760 · visor existente reutilizado", () => {
  it("análisis Por ruta conserva filtro compacto de período, tabla y exportación CSV", () => {
    nav.push.mockClear();
    render(
      <ReportesClient period="1A" category="op" rep="routes" routes={[RUTA]} />,
    );
    const periodo = screen.getByLabelText("Período del reporte");
    expect(periodo).toHaveValue("1A");
    fireEvent.change(periodo, { target: { value: "3M" } });
    expect(nav.push).toHaveBeenCalledWith("/studio/reportes?period=3M");

    expect(screen.getByRole("region", { name: "Detalle por ruta" })).toBeInTheDocument();
    expect(screen.getByText("CN → VE")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Exportar CSV/i })).toBeEnabled();
  });

  it("análisis Por servicio conserva gráfico y tabla juntos", () => {
    const { container } = render(
      <ReportesClient period="1A" category="op" rep="services" services={[SERVICIO]} />,
    );
    expect(screen.getByText("Mix de servicios")).toBeInTheDocument();
    expect(screen.getByText("Revenue por servicio")).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.getAllByText(/Consolidado LCL/).length).toBeGreaterThan(0);
  });
});
