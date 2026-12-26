/**
 * Índice del Buscador Universal Ctrl+K del Studio (SDD-0761).
 *
 * Reúne, con los permisos vigentes de la sesión, lo que se puede buscar:
 * navegación (módulos visibles), registros autorizados (los aporta el buscador
 * global permission-aware), reportes (catálogo inyectado), reportes memorizados
 * y acciones permitidas (las mismas de Acciones rápidas, filtradas por edición,
 * flags, scope, overrides y grants).
 *
 * DATA PURA: no importa React ni módulos server-only. Los permisos salen de la
 * matriz RBAC (`canAccessModule` / `canEditModule`) y de `isModuleEnabled`; el
 * cliente solo pinta lo que este índice entrega. Fail-closed: sin permiso no
 * hay elemento.
 *
 * NUNCA hay mutaciones: cada elemento solo abre una ruta real del Studio.
 */

import type { IconName } from "@/app/studio/_components/icons";
import type { GlobalSearchFacetId, GlobalSearchResult } from "@/lib/studio/global-search/types";
import { FACETS, canRunFacet } from "@/lib/studio/global-search/facets";
import {
  FEATURE_FLAG_DEFAULTS,
  isModuleEnabled,
  type FeatureFlags,
} from "@/lib/studio/feature-flags-types";
import { MODULES, type ModuleDef } from "@/lib/studio/modules";
import {
  canAccessModule,
  canEditModule,
  scopeAllowsModule,
  type RoleModuleOverrides,
  type UserModuleGrants,
} from "@/lib/studio/rbac";
import type { StudioUserRole, WarehouseScope } from "@/lib/studio/user-types";
import { accionesRapidasDisponibles } from "@/lib/studio/acciones-rapidas/acceso";
import {
  puedeVerReporte,
  type ReporteDef,
} from "@/lib/studio/reportes/catalogo-reportes";
import {
  accesoReportesDe,
  esReporteDefValido,
  rutaInternaSegura,
  type ProveedorCatalogoReportes,
} from "./contrato-catalogo";
import { etiquetaPeriodoVigente, construirUrlMemoria, memoriasVisibles } from "@/lib/studio/reportes-memorizados/resolver";
import { hoyIsoLocal } from "@/lib/studio/reportes-memorizados/periodo";
import type { AccesoMemoria, ActorMemoria, MemoriaReporte } from "@/lib/studio/reportes-memorizados/tipos";

export const GRUPO_NAVEGACION = "navegacion";
export const GRUPO_REGISTROS = "registros";
export const GRUPO_REPORTES = "reportes";
export const GRUPO_MEMORIZADOS = "memorizados";
export const GRUPO_ACCIONES = "acciones";

/** Orden fijo de los grupos al buscar y al abrir sin consulta. */
export const ORDEN_GRUPOS = [
  GRUPO_NAVEGACION,
  GRUPO_REGISTROS,
  GRUPO_REPORTES,
  GRUPO_MEMORIZADOS,
  GRUPO_ACCIONES,
] as const;

export interface ElementoBusqueda {
  /** Única en todo el índice: grupo y resultado. Es lo que se guarda en «Recientes». */
  clave: string;
  titulo: string;
  detalle?: string;
  claves?: string[];
  etiqueta?: string;
  icono?: IconName;
  /** Destino real interno del Studio. Abrirlo no crea ni modifica registros. */
  ruta?: string;
}

export interface GrupoIndice {
  id: string;
  titulo: string;
  elementos: ElementoBusqueda[];
}

export interface Indice {
  grupos: GrupoIndice[];
}

/** Acceso efectivo de la sesión, tal como lo resuelve `getStudioAccess`. */
export interface AccesoBusqueda {
  role: StudioUserRole | null;
  warehouseScope?: WarehouseScope;
  overrides?: RoleModuleOverrides;
  grants?: UserModuleGrants;
  flags?: FeatureFlags;
}

export interface ContextoIndice extends AccesoBusqueda {
  usuarioId: string;
  tenantId: string;
  catalogo?: ProveedorCatalogoReportes;
  memorizados?: readonly MemoriaReporte[];
  /** Fecha de hoy `AAAA-MM-DD` para recalcular períodos relativos. */
  hoy?: string;
  facetasPermitidas?: readonly GlobalSearchFacetId[];
}

