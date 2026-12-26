import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GlobalSearchResult } from "@/lib/studio/global-search/types";
import { FEATURE_FLAG_DEFAULTS } from "@/lib/studio/feature-flags-types";
import type { RoleModuleOverrides } from "@/lib/studio/rbac";
import {
  actorDe,
  construirIndice,
  facetasPermitidasPara,
  type ContextoIndice,
  type Indice,
} from "@/lib/studio/busqueda/indice";
import type { ProveedorCatalogoReportes } from "@/lib/studio/busqueda/contrato-catalogo";
import type { ReporteDef } from "@/lib/studio/reportes/catalogo-reportes";
import { crearMemoria } from "@/lib/studio/reportes-memorizados/almacen";
import type { MemoriaReporte } from "@/lib/studio/reportes-memorizados/tipos";

const push = vi.hoisted(() => vi.fn());
const buscarGlobalMock = vi.hoisted(() =>
  vi.fn(
    async (): Promise<GlobalSearchResult> => ({
      term: "",
      kind: "text",
      groups: [],
      locked: [],
    }),
  ),
);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));
vi.mock("@/lib/studio/global-search/search-action", () => ({
  searchGlobalAction: buscarGlobalMock,
}));

import { BuscadorUniversal, type BuscadorUniversalProps } from "../BuscadorUniversal";

const CATALOGO: ProveedorCatalogoReportes = {
  listarReportes: (): readonly ReporteDef[] => [
    {
      id: "estado-resultados",
      titulo: "Estado de resultados",
      area: "Estados financieros",
      ruta: "/studio/reportes/estado-resultados",
      tipo: "formal",
      permisos: ["reports", "reports.lectura-dinero"],
      metodologia: "Ingresos menos costos y gastos del período.",
      descripcion: "Detalle por cuenta con utilidad del período.",
      palabrasClave: ["p&l", "utilidad", "ingresos"],
    },
    {
      id: "posicion-iva",
      titulo: "Posición IVA",
      area: "Contabilidad y fiscal",
      ruta: "/studio/reportes/posicion-iva",
      tipo: "formal",
      permisos: ["reports", "reports.lectura-dinero"],
      metodologia: "Ficticia para pruebas.",
      palabrasClave: ["iva", "fiscal"],
    },
    {
      id: "pl-contenedor",
      titulo: "P&L por contenedor",
      area: "Logística y rentabilidad",
      ruta: "/studio/reportes/pl-contenedor",
      tipo: "formal",
      permisos: ["reports", "reports.lectura-dinero"],
      metodologia: "Ficticia para pruebas.",
      palabrasClave: ["contenedor", "margen"],
    },
  ],
};

function propsPara(
  overridesContexto: Partial<ContextoIndice> = {},
  extra: Partial<BuscadorUniversalProps> = {},
): BuscadorUniversalProps {
  const contexto: ContextoIndice = {
    usuarioId: "u-1",
    tenantId: "t-1",
    role: "accounting",
    warehouseScope: "all",
    flags: FEATURE_FLAG_DEFAULTS,
    catalogo: CATALOGO,
    hoy: "2026-12-26",
    ...overridesContexto,
  };
  return {
    indiceBase: construirIndice(contexto),
    facetasPermitidas: facetasPermitidasPara(contexto),
    actor: actorDe(contexto),
    hoy: "2026-12-26",
    buscarRegistros: vi.fn(async () => ({ term: "", kind: "text" as const, groups: [], locked: [] })),
    cargarMemorias: () => [],
    ...extra,
  };
}

const INDICE_MINIMO: Indice = {
  grupos: [
    {
      id: "reportes",
      titulo: "Reportes",
      elementos: [
        {
          clave: "reportes:alfa",
          titulo: "Reporte Alfa",
          detalle: "Finanzas",
          etiqueta: "Reporte",
          ruta: "/studio/reportes/estado-resultados",
          claves: ["alfa"],
        },
        {
          clave: "reportes:beta",
          titulo: "Reporte Beta",
          detalle: "Operaciones",
          etiqueta: "Reporte",
          ruta: "/studio/reportes/posicion-iva",
          claves: ["beta"],
        },
        {
          clave: "reportes:gamma",
          titulo: "Reporte Gamma",
          detalle: "Logística",
          etiqueta: "Reporte",
          ruta: "/studio/reportes/pl-contenedor",
          claves: ["gamma"],
        },
      ],
    },
  ],
};

