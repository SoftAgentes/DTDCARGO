/**
 * SDD-0760 · Centro de Reportes (catálogo, búsqueda, áreas, favoritos y
 * recientes por usuario, acceso directo y metodología bajo demanda).
 * Datos ficticios; sin red ni Supabase.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  listarReportesVisibles,
  type ReporteDef,
} from "@/lib/studio/reportes/catalogo-reportes";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/studio/reportes",
  useSearchParams: () => new URLSearchParams(),
}));

import { CentroReportes } from "../_components/CentroReportes";
import { clavePreferenciasCentro } from "../_components/centro-reportes-preferencias";

const TODOS = listarReportesVisibles({ moduloReports: true, leeDinero: true });

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => cleanup());

function filas(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("[data-reporte-id]")).map(
    (el) => el.getAttribute("data-reporte-id") ?? "",
  );
}

describe("SDD-0760 · catálogo único por áreas y acceso directo", () => {
  it("agrupa por las 9 áreas, muestra los quick access y enlaza directo al resultado", () => {
    const { container } = render(<CentroReportes reportes={TODOS} usuarioId="u-cat" />);
    expect(screen.getByRole("heading", { level: 1, name: "Centro de reportes" })).toBeInTheDocument();
    expect(screen.getByText(/24 reportes formales \+ 11 análisis existentes/)).toBeInTheDocument();

    // Quick access a los 3 reportes núcleo (HTML aprobado).
    const quick = Array.from(container.querySelectorAll("a")).filter((a) =>
      a.textContent?.includes("Abrir reporte directamente"),
    );
    expect(quick).toHaveLength(3);
    expect(quick.map((a) => a.getAttribute("href"))).toEqual([
      "/studio/reportes/estado-flujos-efectivo",
      "/studio/reportes/balance-general",
      "/studio/reportes/estado-resultados",
    ]);

    // 9 áreas con su conteo y las 35 filas.
    for (const area of [
      "Estados financieros",
      "Tesorería y bancos",
      "Cobros y pagos",
      "Ventas y clientes",
      "Compras y gastos",
      "Contabilidad y fiscal",
      "Logística y rentabilidad",
      "Analítica operacional",
      "Analítica comercial",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: area })).toBeInTheDocument();
    }
    expect(filas(container)).toHaveLength(35);

    // Enlaces directos: reporte formal a su página y análisis a la central con cat/rep.
    const filaBalance = container.querySelector('[data-reporte-id="balance-general"]') as HTMLElement;
    expect(within(filaBalance).getByRole("link")).toHaveAttribute(
      "href",
      "/studio/reportes/balance-general",
    );
    const filaOverview = container.querySelector('[data-reporte-id="analisis-overview"]') as HTMLElement;
    expect(within(filaOverview).getByRole("link")).toHaveAttribute(
      "href",
      "/studio/reportes?cat=op&rep=overview",
    );
    const filaAgingCxc = container.querySelector('[data-reporte-id="aging-cxc"]') as HTMLElement;
    expect(within(filaAgingCxc).getByRole("link")).toHaveAttribute(
      "href",
      "/studio/reportes/aging?lado=cxc",
    );
  });

  it("filtra por área con el conteo correcto", () => {
    const { container } = render(<CentroReportes reportes={TODOS} usuarioId="u-cat" />);
    fireEvent.click(screen.getByRole("button", { name: /^Tesorería y bancos/ }));
    expect(filas(container)).toEqual(["flujo-caja", "conciliacion-bancaria"]);
    expect(screen.getByText(/2 resultados/)).toBeInTheDocument();
    expect(screen.queryByText("Estado de resultados")).not.toBeInTheDocument();
  });
});

describe("SDD-0760 · búsqueda instantánea dentro del catálogo", () => {
  it("busca sin acentos ni mayúsculas por nombre, área o palabra clave", () => {
    const { container } = render(<CentroReportes reportes={TODOS} usuarioId="u-cat" />);
    const input = screen.getByRole("searchbox", { name: "Buscar reportes" });

    fireEvent.change(input, { target: { value: "posicion iva" } });
    expect(filas(container)).toEqual(["posicion-iva"]);

    fireEvent.change(input, { target: { value: "TESORERIA" } });
    expect(filas(container)).toEqual(["flujo-caja", "conciliacion-bancaria"]);

    fireEvent.change(input, { target: { value: "contenedor" } });
    expect(filas(container)).toContain("pl-contenedor");

    fireEvent.change(input, { target: { value: "zzz-inexistente" } });
    expect(filas(container)).toEqual([]);
    expect(
      screen.getByText("No encontramos reportes. Prueba otro término o categoría."),
    ).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "" } });
    expect(filas(container)).toHaveLength(35);
  });
});

describe("SDD-0760 · favoritos y recientes por usuario", () => {
  it("cada usuario ve sus propios favoritos y recientes", async () => {
    window.localStorage.setItem(
      clavePreferenciasCentro("u-a")!,
      JSON.stringify({ favoritos: ["estado-resultados"], recientes: ["posicion-iva", "balance-general"] }),
    );
    window.localStorage.setItem(
      clavePreferenciasCentro("u-b")!,
      JSON.stringify({ favoritos: ["balance-general"], recientes: [] }),
    );

    const a = render(<CentroReportes reportes={TODOS} usuarioId="u-a" />);
    await waitFor(() => {
      fireEvent.click(screen.getByRole("button", { name: "Favoritos" }));
      expect(filas(a.container)).toEqual(["estado-resultados"]);
    });
    fireEvent.click(screen.getByRole("button", { name: "Recientes" }));
    expect(filas(a.container)).toEqual(["posicion-iva", "balance-general"]);
    a.unmount();
    cleanup();

    const b = render(<CentroReportes reportes={TODOS} usuarioId="u-b" />);
    await waitFor(() => {
      fireEvent.click(screen.getByRole("button", { name: "Favoritos" }));
      expect(filas(b.container)).toEqual(["balance-general"]);
    });
    fireEvent.click(screen.getByRole("button", { name: "Recientes" }));
    expect(filas(b.container)).toEqual([]);
    expect(
      screen.getByText("Todavía no hay reportes recientes. Abre un reporte del catálogo."),
    ).toBeInTheDocument();
  });

  it("marcar favorito persiste solo para el usuario activo y es accesible", async () => {
    window.localStorage.setItem(
      clavePreferenciasCentro("u-b")!,
      JSON.stringify({ favoritos: ["balance-general"], recientes: [] }),
    );
    const { container } = render(<CentroReportes reportes={TODOS} usuarioId="u-a" />);
    const estrella = screen.getByRole("button", { name: "Añadir a favoritos: Posición IVA" });
    expect(estrella).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(estrella);
    expect(
      screen.getByRole("button", { name: "Quitar de favoritos: Posición IVA" }),
    ).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => {
      const guardado = JSON.parse(window.localStorage.getItem(clavePreferenciasCentro("u-a")!) ?? "{}");
      expect(guardado.favoritos).toEqual(["posicion-iva"]);
    });
    // El otro usuario no se tocó.
    expect(window.localStorage.getItem(clavePreferenciasCentro("u-b")!)).toBe(
      JSON.stringify({ favoritos: ["balance-general"], recientes: [] }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Quitar de favoritos: Posición IVA" }));
    const fav = screen.getByRole("button", { name: "Añadir a favoritos: Posición IVA" });
    expect(fav).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector('[data-reporte-id="posicion-iva"]')).not.toBeNull();
  });

  it("abrir un reporte lo registra en recientes del usuario", async () => {
    render(<CentroReportes reportes={TODOS} usuarioId="u-click" />);
    const link = screen.getByRole("link", { name: /Posición IVA/ });
    fireEvent.click(link);
    await waitFor(() => {
      const guardado = JSON.parse(window.localStorage.getItem(clavePreferenciasCentro("u-click")!) ?? "{}");
      expect(guardado.recientes[0]).toBe("posicion-iva");
    });
  });
});

describe("SDD-0760 · metodología bajo demanda", () => {
  it("abre la metodología del reporte en un drawer y cierra con Escape", async () => {
    render(<CentroReportes reportes={TODOS} usuarioId="u-cat" />);
    fireEvent.click(screen.getByRole("button", { name: "Metodología de Posición IVA" }));
    const dialog = await screen.findByRole("dialog", { name: "Metodología · Posición IVA" });
    expect(within(dialog).getByText(/clasificación fiscal publicada/)).toBeInTheDocument();
    expect(within(dialog).getByText(/documento original/)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("solo pinta los reportes que recibe (ya filtrados por permiso)", () => {
    const permitido = TODOS.filter((r) => r.id === "balance-general");
    const { container } = render(<CentroReportes reportes={permitido} usuarioId="u-cat" />);
    expect(filas(container)).toEqual(["balance-general"]);
    expect(screen.getByText(/1 resultado/)).toBeInTheDocument();
  });
});

// Compila el contrato de props aunque el consumidor externo pase readonly.
const _tipo: readonly ReporteDef[] = TODOS;
void _tipo;