/** Alias en español/inglés para encontrar módulos por búsqueda por descarte. */
const ALIAS_MODULOS: Readonly<Record<string, readonly string[]>> = {
  dashboard: ["inicio", "panel", "home", "resumen"],
  shipments: ["embarques", "carga", "shipments", "contenedores"],
  tracking: ["rastreo", "seguimiento", "tracking"],
  naviera: ["consolidado lcl", "fcl directo", "fcl bodega", "puerta a puerta", "ddp", "fcl", "contenedor", "barco", "naviera", "ship"],
  clients: ["clientes", "customers", "shipping mark", "markbox"],
  quotes: ["estimados", "cotizaciones", "quotes", "cotizador"],
  invoices: ["facturacion", "facturas", "invoices", "nota de entrega"],
  collections: ["cobranzas", "cobros", "pagos", "receipts"],
  expenses: ["gastos", "expenses", "caja"],
  treasury: ["cuentas por pagar", "cxp", "pagar proveedor", "pagos previos", "proveedores", "tesoreria", "bancos", "treasury", "pagos"],
  accounting: ["contabilidad", "asientos", "accounting", "libros"],
  reports: ["centro de reportes", "reportes", "reportes financieros", "reports", "analisis"],
  "sales-orders": ["ordenes de venta", "ventas", "sales orders", "pedidos"],
  "purchase-orders": ["compras asistidas", "ordenes de compra", "compras"],
  inventory: ["inventario", "wms", "almacen", "stock"],
  cn: ["almacen china", "almacen cn", "recibos", "recepcion"],
  ve: ["almacen venezuela", "almacen ve", "entrega"],
  users: ["usuarios", "roles", "permisos", "users"],
  admin: ["administracion", "configuracion", "ajustes", "admin"],
  calendar: ["calendario", "agenda", "calendar"],
  bitacora: ["bitacora", "tareas", "actas"],
};

export function moduloVisible(acceso: AccesoBusqueda, moduleId: string): boolean {
  const flags = acceso.flags ?? FEATURE_FLAG_DEFAULTS;
  if (!isModuleEnabled(moduleId, flags)) return false;
  if (!canAccessModule(acceso.role, moduleId, acceso.overrides, acceso.grants)) return false;
  return acceso.role === "admin" || scopeAllowsModule(acceso.warehouseScope, moduleId);
}

export function moduloEditable(acceso: AccesoBusqueda, moduleId: string): boolean {
  if (!moduloVisible(acceso, moduleId)) return false;
  return canEditModule(acceso.role, moduleId, acceso.overrides, acceso.grants);
}

export function modulosVisibles(acceso: AccesoBusqueda): ModuleDef[] {
  return MODULES.filter((m) => !m.hidden && moduloVisible(acceso, m.id));
}

/**
 * ¿El rol puede ver este reporte del catálogo? Usa la MISMA regla del catálogo
 * real de feat-0760: exige ver el módulo `reports` (matriz + overrides +
 * grants) y, si el reporte pide `reports.lectura-dinero`, exige rol
 * Contabilidad o Administración (`leeDinero`). Ningún rol sin lectura de
 * dinero ve contenido de dinero aunque tenga un grant de vista a Reportes.
 * Permisos desconocidos o rutas externas se descartan (fail-closed).
 */
export function permisoVerReporte(acceso: AccesoBusqueda, reporte: ReporteDef): boolean {
  if (!esReporteDefValido(reporte) || !rutaInternaSegura(reporte.ruta)) return false;
  return puedeVerReporte(reporte, accesoReportesDe(acceso));
}

/** Facetas de registros que el rol puede consultar (misma matriz que el ⌘K actual). */
export function facetasPermitidasPara(acceso: AccesoBusqueda): GlobalSearchFacetId[] {
  return FACETS.filter((f) =>
    canRunFacet(acceso.role, f, { overrides: acceso.overrides, grants: acceso.grants }),
  ).map((f) => f.id);
}

function grupoNavegacion(acceso: AccesoBusqueda): GrupoIndice {
  const visibles = modulosVisibles(acceso);
  const elementos: ElementoBusqueda[] = visibles.map((m) => ({
    clave: `${GRUPO_NAVEGACION}:${m.slug}`,
    titulo: m.label,
    detalle: m.group,
    claves: [m.id, m.slug, m.label, ...(ALIAS_MODULOS[m.id] ?? [])],
    etiqueta: "Ir a",
    icono: m.icon,
    ruta: m.slug,
  }));
  // Fail-closed (SDD-0760/0761): memorizados guardan configuración de
  // reportes de dinero. Un rol con vista a `reports` pero sin lectura de
  // dinero (no Contabilidad/Administración) no ve el acceso ni el contenido.
  if (moduloVisible(acceso, "reports") && accesoReportesDe(acceso).leeDinero) {
    elementos.push({
      clave: `${GRUPO_NAVEGACION}:/studio/reportes-memorizados`,
      titulo: "Reportes memorizados",
      detalle: "Vistas guardadas con período, filtros y columnas",
      claves: ["memorizados", "vistas guardadas", "saved reports", "reportes", "configuracion"],
      etiqueta: "Ir a",
      icono: "star",
      ruta: "/studio/reportes-memorizados",
    });
  }
  return { id: GRUPO_NAVEGACION, titulo: "Navegación", elementos };
}

