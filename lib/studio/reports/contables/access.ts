import "server-only";

/**
 * SDD-0736 · Puerta de lectura de los reportes contables.
 *
 * El módulo `reports` permite accesos adicionales por persona (SDD-0622), pero
 * la RLS de dinero (`studio_can_read_money()`, 0528) solo habilita a
 * `accounting` y `admin`. Sin este control, un rol no contable con un extra de
 * Reportes pasaría la puerta de UI y leería tablas de dinero como ceros o
 * filas parciales en silencio. Aquí ese caso se rechaza de forma explícita:
 * las páginas muestran el aviso y las rutas PDF responden 403.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  canAccessModule,
  type RoleModuleOverrides,
  type UserModuleGrants,
} from "@/lib/studio/rbac";
import { getStudioAccess } from "@/lib/studio/rbac-guard";
import type { StudioUserRole } from "@/lib/studio/user-types";

export const DENEGACION_ROLES_NO_DINERO =
  "Los reportes contables requieren un perfil de Contabilidad o Administración. Los accesos adicionales por persona no habilitan la lectura de dinero en la base; pide acceso con rol de Contabilidad o Administración.";

export function denegacionReportesContables(access: {
  role: StudioUserRole | null | undefined;
  overrides?: RoleModuleOverrides;
  grants?: UserModuleGrants;
}): string | null {
  if (!canAccessModule(access.role, "reports", access.overrides, access.grants)) {
    return "No tienes permiso para ver los reportes contables.";
  }
  if (access.role !== "accounting" && access.role !== "admin") {
    return DENEGACION_ROLES_NO_DINERO;
  }
  return null;
}

export async function denegacionLecturaReportesContables(
  supabase: SupabaseClient,
): Promise<string | null> {
  const access = await getStudioAccess(supabase);
  return denegacionReportesContables(access);
}
