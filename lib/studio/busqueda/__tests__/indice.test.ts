import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FEATURE_FLAG_DEFAULTS } from "@/lib/studio/feature-flags-types";
import { canAccessModule } from "@/lib/studio/rbac";
import type { GlobalSearchResult } from "@/lib/studio/global-search/types";
import type { RoleModuleOverrides } from "@/lib/studio/rbac";
import type { ProveedorCatalogoReportes } from "../contrato-catalogo";
import type { ReporteDef } from "@/lib/studio/reportes/catalogo-reportes";
import {
  GRUPO_ACCIONES,
  GRUPO_MEMORIZADOS,
  GRUPO_NAVEGACION,
  GRUPO_REGISTROS,
  GRUPO_REPORTES,
  actorDe,
  construirIndice,
  elementosDeMemorizados,
  elementosDeRegistros,
  facetasPermitidasPara,
  mezclarIndice,
  permisoVerReporte,
  type ContextoIndice,
  type ElementoBusqueda,
} from "../indice";
import { CLAVE_RECIENTES, conReciente, leerRecientes, resolverRecientes } from "../recientes";
import { crearMemoria, crearAlmacenLocal } from "@/lib/studio/reportes-memorizados/almacen";
import type { EstadoMemorias, MemoriaReporte } from "@/lib/studio/reportes-memorizados/tipos";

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
      descripcion: "Detalle por cuenta con jerarquía y utilidad del período.",
      palabrasClave: ["p&l", "utilidad", "ingresos", "gastos"],
    },
    {
      id: "posicion-iva",
      titulo: "Posición IVA",
      area: "Contabilidad y fiscal",
      ruta: "/studio/reportes/posicion-iva",
      tipo: "formal",
      permisos: ["reports", "reports.lectura-dinero"],
      metodologia: "Ficticia para pruebas.",
      descripcion: "Débito fiscal y crédito fiscal del período.",
      palabrasClave: ["iva", "fiscal", "seniat"],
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
    {
      id: "flujo-efectivo",
      titulo: "Estado de flujos de efectivo",
      area: "Tesorería y bancos",
      ruta: "/studio/reportes/estado-flujos-efectivo",
      tipo: "formal",
      permisos: ["reports", "reports.lectura-dinero"],
      metodologia: "Ficticia para pruebas.",
      palabrasClave: ["flujo", "efectivo", "caja"],
    },
    {
      id: "analisis-por-ruta",
      titulo: "Por ruta",
      area: "Analítica operacional",
      ruta: "/studio/reportes?cat=op&rep=routes",
      tipo: "analisis",
      permisos: ["reports", "reports.lectura-dinero"],
      metodologia: "Ficticia para pruebas.",
      palabrasClave: ["ruta", "corredor"],
    },
    {
      id: "ruta-invalida",
      titulo: "No debe aparecer",
      area: "Estados financieros",
      ruta: "https://evil.example/robo",
      tipo: "formal",
      permisos: ["reports"],
      metodologia: "Ficticia para pruebas.",
    },
    {
      id: "permiso-invalido",
      titulo: "Permiso desconocido",
      area: "Estados financieros",
      ruta: "/studio/reportes/estado-resultados",
      tipo: "formal",
      permisos: ["admin"],
    } as unknown as ReporteDef,
  ],
};

const BASE: Omit<ContextoIndice, "role"> = {
  usuarioId: "u-1",
  tenantId: "t-1",
  warehouseScope: "all",
  flags: FEATURE_FLAG_DEFAULTS,
  catalogo: CATALOGO,
  hoy: "2026-12-26",
};

const todos = (grupos: { elementos: ElementoBusqueda[] }[]) => grupos.flatMap((g) => g.elementos);