function grupoReportes(acceso: AccesoBusqueda, catalogo?: ProveedorCatalogoReportes): GrupoIndice {
  const vistos = new Set<string>();
  const elementos: ElementoBusqueda[] = [];
  let crudos: readonly ReporteDef[] = [];
  try {
    crudos = catalogo?.listarReportes() ?? [];
  } catch {
    crudos = [];
  }
  for (const reporte of crudos) {
    if (!esReporteDefValido(reporte)) continue;
    if (vistos.has(reporte.id)) continue;
    if (!permisoVerReporte(acceso, reporte)) continue;
    vistos.add(reporte.id);
    elementos.push({
      clave: `${GRUPO_REPORTES}:${reporte.id}`,
      titulo: reporte.titulo,
      detalle: [reporte.area, reporte.tipo].filter(Boolean).join(" · "),
      claves: [
        reporte.id,
        reporte.area,
        reporte.tipo,
        reporte.ruta,
        "reporte",
        ...(reporte.descripcion ? [reporte.descripcion] : []),
        ...(reporte.palabrasClave ?? []),
        ...(reporte.metodologia ? [reporte.metodologia] : []),
      ],
      etiqueta: "Reporte",
      icono: "chart",
      ruta: reporte.ruta,
    });
  }
  return { id: GRUPO_REPORTES, titulo: "Reportes", elementos };
}

export function elementosDeMemorizados(
  memorias: readonly MemoriaReporte[],
  actor: ActorMemoria,
  hoy: string,
  accesos?: readonly AccesoMemoria[],
): ElementoBusqueda[] {
  const visibles = memoriasVisibles({ memorias }, actor, accesos);
  const elementos: ElementoBusqueda[] = [];
  for (const m of visibles) {
    let ruta: string;
    try {
      ruta = construirUrlMemoria(m, hoy);
    } catch {
      continue;
    }
    if (!rutaInternaSegura(ruta.split("?")[0])) continue;
    elementos.push({
      clave: `${GRUPO_MEMORIZADOS}:${m.id}`,
      titulo: m.nombre,
      detalle: `${m.visibilidad === "compartida" ? "Compartida" : "Personal"} · ${etiquetaPeriodoVigente(m, hoy)}`,
      claves: [
        m.reporteId,
        m.rutaBase,
        m.autor,
        "memorizado",
        "guardado",
        "vista",
        m.agrupacion ?? "",
        m.moneda,
      ],
      etiqueta: "Memorizado",
      icono: "star",
      ruta,
    });
  }
  return elementos;
}

function grupoMemorizados(contexto: ContextoIndice): GrupoIndice {
  const actor = actorDe(contexto);
  const hoy = contexto.hoy ?? hoyIsoLocal();
  return {
    id: GRUPO_MEMORIZADOS,
    titulo: "Memorizados",
    elementos: elementosDeMemorizados(contexto.memorizados ?? [], actor, hoy),
  };
}

function grupoAcciones(acceso: AccesoBusqueda): GrupoIndice {
  const flags = acceso.flags ?? FEATURE_FLAG_DEFAULTS;
  const { acciones } = accionesRapidasDisponibles(
    {
      role: acceso.role,
      warehouseScope: acceso.warehouseScope,
      overrides: acceso.overrides,
      grants: acceso.grants,
    },
    flags,
  );
  const elementos: ElementoBusqueda[] = acciones
    .filter((a) => rutaInternaSegura(a.href.split("?")[0]))
    .map((a) => ({
      clave: `${GRUPO_ACCIONES}:${a.id}`,
      titulo: a.label,
      detalle: "Abre la pantalla existente; no crea el registro",
      claves: [a.id, a.label, a.seccion, "accion", "crear", "nuevo", a.href],
      etiqueta: "Acción",
      icono: a.icon,
      ruta: a.href,
    }));
  return { id: GRUPO_ACCIONES, titulo: "Acciones", elementos };
}

