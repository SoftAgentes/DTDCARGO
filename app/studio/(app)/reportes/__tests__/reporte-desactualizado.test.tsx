/**
 * SDD-0760 · Aviso de reporte desactualizado conservando filtros y chrome común
 * de reportes (volver al centro, metodología y recientes por usuario).
 * Datos ficticios; navegación simulada.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listarReportesVisibles } from "@/lib/studio/reportes/catalogo-reportes";

const nav = vi.hoisted(() => ({
  refresh: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  pathname: "/studio/reportes/balance-general",
  search: "desde=2026-03-01&hasta=2026-03-31&moneda=VES&tasa=36.5",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: nav.refresh, push: nav.push, replace: nav.replace }),
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

import { AvisoReporteDesactualizado } from "../_components/AvisoReporteDesactualizado";
import { ChromeReportes, reporteDeUbicacion } from "../_components/ChromeReportes";
import { clavePreferenciasCentro } from "../_components/centro-reportes-preferencias";

const TODOS = listarReportesVisibles({ moduloReports: true, leeDinero: true });

beforeEach(() => {
  nav.refresh.mockClear();
  nav.push.mockClear();
  nav.replace.mockClear();
  nav.pathname = "/studio/reportes/balance-general";
  nav.search = "desde=2026-03-01&hasta=2026-03-31&moneda=VES&tasa=36.5";
  window.localStorage.clear();
});
afterEach(() => cleanup());

describe("SDD-0760 · aviso de reporte desactualizado", () => {
  it("avisa cuando la vista lleva tiempo sin actualizarse y refresca sin perder filtros", async () => {
    const filtrosAntes = nav.search;
    render(
      <AvisoReporteDesactualizado cargadoEn={Date.now() - 10 * 60 * 1000} umbralMs={5 * 60 * 1000} />,
    );
    expect(
      await screen.findByText("Este reporte puede estar desactualizado"),
    ).toBeInTheDocument();
    expect(screen.getByText(/sin perder tus filtros/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Actualizar datos" }));
    expect(nav.refresh).toHaveBeenCalledTimes(1);
    // La ruta y sus filtros en la URL no se tocan: no hay push/replace a otra URL.
    expect(nav.push).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.search).toBe(filtrosAntes);
    await waitFor(() => {
      expect(
        screen.queryByText("Este reporte puede estar desactualizado"),
      ).not.toBeInTheDocument();
    });
  });

  it("no avisa si la vista acaba de cargar", async () => {
    render(<AvisoReporteDesactualizado cargadoEn={Date.now()} umbralMs={5 * 60 * 1000} />);
    await waitFor(() => {
      expect(
        screen.queryByText("Este reporte puede estar desactualizado"),
      ).not.toBeInTheDocument();
    });
  });
});

describe("SDD-0760 · chrome común de reportes", () => {
  it("resuelve la ubicación para reportes formales, análisis y rutas heredadas", () => {
    expect(
      reporteDeUbicacion("/studio/reportes/balance-general", new URLSearchParams(), TODOS)?.id,
    ).toBe("balance-general");
    expect(
      reporteDeUbicacion("/studio/reportes/aging", new URLSearchParams("lado=cxc"), TODOS)?.id,
    ).toBe("aging-cxc");
    expect(
      reporteDeUbicacion(
        "/studio/reportes",
        new URLSearchParams("cat=op&rep=routes&period=1A"),
        TODOS,
      )?.id,
    ).toBe("analisis-por-ruta");
    expect(
      reporteDeUbicacion("/studio/reportes", new URLSearchParams("cat=op"), TODOS)?.id,
    ).toBe("analisis-overview");
    // El centro y la central heredada cat=mod no muestran chrome de reporte.
    expect(reporteDeUbicacion("/studio/reportes", new URLSearchParams(), TODOS)).toBeNull();
    expect(
      reporteDeUbicacion(
        "/studio/reportes",
        new URLSearchParams("cat=mod&rep=estado-resultados"),
        TODOS,
      ),
    ).toBeNull();
    expect(
      reporteDeUbicacion("/studio/reportes/presupuesto", new URLSearchParams(), TODOS),
    ).toBeNull();
  });

  it("muestra volver al centro y metodología, y registra el reciente del usuario", async () => {
    render(<ChromeReportes usuarioId="u-chrome" reportes={TODOS} />);
    const volver = await screen.findByRole("link", { name: /Centro de reportes/ });
    expect(volver).toHaveAttribute("href", "/studio/reportes");

    fireEvent.click(screen.getByRole("button", { name: /Metodología/ }));
    const dialog = await screen.findByRole("dialog", { name: "Metodología · Balance general" });
    expect(within(dialog).getAllByText(/resultado acumulado/).length).toBeGreaterThan(0);
    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => {
      const guardado = JSON.parse(window.localStorage.getItem(clavePreferenciasCentro("u-chrome")!) ?? "{}");
      expect(guardado.recientes[0]).toBe("balance-general");
    });
  });

  it("en el centro (sin reporte activo) no muestra chrome ni aviso", async () => {
    nav.pathname = "/studio/reportes";
    nav.search = "";
    const { container } = render(<ChromeReportes usuarioId="u-chrome" reportes={TODOS} />);
    await waitFor(() => {
      expect(container.querySelector("a")).toBeNull();
    });
    expect(screen.queryByRole("button", { name: /Metodología/ })).not.toBeInTheDocument();
  });

  it("con catálogo permitido vacío no pinta metodología ni chrome de reportes no permitidos", async () => {
    render(<ChromeReportes usuarioId="u-sin-permiso" reportes={[]} />);
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: /Centro de reportes/ })).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /Metodología/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Este reporte puede estar desactualizado"),
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem(clavePreferenciasCentro("u-sin-permiso")!)).toBeNull();
  });

  it("sanitiza favoritos y recientes contra el catálogo permitido y no contra el completo", async () => {
    nav.pathname = "/studio/reportes/posicion-iva";
    nav.search = "";
    const permitidos = TODOS.filter((r) => r.id === "posicion-iva");
    window.localStorage.setItem(
      clavePreferenciasCentro("u-limitado")!,
      JSON.stringify({
        favoritos: ["balance-general", "posicion-iva"],
        recientes: ["balance-general", "pl-contenedor"],
      }),
    );
    render(<ChromeReportes usuarioId="u-limitado" reportes={permitidos} />);
    await waitFor(() => {
      const guardado = JSON.parse(
        window.localStorage.getItem(clavePreferenciasCentro("u-limitado")!) ?? "{}",
      );
      expect(guardado).toEqual({
        favoritos: ["posicion-iva"],
        recientes: ["posicion-iva"],
      });
    });
  });
});