afterEach(() => {
  cleanup();
  push.mockClear();
  buscarGlobalMock.mockClear();
  vi.useRealTimers();
});

describe("BuscadorUniversal · botón, atajos y foco", () => {
  it("muestra el botón Buscar accesible y abre/cierra el diálogo devolviendo el foco", async () => {
    render(<BuscadorUniversal {...propsPara()} />);
    const boton = screen.getByRole("button", { name: /Buscar en el Studio/ });
    expect(boton).toHaveAttribute("aria-haspopup", "dialog");
    expect(boton).toHaveAttribute("aria-expanded", "false");
    expect(boton).toHaveAttribute("aria-keyshortcuts", "Control+K Meta+K /");

    fireEvent.click(boton);
    const dialogo = await screen.findByRole("dialog", { name: "Buscador global del Studio" });
    expect(dialogo).toHaveAttribute("aria-modal", "true");
    expect(boton).toHaveAttribute("aria-expanded", "true");
    const campo = screen.getByRole("combobox", { name: "Buscar en DTD Studio" });
    await waitFor(() => expect(campo).toHaveFocus());

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(boton).toHaveFocus());
    expect(boton).toHaveAttribute("aria-expanded", "false");
  });

  it("abre con Ctrl+K y con «/» fuera de campos; «/» dentro de un campo no abre; Ctrl+K alterna", async () => {
    render(
      <div>
        <input aria-label="Campo externo" />
        <BuscadorUniversal {...propsPara()} />
      </div>,
    );
    const externo = screen.getByLabelText("Campo externo");
    externo.focus();
    fireEvent.keyDown(window, { key: "/" });
    expect(screen.queryByRole("dialog")).toBeNull();

    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(window, { key: "/" });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    // Ctrl+K con el buscador abierto lo cierra (alterna).
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("mantiene el foco dentro del diálogo al tabular (focus trap)", async () => {
    render(<BuscadorUniversal {...propsPara()} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    await waitFor(() => expect(campo).toHaveFocus());
    fireEvent.keyDown(document, { key: "Tab" });
    expect(campo).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(campo).toHaveFocus();
  });

  it("declara el alcance, el alto visible en móvil y objetivos táctiles de 44 px", async () => {
    render(<BuscadorUniversal {...propsPara()} />);
    fireEvent.click(screen.getByRole("button", { name: /Buscar en el Studio/ }));
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    expect(campo.getAttribute("placeholder")).toContain("reportes");
    expect(campo.getAttribute("placeholder")).toContain("registros autorizados");
    const dialogo = screen.getByRole("dialog");
    expect(dialogo.style.maxHeight).toContain("--buscador-alto");
    const opcion = screen.getAllByRole("option")[0];
    expect(opcion.style.minHeight).toBe("44px");
  });
});

describe("BuscadorUniversal · búsqueda, resaltado y grupos", () => {
  it("busca sin acentos, por alias/código y resalta lo encontrado en los grupos permitidos", async () => {
    render(<BuscadorUniversal {...propsPara()} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });

    fireEvent.change(campo, { target: { value: "posicion iva" } });
    const grupoReportes = screen.getByRole("group", { name: /Reportes/ });
    const opcion = within(grupoReportes).getByRole("option", { name: /Posición IVA/ });
    expect(opcion).toBeInTheDocument();
    expect(opcion.querySelectorAll("mark").length).toBeGreaterThan(0);
    expect(within(opcion).getAllByText(/Posición|IVA/).some((el) => el.tagName === "MARK")).toBe(true);

    // Código compacto sin guion.
    fireEvent.change(campo, { target: { value: "plcontenedor" } });
    expect(await screen.findByRole("option", { name: /P&L por contenedor/ })).toBeInTheDocument();

    // Alias/área.
    fireEvent.change(campo, { target: { value: "rentabilidad" } });
    expect(await screen.findByRole("option", { name: /P&L por contenedor/ })).toBeInTheDocument();

    // Palabras clave del catálogo (descripción / palabrasClave).
    fireEvent.change(campo, { target: { value: "utilidad" } });
    expect(await screen.findByRole("option", { name: /Estado de resultados/ })).toBeInTheDocument();

    // Palabras en otro orden y sin tildes.
    fireEvent.change(campo, { target: { value: "resultados estado" } });
    expect(await screen.findByRole("option", { name: /Estado de resultados/ })).toBeInTheDocument();

    // Grupos presentes con su orden.
    fireEvent.change(campo, { target: { value: "reporte" } });
    const grupos = screen.getAllByRole("group").map((g) => g.getAttribute("aria-labelledby"));
    expect(grupos.length).toBeGreaterThan(0);
  });

  it("navega con flechas, Inicio/Fin y Enter hasta el destino real sin crear registros", async () => {
    render(
      <BuscadorUniversal
        {...propsPara({ catalogo: undefined }, { indiceBase: INDICE_MINIMO, facetasPermitidas: [] })}
      />,
    );
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    fireEvent.change(campo, { target: { value: "reporte" } });
    const opciones = screen.getAllByRole("option");
    expect(opciones).toHaveLength(3);
    expect(opciones[0]).toHaveAttribute("aria-selected", "true");
    expect(campo).toHaveAttribute("aria-activedescendant", opciones[0].id);

    fireEvent.keyDown(campo, { key: "ArrowDown" });
    expect(opciones[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    expect(opciones[0]).toHaveAttribute("aria-selected", "true"); // envuelve
    fireEvent.keyDown(campo, { key: "ArrowUp" });
    expect(opciones[2]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(campo, { key: "Home" });
    expect(opciones[0]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(campo, { key: "End" });
    expect(opciones[2]).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(campo, { key: "Enter" });
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/studio/reportes/pl-contenedor");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("anuncia cantidad, muestra vacío con alcance y limpia la búsqueda", async () => {
    render(<BuscadorUniversal {...propsPara({}, { indiceBase: INDICE_MINIMO, facetasPermitidas: [] })} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    fireEvent.change(campo, { target: { value: "reporte" } });
    const viva = document.querySelector('[role="status"][aria-live="polite"]');
    expect(viva?.textContent).toContain("3 resultados");

    fireEvent.change(campo, { target: { value: "zzzzz" } });
    expect((await screen.findAllByText(/Sin resultados para «zzzzz»/)).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Borrar y ver todo" }));
    expect(campo).toHaveValue("");
  });

  it("muestra memorizados solo permitidos y al elegirlos recalcula el período en la ruta", async () => {
    const propio = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Mes anterior contable",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
        moneda: "USD",
      },
      { usuarioId: "u-1", tenantId: "t-1", autor: "Ana", puedeVerReportes: true, puedeEditar: true },
      { id: "mem-1", ahora: "2026-12-26T10:00:00.000Z" },
    );
    const ajeno = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Ajeno personal",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
      },
      { usuarioId: "u-9", tenantId: "t-1", puedeVerReportes: true, puedeEditar: true },
      { id: "mem-2", ahora: "2026-12-26T10:00:00.000Z" },
    );
    const otroTenant = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Otro tenant",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
        visibilidad: "compartida",
      },
      { usuarioId: "u-9", tenantId: "t-2", puedeVerReportes: true, puedeEditar: true },
      { id: "mem-3", ahora: "2026-12-26T10:00:00.000Z" },
    );
    const memorias: MemoriaReporte[] = [
      ...(propio.ok ? propio.estado.memorias : []),
      ...(ajeno.ok ? ajeno.estado.memorias : []),
      ...(otroTenant.ok ? otroTenant.estado.memorias : []),
    ];
    render(<BuscadorUniversal {...propsPara({}, { cargarMemorias: () => memorias, hoy: "2026-12-26" })} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    fireEvent.change(campo, { target: { value: "mes anterior" } });
    const grupo = await screen.findByRole("group", { name: "Memorizados" });
    expect(within(grupo).getByRole("option", { name: /Mes anterior contable/ })).toBeInTheDocument();
    expect(within(grupo).queryByRole("option", { name: /Ajeno personal/ })).toBeNull();
    expect(within(grupo).queryByRole("option", { name: /Otro tenant/ })).toBeNull();
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/studio/reportes/estado-resultados?desde=2026-11-01&hasta=2026-11-30&moneda=USD");
  });
});

describe("BuscadorUniversal · aislamiento por permisos y registros remotos", () => {
  it("nunca muestra clientes, importes ni acciones fuera del permiso vigente", async () => {
    const overrides: RoleModuleOverrides = { "commercial:clients": { view: false, edit: false } };
    const buscar = vi.fn(async (): Promise<GlobalSearchResult> => ({
      term: "emb",
      kind: "text",
      locked: [],
      groups: [
        {
          facet: "clients",
          group: "operativo",
          hits: [
            {
              facet: "clients",
              id: "c1",
              code: "DTD-0001",
              title: "Cliente Ficticio Oculto",
              href: "/studio/clientes/DTD-0001",
            },
          ],
        },
        {
          facet: "invoices",
          group: "dinero",
          hits: [
            {
              facet: "invoices",
              id: "f1",
              code: "F-0001",
              title: "Factura Ficticia",
              subtitle: "USD 999.999,00",
              href: "/studio/facturacion/F-0001",
            },
          ],
        },
        {
          facet: "shipments",
          group: "operativo",
          hits: [
            {
              facet: "shipments",
              id: "s1",
              code: "S-2026-0001",
              title: "Embarque Permitido",
              subtitle: "Yiwu → La Guaira",
              href: "/studio/tracking/s1",
            },
          ],
        },
      ],
    }));
    const props = propsPara(
      { usuarioId: "u-2", role: "commercial", overrides, catalogo: CATALOGO },
      { buscarRegistros: buscar },
    );
    expect(props.facetasPermitidas).not.toContain("clients");
    expect(props.facetasPermitidas).not.toContain("invoices");
    expect(props.facetasPermitidas).not.toContain("payments");

    render(<BuscadorUniversal {...props} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    // Antes de escribir no hay acciones de dinero ni reportes.
    expect(screen.queryByText("Nuevo gasto")).toBeNull();
    expect(screen.queryByText("Pago a proveedor")).toBeNull();
    expect(screen.queryByText("Estado de resultados")).toBeNull();

    fireEvent.change(campo, { target: { value: "emb" } });
    await waitFor(() => expect(buscar).toHaveBeenCalledWith("emb"), { timeout: 1500 });
    expect(await screen.findByRole("option", { name: /Embarque Permitido/ }, { timeout: 1500 })).toBeInTheDocument();

    const texto = document.body.textContent ?? "";
    expect(texto).not.toContain("Cliente Ficticio Oculto");
    expect(texto).not.toContain("999.999");
    expect(texto).not.toContain("Factura Ficticia");
    expect(texto).not.toContain("DTD-0001");
    expect(texto).not.toContain("Pago a proveedor");
    expect(texto).not.toContain("Estado de resultados");
  });

  it("con vista a Reportes por grant pero sin lectura de dinero no muestra reportes ni importes en el buscador", async () => {
    const buscar = vi.fn(async (): Promise<GlobalSearchResult> => ({
      term: "fac",
      kind: "text",
      locked: [],
      groups: [
        {
          facet: "invoices",
          group: "dinero",
          hits: [
            {
              facet: "invoices",
              id: "f1",
              code: "F-0001",
              title: "Factura Ficticia de Dinero",
              subtitle: "USD 999.999,00",
              href: "/studio/facturacion/F-0001",
            },
          ],
        },
        {
          facet: "shipments",
          group: "operativo",
          hits: [
            {
              facet: "shipments",
              id: "s1",
              code: "S-1",
              title: "Embarque operativo",
              href: "/studio/tracking/s1",
            },
          ],
        },
      ],
    }));
    const props = propsPara(
      {
        usuarioId: "u-3",
        role: "commercial",
        grants: { reports: { view: true, edit: true } },
        catalogo: CATALOGO,
      },
      { buscarRegistros: buscar },
    );
    expect(props.actor.puedeVerReportes).toBe(false);
    expect(props.actor.puedeEditar).toBe(false);
    expect(props.indiceBase.grupos.some((g) => g.id === "reportes")).toBe(false);
    expect(props.facetasPermitidas).not.toContain("invoices");
    expect(props.facetasPermitidas).not.toContain("payments");

    render(<BuscadorUniversal {...props} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    fireEvent.change(campo, { target: { value: "fac" } });
    await waitFor(() => expect(buscar).toHaveBeenCalledWith("fac"), { timeout: 1500 });
    const texto = document.body.textContent ?? "";
    expect(texto).not.toMatch(/Estado de resultados|Posición IVA|P&L por contenedor|utilidad/i);
    expect(texto).not.toContain("Factura Ficticia de Dinero");
    expect(texto).not.toContain("999.999");
    expect(texto).not.toContain("Pago a proveedor");
  });

  it("descarta respuestas remotas viejas cuando llegan fuera de orden", async () => {
    vi.useFakeTimers();
    let resolverPrimera!: (r: GlobalSearchResult) => void;
    let resolverSegunda!: (r: GlobalSearchResult) => void;
    const buscar = vi
      .fn<(q: string) => Promise<GlobalSearchResult>>()
      .mockImplementationOnce(() => new Promise((res) => (resolverPrimera = res)))
      .mockImplementationOnce(() => new Promise((res) => (resolverSegunda = res)));
    render(<BuscadorUniversal {...propsPara({}, { buscarRegistros: buscar })} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = screen.getByRole("combobox", { name: "Buscar en DTD Studio" });

    fireEvent.change(campo, { target: { value: "vie" } });
    await act(async () => {
      vi.advanceTimersByTime(250);
      await Promise.resolve();
    });
    expect(buscar).toHaveBeenCalledTimes(1);

    fireEvent.change(campo, { target: { value: "buen" } });
    await act(async () => {
      vi.advanceTimersByTime(250);
      await Promise.resolve();
    });
    expect(buscar).toHaveBeenCalledTimes(2);

    const respuestaNueva: GlobalSearchResult = {
      term: "buen",
      kind: "text",
      locked: [],
      groups: [
        {
          facet: "shipments",
          group: "operativo",
          hits: [
            {
              facet: "shipments",
              id: "s2",
              code: "S-2",
              title: "Resultado bueno",
              href: "/studio/tracking/s2",
            },
          ],
        },
      ],
    };
    const respuestaVieja: GlobalSearchResult = {
      term: "vie",
      kind: "text",
      locked: [],
      groups: [
        {
          facet: "shipments",
          group: "operativo",
          hits: [
            {
              facet: "shipments",
              id: "s1",
              code: "S-1",
              title: "Resultado viejo",
              href: "/studio/tracking/s1",
            },
          ],
        },
      ],
    };
    await act(async () => {
      resolverSegunda(respuestaNueva);
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      resolverPrimera(respuestaVieja);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByRole("option", { name: /Resultado bueno/ })).toBeInTheDocument();
    expect(screen.queryByText(/Resultado viejo/)).toBeNull();
  });

  it("informa el error de búsqueda sin perder la consulta", async () => {
    const buscar = vi.fn(async (): Promise<GlobalSearchResult> => {
      throw new Error("sin red");
    });
    render(<BuscadorUniversal {...propsPara({}, { buscarRegistros: buscar })} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    fireEvent.change(campo, { target: { value: "cliente" } });
    expect(await screen.findByRole("alert", {}, { timeout: 1500 })).toHaveTextContent(/No se pudo completar la búsqueda/);
    expect(campo).toHaveValue("cliente");
  });

  it("no lee memorizados de localStorage: los carga del servidor con sus accesos (vista restringida)", async () => {
    const base = {
      usuarioId: "u-1",
      tenantId: "t-1",
      autor: "Ana",
      puedeVerReportes: true,
      puedeEditar: true,
    };
    const restringida = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Vista restringida servidor",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
        visibilidad: "compartida",
      },
      { ...base, usuarioId: "u-2" },
      { id: "mem-srv", ahora: "2026-12-26T10:00:00.000Z" },
    );
    const local = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Memoria vieja local",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
      },
      base,
      { id: "mem-local", ahora: "2026-12-26T10:00:00.000Z" },
    );
    if (!restringida.ok || !local.ok) throw new Error("fixtures");
    window.localStorage.setItem(
      "dtd-reportes-memorizados-v1:t-1",
      JSON.stringify(local.estado),
    );
    const memoriaRestringida: MemoriaReporte = { ...restringida.memoria, soloDestinatarios: true };
    const carga = vi.fn(async () => ({
      memorias: [memoriaRestringida],
      accesos: [
        {
          id: "acc-1",
          tenantId: "t-1",
          memoriaId: "mem-srv",
          sujetoTipo: "rol" as const,
          sujetoId: "accounting",
          permiso: "ver" as const,
          otorgadoPor: "Luis",
          otorgadoEn: "2026-12-26T10:05:00.000Z",
          revocadoEn: null,
          revocadoPor: null,
          motivoRevocacion: null,
        },
      ],
    }));
    render(<BuscadorUniversal {...propsPara({}, { cargarMemorias: carga })} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const campo = await screen.findByRole("combobox", { name: "Buscar en DTD Studio" });
    await waitFor(() => expect(carga).toHaveBeenCalled());
    fireEvent.change(campo, { target: { value: "restringida" } });
    expect(await screen.findByRole("option", { name: /Vista restringida servidor/ })).toBeInTheDocument();
    fireEvent.change(campo, { target: { value: "vieja local" } });
    expect(screen.queryByRole("option", { name: /Memoria vieja local/ })).toBeNull();
    window.localStorage.clear();
  });
});