export function actorDe(contexto: ContextoIndice): ActorMemoria {
  let crudos: readonly ReporteDef[] = [];
  try {
    crudos = contexto.catalogo?.listarReportes() ?? [];
  } catch {
    crudos = [];
  }
  const conectado = crudos.length > 0;
  const permitidos = conectado
    ? [...new Set(crudos.filter((r) => permisoVerReporte(contexto, r)).map((r) => r.id))]
    : undefined;
  const accesoReportes = accesoReportesDe(contexto);
  const puedeVerReportes = accesoReportes.moduloReports && accesoReportes.leeDinero;
  return {
    usuarioId: contexto.usuarioId,
    tenantId: contexto.tenantId,
    puedeVerReportes,
    puedeEditar: puedeVerReportes && canEditModule(contexto.role, "reports", contexto.overrides, contexto.grants),
    ...(contexto.role ? { rol: contexto.role } : {}),
    ...(permitidos ? { reportesPermitidos: permitidos } : {}),
  };
}

/**
 * Construye el índice base (navegación, reportes, memorizados y acciones) con
 * los permisos de la sesión. El grupo «Registros» lo aporta la búsqueda remota
 * permission-aware y se inserta en la posición de `ORDEN_GRUPOS`.
 */
export function construirIndice(contexto: ContextoIndice): Indice {
  const grupos: GrupoIndice[] = [
    grupoNavegacion(contexto),
    { id: GRUPO_REGISTROS, titulo: "Registros", elementos: [] },
    grupoReportes(contexto, contexto.catalogo),
    grupoMemorizados(contexto),
    grupoAcciones(contexto),
  ];
  return { grupos: grupos.filter((g) => g.id === GRUPO_REGISTROS || g.elementos.length > 0) };
}

const FACETA_ETIQUETA: Record<GlobalSearchFacetId, string> = {
  clients: "Cliente",
  shipments: "Embarque",
  quotes: "Estimado",
  invoices: "Factura",
  payments: "Cobro",
};

const FACETA_ICONO: Record<GlobalSearchFacetId, IconName> = {
  clients: "users",
  shipments: "box",
  quotes: "calc",
  invoices: "invoice",
  payments: "tag",
};

/**
 * Convierte los hallazgos del buscador global en elementos del grupo Registros.
 * Fail-closed: solo acepta facetas que el servidor declaró permitidas y rutas
 * internas reales. Nunca ejecuta nada al elegir: solo abre el deep-link.
 */
export function elementosDeRegistros(
  resultado: GlobalSearchResult | null | undefined,
  facetasPermitidas: readonly GlobalSearchFacetId[] | undefined,
): ElementoBusqueda[] {
  if (!resultado || !facetasPermitidas || facetasPermitidas.length === 0) return [];
  const permitidas = new Set(facetasPermitidas);
  const elementos: ElementoBusqueda[] = [];
  for (const grupo of resultado.groups) {
    if (!permitidas.has(grupo.facet)) continue;
    for (const hit of grupo.hits) {
      if (!hit || typeof hit.href !== "string" || !rutaInternaSegura(hit.href)) continue;
      elementos.push({
        clave: `${GRUPO_REGISTROS}:${grupo.facet}:${hit.id}`,
        titulo: hit.title,
        detalle: [hit.code, hit.subtitle].filter(Boolean).join(" · "),
        claves: [hit.code, hit.title, hit.id, grupo.facet, ...(hit.subtitle ? [hit.subtitle] : [])],
        etiqueta: FACETA_ETIQUETA[grupo.facet],
        icono: FACETA_ICONO[grupo.facet],
        ruta: hit.href,
      });
    }
  }
  return elementos;
}

/** Arma el índice final mezclando el base con registros y memorizados ya cargados. */
export function mezclarIndice(
  base: Indice,
  extras: { registros?: readonly ElementoBusqueda[]; memorizados?: readonly ElementoBusqueda[] },
): Indice {
  const porId = new Map(base.grupos.map((g) => [g.id, g]));
  const titulos: Record<string, string> = {
    [GRUPO_NAVEGACION]: "Navegación",
    [GRUPO_REGISTROS]: "Registros",
    [GRUPO_REPORTES]: "Reportes",
    [GRUPO_MEMORIZADOS]: "Memorizados",
    [GRUPO_ACCIONES]: "Acciones",
  };
  const grupos: GrupoIndice[] = [];
  for (const id of ORDEN_GRUPOS) {
    const existente = porId.get(id);
    const elementos =
      id === GRUPO_REGISTROS
        ? [...(extras.registros ?? [])]
        : id === GRUPO_MEMORIZADOS && extras.memorizados
          ? [...extras.memorizados]
          : [...(existente?.elementos ?? [])];
    if (elementos.length === 0) continue;
    grupos.push({ id, titulo: existente?.titulo ?? titulos[id] ?? id, elementos });
  }
  return { grupos };
}
