/**
 * Construcción del `ActorMemoria` desde la sesión del Studio (SDD-0762).
 *
 * Punto único para página, buscador y server actions: la regla de dinero es
 * fail-closed (`moduloReports && leeDinero`, con Contabilidad/Administración
 * como únicos roles con lectura de dinero) y la edición exige `canEditModule`
 * del módulo `reports`.
 */

import { canAccessModule, canEditModule, type RoleModuleOverrides, type UserModuleGrants } from "@/lib/studio/rbac";
import type { StudioUserRole } from "@/lib/studio/user-types";
import type { ActorMemoria } from "./tipos";

export interface ArgumentosActorReportes {
  usuarioId: string;
  tenantId: string;
  role: StudioUserRole | null | undefined;
  overrides?: RoleModuleOverrides;
  grants?: UserModuleGrants;
  autor?: string;
  reportesPermitidos?: readonly string[];
  equipos?: readonly string[];
}

export function actorReportesDeSesion(args: ArgumentosActorReportes): ActorMemoria {
  const moduloReports = canAccessModule(args.role, "reports", args.overrides, args.grants);
  const leeDinero = args.role === "accounting" || args.role === "admin";
  const puedeVerReportes = moduloReports && leeDinero;
  const puedeEditar =
    puedeVerReportes && canEditModule(args.role, "reports", args.overrides, args.grants);
  return {
    usuarioId: args.usuarioId,
    tenantId: args.tenantId,
    ...(args.autor ? { autor: args.autor } : {}),
    puedeVerReportes,
    puedeEditar,
    ...(args.role ? { rol: args.role } : {}),
    ...(args.equipos ? { equipos: args.equipos } : {}),
    ...(args.reportesPermitidos ? { reportesPermitidos: args.reportesPermitidos } : {}),
  };
}
