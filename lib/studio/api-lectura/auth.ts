/**
 * SDD-0720 · Autenticación de la API de solo lectura.
 *
 * Llave: `Authorization: Bearer dtd_ro_<48 hex>`. En la base solo vive su
 * SHA-256 (`api_keys.key_hash`). La llave debe:
 *   - existir y no estar revocada;
 *   - tener `api_role = 'viewer'`;
 *   - tener al menos un scope de lectura (`api_scopes`);
 *   - estar dentro de `api_rate_limit_per_minute` (ventana fija por minuto).
 *
 * Cualquier duda (sin llave, formato raro, fila ausente, error de DB o RPC)
 * falla cerrado. El tenant SIEMPRE sale de la fila de la llave, nunca del
 * cliente.
 */

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/db/admin";
import { evaluarOrigen } from "./ip-allowlist";
import {
  API_READ_ROLE,
  LARGO_HEX_LLAVE,
  PREFIJO_LLAVE_LECTURA,
  RPM_MAXIMO,
  RPM_POR_DEFECTO,
  esScopeDeApi,
  type ApiAuthContext,
  type ApiRateInfo,
  type ApiScope,
} from "./types";

const TOKEN_RE = new RegExp(`^${PREFIJO_LLAVE_LECTURA}[0-9a-f]{${LARGO_HEX_LLAVE}}$`);
const BEARER_RE = /^Bearer\s+(\S+)$/i;

export type ResultadoAuth =
  | { ok: true; context: ApiAuthContext; rate: ApiRateInfo }
  | {
      ok: false;
      status: number;
      error: string;
      headers?: Record<string, string>;
    };

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Extrae la llave de `Authorization: Bearer …`; cualquier otra forma = null. */
export function leerBearer(header: string | null): string | null {
  if (!header) return null;
  const match = BEARER_RE.exec(header.trim());
  return match ? match[1] : null;
}

export function esFormatoLlaveLectura(token: string): boolean {
  return TOKEN_RE.test(token);
}

function fallo(status: number, error: string, headers?: Record<string, string>): ResultadoAuth {
  return { ok: false, status, error, headers };
}

function cabecerasReto(): Record<string, string> {
  return { "WWW-Authenticate": "Bearer" };
}

function limitarRpm(valor: unknown): number {
  const n = typeof valor === "number" ? valor : Number.parseInt(String(valor ?? ""), 10);
  if (!Number.isFinite(n)) return RPM_POR_DEFECTO;
  return Math.min(Math.max(Math.trunc(n), 1), RPM_MAXIMO);
}

/**
 * Valida la llave de la petición y consume un cupo del límite por minuto.
 * `db` es inyectable para pruebas; en producción es el admin client
 * (`service_role`), porque la búsqueda por hash y el RPC de límite no tienen
 * sesión de usuario.
 */
export async function autenticarSolicitud(
  req: Request,
  db?: SupabaseClient,
): Promise<ResultadoAuth> {
  const origen = evaluarOrigen(req.headers);
  if (origen === "mal_configurado") {
    console.error(
      "[api-lectura] DTD_API_ALLOWED_IPS exige REQUEST_IP_HEADER confiable y al menos una regla válida",
    );
    return fallo(503, "La API de lectura no está disponible.");
  }
  if (origen === "denegado") {
    return fallo(403, "Origen no autorizado.");
  }

  const token = leerBearer(req.headers.get("authorization"));
  if (!token) {
    return fallo(401, "Falta la llave de API (Authorization: Bearer).", cabecerasReto());
  }
  if (!esFormatoLlaveLectura(token)) {
    return fallo(401, "Llave de API inválida.", cabecerasReto());
  }

  let cliente: SupabaseClient;
  try {
    cliente = db ?? createAdminClient();
  } catch (error) {
    console.error(
      "[api-lectura] no se pudo crear el cliente de verificación:",
      error instanceof Error ? error.message : "error desconocido",
    );
    return fallo(503, "El servicio de lectura no está disponible.");
  }

  const hash = hashToken(token);
  const consulta = await cliente
    .from("api_keys")
    .select("id, tenant_id, name, api_role, api_scopes, api_rate_limit_per_minute, revoked_at")
    .eq("key_hash", hash)
    .maybeSingle();

  if (consulta.error) {
    console.error("[api-lectura] no se pudo verificar la llave:", consulta.error.message);
    return fallo(503, "No se pudo verificar la llave de API.");
  }

  const fila = consulta.data as Record<string, unknown> | null;
  if (!fila) return fallo(401, "Llave de API inválida.", cabecerasReto());
  if (fila.revoked_at) {
    return fallo(401, "La llave de API fue revocada.", cabecerasReto());
  }
  if (fila.api_role !== API_READ_ROLE) {
    return fallo(403, "Esta llave no es de solo lectura.");
  }

  const id = typeof fila.id === "string" ? fila.id : "";
  const tenantId = typeof fila.tenant_id === "string" ? fila.tenant_id : "";
  const accountName = typeof fila.name === "string" ? fila.name : "";
  if (!id || !tenantId) {
    console.error("[api-lectura] fila de llave sin id o tenant_id");
    return fallo(503, "No se pudo verificar la llave de API.");
  }

  const crudos = Array.isArray(fila.api_scopes) ? (fila.api_scopes as unknown[]) : [];
  const scopes: ApiScope[] = crudos.filter(esScopeDeApi);
  if (scopes.length === 0) {
    return fallo(403, "La cuenta no tiene permisos de lectura asignados.");
  }

  const limit = limitarRpm(fila.api_rate_limit_per_minute);
  const consumo = await cliente.rpc("api_key_consume", {
    p_key_id: id,
    p_limit: limit,
  });
  if (consumo.error) {
    console.error("[api-lectura] no se pudo verificar el límite de uso:", consumo.error.message);
    return fallo(503, "No se pudo verificar el límite de uso.");
  }

  const datos = consumo.data as unknown;
  const filaConsumo = (Array.isArray(datos) ? datos[0] : datos) as
    | Record<string, unknown>
    | null
    | undefined;
  if (!filaConsumo || typeof filaConsumo.allowed !== "boolean") {
    console.error("[api-lectura] respuesta inesperada de api_key_consume");
    return fallo(503, "No se pudo verificar el límite de uso.");
  }

  const resetAt =
    typeof filaConsumo.reset_at === "string"
      ? filaConsumo.reset_at
      : new Date(Date.now() + 60_000).toISOString();
  const restantes = Number(filaConsumo.remaining);
  const rate: ApiRateInfo = {
    limit,
    remaining: Number.isFinite(restantes) && restantes > 0 ? Math.trunc(restantes) : 0,
    resetAt,
  };

  if (!filaConsumo.allowed) {
    const segundos = Math.max(
      1,
      Math.ceil((Date.parse(resetAt) - Date.now()) / 1000) || 60,
    );
    return fallo(429, "Límite de uso alcanzado. Reintenta al inicio del siguiente minuto.", {
      ...cabecerasRate(rate),
      "Retry-After": String(segundos),
    });
  }

  return {
    ok: true,
    context: {
      keyId: id,
      tenantId,
      accountName,
      role: API_READ_ROLE,
      scopes,
    },
    rate,
  };
}

export function cabecerasRate(rate: ApiRateInfo): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(rate.limit),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": rate.resetAt,
  };
}
