/**
 * Contrato compartido con el catálogo de reportes (SDD-0761).
 *
 * El catálogo lo publica el constructor de Reportes en
 * `lib/studio/reportes/catalogo-reportes.ts` con `ReporteDef` y
 * `listarReportes()`. Este módulo NO edita ni duplica ese catálogo: define la
 * firma que consumimos y el proveedor inyectable que usan el buscador y el
 * Centro de Reportes Memorizados.
 *
 * Punto de integración (documentado en la spec):
 *   import { listarReportes } from "@/lib/studio/reportes/catalogo-reportes";
 *   const catalogo: ProveedorCatalogoReportes = { listarReportes };
 *
 * Mientras la otra rama no esté integrada se usa `CATALOGO_VACIO`; las pruebas
 * inyectan sus propios fixtures.
 *
 * `permisos`: ids de módulo RBAC (`lib/studio/modules.ts`) que habilitan VER el
 * reporte; el especial `"admin"` exige rol admin. Un reporte sin permisos exige
 * ver el módulo `reports`. Un permiso desconocido no abre nada (fail-closed).
 * El admin ve todo reporte con ruta interna válida.
 */

export interface ReporteDef {
  id: string;
  titulo: string;
  area: string;
  ruta: string;
  tipo: string;
  permisos: readonly string[];
  metodologia?: string;
}

/**
 * Firma que debe publicar `lib/studio/reportes/catalogo-reportes.ts`.
 * Se recibe inyectada para no acoplar esta rama a un archivo que aún no existe.
 */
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

/** Valida la forma mínima de un ReporteDef venido de un proveedor. */
export function esReporteDefValido(reporte: unknown): reporte is ReporteDef {
  if (!reporte || typeof reporte !== "object") return false;
  const r = reporte as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    r.id.trim().length > 0 &&
    typeof r.titulo === "string" &&
    r.titulo.trim().length > 0 &&
    typeof r.area === "string" &&
    typeof r.ruta === "string" &&
    typeof r.tipo === "string" &&
    Array.isArray(r.permisos) &&
    r.permisos.every((p) => typeof p === "string") &&
    (r.metodologia === undefined || typeof r.metodologia === "string")
  );
}
