import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ReporteDef } from "@/lib/studio/reportes/catalogo-reportes";
import { crearAlmacenLocal, crearMemoria } from "@/lib/studio/reportes-memorizados/almacen";
import { ReportesMemorizadosClient } from "../_components/ReportesMemorizadosClient";

const REPORTES: readonly ReporteDef[] = [
  {
    id: "estado-resultados",
    titulo: "Estado de resultados",
    area: "Estados financieros",
    ruta: "/studio/reportes/estado-resultados",
    tipo: "formal",
    permisos: ["reports", "reports.lectura-dinero"],
    metodologia: "Ficticia para pruebas.",
  },
  {
    id: "posicion-iva",
    titulo: "Posición IVA",
    area: "Contabilidad y fiscal",
    ruta: "/studio/reportes/posicion-iva",
    tipo: "formal",
    permisos: ["reports", "reports.lectura-dinero"],
    metodologia: "Ficticia para pruebas.",
  },
];

const ACTOR_BASE = {
  usuarioId: "u-1",
  tenantId: "t-1",
  autorNombre: "Ana Pruebas",
  puedeVerReportes: true,
  puedeEditar: true,
};

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Centro de Reportes Memorizados · UI", () => {
  it("crea un memorizado relativo y al abrirlo recalcula las fechas según el día", async () => {
    const { rerender } = render(
      <ReportesMemorizadosClient actor={ACTOR_BASE} reportes={REPORTES} catalogoConectado hoy="2026-12-26" />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Nuevo reporte memorizado/ }));
    const form = screen.getByRole("form", { name: "Nuevo reporte memorizado" });
    fireEvent.change(within(form).getByLabelText("Nombre"), { target: { value: "Resultados mes anterior" } });
    fireEvent.change(within(form).getByLabelText("Período relativo"), { target: { value: "mes-anterior" } });
    fireEvent.change(within(form).getByLabelText("Columnas (separadas por coma)"), {
      target: { value: "fecha, documento, monto" },
    });
    fireEvent.change(within(form).getByLabelText(/Filtros/), { target: { value: "cliente=DTD-0001" } });
    fireEvent.click(within(form).getByRole("button", { name: "Guardar reporte" }));

    const item = await screen.findByRole("heading", { name: "Resultados mes anterior" });
    expect(item).toBeInTheDocument();
    const abrir = screen.getByRole("link", { name: "Abrir" });
    expect(abrir).toHaveAttribute(
      "href",
      "/studio/reportes/estado-resultados?cliente=DTD-0001&desde=2026-11-01&hasta=2026-11-30&columnas=fecha%2Cdocumento%2Cmonto&moneda=USD",
    );

    // No se guardaron cifras ni fechas resueltas de un período relativo.
    const guardado = window.localStorage.getItem("dtd-reportes-memorizados-v1:t-1") ?? "";
    expect(guardado).toContain("Resultados mes anterior");
    expect(guardado).not.toContain("2026-11-01");
    expect(guardado).not.toMatch(/cifras|totales|filas/i);

    // Al abrir otro día, el mismo memorizado recalcula el período.
    rerender(
      <ReportesMemorizadosClient actor={ACTOR_BASE} reportes={REPORTES} catalogoConectado hoy="2027-01-10" />,
    );
    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Abrir" })).toHaveAttribute(
        "href",
        "/studio/reportes/estado-resultados?cliente=DTD-0001&desde=2026-12-01&hasta=2026-12-31&columnas=fecha%2Cdocumento%2Cmonto&moneda=USD",
      );
    });
  });

  it("separa personales y compartidas con permisos, y registra autor, fecha e historial", async () => {
    const propio = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Personal mía",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
        visibilidad: "personal",
      },
      { usuarioId: "u-1", tenantId: "t-1", autor: "Ana Pruebas", puedeVerReportes: true, puedeEditar: true },
      { id: "mem-1", ahora: "2026-12-26T10:00:00.000Z" },
    );
    const compartida = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Compartida del equipo",
        reporteId: "posicion-iva",
        rutaBase: "/studio/reportes/posicion-iva",
        periodo: { tipo: "relativo", preset: "mes-actual" },
        visibilidad: "compartida",
      },
      { usuarioId: "u-2", tenantId: "t-1", autor: "Luis Pruebas", puedeVerReportes: true, puedeEditar: true },
      { id: "mem-2", ahora: "2026-12-26T11:00:00.000Z" },
    );
    const otra = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Personal ajena",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
        visibilidad: "personal",
      },
      { usuarioId: "u-9", tenantId: "t-1", autor: "Otra", puedeVerReportes: true, puedeEditar: true },
      { id: "mem-3", ahora: "2026-12-26T12:00:00.000Z" },
    );
    if (!propio.ok || !compartida.ok || !otra.ok) throw new Error("fixtures");
    const estado = {
      memorias: [...propio.estado.memorias, ...compartida.estado.memorias, ...otra.estado.memorias],
      carpetas: [],
    };
    crearAlmacenLocal().guardar("t-1", estado);

    render(<ReportesMemorizadosClient actor={ACTOR_BASE} reportes={REPORTES} catalogoConectado hoy="2026-12-26" />);
    expect(await screen.findByRole("heading", { name: "Personal mía" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Compartida del equipo" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Personal ajena" })).toBeNull();
    expect(screen.getByText(/Autor: Ana Pruebas/)).toBeInTheDocument();
    const itemCompartida = screen.getByRole("heading", { name: "Compartida del equipo" }).closest("li")!;
    expect(within(itemCompartida).getByText(/Historial de cambios \(1\)/)).toBeInTheDocument();
    // La compartida de otra persona no ofrece editar/duplicar/eliminar.
    expect(within(itemCompartida).queryByRole("button", { name: "Editar" })).toBeNull();
    expect(within(itemCompartida).queryByRole("button", { name: "Eliminar" })).toBeNull();
    expect(within(itemCompartida).getByRole("link", { name: "Abrir" })).toBeInTheDocument();

    // Pestaña Compartidas muestra solo la compartida.
    fireEvent.click(screen.getByRole("tab", { name: "Compartidas" }));
    expect(screen.getByRole("heading", { name: "Compartida del equipo" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Personal mía" })).toBeNull();
  });

  it("renombra, duplica, elimina y organiza en carpetas desde la UI", async () => {
    render(<ReportesMemorizadosClient actor={ACTOR_BASE} reportes={REPORTES} catalogoConectado hoy="2026-12-26" />);
    fireEvent.change(screen.getByLabelText("Nueva carpeta"), { target: { value: "Gerencia" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear carpeta" }));
    expect(await screen.findByRole("button", { name: "Gerencia" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Nuevo reporte memorizado/ }));
    const form = screen.getByRole("form", { name: "Nuevo reporte memorizado" });
    fireEvent.change(within(form).getByLabelText("Nombre"), { target: { value: "Original" } });
    fireEvent.click(within(form).getByRole("button", { name: "Guardar reporte" }));
    expect(await screen.findByRole("heading", { name: "Original" })).toBeInTheDocument();

    const originalLi = screen.getByRole("heading", { name: "Original" }).closest("li")!;
    fireEvent.click(within(originalLi).getByRole("button", { name: "Renombrar" }));
    fireEvent.change(screen.getByLabelText("Nuevo nombre para Original"), { target: { value: "Renombrado" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar nombre" }));
    expect(await screen.findByRole("heading", { name: "Renombrado" })).toBeInTheDocument();

    const itemRenombrado = screen.getByRole("heading", { name: "Renombrado" }).closest("li")!;
    fireEvent.click(within(itemRenombrado).getByRole("button", { name: "Duplicar" }));
    expect(await screen.findByRole("heading", { name: "Renombrado (copia)" })).toBeInTheDocument();

    const copia = screen.getByRole("heading", { name: "Renombrado (copia)" }).closest("li")!;
    const selector = within(copia).getByLabelText("Carpeta de Renombrado (copia)") as HTMLSelectElement;
    fireEvent.change(selector, { target: { value: "Gerencia" } });
    await waitFor(() => expect(within(selector).getByRole("option", { name: "Gerencia" })).toBeInTheDocument());
    expect(within(copia).getByText(/Gerencia/)).toBeInTheDocument();

    // Eliminar con confirmación en línea.
    const original = screen.getByRole("heading", { name: "Renombrado" }).closest("li")!;
    fireEvent.click(within(original).getByRole("button", { name: "Eliminar" }));
    fireEvent.click(within(original).getByRole("button", { name: "Confirmar eliminación" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Renombrado" })).toBeNull());
    expect(screen.getByRole("heading", { name: "Renombrado (copia)" })).toBeInTheDocument();
  });

  it("sin lectura de dinero no muestra contenido ni aviso de solo-vista de memorizados", async () => {
    // Aunque el módulo reports esté concedido, sin lectura de dinero (rol no
    // Contabilidad/Administración) los memorizados de dinero quedan cerrados.
    render(
      <ReportesMemorizadosClient
        actor={{ ...ACTOR_BASE, puedeVerReportes: false, puedeEditar: false }}
        reportes={[]}
        catalogoConectado
        hoy="2026-12-26"
      />,
    );
    expect(await screen.findByText("Sin permiso para ver reportes memorizados")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tab", { name: "Todas" })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Carpetas" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Nuevo reporte memorizado/ })).toBeNull();
    expect(screen.queryByText(/Tu perfil puede ver reportes memorizados/)).toBeNull();
    expect(screen.queryByText(/No hay reportes memorizados en esta vista/)).toBeNull();
  });
});
