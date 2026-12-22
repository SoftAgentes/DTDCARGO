/**
 * SDD-0603 · tramo 5a: en el Dashboard lo que se oprime lleva las clases de
 * botón, lo que se abre lleva la flecha de fila y lo que solo se lee va sin
 * cajón. Sin colores ni CSS nuevos: todo sale de clases existentes.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  ActiveShipmentsWidget,
  NominaResumenWidget,
  QuickActionsWidget,
  UpcomingEtaWidget,
} from "../DashboardWidgets";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";
import { ACCIONES_RAPIDAS, PANTALLAS_FAVORITAS } from "@/lib/studio/acciones-rapidas/catalogo";
import type { ActiveShipmentPreview } from "@/lib/studio/dashboard/dashboard-widget-queries";
import { STATUS_LABELS } from "@/lib/shared/shipment-public";

const ACCIONES_RAPIDAS_CONFIG = {
  acciones: ACCIONES_RAPIDAS.filter((a) =>
    ["nuevo-gasto", "nuevo-estimado", "recepcion-cn"].includes(a.id),
  ),
  favoritos: PANTALLAS_FAVORITAS.filter((f) => f.id === "estimados"),
  porDefecto: ["nuevo-gasto", "nuevo-estimado", "recepcion-cn"],
  preferenciasIniciales: {
    acciones: ["nuevo-gasto", "nuevo-estimado", "recepcion-cn"],
    favoritos: ["estimados"],
  },
};

const ITEMS = [
  { id: "a", code: "S-2026-0001", clientName: "Cliente de prueba", destination: "Valencia", status: "in_transit" },
] as unknown as ActiveShipmentPreview[];

const clases = (el: Element) => el.className.split(" ");

afterEach(cleanup);

describe("DashboardWidgets · claridad de controles (SDD-0603, tramo 5a)", () => {
  it("las acciones rápidas usan el menú compartido (SDD-0735), sin el widget estático viejo", () => {
    render(
      <ToastProvider>
        <QuickActionsWidget accionesRapidas={ACCIONES_RAPIDAS_CONFIG} />
      </ToastProvider>,
    );
    expect(screen.getByRole("group", { name: "Crear" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Recibir" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Favoritos" })).toBeInTheDocument();
    const enlace = screen.getByRole("link", { name: "Nuevo gasto" });
    expect(enlace).toHaveAttribute("href", "/studio/gastos?nuevo=1");
    expect(enlace.className).toContain("studio-acciones-rapidas__item");
    expect(enlace.style.background).toBe("");
    // Sólo sale lo que entra en la configuración filtrada; nada del listado estático anterior.
    expect(screen.getByRole("link", { name: "Nuevo estimado" })).toHaveAttribute(
      "href",
      "/studio/cotizador?nuevo=1",
    );
    expect(screen.getByRole("link", { name: "Estimados" })).toHaveAttribute("href", "/studio/cotizador");
    expect(screen.queryByRole("link", { name: "Nuevo envío" })).toBeNull();
    expect(screen.getByRole("button", { name: "Personalizar acciones rápidas" })).toBeInTheDocument();
  });

  it("no pinta una tarjeta vacía si el rol no tiene acciones ni favoritos (SDD-0735)", () => {
    const { container } = render(
      <ToastProvider>
        <QuickActionsWidget
          accionesRapidas={{
            acciones: [],
            favoritos: [],
            porDefecto: [],
            preferenciasIniciales: null,
          }}
        />
      </ToastProvider>,
    );
    expect(container.querySelector("section")).toBeNull();
    expect(screen.queryByText("ACCIONES RÁPIDAS")).toBeNull();
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("los enlaces de cabecera son secundarios de 32 px", () => {
    render(
      <>
        <ActiveShipmentsWidget items={ITEMS} />
        <UpcomingEtaWidget items={ITEMS} />
      </>,
    );
    for (const nombre of ["Ver todos →", "Calendario →"]) {
      expect(clases(screen.getByRole("link", { name: nombre }))).toEqual(
        expect.arrayContaining(["studio-btn", "studio-btn-ghost", "studio-btn-xs"]),
      );
    }
  });

  it("las filas que abren un embarque llevan la flecha de fila y el estado va con icono, sin cajón", () => {
    const { container } = render(
      <>
        <ActiveShipmentsWidget items={ITEMS} />
        <UpcomingEtaWidget items={ITEMS} />
      </>,
    );
    const filas = container.querySelectorAll<HTMLElement>('a[href="/studio/tracking/a"]');
    expect(filas).toHaveLength(2);
    for (const fila of filas) {
      expect(clases(fila)).toContain("studio-tracking-row");
      expect(fila.style.background).toBe("");
    }
    const estados = screen.getAllByText(STATUS_LABELS.in_transit);
    expect(estados).toHaveLength(2);
    for (const estado of estados) {
      // Badge: el texto va con su icono al lado y sin fondo.
      // Solo el Badge del estado: el icono de barco de la fila no cuenta.
      const badge = estado.closest("span") as HTMLElement;
      expect(badge.querySelector(":scope > svg")).not.toBeNull();
      expect(badge.style.background).toBe("");
      expect(estado.style.background).toBe("");
    }
  });

  it("los números de nómina solo se leen: van sin cajón", () => {
    const v = { value: "1", tone: "neutral" } as const;
    render(<NominaResumenWidget summary={{ neto: v, prestamos: v, ausencias: v, empleados: v }} />);
    const celda = screen.getByText("Neto del corte").parentElement as HTMLElement;
    expect(celda.style.background).toBe("");
    expect(clases(screen.getByRole("link", { name: "Ir a nómina →" }))).toContain("studio-btn-ghost");
  });
});
