/**
 * Filtro de acceso del menú de acciones rápidas (SDD-0735, fase 1).
 *
 * Se ejecuta en el SERVIDOR con la resolución real de `getStudioAccess`
 * (rol de membresía activa, overrides por rol y grants por persona), el scope
 * de almacén y los feature flags del tenant. El cliente recibe sólo lo que
 * puede usar: no hay una copia que decida acceso con `user_metadata`.
 *
 * Los botones de crear/registrar exigen EDICIÓN del módulo (igual que las
 * server actions de destino); las pantallas favoritas exigen VISTA.
 */

import {
  canAccessModule,
  canEditModule,
  scopeAllowsModule,
  type RoleModuleOverrides,
  type UserModuleGrants,
} from "@/lib/studio/rbac";
import { isModuleEnabled, type FeatureFlags } from "@/lib/studio/feature-flags-types";
import type { StudioUserRole, WarehouseScope } from "@/lib/studio/user-types";
import {
  ACCIONES_RAPIDAS,
  PANTALLAS_FAVORITAS,
  type AccionRapidaDef,
  type PantallaFavoritaDef,
} from "./catalogo";

export interface AccesoAccionesRapidas {
  role: StudioUserRole | null;
  warehouseScope?: WarehouseScope;
  overrides?: RoleModuleOverrides;
  grants?: UserModuleGrants;
}

/** El scope sólo restringe a quien no es admin, igual que `requireModuleView`. */
function scopeOk(acceso: AccesoAccionesRapidas, moduleId: string): boolean {
  if (acceso.role === "admin") return true;
  return scopeAllowsModule(acceso.warehouseScope, moduleId);
}

/** Módulo habilitado por flags + scope + vista/edición de la matriz real. */
export function moduloHabilitadoParaAccion(
  acceso: AccesoAccionesRapidas,
  flags: FeatureFlags,
  moduleId: string,
  modo: "ver" | "editar",
): boolean {
  if (!isModuleEnabled(moduleId, flags)) return false;
  if (!scopeOk(acceso, moduleId)) return false;
  return modo === "editar"
    ? canEditModule(acceso.role, moduleId, acceso.overrides, acceso.grants)
    : canAccessModule(acceso.role, moduleId, acceso.overrides, acceso.grants);
}

/**
 * Acciones y favoritos disponibles para la persona, y el default de botones
 * según su rol:
 *   - admin: todo lo disponible;
 *   - operations: logística y clientes; no arranca con botones de finanzas
 *     (ni nuevo gasto ni pago a proveedor), aunque el módulo de gastos lo
 *     permita y pueda agregarlo a mano;
 *   - accounting: finanzas y clientes; no arranca con botones de operación
 *     (consolidado), aunque Naviera esté en su matriz y pueda agregarlo a mano;
 *   - resto de roles: todo lo que sus módulos permitan, sin excepciones duras.
 */
export function accionesRapidasDisponibles(
  acceso: AccesoAccionesRapidas,
  flags: FeatureFlags,
): {
  acciones: AccionRapidaDef[];
  favoritos: PantallaFavoritaDef[];
  porDefecto: string[];
} {
  const acciones = ACCIONES_RAPIDAS.filter((a) =>
    moduloHabilitadoParaAccion(acceso, flags, a.module, "editar"),
  );
  const favoritos = PANTALLAS_FAVORITAS.filter((f) =>
    moduloHabilitadoParaAccion(acceso, flags, f.module, "ver"),
  );
  const porDefecto = acciones
    .filter((a) => {
      if (acceso.role === "operations") return a.ambito !== "finanzas";
      if (acceso.role === "accounting") return a.ambito !== "operacion";
      return true;
    })
    .map((a) => a.id);
  return { acciones, favoritos, porDefecto };
}
