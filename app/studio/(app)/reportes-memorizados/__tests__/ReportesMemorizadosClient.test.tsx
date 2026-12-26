import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReporteDef } from "@/lib/studio/reportes/catalogo-reportes";
import {
  crearCarpeta,
  crearMemoria,
  duplicarMemoria,
  editarMemoria,
  eliminarCarpeta,
  eliminarMemoria,
  renombrarCarpeta,
  renombrarMemoria,
  type CambiosMemoria,
} from "@/lib/studio/reportes-memorizados/almacen";
import type {
  EntradaAcceso,
  EstadoMemoriasServidor,
  ResultadoCarpetaServidor,
  ResultadoEstadoServidor,
  ResultadoMemoriaServidor,
} from "@/lib/studio/reportes-memorizados/almacen-servidor";
import type {
  AccesoMemoria,
  ActorMemoria,
  EntradaMemoria,
  EstadoMemorias,
} from "@/lib/studio/reportes-memorizados/tipos";
import { ReportesMemorizadosClient, type AccionesMemoriasCliente } from "../_components/ReportesMemorizadosClient";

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
  rol: "accounting",
};

const ESTADO_VACIO: EstadoMemoriasServidor = { memorias: [], carpetas: [], accesos: [] };

/** Doble de las server actions: opera sobre estado ficticio en memoria, sin Supabase. */
function crearAccionesFicticias(
  actor: ActorMemoria,
  inicial: EstadoMemoriasServidor = ESTADO_VACIO,
): { acciones: AccionesMemoriasCliente; actual: () => EstadoMemoriasServidor } {
  let estado = inicial;
  let n = 100;
  const guardar = (s: EstadoMemorias) => {
    estado = { ...estado, memorias: s.memorias, carpetas: s.carpetas };
  };
  const acciones: AccionesMemoriasCliente = {
    async cargar() {
      return { ok: true, estado };
    },
    async crear(entrada: EntradaMemoria): Promise<ResultadoMemoriaServidor> {
      const r = crearMemoria(estado, entrada, actor, { id: `mem-${++n}`, ahora: "2026-12-26T10:00:00.000Z" });
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado, memoria: r.memoria };
    },
    async editar(id: string, cambios: CambiosMemoria): Promise<ResultadoMemoriaServidor> {
      const r = editarMemoria(estado, id, cambios, actor, { ahora: "2026-12-26T11:00:00.000Z" }, estado.accesos);
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado, memoria: r.memoria };
    },
    async renombrar(id: string, nombre: string): Promise<ResultadoMemoriaServidor> {
      const r = renombrarMemoria(estado, id, nombre, actor, { ahora: "2026-12-26T12:00:00.000Z" }, estado.accesos);
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado, memoria: r.memoria };
    },
    async duplicar(id: string): Promise<ResultadoMemoriaServidor> {
      const r = duplicarMemoria(estado, id, actor, { id: `mem-${++n}`, ahora: "2026-12-26T13:00:00.000Z" }, estado.accesos);
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado, memoria: r.memoria };
    },
    async eliminar(id: string): Promise<ResultadoEstadoServidor> {
      const r = eliminarMemoria(estado, id, actor, { ahora: "2026-12-26T14:00:00.000Z" }, estado.accesos);
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado };
    },
    async crearCarpeta(nombre: string): Promise<ResultadoCarpetaServidor> {
      const r = crearCarpeta(estado, nombre, actor, { id: `car-${++n}`, ahora: "2026-12-26T09:00:00.000Z" });
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado, carpeta: r.carpeta };
    },
    async renombrarCarpeta(id: string, nombre: string): Promise<ResultadoCarpetaServidor> {
      const r = renombrarCarpeta(estado, id, nombre, actor, { ahora: "2026-12-26T09:30:00.000Z" });
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado, carpeta: r.carpeta };
    },
    async eliminarCarpeta(id: string): Promise<ResultadoEstadoServidor> {
      const r = eliminarCarpeta(estado, id, actor, { ahora: "2026-12-26T09:45:00.000Z" });
      if (!r.ok) return r;
      guardar(r.estado);
      return { ok: true, estado };
    },
    async compartir(id: string, entradas: readonly EntradaAcceso[]): Promise<ResultadoEstadoServidor> {
      if (!entradas || entradas.length === 0) {
        return { ok: false, error: "Indica al menos un destinatario para compartir." };
      }
      const fecha = "2026-12-26T15:00:00.000Z";
      const siguientes = [...estado.accesos];
      for (const entrada of entradas) {
        const existente = siguientes.findIndex(
          (a) =>
            a.memoriaId === id &&
            a.revocadoEn === null &&
            a.sujetoTipo === entrada.sujetoTipo &&
            a.sujetoId === entrada.sujetoId,
        );
        if (existente >= 0) {
          siguientes[existente] = { ...siguientes[existente], permiso: entrada.permiso };
        } else {
          const nuevo: AccesoMemoria = {
            id: `acc-${++n}`,
            tenantId: actor.tenantId,
            memoriaId: id,
            sujetoTipo: entrada.sujetoTipo,
            sujetoId: entrada.sujetoId,
            permiso: entrada.permiso,
            otorgadoPor: actor.autor ?? actor.usuarioId,
            otorgadoEn: fecha,
            revocadoEn: null,
            revocadoPor: null,
            motivoRevocacion: null,
          };
          siguientes.push(nuevo);
        }
      }
      estado = {
        ...estado,
        accesos: siguientes,
        memorias: estado.memorias.map((m) =>
          m.id === id ? { ...m, soloDestinatarios: true, actualizadoEn: fecha } : m,
        ),
      };
      return { ok: true, estado };
    },
    async revocarAcceso(accesoId: string): Promise<ResultadoEstadoServidor> {
      const acceso = estado.accesos.find((a) => a.id === accesoId);
      if (!acceso) return { ok: false, error: "La compartición no existe." };
      const fecha = "2026-12-26T16:00:00.000Z";
      estado = {
        ...estado,
        accesos: estado.accesos.map((a) =>
          a.id === accesoId
            ? { ...a, revocadoEn: fecha, revocadoPor: actor.autor ?? actor.usuarioId }
            : a,
        ),
        memorias: estado.memorias.map((m) =>
          m.id === acceso.memoriaId ? { ...m, actualizadoEn: fecha } : m,
        ),
      };
      return { ok: true, estado };
    },
  };
  return { acciones, actual: () => estado };
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Centro de Reportes Memorizados · UI conectada al servidor", () => {
  it("crea un memorizado relativo, no usa localStorage para vistas y al abrirlo recalcula las fechas", async () => {
    const { acciones, actual } = crearAccionesFicticias(ACTOR_BASE);
    const { rerender } = render(
      <ReportesMemorizadosClient
        actor={ACTOR_BASE}
        reportes={REPORTES}
        catalogoConectado
        estadoInicial={ESTADO_VACIO}
        acciones={acciones}
        hoy="2026-12-26"
      />,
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

    // La vista quedó en el almacén del servidor (doble ficticio), no en localStorage.
    expect(actual().memorias).toHaveLength(1);
    const guardado = actual().memorias[0];
    expect(JSON.stringify(guardado)).toContain("Resultados mes anterior");
    expect(JSON.stringify(guardado)).not.toContain("2026-11-01");
    expect(JSON.stringify(guardado)).not.toMatch(/cifras|totales|filas/i);
    expect(window.localStorage.getItem("dtd-reportes-memorizados-v1:t-1")).toBeNull();
    expect(window.localStorage.length).toBe(0);

    // Al abrir otro día, el mismo memorizado recalcula el período.
    rerender(
      <ReportesMemorizadosClient
        actor={ACTOR_BASE}
        reportes={REPORTES}
        catalogoConectado
        estadoInicial={actual()}
        acciones={acciones}
        hoy="2027-01-10"
      />,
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
    const estadoInicial: EstadoMemoriasServidor = {
      memorias: [...propio.estado.memorias, ...compartida.estado.memorias, ...otra.estado.memorias],
      carpetas: [],
      accesos: [],
    };
    const { acciones } = crearAccionesFicticias(ACTOR_BASE, estadoInicial);

    render(
      <ReportesMemorizadosClient
        actor={ACTOR_BASE}
        reportes={REPORTES}
        catalogoConectado
        estadoInicial={estadoInicial}
        acciones={acciones}
        hoy="2026-12-26"
      />,
    );
    expect(await screen.findByRole("heading", { name: "Personal mía" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Compartida del equipo" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Personal ajena" })).toBeNull();
    expect(screen.getByText(/Autor: Ana Pruebas/)).toBeInTheDocument();
    const itemCompartida = screen.getByRole("heading", { name: "Compartida del equipo" }).closest("li")!;
    expect(within(itemCompartida).getByText(/Historial de cambios \(1\)/)).toBeInTheDocument();
    // La compartida de otra persona no ofrece editar/duplicar/eliminar.
    expect(within(itemCompartida).queryByRole("button", { name: "Editar" })).toBeNull();
    expect(within(itemCompartida).queryByRole("button", { name: "Eliminar" })).toBeNull();
    expect(within(itemCompartida).queryByRole("form", { name: /Compartir/ })).toBeNull();
    expect(within(itemCompartida).queryByRole("button", { name: /Revocar acceso/ })).toBeNull();
    expect(within(itemCompartida).getByRole("link", { name: "Abrir" })).toBeInTheDocument();

    // Pestaña Compartidas muestra solo la compartida.
    fireEvent.click(screen.getByRole("tab", { name: "Compartidas" }));
    expect(screen.getByRole("heading", { name: "Compartida del equipo" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Personal mía" })).toBeNull();
  });

  it("renombra, duplica, elimina y organiza en carpetas mediante las acciones del servidor", async () => {
    const { acciones, actual } = crearAccionesFicticias(ACTOR_BASE);
    render(
      <ReportesMemorizadosClient
        actor={ACTOR_BASE}
        reportes={REPORTES}
        catalogoConectado
        estadoInicial={ESTADO_VACIO}
        acciones={acciones}
        hoy="2026-12-26"
      />,
    );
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
    fireEvent.change(selector, { target: { value: "car-101" } });
    await waitFor(() => {
      expect((within(copia).getByLabelText("Carpeta de Renombrado (copia)") as HTMLSelectElement).value).toBe("car-101");
      expect(actual().memorias.some((m) => m.carpetaId === "car-101")).toBe(true);
    });
    expect(within(copia).getByRole("option", { name: "Gerencia" })).toBeInTheDocument();

    // Eliminar con confirmación en línea.
    const original = screen.getByRole("heading", { name: "Renombrado" }).closest("li")!;
    fireEvent.click(within(original).getByRole("button", { name: "Eliminar" }));
    fireEvent.click(within(original).getByRole("button", { name: "Confirmar eliminación" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Renombrado" })).toBeNull());
    expect(screen.getByRole("heading", { name: "Renombrado (copia)" })).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });

  it("el propietario comparte una vista con rol/permiso y revoca el acceso mediante las acciones del servidor", async () => {
    const creada = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Compartida para gestionar",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
        visibilidad: "compartida",
      },
      {
        usuarioId: "u-1",
        tenantId: "t-1",
        autor: "Ana Pruebas",
        puedeVerReportes: true,
        puedeEditar: true,
      },
      { id: "mem-s", ahora: "2026-12-26T10:00:00.000Z" },
    );
    if (!creada.ok) throw new Error("fixture");
    const inicial: EstadoMemoriasServidor = {
      memorias: creada.estado.memorias,
      carpetas: [],
      accesos: [],
    };
    const base = crearAccionesFicticias(ACTOR_BASE, inicial);
    const compartir = vi.fn(base.acciones.compartir);
    const revocarAcceso = vi.fn(base.acciones.revocarAcceso!);
    const acciones: AccionesMemoriasCliente = { ...base.acciones, compartir, revocarAcceso };

    render(
      <ReportesMemorizadosClient
        actor={ACTOR_BASE}
        reportes={REPORTES}
        catalogoConectado
        estadoInicial={inicial}
        acciones={acciones}
        hoy="2026-12-26"
      />,
    );
    const item = (await screen.findByRole("heading", { name: "Compartida para gestionar" })).closest("li")!;
    expect(within(item).getByText("Sin accesos activos. Al compartir con destinatarios, solo el propietario y los accesos activos podrán verla.")).toBeInTheDocument();

    fireEvent.change(within(item).getByLabelText("Tipo de destinatario"), { target: { value: "rol" } });
    fireEvent.change(within(item).getByLabelText("Destinatario"), { target: { value: "accounting" } });
    fireEvent.change(within(item).getByLabelText("Permiso"), { target: { value: "ver" } });
    fireEvent.click(within(item).getByRole("button", { name: "Agregar acceso" }));

    await waitFor(() => {
      expect(compartir).toHaveBeenCalledWith("mem-s", [
        { sujetoTipo: "rol", sujetoId: "accounting", permiso: "ver" },
      ]);
    });
    expect(await screen.findByText(/rol accounting · ver/)).toBeInTheDocument();
    expect(screen.getByText("Acceso compartido.")).toBeInTheDocument();

    const acceso = base.actual().accesos[0];
    expect(acceso).toMatchObject({ memoriaId: "mem-s", sujetoTipo: "rol", sujetoId: "accounting", permiso: "ver" });
    fireEvent.click(screen.getByRole("button", { name: "Revocar acceso a accounting" }));
    await waitFor(() => expect(revocarAcceso).toHaveBeenCalledWith(acceso.id));
    expect(await screen.findByText("Acceso revocado.")).toBeInTheDocument();
    expect(screen.queryByText(/rol accounting · ver/)).toBeNull();
    expect(base.actual().accesos[0].revocadoEn).not.toBeNull();
  });

  it("sin lectura de dinero no muestra contenido ni aviso de solo-vista de memorizados", async () => {
    const { acciones } = crearAccionesFicticias(ACTOR_BASE);
    render(
      <ReportesMemorizadosClient
        actor={{ ...ACTOR_BASE, puedeVerReportes: false, puedeEditar: false }}
        reportes={[]}
        catalogoConectado
        estadoInicial={ESTADO_VACIO}
        acciones={acciones}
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
