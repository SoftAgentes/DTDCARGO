/**
 * Puente del buscador universal (SDD-0761) con el catálogo real de reportes
 * (SDD-0760).
 *
 * Integración: el contrato `ReporteDef`, `AccesoReportes`, `AreaReporte`,
 * `PermisoReporte`, `TipoReporte`, `AREAS_REPORTES` y la regla
 * `puedeVerReporte` viven en `lib/studio/reportes/catalogo-reportes.ts`. Este
 * archivo NO los copia: solo conserva los helpers de validación de forma y
 * ruta interna que usa el buscador/memorizados, y `accesoReportesDe` para
 * traducir el acceso del Studio al tipo del catálogo real.
 *
 * Regla exacta de dinero (fail-closed):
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
import {
  AREAS_REPORTES,
  type AccesoReportes,
  type PermisoReporte,
  type ReporteDef,
} from "@/lib/studio/reportes/catalogo-reportes";

/** Firma que publica `lib/studio/reportes/catalogo-reportes.ts`. */
export type ListarReportes = () => readonly ReporteDef[];

export interface ProveedorCatalogoReportes {
  listarReportes: ListarReportes;
}

/** ¿La ruta es un destino interno real del Studio, sin saltos de origen? */
export function rutaInternaSegura(ruta: string): boolean {
  if (typeof ruta !== "string") return false;
  if (!ruta.startsWith("/studio/") && ruta !== "/studio") return false;
  if (ruta.includes("\\") || ruta.startsWith("//") || /[\s\u0000-\u001f]/.test(ruta)) return false;
  return true;
}

const AREAS: ReadonlySet<string> = new Set(AREAS_REPORTES);
const TIPOS: ReadonlySet<string> = new Set(["formal", "analisis"]);
const PERMISOS: ReadonlySet<string> = new Set<PermisoReporte>([
  "reports",
  "reports.lectura-dinero",
]);

/** Valida la forma mínima y los valores conocidos de un ReporteDef real. */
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
