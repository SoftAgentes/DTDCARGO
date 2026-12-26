/**
 * Contrato compartido con el catálogo de reportes (SDD-0761).
 *
 * El catálogo real lo publica el constructor de Reportes (SDD-0760, feat-0760)
 * en `lib/studio/reportes/catalogo-reportes.ts`. Este módulo NO edita ni
 * duplica ese catálogo: copia su contrato de tipos y su regla de permisos para
 * que el buscador universal y el Centro de Reportes Memorizados consuman la
 * misma semántica (verificado contra el archivo real en solo lectura).
 *
 * Punto de integración:
 *   import { listarReportes } from "@/lib/studio/reportes/catalogo-reportes";
 *   const catalogo: ProveedorCatalogoReportes = { listarReportes };
 *
 * `ReporteDef` real: `id`, `titulo`, `area`, `ruta`, `tipo` (formal | analisis),
 * `permisos` (`reports` | `reports.lectura-dinero`), `metodologia` (obligatoria
 * en el catálogo real; opcional aquí porque un `string` es asignable a
 * `string | undefined`), `descripcion?` y `palabrasClave?`. La búsqueda indexa
 * descripción y palabras clave además de título, área y metodología.
 *
 * Permisos (regla exacta del catálogo real `puedeVerReporte`):
 *   - `moduloReports = canAccessModule(role, "reports", overrides, grants)`.
 *   - `leeDinero = role === "accounting" || role === "admin"`.
 *   - Sin `moduloReports` no se ve ningún reporte.
 *   - Si el reporte exige `reports.lectura-dinero` y no hay `leeDinero`, NO se
 *     ve: un rol con vista a Reportes por grant/override pero sin lectura de
 *     dinero queda fuera de todo contenido de dinero.
 *   - Un permiso desconocido no pasa la validación de forma (fail-closed).
 */

import { canAccessModule, type RoleModuleOverrides, type UserModuleGrants } from "@/lib/studio/rbac";
import type { StudioUserRole } from "@/lib/studio/user-types";

export type AreaReporte =
  | "Estados financieros"
  | "Tesorería y bancos"
  | "Cobros y pagos"
  | "Ventas y clientes"
  | "Compras y gastos"
  | "Contabilidad y fiscal"
  | "Logística y rentabilidad"
  | "Analítica operacional"
  | "Analítica comercial";

export const AREAS_REPORTES: readonly AreaReporte[] = [
  "Estados financieros",
  "Tesorería y bancos",
  "Cobros y pagos",
  "Ventas y clientes",
  "Compras y gastos",
  "Contabilidad y fiscal",
  "Logística y rentabilidad",
  "Analítica operacional",
  "Analítica comercial",
];

export type TipoReporte = "formal" | "analisis";

export type PermisoReporte = "reports" | "reports.lectura-dinero";

export interface ReporteDef {
  id: string;
  titulo: string;
  area: AreaReporte;
  ruta: string;
  tipo: TipoReporte;
  permisos: readonly PermisoReporte[];
  metodologia?: string;
  descripcion?: string;
  palabrasClave?: readonly string[];
}

/** Acceso resuelto del usuario para filtrar el catálogo (nunca abre de más). */
export interface AccesoReportes {
  /** Resultado de `canAccessModule(role, "reports", overrides, grants)`. */
  moduloReports: boolean;
  /** `role === "accounting" || role === "admin"` (lectura de dinero). */
  leeDinero: boolean;
}

/** Firma que publica `lib/studio/reportes/catalogo-reportes.ts`. */
export type ListarReportes = () => readonly ReporteDef[];

export interface ProveedorCatalogoReportes {
  listarReportes: ListarReportes;
}

/** Proveedor por defecto mientras el catálogo de Reportes no está integrado. */
export const CATALOGO_VACIO: ProveedorCatalogoReportes = {
  listarReportes: () => [],
};

/** ¿La ruta es un destino interno real del Studio, sin saltos de origen? */
export function rutaInternaSegura(ruta: string): boolean {
  if (typeof ruta !== "string") return false;
  if (!ruta.startsWith("/studio/") && ruta !== "/studio") return false;
  if (ruta.includes("\\") || ruta.startsWith("//") || /[\s\u0000-\u001f]/.test(ruta)) return false;
  return true;
}

const AREAS: ReadonlySet<string> = new Set(AREAS_REPORTES);
const TIPOS: ReadonlySet<string> = new Set(["formal", "analisis"]);
const PERMISOS: ReadonlySet<string> = new Set(["reports", "reports.lectura-dinero"]);

/** Valida la forma mínima y los valores conocidos de un ReporteDef. */
export function esReporteDefValido(reporte: unknown): reporte is ReporteDef {
  if (!reporte || typeof reporte !== "object") return false;
  const r = reporte as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    r.id.trim().length > 0 &&
    typeof r.titulo === "string" &&
    r.titulo.trim().length > 0 &&
    typeof r.area === "string" &&
    AREAS.has(r.area) &&
    typeof r.ruta === "string" &&
    typeof r.tipo === "string" &&
    TIPOS.has(r.tipo) &&
    Array.isArray(r.permisos) &&
    r.permisos.every((p) => typeof p === "string" && PERMISOS.has(p)) &&
    (r.metodologia === undefined || typeof r.metodologia === "string") &&
    (r.descripcion === undefined || typeof r.descripcion === "string") &&
    (r.palabrasClave === undefined ||
      (Array.isArray(r.palabrasClave) && r.palabrasClave.every((p) => typeof p === "string")))
  );
}

/** Acceso del catálogo a partir del acceso del Studio (matriz + overrides + grants). */
export function accesoReportesDe(acceso: {
  role: StudioUserRole | null;
  overrides?: RoleModuleOverrides;
  grants?: UserModuleGrants;
}): AccesoReportes {
  return {
    moduloReports: canAccessModule(acceso.role, "reports", acceso.overrides, acceso.grants),
    leeDinero: acceso.role === "accounting" || acceso.role === "admin",
  };
}

/**
 * Regla exacta del catálogo real: exige `moduloReports` y, si el reporte pide
 * `reports.lectura-dinero`, exige `leeDinero` (Contabilidad o Administración).
 */
export function puedeVerReporte(reporte: ReporteDef, acceso: AccesoReportes): boolean {
  if (!acceso.moduloReports) return false;
  if (reporte.permisos.includes("reports") && !acceso.moduloReports) return false;
  if (reporte.permisos.includes("reports.lectura-dinero") && !acceso.leeDinero) return false;
  return true;
}
