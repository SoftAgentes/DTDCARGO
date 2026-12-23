/**
 * SDD-0744: Reportes usa un grupo de botones accesible y sus tablas densas
 * tienen región desplazable con ancho mínimo. Datos sintéticos.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouteRow } from "@/lib/studio/reports/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import { ReportesClient } from "./ReportesClient";

const RUTA: RouteRow = {
  key: "CN||VE",
  origin: "CN",
  destination: "VE",
  label: "CN → VE",
  count: 2,
  cbm: 12.5,
  avgTransit: 30,
  revenue: 1800,
  rate: 144,
};

afterEach(cleanup);

describe("SDD-0744 · Reportes en pantalla angosta", () => {
  it("los tabs de nivel 2 son un grupo de botones con aria-pressed", () => {
    render(
      <ReportesClient category="op" period="3M" rep="routes" routes={[RUTA]} />,
    );

    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
    const activo = screen.getByRole("button", { name: "Por ruta" });
    expect(activo).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Overview" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("la tabla de rutas es una región desplazable con ancho mínimo", () => {
    render(
      <ReportesClient category="op" period="3M" rep="routes" routes={[RUTA]} />,
    );

    const region = screen.getByRole("region", { name: "Detalle por ruta" });
    expect(region.tabIndex).toBe(0);
    expect(region.style.overflowX).toBe("auto");
    const contenido = Array.from(region.querySelectorAll("div")).find(
      (el) => el.style.minWidth === "760px",
    ) as HTMLElement | undefined;
    expect(contenido).not.toBeUndefined();
    expect(screen.getByText("CN → VE")).toBeInTheDocument();
  });
});
