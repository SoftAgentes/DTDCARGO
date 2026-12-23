/**
 * SDD-0743 · Naviera: las tarjetas sin filas (estado vacío) no fuerzan el
 * ancho mínimo de tabla ni un scroll horizontal; las que sí tienen filas
 * quedan dentro de su propio contenedor desplazable y el pie de la tarjeta
 * queda fuera del scroll para que su acción sea visible sin búsqueda
 * horizontal (revisión #941).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../actions", () => ({
  changeConsolidationStatus: vi.fn(),
  closeConsolidation: vi.fn(),
  setConsolidationContainerNo: vi.fn(),
  refreshTracking: vi.fn(),
  authorizeConsolidation: vi.fn(),
  rejectConsolidation: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), show: vi.fn() }),
}));
vi.mock("../ContainerIsoView", () => ({ ContainerIsoView: () => null }));
vi.mock("../PlanCargaCard", () => ({ PlanCargaCard: () => null }));

import { LooseCargoTab, TableShell } from "../NavieraClient";

afterEach(cleanup);

describe("SDD-0743 · Naviera · contenedor de tablas", () => {
  it("sin ancho mínimo no crea región ni impone 920 px al estado vacío", () => {
    const { container } = render(
      <TableShell minWidth={null}>
        <div style={{ padding: 20 }}>Sin carga asignada todavía.</div>
      </TableShell>,
    );
    expect(screen.queryByRole("region", { name: "Tabla de naviera" })).toBeNull();
    const card = container.firstElementChild as HTMLElement;
    expect(card).toHaveStyle({ minWidth: "0px", maxWidth: "100%" });
    expect(card.querySelector("[style*='min-width: 920px']")).toBeNull();
  });

  it("con filas usa una región enfocable y el ancho mínimo de la tabla", () => {
    render(
      <TableShell>
        <div>Fila ficticia</div>
      </TableShell>,
    );
    const region = screen.getByRole("region", { name: "Tabla de naviera" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveClass("nv-table-scroll");
    expect(region.firstElementChild).toHaveStyle({ minWidth: "920px" });
  });

  it("el pie queda fuera de la región con scroll horizontal y su acción es accesible", () => {
    const { container } = render(
      <TableShell
        minWidth={920}
        footer={
          <button type="button" onClick={() => {}}>
            Ir a consolidación →
          </button>
        }
      >
        <div>Fila ficticia</div>
      </TableShell>,
    );
    const region = screen.getByRole("region", { name: "Tabla de naviera" });
    const boton = screen.getByRole("button", { name: /Ir a consolidación/ });
    expect(region.contains(boton)).toBe(false);
    expect(boton.closest(".nv-table-footer")).not.toBeNull();
    expect(region.firstElementChild).toHaveStyle({ minWidth: "920px" });
    expect(container.firstElementChild).toContainElement(boton);
  });

  it("Carga suelta con datos mantiene la tabla desplazable y deja el botón del pie fuera del scroll", () => {
    const onClick = vi.fn();
    render(
      <LooseCargoTab
        looseCargo={[
          {
            shipment_id: "env-1",
            code: "S-2026-0001",
            client_markbox: "DTD-0000",
            client_name: "Cliente ficticio",
            cbm: 1.2,
            weight_kg: 850,
          },
        ]}
        onGoConsolidation={onClick}
      />,
    );
    const region = screen.getByRole("region", { name: "Tabla de naviera" });
    expect(region.firstElementChild).toHaveStyle({ minWidth: "620px" });
    const boton = screen.getByRole("button", { name: /Ir a consolidación/ });
    expect(region.contains(boton)).toBe(false);
    expect(boton.closest(".nv-table-footer")).not.toBeNull();
    boton.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