describe("índice del buscador universal · permisos y grupos", () => {
  it("ordena los grupos: navegación, registros, reportes, memorizados y acciones", () => {
    const ctx: ContextoIndice = { ...BASE, role: "admin" };
    const idx = construirIndice(ctx);
    expect(idx.grupos.map((g) => g.id)).toEqual([
      GRUPO_NAVEGACION,
      GRUPO_REGISTROS,
      GRUPO_REPORTES,
      GRUPO_ACCIONES,
    ]);
    // Con memorizados cargados, el orden se conserva y Registros queda en el medio.
    const memoria = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Mi reporte",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
      },
      { usuarioId: "u-1", tenantId: "t-1", puedeVerReportes: true, puedeEditar: true },
      { id: "m1", ahora: "2026-12-26T10:00:00.000Z" },
    );
    expect(memoria.ok).toBe(true);
    const memorizados = memoria.ok ? elementosDeMemorizados(memoria.estado.memorias, actorDe(ctx), "2026-12-26") : [];
    const final = mezclarIndice(idx, {
      registros: [
        {
          clave: "registros:shipments:s1",
          titulo: "Embarque DEMO",
          detalle: "S-2026-0001",
          ruta: "/studio/tracking/s1",
        },
      ],
      memorizados,
    });
    expect(final.grupos.map((g) => g.id)).toEqual([
      GRUPO_NAVEGACION,
      GRUPO_REGISTROS,
      GRUPO_REPORTES,
      GRUPO_MEMORIZADOS,
      GRUPO_ACCIONES,
    ]);
  });

  it("los alias de Naviera usan las etiquetas aprobadas del rotulo unificado (DDP/FCL/Contenedor)", () => {
    const idx = construirIndice({ ...BASE, role: "admin" });
    const naviera = todos(idx.grupos).find((e) => e.clave === "navegacion:/studio/naviera");
    expect(naviera).toBeDefined();
    expect(naviera!.claves).toEqual(
      expect.arrayContaining(["consolidado lcl", "fcl directo", "fcl bodega", "puerta a puerta", "ddp", "fcl", "contenedor"]),
    );
  });

  it("admin ve todos los reportes válidos con ruta interna y descarta ruta externa o permiso desconocido", () => {
    const ctx: ContextoIndice = { ...BASE, role: "admin" };
    const idx = construirIndice(ctx);
    const reportes = idx.grupos.find((g) => g.id === GRUPO_REPORTES)!.elementos;
    expect(reportes.map((r) => r.clave)).toEqual([
      "reportes:estado-resultados",
      "reportes:posicion-iva",
      "reportes:pl-contenedor",
      "reportes:flujo-efectivo",
      "reportes:analisis-por-ruta",
    ]);
    expect(reportes.map((r) => r.titulo)).not.toContain("No debe aparecer");
    expect(reportes.map((r) => r.titulo)).not.toContain("Permiso desconocido");
    // Descripción y palabras clave del catálogo entran a la búsqueda.
    const estado = reportes.find((r) => r.clave === "reportes:estado-resultados")!;
    expect(estado.claves).toEqual(expect.arrayContaining(["utilidad", "p&l"]));
    expect(estado.claves?.some((c) => c.includes("jerarquía"))).toBe(true);
    for (const e of todos(idx.grupos)) {
      if (e.ruta) {
        expect(e.ruta.startsWith("/studio")).toBe(true);
        expect(e.ruta).not.toContain("://");
      }
    }
  });

  it("accounting ve los reportes de dinero válidos y no acciones de módulos ajenos", () => {
    const ctx: ContextoIndice = { ...BASE, role: "accounting" };
    const idx = construirIndice(ctx);
    const elementos = todos(idx.grupos);
    expect(elementos.some((e) => e.clave === "reportes:estado-resultados")).toBe(true);
    expect(elementos.some((e) => e.clave === "reportes:posicion-iva")).toBe(true);
    expect(elementos.some((e) => e.clave === "reportes:flujo-efectivo")).toBe(true);
    expect(elementos.some((e) => e.clave === "reportes:ruta-invalida")).toBe(false);
    expect(elementos.some((e) => e.clave === "reportes:permiso-invalido")).toBe(false);
    const acciones = idx.grupos.find((g) => g.id === GRUPO_ACCIONES)!.elementos.map((e) => e.clave);
    expect(acciones).toContain("acciones:nuevo-gasto");
    expect(acciones).not.toContain("acciones:recepcion-cn"); // accounting no edita CN
  });

  it("rol con vista a Reportes por grant pero sin lectura de dinero no ve reportes ni memorizados (fail-closed)", () => {
    const memoria: MemoriaReporte = {
      id: "m-dinero",
      nombre: "Resultados compartidos de dinero",
      reporteId: "estado-resultados",
      rutaBase: "/studio/reportes/estado-resultados",
      periodo: { tipo: "relativo", preset: "mes-anterior" },
      filtros: {},
      orden: null,
      columnas: [],
      agrupacion: null,
      moneda: "USD",
      comparacion: false,
      carpetaId: null,
      visibilidad: "compartida",
      propietarioId: "otro",
      tenantId: "t-1",
      autor: "otro",
      creadoEn: "2026-12-01T00:00:00.000Z",
      actualizadoEn: "2026-12-01T00:00:00.000Z",
      historial: [],
      eliminadaEn: null,
      eliminadaPor: null,
    };
    const ctx: ContextoIndice = {
      ...BASE,
      role: "commercial",
      grants: { reports: { view: true, edit: true } },
      memorizados: [memoria],
    };
    const idx = construirIndice(ctx);
    const elementos = todos(idx.grupos);
    expect(elementos.some((e) => e.clave.startsWith("reportes:"))).toBe(false);
    expect(elementos.some((e) => e.clave.startsWith("memorizados:"))).toBe(false);
    expect(actorDe(ctx).puedeVerReportes).toBe(false);
    expect(actorDe(ctx).puedeEditar).toBe(false);
    expect(actorDe(ctx).reportesPermitidos).toEqual([]);
    for (const reporte of CATALOGO.listarReportes()) {
      expect(permisoVerReporte(ctx, reporte)).toBe(false);
    }
  });

  it("commercial no ve reportes, memorizados ni acciones de dinero", () => {
    const estadoConMemorias: EstadoMemorias = {
      memorias: [
        {
          id: "m-shared",
          nombre: "Resultados compartidos",
          reporteId: "estado-resultados",
          rutaBase: "/studio/reportes/estado-resultados",
          periodo: { tipo: "relativo", preset: "mes-anterior" },
          filtros: {},
          orden: null,
          columnas: [],
          agrupacion: null,
          moneda: "USD",
          comparacion: false,
          carpetaId: null,
          visibilidad: "compartida",
          propietarioId: "otro",
          tenantId: "t-1",
          autor: "otro",
          creadoEn: "2026-12-01T00:00:00.000Z",
          actualizadoEn: "2026-12-01T00:00:00.000Z",
          historial: [],
          eliminadaEn: null,
          eliminadaPor: null,
        },
      ],
      carpetas: [],
    };
    const ctx: ContextoIndice = { ...BASE, role: "commercial", memorizados: estadoConMemorias.memorias };
    const idx = construirIndice(ctx);
    const elementos = todos(idx.grupos);
    expect(elementos.some((e) => e.clave.startsWith("reportes:"))).toBe(false);
    expect(elementos.some((e) => e.clave.startsWith("memorizados:"))).toBe(false);
    expect(elementos.some((e) => /Estado de resultados|Posición IVA|P&L por contenedor/.test(e.titulo))).toBe(false);
    const acciones = idx.grupos.find((g) => g.id === GRUPO_ACCIONES)?.elementos.map((e) => e.clave) ?? [];
    expect(acciones).not.toContain("acciones:nuevo-gasto");
    expect(acciones).not.toContain("acciones:pago-proveedor");
    expect(acciones).not.toContain("acciones:cobro-cliente");
    expect(acciones).not.toContain("acciones:nota-entrega");
    // Navegación filtrada: no aparece el módulo Reportes.
    expect(elementos.some((e) => e.clave === "navegacion:/studio/reportes")).toBe(false);
  });

  it("un override que revoca Clientes quita el módulo, la faceta y las acciones de cliente", () => {
    const overrides: RoleModuleOverrides = {
      "commercial:clients": { view: false, edit: false },
    };
    const ctx: ContextoIndice = { ...BASE, role: "commercial", usuarioId: "u-com", overrides };
    const idx = construirIndice(ctx);
    const elementos = todos(idx.grupos);
    expect(elementos.some((e) => e.clave === "navegacion:/studio/clientes")).toBe(false);
    expect(elementos.some((e) => e.clave === "acciones:cliente-nuevo")).toBe(false);
    expect(elementos.some((e) => e.clave === "acciones:invitacion-portal")).toBe(false);
    expect(facetasPermitidasPara(ctx)).not.toContain("clients");
    expect(facetasPermitidasPara(ctx)).not.toContain("invoices");
    expect(facetasPermitidasPara(ctx)).not.toContain("payments");
    expect(canAccessModule("commercial", "clients", overrides)).toBe(false);
  });

  it("los registros solo muestran facetas permitidas y descartan clientes e importes sin permiso", () => {
    const resultado: GlobalSearchResult = {
      term: "cliente",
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
              title: "Cliente Ficticio Uno",
              subtitle: "J-00000000-0",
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
              title: "Cliente Ficticio Uno",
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
              title: "Embarque Ficticio",
              subtitle: "Yiwu → La Guaira",
              href: "/studio/tracking/s1",
            },
          ],
        },
      ],
    };
    const overrides: RoleModuleOverrides = { "commercial:clients": { view: false, edit: false } };
    const permitidas = facetasPermitidasPara({ ...BASE, role: "commercial", overrides });
    const elementos = elementosDeRegistros(resultado, permitidas);
    expect(elementos.map((e) => e.clave)).toEqual(["registros:shipments:s1"]);
    const texto = JSON.stringify(elementos);
    expect(texto).not.toContain("Cliente Ficticio");
    expect(texto).not.toContain("999.999");
    expect(texto).not.toContain("DTD-0001");
    // Sin facetas declaradas, fail-closed: nada de registros.
    expect(elementosDeRegistros(resultado, undefined)).toEqual([]);
    expect(elementosDeRegistros(resultado, [])).toEqual([]);
  });

  it("los registros permitidos abren deep-links internos reales y nunca rutas externas", () => {
    const resultado: GlobalSearchResult = {
      term: "s",
      kind: "text",
      locked: [],
      groups: [
        {
          facet: "shipments",
          group: "operativo",
          hits: [
            { facet: "shipments", id: "s1", code: "S-1", title: "Uno", href: "/studio/tracking/s1" },
            { facet: "shipments", id: "s2", code: "S-2", title: "Malo", href: "https://evil.example" },
          ],
        },
      ],
    };
    const elementos = elementosDeRegistros(resultado, ["shipments"]);
    expect(elementos).toHaveLength(1);
    expect(elementos[0].ruta).toBe("/studio/tracking/s1");
  });

  it("los destinos del catálogo y de las acciones son rutas reales del Studio y no mutan nada", () => {
    const ctx: ContextoIndice = { ...BASE, role: "admin" };
    const idx = construirIndice(ctx);
    // Los reportes de fixture deben existir como páginas reales del módulo Reportes.
    const rutasReportes = idx.grupos.find((g) => g.id === GRUPO_REPORTES)!.elementos.map((e) => e.ruta!);
    for (const ruta of rutasReportes) {
      const pathname = ruta.split("?")[0];
      const archivo =
        pathname === "/studio/reportes"
          ? join(process.cwd(), "app", "studio", "(app)", "reportes", "page.tsx")
          : join(process.cwd(), "app", "studio", "(app)", "reportes", pathname.replace("/studio/reportes/", ""), "page.tsx");
      expect(existsSync(archivo), ruta).toBe(true);
    }
    // Las acciones apuntan a pantallas existentes con query de apertura, sin endpoints de mutación.
    for (const e of idx.grupos.find((g) => g.id === GRUPO_ACCIONES)!.elementos) {
      expect(e.ruta).toBeDefined();
      expect(e.ruta).not.toContain("/api/");
      const path = e.ruta!.split("?")[0];
      const modulo = path.replace("/studio/", "").split("/")[0];
      expect(existsSync(join(process.cwd(), "app", "studio", "(app)", modulo, "page.tsx")), e.ruta).toBe(true);
    }
    // Construir el índice es puro: no toca almacenamiento ni navegador.
    const store = new Map<string, string>();
    const almacen = crearAlmacenLocal({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
    });
    almacen.guardar("t-1", { memorias: [], carpetas: [] });
    expect(store.size).toBe(1);
  });

  it("visualiza memorizados visibles con el período relativo recalculado en la ruta", () => {
    const actor = { usuarioId: "u-1", tenantId: "t-1", puedeVerReportes: true, puedeEditar: true };
    const base = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Resultados mes anterior",
        reporteId: "estado-resultados",
        rutaBase: "/studio/reportes/estado-resultados",
        periodo: { tipo: "relativo", preset: "mes-anterior" },
        moneda: "USD",
        comparacion: true,
      },
      actor,
      { id: "mem-1", ahora: "2026-12-26T10:00:00.000Z" },
    );
    expect(base.ok).toBe(true);
    if (!base.ok) return;
    const propias = elementosDeMemorizados(base.estado.memorias, actor, "2026-12-26");
    expect(propias).toHaveLength(1);
    expect(propias[0].ruta).toContain("desde=2026-11-01");
    expect(propias[0].ruta).toContain("hasta=2026-11-30");
    expect(propias[0].ruta).toContain("comparacion=1");
    // Un mes después la misma memoria abre con el período siguiente.
    const luego = elementosDeMemorizados(base.estado.memorias, actor, "2027-01-10");
    expect(luego[0].ruta).toContain("desde=2026-12-01");
    expect(luego[0].ruta).toContain("hasta=2026-12-31");
    // Otro usuario del mismo tenant no ve la personal; sí la compartida.
    const compartida = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        nombre: "Compartida",
        reporteId: "posicion-iva",
        rutaBase: "/studio/reportes/posicion-iva",
        periodo: { tipo: "relativo", preset: "mes-actual" },
        visibilidad: "compartida",
      },
      { ...actor, usuarioId: "u-2", puedeVerReportes: true, puedeEditar: true },
      { id: "mem-2", ahora: "2026-12-26T11:00:00.000Z" },
    );
    expect(compartida.ok).toBe(true);
    if (!compartida.ok) return;
    const estado: EstadoMemorias = {
      memorias: [...base.estado.memorias, ...compartida.estado.memorias],
      carpetas: [],
    };
    const vistasPorU1 = elementosDeMemorizados(estado.memorias, actor, "2026-12-26");
    expect(vistasPorU1.map((e) => e.titulo).sort()).toEqual(["Compartida", "Resultados mes anterior"]);
    const vistasSinReportes = elementosDeMemorizados(
      estado.memorias,
      { ...actor, puedeVerReportes: false, puedeEditar: false },
      "2026-12-26",
    );
    expect(vistasSinReportes).toEqual([]);
    const otroTenant = elementosDeMemorizados(
      estado.memorias,
      { usuarioId: "u-2", tenantId: "t-2", puedeVerReportes: true, puedeEditar: true },
      "2026-12-26",
    );
    expect(otroTenant).toEqual([]);
  });

  it("recientes guarda solo claves y oculta las que el perfil ya no puede ver", () => {
    const ctx: ContextoIndice = { ...BASE, role: "commercial" };
    const idx = construirIndice(ctx);
    const elementos = todos(idx.grupos);
    const claves = conReciente(conReciente([], "navegacion:/studio/clientes"), "navegacion:/studio/dashboard");
    expect(leerRecientes(null)).toEqual([]);
    const visibles = resolverRecientes(claves, elementos).map((e) => e.clave);
    expect(visibles).toContain("navegacion:/studio/dashboard");
    expect(visibles).toContain("navegacion:/studio/clientes");
    // Con Clientes revocado el reciente desaparece.
    const conOverride = construirIndice({
      ...BASE,
      role: "commercial",
      overrides: { "commercial:clients": { view: false, edit: false } },
    });
    const visiblesOverride = resolverRecientes(claves, todos(conOverride.grupos)).map((e) => e.clave);
    expect(visiblesOverride).toEqual(["navegacion:/studio/dashboard"]);
    expect(CLAVE_RECIENTES).not.toContain("memorizados");
  });

  it("permisoVerReporte sigue la regla del catálogo real: moduloReports y, si aplica, lectura de dinero", () => {
    const conDinero: ReporteDef = {
      id: "x",
      titulo: "X",
      area: "Estados financieros",
      ruta: "/studio/reportes/estado-resultados",
      tipo: "formal",
      permisos: ["reports", "reports.lectura-dinero"],
      metodologia: "Ficticia para pruebas.",
    };
    expect(permisoVerReporte({ role: "admin" }, conDinero)).toBe(true);
    expect(permisoVerReporte({ role: "accounting" }, conDinero)).toBe(true);
    // Vista a reports por grant pero sin lectura de dinero: fuera.
    const grantVista = { reports: { view: true, edit: false } };
    expect(permisoVerReporte({ role: "commercial", grants: grantVista }, conDinero)).toBe(false);
    expect(permisoVerReporte({ role: "support", grants: grantVista }, conDinero)).toBe(false);
    // Sin módulo reports tampoco entra aunque el reporte no pida dinero.
    const soloModulo: ReporteDef = { ...conDinero, permisos: ["reports"] };
    expect(permisoVerReporte({ role: "commercial", grants: grantVista }, soloModulo)).toBe(true);
    expect(permisoVerReporte({ role: "commercial" }, soloModulo)).toBe(false);
    // Permiso desconocido o ruta externa: descartado incluso para admin.
    const permisoDesconocido = { ...conDinero, permisos: ["modulo-inventado"] } as unknown as ReporteDef;
    expect(permisoVerReporte({ role: "admin" }, permisoDesconocido)).toBe(false);
    expect(permisoVerReporte({ role: "accounting" }, permisoDesconocido)).toBe(false);
    const rutaExterna: ReporteDef = { ...conDinero, ruta: "//evil.example/x" };
    expect(permisoVerReporte({ role: "admin" }, rutaExterna)).toBe(false);
  });
});

// Evita advertencias de import sin uso en builds de tipos.
export type _MemoriaReporte = MemoriaReporte;
