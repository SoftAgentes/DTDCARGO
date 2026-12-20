/**
 * SDD-0720 · API de solo lectura para Hermes / Miguel.
 *
 * La lista de scopes es la MISMA que acepta la migración 0586
 * (`api_keys_scopes_lectura_check`). No incluye facturación, contabilidad,
 * nómina ni administración: esas capacidades no existen en esta API.
 */

export const SCOPES_LECTURA = [
  "shipments:read",
  "containers:read",
  "clients:read",
  "preorders:read",
  "reports:read",
] as const;

export type ApiScope = (typeof SCOPES_LECTURA)[number];

export const TODOS_LOS_SCOPES: readonly ApiScope[] = [...SCOPES_LECTURA];

/** Único rol que autoriza la API de lectura. */
export const API_READ_ROLE = "viewer" as const;

export const PREFIJO_LLAVE_LECTURA = "dtd_ro_";
export const LARGO_HEX_LLAVE = 48;

export const LIMITE_POR_DEFECTO = 50;
export const LIMITE_MAXIMO = 100;
export const RPM_POR_DEFECTO = 60;
export const RPM_MAXIMO = 600;

export function esScopeDeApi(valor: unknown): valor is ApiScope {
  return typeof valor === "string" && (SCOPES_LECTURA as readonly string[]).includes(valor);
}

export interface ApiAuthContext {
  keyId: string;
  tenantId: string;
  /** Nombre visible de la cuenta de servicio (p. ej. «Miguel – Supervisor»). */
  accountName: string;
  role: typeof API_READ_ROLE;
  scopes: readonly ApiScope[];
}

export interface ApiRateInfo {
  limit: number;
  remaining: number;
  resetAt: string;
}
