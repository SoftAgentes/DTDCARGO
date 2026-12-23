/**
 * SDD-0743 · Tracking: grilla de una sola pista en móvil, etiquetas del mapa
 * dentro del lienzo y buscador con nombre accesible.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: unknown; scroll?: boolean }) => {
    const dom = { ...rest } as Record<string, unknown>;
    delete dom.scroll;
    return (
      <a href={href} {...dom}>
        {children as never}
      </a>
    );
  },
}));

import { BuscadorTracking } from "../_components/BuscadorTracking";
import { MapaPacifico } from "../_components/MapaPacifico";
import { ActiveShipmentList } from "../_components/ActiveShipmentList";

afterEach(cleanup);

describe("SDD-0743 · Tracking con reflujo", () => {
  it("el buscador inyecta la pista minmax(0,1fr) para que la grilla no desborde", () => {
    const { container } = render(
      <BuscadorTracking q="" nombresOcultos={false} resultados={null} />,
    );
    const style = container.querySelector("style")?.textContent ?? "";
    expect(style).toContain(".studio-tracking-ops-grid");
    expect(style).toContain("minmax(0, 1fr)");
    expect(style).toContain("max-width: 1100px");
  });

  it("las etiquetas de Suramérica y La Guaira quedan dentro del mapa", () => {
    render(
      <MapaPacifico
        marcadores={[
          {
            id: "c-1", etiqueta: "42%", titulo: "Contenedor ficticio", fraccion: 0.42,
            punto: [480, 220], activo: true,
          },
        ]}
        descripcion="Mapa ficticio"
      />,
    );
    expect(screen.getByText("SURAMÉRICA")).toHaveAttribute("text-anchor", "end");
    expect(screen.getByText("La Guaira")).toHaveAttribute("text-anchor", "middle");
  });

  it("la lista de envíos sin contenedor nombra su buscador", () => {
    render(
      <ActiveShipmentList
        shipments={[
          {
            id: "s-1", code: "S-2026-0501", client_name: "Cliente Ficticio",
            client_markbox: "DTD-0101", origin: "Yiwu, China", destination: "Caracas, Venezuela",
            shipment_service: "consolidado_lcl", status: "in_transit",
            created_at: "2026-12-01T00:00:00Z", arrived_destination_at: null,
          },
        ]}
        selectedId="s-1"
        adjuntos={{ "s-1": { internos: 1, portal: 0, total: 1 } }}
      />,
    );
    expect(screen.getByRole("searchbox", { name: "Buscar embarque" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir embarque S-2026-0501" })).toBeInTheDocument();
  });

  it("el formulario de alta apila sus grillas y usa sentence case", () => {
    const fuente = readFileSync(
      join(process.cwd(), "app/studio/(app)/tracking/nuevo/_components/CreateShipmentForm.tsx"),
      "utf8",
    );
    expect(fuente).toContain("cs-grid-2");
    expect(fuente).toContain("cs-grid-code");
    expect(fuente).toContain('"Crear envío"');
    expect(fuente).not.toContain("CREAR ENVÍO");
    const css = readFileSync(
      join(process.cwd(), "app/studio/(app)/tracking/nuevo/_components/create-shipment.css"),
      "utf8",
    );
    expect(css).toMatch(/@media \(max-width: 560px\)[\s\S]*minmax\(0, 1fr\)/);
  });
});
